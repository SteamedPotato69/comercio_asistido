// Bandeja de salida del borde hacia Firestore (NFR4: tolerancia a caídas de internet).
//
// El borde nunca escribe en Firestore «en directo»: encola la operación en SQLite (en el disco del
// PC) y un vaciador la envía en orden. Si no hay internet, la cola crece; cuando vuelve, se vacía.
// Como cada operación del escritor es idempotente (ids deterministas + create), reenviar algo que
// sí alcanzó a llegar no duplica nada.
//
// Orden estricto (FIFO): si la primera operación falla por un error transitorio, la bandeja se
// detiene y reintenta más tarde, para que «cumplir misión» nunca llegue antes que «crear misión».
// Un error permanente (datos inválidos, permisos) pasa la operación a `bandeja_fallidas` para
// revisarla, y la cola sigue.
//
// Usa node:sqlite, que viene con Node 24 (sin dependencias nativas que compilar en Windows).
import { DatabaseSync } from "node:sqlite";

export interface Operacion {
  /** Nombre del método del despachador: "evento", "cumplirMision", "puntosDirectos"… */
  op: string;
  datos: unknown;
}

export type Despachador = (op: Operacion) => Promise<unknown>;

export interface OpcionesVaciado {
  /** ¿Reintentar este error? (por omisión, todo se reintenta). */
  esTransitorio?: (e: unknown) => boolean;
  /** Máximo de operaciones por vaciado. */
  maxLote?: number;
  /** Intentos máximos ante errores transitorios antes de pasar a fallidas (0 = infinitos). */
  maxIntentos?: number;
}

export interface Informe {
  enviadas: number;
  fallidas: number;
  quedan: number;
  /** Error transitorio que detuvo el vaciado (la operación sigue primera en la cola). */
  detenidaPor?: string;
}

interface Fila {
  id: number;
  op: string;
  datos: string;
  intentos: number;
}

export class Bandeja {
  private readonly db: DatabaseSync;
  private temporizador: NodeJS.Timeout | undefined;
  private vaciando = false;

  constructor(ruta: string) {
    this.db = new DatabaseSync(ruta);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS bandeja (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        op TEXT NOT NULL,
        datos TEXT NOT NULL,
        intentos INTEGER NOT NULL DEFAULT 0,
        creada INTEGER NOT NULL,
        ultimo_error TEXT
      );
      CREATE TABLE IF NOT EXISTS bandeja_fallidas (
        id INTEGER PRIMARY KEY,
        op TEXT NOT NULL,
        datos TEXT NOT NULL,
        intentos INTEGER NOT NULL,
        creada INTEGER NOT NULL,
        fallida INTEGER NOT NULL,
        error TEXT NOT NULL
      );
    `);
  }

  encolar(op: Operacion): number {
    const r = this.db
      .prepare("INSERT INTO bandeja (op, datos, creada) VALUES (?, ?, ?)")
      .run(op.op, JSON.stringify(op.datos), Date.now());
    return Number(r.lastInsertRowid);
  }

  pendientes(): number {
    return Number((this.db.prepare("SELECT COUNT(*) AS n FROM bandeja").get() as { n: number }).n);
  }

  fallidas(): Array<{ id: number; op: string; error: string }> {
    return this.db.prepare("SELECT id, op, error FROM bandeja_fallidas ORDER BY id").all() as Array<{
      id: number;
      op: string;
      error: string;
    }>;
  }

  /** Envía en orden hasta vaciar, hasta `maxLote` o hasta el primer error transitorio. */
  async vaciar(despachar: Despachador, o: OpcionesVaciado = {}): Promise<Informe> {
    if (this.vaciando) return { enviadas: 0, fallidas: 0, quedan: this.pendientes(), detenidaPor: "ya hay un vaciado en curso" };
    this.vaciando = true;
    const esTransitorio = o.esTransitorio ?? (() => true);
    const maxLote = o.maxLote ?? 500;
    const maxIntentos = o.maxIntentos ?? 0;
    const inf: Informe = { enviadas: 0, fallidas: 0, quedan: 0 };
    const primera = this.db.prepare("SELECT id, op, datos, intentos FROM bandeja ORDER BY id LIMIT 1");
    const borrar = this.db.prepare("DELETE FROM bandeja WHERE id = ?");
    const anotar = this.db.prepare("UPDATE bandeja SET intentos = ?, ultimo_error = ? WHERE id = ?");
    const aFallidas = this.db.prepare(
      "INSERT INTO bandeja_fallidas (id, op, datos, intentos, creada, fallida, error) SELECT id, op, datos, ?, creada, ?, ? FROM bandeja WHERE id = ?",
    );
    try {
      while (inf.enviadas + inf.fallidas < maxLote) {
        const f = primera.get() as Fila | undefined;
        if (!f) break;
        try {
          await despachar({ op: f.op, datos: JSON.parse(f.datos) });
          borrar.run(f.id);
          inf.enviadas++;
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          const intentos = f.intentos + 1;
          if (esTransitorio(e) && (maxIntentos === 0 || intentos < maxIntentos)) {
            anotar.run(intentos, msg, f.id);
            inf.detenidaPor = msg;
            break;
          }
          aFallidas.run(intentos, Date.now(), msg, f.id);
          borrar.run(f.id);
          inf.fallidas++;
        }
      }
    } finally {
      this.vaciando = false;
    }
    inf.quedan = this.pendientes();
    return inf;
  }

  /**
   * Vaciado continuo: cada `intervaloMs`, y con espera creciente (hasta `maxEsperaMs`) mientras
   * no haya internet. `alInformar` recibe cada informe con envíos o errores (para el registro).
   */
  iniciar(
    despachar: Despachador,
    o: OpcionesVaciado & { intervaloMs?: number; maxEsperaMs?: number; alInformar?: (i: Informe) => void } = {},
  ): void {
    const base = o.intervaloMs ?? 250;
    const tope = o.maxEsperaMs ?? 30_000;
    let espera = base;
    const ciclo = async () => {
      let inf: Informe | undefined;
      try {
        inf = await this.vaciar(despachar, o);
      } catch (e) {
        inf = { enviadas: 0, fallidas: 0, quedan: this.pendientes(), detenidaPor: String(e) };
      }
      if (inf.enviadas || inf.fallidas || inf.detenidaPor) o.alInformar?.(inf);
      espera = inf.detenidaPor ? Math.min(espera * 2, tope) : base;
      this.temporizador = setTimeout(ciclo, espera);
    };
    this.temporizador = setTimeout(ciclo, 0);
  }

  detener(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = undefined;
  }

  cerrar(): void {
    this.detener();
    this.db.close();
  }
}

/**
 * Despachador estándar: traduce cada operación de la bandeja a un método del EscritorFirestore.
 * Ejemplo: bandeja.encolar({ op: "evento", datos: evento }).
 */
export function despachadorDe(escritor: object): Despachador {
  return async ({ op, datos }) => {
    const metodo = (escritor as Record<string, unknown>)[op];
    if (typeof metodo !== "function") throw new Error(`Operación desconocida en la bandeja: «${op}»`);
    const args = Array.isArray(datos) ? datos : [datos];
    return (metodo as (...a: unknown[]) => Promise<unknown>).apply(escritor, args);
  };
}
