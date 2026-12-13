// Movilidad (encargo: «monitoreo de movilidad»):
//  - BLE (almacén): el gateway ESP32 (A-E02) escanea la baliza FeasyBeacon que lleva el empleado y
//    publica su RSSI. El borde lo suaviza y decide CERCA / LEJOS con histéresis.
//  - LoRa (plaza): el LT-22222-L cuenta entradas con el reed (entrada digital) y mide la nevera con el
//    LM35. El borde convierte el contador en `plaza.entrada` y la temperatura en la alerta de cadena de frío.
// Puro: sin conexiones. Los zigbee de movilidad (zona y puerta) los traduce el paquete zigbee.
import type { Evento } from "../../firebase/modelo/tipos.js";
import { crearEvento } from "./contrato.js";

// ---------------------------------------------------------------------------
// Baliza BLE
// ---------------------------------------------------------------------------
export interface OpcionesBaliza {
  /** RSSI promedio (dBm) desde el cual la baliza está CERCA. */
  cercaDbm: number;
  /** RSSI promedio por debajo del cual vuelve a LEJOS (histéresis). */
  lejosDbm: number;
  /** Muestras para el promedio móvil (el RSSI salta varios dB entre anuncios). */
  promedio: number;
  /** Sin anuncios durante este tiempo = LEJOS (salió del alcance). */
  silencioMs: number;
}

export const OPCIONES_BALIZA: OpcionesBaliza = { cercaDbm: -65, lejosDbm: -75, promedio: 3, silencioMs: 10_000 };

interface EstadoBaliza {
  tiendaId: string;
  gatewayId: string;
  rssi: number[];
  cerca: boolean | null;
  ultimaVez: number;
  simulado: boolean;
}

export class TraductorBaliza {
  private balizas = new Map<string, EstadoBaliza>();
  private readonly op: OpcionesBaliza;

  constructor(opciones: Partial<OpcionesBaliza> = {}) {
    this.op = { ...OPCIONES_BALIZA, ...opciones };
  }

  procesar(tiendaId: string, gatewayId: string, balizaId: string, rssi: number, ts: number, simulado = false): Evento[] {
    if (!Number.isFinite(rssi)) return [];
    let e = this.balizas.get(balizaId);
    if (!e) {
      e = { tiendaId, gatewayId, rssi: [], cerca: null, ultimaVez: ts, simulado };
      this.balizas.set(balizaId, e);
    }
    e.ultimaVez = ts;
    e.simulado = simulado;
    e.rssi.push(rssi);
    if (e.rssi.length > this.op.promedio) e.rssi.shift();
    const media = e.rssi.reduce((a, b) => a + b, 0) / e.rssi.length;
    let cerca = e.cerca;
    if (media >= this.op.cercaDbm) cerca = true;
    else if (media < this.op.lejosDbm) cerca = false;
    else if (cerca === null) cerca = false;
    if (cerca === e.cerca) return [];
    e.cerca = cerca;
    return [this.evento(e, balizaId, cerca, ts, Math.round(media))];
  }

  /** Llamar cada segundo: una baliza que dejó de anunciarse pasa a LEJOS. */
  revisar(ahora: number): Evento[] {
    const salida: Evento[] = [];
    for (const [id, e] of this.balizas) {
      if (e.cerca === true && ahora - e.ultimaVez > this.op.silencioMs) {
        e.cerca = false;
        e.rssi = [];
        salida.push(this.evento(e, id, false, ahora, null));
      }
    }
    return salida;
  }

  private evento(e: EstadoBaliza, balizaId: string, cerca: boolean, ts: number, rssi: number | null): Evento {
    return crearEvento(cerca ? "baliza.cerca" : "baliza.lejos", e.tiendaId, e.gatewayId, ts, { balizaId, rssi }, "ble", e.simulado);
  }
}

// ---------------------------------------------------------------------------
// LoRa (LT-22222-L de la plaza)
// ---------------------------------------------------------------------------
export interface OpcionesLora {
  /** Temperatura (°C) por encima de la cual se rompe la cadena de frío. */
  maxC: number;
  /** Debe bajar de maxC − histeresisC para rearmar la alerta. */
  histeresisC: number;
}

export const OPCIONES_LORA: OpcionesLora = { maxC: 8, histeresisC: 1 };

export class TraductorLora {
  private entradas = new Map<string, number>();
  private alta = new Map<string, boolean>();
  private readonly op: OpcionesLora;

  constructor(opciones: Partial<OpcionesLora> = {}) {
    this.op = { ...OPCIONES_LORA, ...opciones };
  }

  procesar(tiendaId: string, dispositivoId: string, datos: Record<string, unknown>, ts: number, simulado = false): Evento[] {
    const salida: Evento[] = [];
    const temp = datos.temperatura_c;
    if (typeof temp === "number" && Number.isFinite(temp)) {
      const estaba = this.alta.get(dispositivoId) ?? false;
      if (!estaba && temp > this.op.maxC) {
        this.alta.set(dispositivoId, true);
        salida.push(
          crearEvento("cadena_frio.temperatura_alta", tiendaId, dispositivoId, ts, { temperatura_c: temp, maxC: this.op.maxC }, "lora", simulado),
        );
      } else if (estaba && temp < this.op.maxC - this.op.histeresisC) {
        this.alta.set(dispositivoId, false);
      }
    }
    const total = datos.entradas;
    if (typeof total === "number" && Number.isInteger(total) && total >= 0) {
      const previo = this.entradas.get(dispositivoId);
      this.entradas.set(dispositivoId, total);
      // El primer contador es la línea base; un contador menor es un reinicio del equipo.
      if (previo !== undefined && total > previo) {
        salida.push(crearEvento("plaza.entrada", tiendaId, dispositivoId, ts, { entradas: total, nuevas: total - previo }, "lora", simulado));
      }
    }
    return salida;
  }
}
