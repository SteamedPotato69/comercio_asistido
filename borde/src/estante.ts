// Estante inteligente (G3, Wi-Fi): peso crudo → unidades en exhibición → eventos.
//
// Puro: no abre conexiones. Recibe muestras de peso (cada 500 ms) y devuelve eventos.
//  - Peso ESTABLE: la variación dentro de la ventana es menor que la tolerancia (diseño §6.3:
//    «variación < X g durante Y s, a calibrar»). Mientras alguien pone o saca un producto, no hay evento.
//  - Unidades = redondeo de (peso − tara) / peso unitario, solo si el resto está lejos de media unidad
//    (histéresis: un peso ambiguo no hace oscilar el conteo).
//  - Flancos de umbral: `estante.bajo_umbral` al bajar de umbralMin y `estante.repuesto` al volver.
// El peso NUNCA genera movimientos de inventario (diseño §6.2): solo unidades en exhibición.
import type { Evento } from "../../firebase/modelo/tipos.js";
import { crearEvento } from "./contrato.js";

export interface ConfigEstante {
  tiendaId: string;
  estanteId: string;
  dispositivoId: string;
  productoId: string;
  nombreProducto: string;
  tara_g: number;
  pesoUnitario_g: number;
  umbralMin: number;
}

export interface OpcionesEstante {
  /** Ventana que debe estar quieta para aceptar un peso (ms). */
  ventanaMs: number;
  /** Variación máxima dentro de la ventana (g). Por omisión, 15 % del peso unitario y al menos 5 g. */
  toleranciaG?: number;
  /** Fracción de unidad aceptada alrededor del entero (0,5 = sin histéresis). */
  margenUnidad: number;
}

export const OPCIONES_ESTANTE: OpcionesEstante = { ventanaMs: 1500, margenUnidad: 0.35 };

interface Muestra {
  g: number;
  ts: number;
}

export class TraductorEstante {
  private muestras: Muestra[] = [];
  private unidades: number | null = null;
  private bajo = false;
  private readonly op: OpcionesEstante;

  constructor(
    private cfg: ConfigEstante,
    opciones: Partial<OpcionesEstante> = {},
  ) {
    this.op = { ...OPCIONES_ESTANTE, ...opciones };
  }

  /** Cambia tara, peso unitario o umbral sin perder el estado (los edita el admin en Firestore). */
  actualizar(cfg: ConfigEstante): void {
    this.cfg = cfg;
  }

  get config(): ConfigEstante {
    return this.cfg;
  }

  get unidadesActuales(): number | null {
    return this.unidades;
  }

  get bajoUmbral(): boolean {
    return this.bajo;
  }

  procesar(g: number, ts: number, simulado = false): Evento[] {
    if (!Number.isFinite(g)) return [];
    this.muestras.push({ g, ts });
    // Se guarda la ventana y UNA muestra anterior a ella: así las muestras cubren la ventana
    // completa aunque el ESP32 publique cada 505 ms en vez de 500.
    const desde = ts - this.op.ventanaMs;
    const dentro = this.muestras.findIndex((m) => m.ts >= desde);
    this.muestras = this.muestras.slice(Math.max(0, dentro - 1));
    const primera = this.muestras[0];
    if (!primera || this.muestras.length < 3 || ts - primera.ts < this.op.ventanaMs * 0.95) return [];

    const valores = this.muestras.map((m) => m.g);
    const tolerancia = this.op.toleranciaG ?? Math.max(5, this.cfg.pesoUnitario_g * 0.15);
    if (Math.max(...valores) - Math.min(...valores) > tolerancia) return [];

    const media = valores.reduce((a, b) => a + b, 0) / valores.length;
    const exacto = Math.max(0, (media - this.cfg.tara_g) / this.cfg.pesoUnitario_g);
    const entero = Math.round(exacto);
    if (Math.abs(exacto - entero) > this.op.margenUnidad) return []; // ambiguo: espera
    if (entero === this.unidades) return [];

    const antes = this.unidades;
    this.unidades = entero;
    const c = this.cfg;
    const eventos: Evento[] = [
      crearEvento(
        "estante.unidades_cambiaron",
        c.tiendaId,
        c.dispositivoId,
        ts,
        { estanteId: c.estanteId, productoId: c.productoId, antes, despues: entero, g: Math.round(media) },
        "wifi",
        simulado,
      ),
    ];
    if (entero < c.umbralMin && !this.bajo) {
      this.bajo = true;
      eventos.push(
        crearEvento(
          "estante.bajo_umbral",
          c.tiendaId,
          c.dispositivoId,
          ts,
          { estanteId: c.estanteId, productoId: c.productoId, nombreProducto: c.nombreProducto, unidades: entero, umbral: c.umbralMin },
          "wifi",
          simulado,
        ),
      );
    } else if (entero >= c.umbralMin && this.bajo) {
      this.bajo = false;
      eventos.push(
        crearEvento(
          "estante.repuesto",
          c.tiendaId,
          c.dispositivoId,
          ts,
          { estanteId: c.estanteId, productoId: c.productoId, nombreProducto: c.nombreProducto, unidades: entero, umbral: c.umbralMin },
          "wifi",
          simulado,
        ),
      );
    }
    return eventos;
  }
}
