// Escritor del borde → Firestore (Firebase Admin SDK).
//
// Es la ÚNICA pieza que escribe eventos, stock, misiones (salvo el reclamo), puntos y marcadores.
// El Admin SDK no pasa por las reglas de seguridad; por eso la confianza vive aquí y en el PC del
// borde, no en la app (diseño §5 y §6.5, anti-objetivo «puntos autoasignables»).
//
// Dos garantías que el resto del borde puede dar por hechas:
//  1. Idempotencia (NFR4): cada escritura usa un id determinista y `create()`. Repetir la misma
//     operación tras una caída de internet devuelve «ya_existia» y no duplica nada.
//  2. Atomicidad del juego: cumplir una misión, anotar los puntos y sumar al marcador van en UNA
//     transacción; si una parte falla, no queda ninguna.
//
// El motor de reglas (épica E7) decide CUÁNDO crear o cumplir una misión; este módulo garantiza
// CÓMO queda escrito.
import { FieldValue, Timestamp, type Firestore } from "firebase-admin/firestore";
import type { Evento, EstadoMision, Mision, TipoMision } from "../modelo/tipos.js";
import { idMision, idPunto, rutas } from "../modelo/rutas.js";

export type Resultado = "creado" | "ya_existia";

const ALREADY_EXISTS = 6;

/** Códigos gRPC que vale la pena reintentar (la bandeja los reintenta en orden). */
const TRANSITORIOS = new Set([1, 4, 8, 10, 13, 14]); // CANCELLED, DEADLINE_EXCEEDED, RESOURCE_EXHAUSTED, ABORTED, INTERNAL, UNAVAILABLE
const RED = /ECONNRESET|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|socket hang up|network/i;

export function codigoDe(e: unknown): number | string | undefined {
  return (e as { code?: number | string } | null)?.code;
}

/** ¿Error de red o de capacidad (reintentar), o error de datos/permisos (no reintentar)? */
export function esTransitorio(e: unknown): boolean {
  const c = codigoDe(e);
  if (typeof c === "number") return TRANSITORIOS.has(c);
  if (typeof c === "string" && RED.test(c)) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return RED.test(msg);
}

function yaExiste(e: unknown): boolean {
  return codigoDe(e) === ALREADY_EXISTS || /ALREADY_EXISTS/.test(String((e as Error)?.message));
}

// ---------------------------------------------------------------------------
// Decisión pura de «cumplir misión» (probada sin Firestore en test/escritor.test.ts)
// ---------------------------------------------------------------------------
export interface DatosCumplir {
  eventoId: string;
  /** ms: hora del evento físico (no la de sincronización: así una cola atrasada no vence misiones). */
  ts: number;
  puntos: number;
  bonoRapido: number;
}

export type Decision =
  | { accion: "pagar"; puntos: number; equipoId: string; uid: string }
  | { accion: "cumplir_sin_puntos" } // nadie la reclamó antes (diseño §6.5)
  | { accion: "vencer" }
  | { accion: "nada"; motivo: "ya_cumplida" | "cerrada" | "otro_evento" };

export function decidirCumplimiento(
  m: Pick<Mision, "estado" | "reclamadaPor" | "eventoCumplimiento"> & { creadaMs: number; venceMs: number },
  d: DatosCumplir,
): Decision {
  if (m.estado === "cumplida") {
    return { accion: "nada", motivo: m.eventoCumplimiento === d.eventoId ? "ya_cumplida" : "otro_evento" };
  }
  if (m.estado === "vencida" || m.estado === "cancelada") return { accion: "nada", motivo: "cerrada" };
  if (d.ts > m.venceMs) return { accion: "vencer" };
  if (m.estado === "abierta" || !m.reclamadaPor) return { accion: "cumplir_sin_puntos" };
  const mitad = m.creadaMs + (m.venceMs - m.creadaMs) / 2;
  const total = d.puntos + (d.ts <= mitad ? d.bonoRapido : 0);
  return { accion: "pagar", puntos: total, equipoId: m.reclamadaPor.equipoId, uid: m.reclamadaPor.uid };
}

// ---------------------------------------------------------------------------
// Escritor
// ---------------------------------------------------------------------------
export interface MisionNueva {
  reglaId: string;
  tipo: TipoMision;
  tiendaId: string;
  dispositivoId: string | null;
  objetivo: Record<string, unknown>;
  eventoOrigenId: string;
  /** ms del evento que la crea. */
  ts: number;
  ventana_s: number;
  simulada?: boolean;
}

export type ResultadoCumplir =
  | { resultado: "pagada"; puntos: number; equipoId: string }
  | { resultado: "cumplida_sin_reclamo" }
  | { resultado: "vencida" }
  | { resultado: "ya_cumplida" | "cerrada" | "otro_evento" | "no_existe" };

export interface PuntosDirectos {
  /** Evento o regla que origina los puntos (p. ej. el eventoId de venta.linea_agregada). */
  origenId: string;
  equipoId: string;
  uid: string | null;
  puntos: number;
  motivo: string;
  eventoId: string;
  ts: number;
}

export class EscritorFirestore {
  constructor(private readonly db: Firestore) {}

  /** tiendas/{t}/eventos/{eventoId}. Inmutable. */
  async evento(ev: Evento): Promise<Resultado> {
    try {
      await this.db.doc(rutas.evento(ev.tiendaId, ev.eventoId)).create({
        ...ev,
        escritoEn: FieldValue.serverTimestamp(),
      });
      return "creado";
    } catch (e) {
      if (yaExiste(e)) return "ya_existia";
      throw e;
    }
  }

  /** Estado en línea / caído de un equipo (lo pinta el tablero). */
  async estadoDispositivo(tiendaId: string, codigo: string, estado: "en_linea" | "caido", ts: number): Promise<void> {
    await this.db
      .doc(rutas.dispositivo(tiendaId, codigo))
      .set({ estado, ultimaVez: Timestamp.fromMillis(ts) }, { merge: true });
  }

  /** Unidades en exhibición medidas por el peso. No toca el stock (diseño §6.2). */
  async unidadesExhibidas(tiendaId: string, estanteId: string, unidades: number, ts: number): Promise<void> {
    await this.db
      .doc(rutas.estante(tiendaId, estanteId))
      .set({ unidadesExhibidas: unidades, exhibidasEn: Timestamp.fromMillis(ts) }, { merge: true });
  }

  /** Stock derivado (suma de movimientos, la calcula el borde). */
  async stock(tiendaId: string, productoId: string, unidades: number, ts: number): Promise<void> {
    await this.db
      .doc(rutas.stock(tiendaId, productoId))
      .set({ unidades, actualizadoEn: Timestamp.fromMillis(ts) });
  }

  /** Línea de venta leída por NFC. El id es el eventoId de nfc.leida: una lectura, una línea. */
  async lineaNfc(
    tiendaId: string,
    ventaId: string,
    linea: { productoId: string; cantidad: number; precioUnit: number },
    eventoId: string,
  ): Promise<Resultado> {
    try {
      await this.db.doc(rutas.linea(tiendaId, ventaId, eventoId)).create({ ...linea, fuente: "nfc", eventoId });
      return "creado";
    } catch (e) {
      if (yaExiste(e)) return "ya_existia";
      throw e;
    }
  }

  async crearMision(m: MisionNueva): Promise<{ resultado: Resultado; misionId: string }> {
    const misionId = idMision(m.reglaId, m.eventoOrigenId);
    const doc = {
      reglaId: m.reglaId,
      tipo: m.tipo,
      tiendaId: m.tiendaId,
      dispositivoId: m.dispositivoId,
      estado: "abierta" as EstadoMision,
      objetivo: m.objetivo,
      eventoOrigenId: m.eventoOrigenId,
      creadaEn: Timestamp.fromMillis(m.ts),
      venceEn: Timestamp.fromMillis(m.ts + m.ventana_s * 1000),
      reclamadaPor: null,
      reclamadaEn: null,
      cumplidaEn: null,
      eventoCumplimiento: null,
      puntos: null,
      ...(m.simulada ? { simulada: true } : {}),
    };
    try {
      await this.db.doc(rutas.mision(misionId)).create(doc);
      return { resultado: "creado", misionId };
    } catch (e) {
      if (yaExiste(e)) return { resultado: "ya_existia", misionId };
      throw e;
    }
  }

  /** Cumple una misión con el evento físico que la verifica. Atómico e idempotente. */
  async cumplirMision(misionId: string, d: DatosCumplir): Promise<ResultadoCumplir> {
    const refMision = this.db.doc(rutas.mision(misionId));
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(refMision);
      if (!snap.exists) return { resultado: "no_existe" } as const;
      const m = snap.data() as Mision;
      const decision = decidirCumplimiento(
        { ...m, creadaMs: m.creadaEn.toMillis(), venceMs: m.venceEn.toMillis() },
        d,
      );
      const cuando = Timestamp.fromMillis(d.ts);
      switch (decision.accion) {
        case "nada":
          return { resultado: decision.motivo } as const;
        case "vencer":
          tx.update(refMision, { estado: "vencida" });
          return { resultado: "vencida" } as const;
        case "cumplir_sin_puntos":
          tx.update(refMision, { estado: "cumplida", cumplidaEn: cuando, eventoCumplimiento: d.eventoId, puntos: 0 });
          return { resultado: "cumplida_sin_reclamo" } as const;
        case "pagar": {
          tx.update(refMision, {
            estado: "cumplida",
            cumplidaEn: cuando,
            eventoCumplimiento: d.eventoId,
            puntos: decision.puntos,
          });
          tx.create(this.db.doc(rutas.punto(idPunto(misionId, decision.equipoId))), {
            equipoId: decision.equipoId,
            uid: decision.uid,
            puntos: decision.puntos,
            motivo: `mision:${m.tipo}`,
            misionId,
            eventoId: d.eventoId,
            ts: cuando,
          });
          tx.set(
            this.db.doc(rutas.marcador(decision.equipoId)),
            { total: FieldValue.increment(decision.puntos), actualizadoEn: FieldValue.serverTimestamp() },
            { merge: true },
          );
          return { resultado: "pagada", puntos: decision.puntos, equipoId: decision.equipoId } as const;
        }
      }
    });
  }

  /** Vence una misión abierta o reclamada cuyo plazo pasó (lo llama un temporizador del borde). */
  async vencerMision(misionId: string, ts: number): Promise<"vencida" | "sin_cambio"> {
    const ref = this.db.doc(rutas.mision(misionId));
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return "sin_cambio";
      const m = snap.data() as Mision;
      if ((m.estado === "abierta" || m.estado === "reclamada") && ts >= m.venceEn.toMillis()) {
        tx.update(ref, { estado: "vencida" });
        return "vencida";
      }
      return "sin_cambio";
    });
  }

  /** Cancela sin puntos (p. ej. asistencia.cancelada: pulsación larga del SNZB-01P). */
  async cancelarMision(misionId: string, eventoId: string): Promise<"cancelada" | "sin_cambio"> {
    const ref = this.db.doc(rutas.mision(misionId));
    return this.db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists) return "sin_cambio";
      const m = snap.data() as Mision;
      if (m.estado === "abierta" || m.estado === "reclamada") {
        tx.update(ref, { estado: "cancelada", eventoCumplimiento: eventoId });
        return "cancelada";
      }
      return "sin_cambio";
    });
  }

  /** Puntos sin misión (venta registrada por NFC, turno sin quiebres). Atómico e idempotente. */
  async puntosDirectos(p: PuntosDirectos): Promise<Resultado> {
    const lote = this.db.batch();
    const cuando = Timestamp.fromMillis(p.ts);
    lote.create(this.db.doc(rutas.punto(idPunto(p.origenId, p.equipoId))), {
      equipoId: p.equipoId,
      uid: p.uid,
      puntos: p.puntos,
      motivo: p.motivo,
      misionId: null,
      eventoId: p.eventoId,
      ts: cuando,
    });
    lote.set(
      this.db.doc(rutas.marcador(p.equipoId)),
      { total: FieldValue.increment(p.puntos), actualizadoEn: FieldValue.serverTimestamp() },
      { merge: true },
    );
    try {
      await lote.commit();
      return "creado";
    } catch (e) {
      // Si la entrada de puntos ya existía, el lote entero se rechaza: el marcador NO suma dos veces.
      if (yaExiste(e)) return "ya_existia";
      throw e;
    }
  }

  /** Movimiento escrito por el borde (AJUSTE aprobado). El id es el eventoId que lo origina. */
  async movimientoBorde(
    tiendaId: string,
    mov: { tipo: "AJUSTE"; productoId: string; cantidad: number; eventoId: string; ts: number },
  ): Promise<Resultado> {
    try {
      await this.db.doc(rutas.doc(tiendaId, "movimientos", mov.eventoId)).create({
        tipo: mov.tipo,
        productoId: mov.productoId,
        cantidad: mov.cantidad,
        fuente: "borde",
        eventoId: mov.eventoId,
        actorUid: "borde",
        ts: Timestamp.fromMillis(mov.ts),
      });
      return "creado";
    } catch (e) {
      if (yaExiste(e)) return "ya_existia";
      throw e;
    }
  }

  /** Discrepancia de conteo para que el admin la apruebe (diseño §6.2). */
  async ajustePendiente(
    tiendaId: string,
    a: { productoId: string; esperado: number; contado: number; eventoId: string },
  ): Promise<Resultado> {
    try {
      await this.db.doc(rutas.doc(tiendaId, "ajustesPendientes", a.eventoId)).create({
        ...a,
        diferencia: a.contado - a.esperado,
        estado: "pendiente",
        creadoEn: FieldValue.serverTimestamp(),
      });
      return "creado";
    } catch (e) {
      if (yaExiste(e)) return "ya_existia";
      throw e;
    }
  }
}

