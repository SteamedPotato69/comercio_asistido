// Motor del juego (épica E7): eventos de negocio → operaciones del escritor de Firestore.
//
// Puro: no escribe nada. Devuelve la lista de operaciones que el servicio encola en la bandeja
// (FIFO e idempotente). Así se prueba sin Firestore y sin red.
//
// Reglas (colección `reglas`, diseño §6.5 y comercio-10 §5):
//  - `disparador` crea una misión; una sola activa por regla y dispositivo (pulsar el botón diez
//    veces no crea diez misiones).
//  - `cumplimiento` la cumple con el evento físico: cierra la más antigua activa de esa regla en ese
//    dispositivo (o en esa tienda). Los puntos los decide la transacción del escritor (reclamo, bono, vencimiento).
//  - `cancelacion` la cancela sin puntos.
//  - «venta registrada»: puntos directos por cada línea leída por NFC, al equipo que abrió la venta.
//  - «turno sin quiebres»: al cerrar cada ventana sin ningún estante bajo el umbral, puntos al equipo
//    en turno (en modo demo, a todos los equipos activos). Premia prevenir, no rescatar.
//  - Alerta de la vitrina: se cumple con `alerta.atendida`, que el motor deriva cuando una tarjeta de
//    personal pasa por el lector NFC de la misma tienda (prueba física de presencia).
import type { Evento, Regla, TipoMision } from "../../firebase/modelo/tipos.js";
import type { Operacion } from "../../firebase/borde/bandeja.js";
import { idMision } from "../../firebase/modelo/rutas.js";
import { crearEvento } from "./contrato.js";

export type Modo = "normal" | "demo";

export interface MisionActiva {
  misionId: string;
  reglaId: string;
  tipo: TipoMision;
  tiendaId: string;
  dispositivoId: string | null;
  creadaMs: number;
  venceMs: number;
}

export interface ContextoMotor {
  reglas: Record<string, Regla>;
  modo: Modo;
  /** Equipos que reciben el bono de turno: el equipo en turno (normal) o todos los activos (demo). */
  equiposTurno: () => string[];
}

const TIPOS_MISION: ReadonlySet<string> = new Set(["reposicion", "asistencia", "alerta", "conteo"]);

/** Texto que muestran la app y el tablero en la tarjeta de la misión. */
export function textoMision(tipo: TipoMision, ev: Evento): string {
  const p = ev.payload;
  switch (tipo) {
    case "reposicion":
      return `Repongan ${String(p.nombreProducto ?? p.productoId ?? "el producto")} en el estante (quedan ${String(p.unidades ?? "?")})`;
    case "asistencia":
      return "Un cliente pide ayuda en el almacén: lleguen al botón y pulsen dos veces";
    case "alerta":
      return "Vibró la vitrina de la tienda: vayan y pasen la tarjeta de personal por la caja";
    case "conteo":
      return "Cuenten los productos asignados y registren la cantidad";
  }
}

const op = (nombre: string, ...args: unknown[]): Operacion => ({ op: nombre, datos: args });

export class MotorJuego {
  private activas: MisionActiva[] = [];
  private inicioTurno: number;
  private quiebreEnTurno = false;
  private estantesBajos = new Set<string>();

  constructor(
    private ctx: ContextoMotor,
    ahora: number = Date.now(),
  ) {
    this.inicioTurno = ahora;
  }

  actualizarContexto(ctx: Partial<ContextoMotor>): void {
    this.ctx = { ...this.ctx, ...ctx };
  }

  get modo(): Modo {
    return this.ctx.modo;
  }

  /** Misiones que el borde cree activas (para restaurar tras un reinicio y para el registro). */
  get misionesActivas(): readonly MisionActiva[] {
    return this.activas;
  }

  /** Restaura misiones abiertas o reclamadas leídas de Firestore al arrancar. */
  restaurar(m: MisionActiva[]): void {
    for (const x of m) if (!this.activas.some((a) => a.misionId === x.misionId)) this.activas.push(x);
    this.activas.sort((a, b) => a.creadaMs - b.creadaMs);
  }

  private reglasActivas(): Array<[string, Regla]> {
    return Object.entries(this.ctx.reglas).filter(([, r]) => r.activa);
  }

  private ventana(r: Regla): number {
    return this.ctx.modo === "demo" ? r.ventana_s.demo : r.ventana_s.normal;
  }

  /** Un evento → operaciones (incluye escribir el propio evento y los derivados). */
  procesar(ev: Evento): Operacion[] {
    const ops: Operacion[] = [op("evento", ev)];

    // ---------- Efectos de negocio ----------
    switch (ev.tipo) {
      case "dispositivo.en_linea":
      case "dispositivo.caido":
        ops.push(op("estadoDispositivo", ev.tiendaId, ev.dispositivoId, ev.tipo === "dispositivo.en_linea" ? "en_linea" : "caido", ev.ts));
        break;
      case "estante.unidades_cambiaron":
        ops.push(op("unidadesExhibidas", ev.tiendaId, String(ev.payload.estanteId), Number(ev.payload.despues), ev.ts));
        break;
      case "estante.bajo_umbral":
        this.quiebreEnTurno = true;
        this.estantesBajos.add(`${ev.tiendaId}/${String(ev.payload.estanteId)}`);
        break;
      case "estante.repuesto":
        this.estantesBajos.delete(`${ev.tiendaId}/${String(ev.payload.estanteId)}`);
        break;
      case "venta.linea_agregada": {
        const p = ev.payload;
        ops.push(
          op("lineaNfc", ev.tiendaId, String(p.ventaId), { productoId: String(p.productoId), cantidad: Number(p.cantidad), precioUnit: Number(p.precioUnit) }, ev.eventoId),
        );
        const regla = this.reglasActivas().find(([, r]) => r.tipo === "venta" && r.disparador === ev.tipo);
        if (regla && typeof p.equipoId === "string" && p.equipoId) {
          ops.push(
            op("puntosDirectos", {
              origenId: ev.eventoId,
              equipoId: p.equipoId,
              uid: typeof p.actorUid === "string" ? p.actorUid : null,
              puntos: regla[1].puntos,
              motivo: "venta",
              eventoId: ev.eventoId,
              ts: ev.ts,
            }),
          );
        }
        break;
      }
      case "nfc.leida":
        if (ev.payload.personal === true) ops.push(...this.derivarAlertaAtendida(ev));
        break;
    }

    // ---------- Misiones ----------
    for (const [reglaId, r] of this.reglasActivas()) {
      if (!TIPOS_MISION.has(r.tipo)) continue;
      const tipo = r.tipo as TipoMision;
      if (r.disparador === ev.tipo) ops.push(...this.crear(reglaId, r, tipo, ev));
      if (r.cumplimiento === ev.tipo) ops.push(...this.cumplir(reglaId, r, ev));
      if (r.cancelacion === ev.tipo) ops.push(...this.cancelar(reglaId, ev));
    }
    return ops;
  }

  private crear(reglaId: string, r: Regla, tipo: TipoMision, ev: Evento): Operacion[] {
    const ya = this.activas.some((a) => a.reglaId === reglaId && a.tiendaId === ev.tiendaId && a.dispositivoId === ev.dispositivoId);
    if (ya) return [];
    const ventana_s = this.ventana(r);
    const misionId = idMision(reglaId, ev.eventoId);
    this.activas.push({
      misionId,
      reglaId,
      tipo,
      tiendaId: ev.tiendaId,
      dispositivoId: ev.dispositivoId,
      creadaMs: ev.ts,
      venceMs: ev.ts + ventana_s * 1000,
    });
    return [
      op("crearMision", {
        reglaId,
        tipo,
        tiendaId: ev.tiendaId,
        dispositivoId: ev.dispositivoId,
        objetivo: { texto: textoMision(tipo, ev), ...ev.payload },
        eventoOrigenId: ev.eventoId,
        ts: ev.ts,
        ventana_s,
        ...(ev.simulado ? { simulada: true } : {}),
      }),
    ];
  }

  /** La más antigua activa de la regla en ese dispositivo; si no hay, en esa tienda. */
  private buscar(reglaId: string, ev: Evento): MisionActiva | undefined {
    const deRegla = this.activas.filter((a) => a.reglaId === reglaId && a.tiendaId === ev.tiendaId);
    return deRegla.find((a) => a.dispositivoId === ev.dispositivoId) ?? deRegla[0];
  }

  private quitar(m: MisionActiva) {
    this.activas = this.activas.filter((a) => a.misionId !== m.misionId);
  }

  private cumplir(reglaId: string, r: Regla, ev: Evento): Operacion[] {
    const objetivo =
      typeof ev.payload.misionId === "string"
        ? this.activas.find((a) => a.misionId === ev.payload.misionId)
        : this.buscar(reglaId, ev);
    if (!objetivo) return [];
    this.quitar(objetivo);
    return [op("cumplirMision", objetivo.misionId, { eventoId: ev.eventoId, ts: ev.ts, puntos: r.puntos, bonoRapido: r.bonoRapido })];
  }

  private cancelar(reglaId: string, ev: Evento): Operacion[] {
    const m = this.buscar(reglaId, ev);
    if (!m) return [];
    this.quitar(m);
    return [op("cancelarMision", m.misionId, ev.eventoId)];
  }

  /** Tarjeta de personal en la caja → `alerta.atendida` para la alerta activa más antigua de esa tienda. */
  private derivarAlertaAtendida(ev: Evento): Operacion[] {
    const alerta = this.activas.find((a) => a.tipo === "alerta" && a.tiendaId === ev.tiendaId);
    if (!alerta) return [];
    const derivado = crearEvento(
      "alerta.atendida",
      ev.tiendaId,
      alerta.dispositivoId ?? ev.dispositivoId,
      ev.ts,
      { misionId: alerta.misionId, uid: ev.payload.uid, lectorId: ev.dispositivoId },
      "borde",
      ev.simulado === true,
    );
    return this.procesar(derivado);
  }

  /** Llamar cada segundo: vence misiones y cierra el turno sin quiebres. */
  revisar(ahora: number): Operacion[] {
    const ops: Operacion[] = [];
    for (const m of [...this.activas]) {
      if (ahora >= m.venceMs) {
        this.quitar(m);
        ops.push(op("vencerMision", m.misionId, ahora));
      }
    }
    const regla = this.reglasActivas().find(([, r]) => r.tipo === "sin_quiebres");
    if (regla) {
      const ventanaMs = this.ventana(regla[1]) * 1000;
      if (ventanaMs > 0 && ahora - this.inicioTurno >= ventanaMs) {
        const sinQuiebres = !this.quiebreEnTurno && this.estantesBajos.size === 0;
        if (sinQuiebres) {
          for (const equipoId of this.ctx.equiposTurno()) {
            ops.push(
              op("puntosDirectos", {
                origenId: `${regla[0]}__${this.inicioTurno}`,
                equipoId,
                uid: null,
                puntos: regla[1].puntos,
                motivo: "sin_quiebres",
                eventoId: `turno:${this.inicioTurno}`,
                ts: ahora,
              }),
            );
          }
        }
        this.inicioTurno = ahora;
        this.quiebreEnTurno = this.estantesBajos.size > 0;
      }
    }
    return ops;
  }

  /** Reinicia la ventana del turno (al cambiar de modo o al reiniciar el juego). */
  reiniciarTurno(ahora: number): void {
    this.inicioTurno = ahora;
    this.quiebreEnTurno = this.estantesBajos.size > 0;
  }
}
