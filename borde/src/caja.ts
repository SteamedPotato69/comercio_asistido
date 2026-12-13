// Caja NFC (G4, RC522 + ESP32 por Wi-Fi): lectura de una etiqueta → eventos de venta.
//
// Puro: el borde le pasa cómo buscar el producto de un UID y la venta abierta de la caja.
//  - Antirrebote de 1,5 s por UID (diseño §6.3): una etiqueta quieta sobre el lector cuenta una vez.
//  - UID de producto + venta abierta en esa caja → `venta.linea_agregada` (el borde escribe la línea
//    y paga «venta registrada» al equipo que abrió la venta).
//  - UID de una tarjeta de personal → `nfc.leida` con personal = true (prueba de presencia en la
//    tienda: cumple la misión de alerta de la vitrina).
//  - UID desconocido → `nfc.desconocida` (se asocia en borde/nfc.json o en el producto en Firestore).
import type { Evento } from "../../firebase/modelo/tipos.js";
import { crearEvento } from "./contrato.js";

export interface ProductoNfc {
  productoId: string;
  nombre: string;
  precio: number;
}

export interface VentaAbierta {
  ventaId: string;
  equipoId: string | null;
  actorUid: string;
}

export interface FuentesCaja {
  producto(uid: string): ProductoNfc | undefined;
  esPersonal(uid: string): boolean;
  ventaAbierta(tiendaId: string, cajaId: string): VentaAbierta | undefined;
}

export const ANTIRREBOTE_MS = 1500;

/** «04 a2 1b» o «04:A2:1B» → «04A21B». */
export function normalizarUid(uid: string): string {
  return uid.replace(/[^0-9a-z-]/gi, "").toUpperCase();
}

export class TraductorCaja {
  private ultimas = new Map<string, number>();

  constructor(private readonly fuentes: FuentesCaja) {}

  procesar(tiendaId: string, cajaId: string, uidCrudo: string, ts: number, simulado = false): Evento[] {
    const uid = normalizarUid(uidCrudo);
    if (!uid) return [];
    const clave = `${cajaId}|${uid}`;
    const previa = this.ultimas.get(clave);
    this.ultimas.set(clave, ts);
    if (previa !== undefined && ts - previa < ANTIRREBOTE_MS) return [];

    const personal = this.fuentes.esPersonal(uid);
    const producto = personal ? undefined : this.fuentes.producto(uid);
    const leida = crearEvento(
      "nfc.leida",
      tiendaId,
      cajaId,
      ts,
      { uid, lectorId: cajaId, productoId: producto?.productoId ?? null, personal },
      "nfc",
      simulado,
    );
    if (personal) return [leida];
    if (!producto) {
      return [leida, crearEvento("nfc.desconocida", tiendaId, cajaId, ts, { uid, lectorId: cajaId }, "nfc", simulado)];
    }
    const venta = this.fuentes.ventaAbierta(tiendaId, cajaId);
    if (!venta) {
      leida.payload.sinVenta = true; // la app avisa «abre una venta en la caja»
      return [leida];
    }
    return [
      leida,
      crearEvento(
        "venta.linea_agregada",
        tiendaId,
        cajaId,
        ts,
        {
          ventaId: venta.ventaId,
          equipoId: venta.equipoId,
          actorUid: venta.actorUid,
          productoId: producto.productoId,
          nombreProducto: producto.nombre,
          cantidad: 1,
          precioUnit: producto.precio,
          uid,
        },
        "nfc",
        simulado,
      ),
    ];
  }
}
