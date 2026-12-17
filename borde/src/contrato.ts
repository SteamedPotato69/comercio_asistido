// Contrato MQTT entre el hardware (o el simulador) y el borde — diseño §6.4.
// Para el borde, un ESP32 real y el simulador son intercambiables: publican estos mismos tópicos.
//
//   tienda/{tiendaId}/estante/{dispositivoId}/peso       {"g": 1234.5, "ts"?: ms}             QoS 0, cada 500 ms
//   tienda/{tiendaId}/caja/{dispositivoId}/nfc           {"uid": "04A2…", "ts"?: ms}           QoS 1
//   tienda/{tiendaId}/ble/{dispositivoId}/baliza         {"id": "baliza-1", "rssi": -61}       QoS 0, cada 1–2 s
//   tienda/{tiendaId}/lora/{dispositivoId}/lectura       {"temperatura_c"?: 4.2, "entradas"?: 17} QoS 1
//   tienda/{tiendaId}/dispositivo/{dispositivoId}/estado "en_linea" | "caido"                  retenido + LWT
//   zigbee2mqtt/…                                         formato nativo de Zigbee2MQTT (traductor del paquete zigbee)
//
// Cualquier mensaje puede traer "sim": true: el evento queda rotulado como simulado en el tablero.
import type { Evento, Fuente, TipoEvento } from "../../firebase/modelo/tipos.js";

export const RAIZ_TIENDA = "tienda";

export type Canal = "peso" | "nfc" | "baliza" | "lectura" | "estado";

export interface TopicoTienda {
  tiendaId: string;
  clase: string; // estante, caja, ble, lora, dispositivo
  dispositivoId: string;
  canal: Canal;
}

const CANALES: Record<string, Canal> = {
  "estante/peso": "peso",
  "caja/nfc": "nfc",
  "ble/baliza": "baliza",
  "lora/lectura": "lectura",
  "dispositivo/estado": "estado",
};

/** tienda/{t}/{clase}/{id}/{canal} → partes, o undefined si no es un tópico del contrato. */
export function leerTopico(topico: string): TopicoTienda | undefined {
  const p = topico.split("/");
  if (p.length !== 5 || p[0] !== RAIZ_TIENDA) return undefined;
  const [, tiendaId, clase, dispositivoId, ultimo] = p as [string, string, string, string, string];
  const canal = CANALES[`${clase}/${ultimo}`];
  if (!canal || !tiendaId || !dispositivoId) return undefined;
  return { tiendaId, clase, dispositivoId, canal };
}

export const topicos = {
  peso: (t: string, d: string) => `${RAIZ_TIENDA}/${t}/estante/${d}/peso`,
  nfc: (t: string, d: string) => `${RAIZ_TIENDA}/${t}/caja/${d}/nfc`,
  baliza: (t: string, d: string) => `${RAIZ_TIENDA}/${t}/ble/${d}/baliza`,
  lectura: (t: string, d: string) => `${RAIZ_TIENDA}/${t}/lora/${d}/lectura`,
  estado: (t: string, d: string) => `${RAIZ_TIENDA}/${t}/dispositivo/${d}/estado`,
};

/** Suscripciones del borde. */
export const SUSCRIPCIONES = [`${RAIZ_TIENDA}/+/+/+/+`];

/** JSON de un mensaje; undefined si no es un objeto. */
export function leerJson(mensaje: string | Uint8Array): Record<string, unknown> | undefined {
  const texto = typeof mensaje === "string" ? mensaje : new TextDecoder().decode(mensaje);
  try {
    const v = JSON.parse(texto) as unknown;
    return typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Fábrica de eventos con id determinista (NFR4): mismo dispositivo, tipo y hora → mismo id. */
export function crearEvento(
  tipo: TipoEvento,
  tiendaId: string,
  dispositivoId: string,
  ts: number,
  payload: Record<string, unknown>,
  fuente: Fuente,
  simulado = false,
): Evento {
  const ev: Evento = { eventoId: `${dispositivoId}:${tipo}:${ts}`, tipo, tiendaId, dispositivoId, ts, payload, fuente };
  if (simulado) ev.simulado = true;
  return ev;
}
