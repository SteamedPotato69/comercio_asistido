// Lo que el borde necesita saber del negocio para interpretar los mensajes: reglas, modo de juego,
// equipos, productos (precio, peso, etiqueta NFC), estantes y ventas abiertas por caja.
// En vivo lo llena firestore.ts; en modo seco (sin Firebase), la semilla.
import { readFileSync } from "node:fs";
import type { Equipo, Regla } from "../../firebase/modelo/tipos.js";
import {
  EQUIPOS_SEMILLA,
  ESTANTES_SEMILLA,
  PRODUCTOS_SEMILLA,
  REGLAS_SEMILLA,
} from "../../firebase/semilla/datos.js";
import { normalizarUid, type ProductoNfc, type VentaAbierta } from "./caja.js";
import type { ConfigEstante } from "./estante.js";
import type { Modo } from "./motor.js";

export interface ProductoBorde extends ProductoNfc {
  tiendaId: string;
  nfcUid: string | null;
  pesoUnitario_g: number;
  umbralMin: number;
}

export interface EstanteBorde {
  tiendaId: string;
  estanteId: string;
  dispositivoId: string;
  productoId: string;
  tara_g: number;
}

export interface ArchivoNfc {
  productos: Record<string, { tiendaId: string; productoId: string }>;
  personal: string[];
}

export class EstadoNegocio {
  reglas: Record<string, Regla> = {};
  modo: Modo = "normal";
  equipos = new Map<string, Equipo>();
  equipoEnTurno = new Map<string, string | null>();
  productos = new Map<string, ProductoBorde>(); // clave tienda/productoId
  estantes = new Map<string, EstanteBorde>(); // clave tienda/estanteId
  ventas = new Map<string, VentaAbierta & { abiertaMs: number }>(); // clave tienda|cajaId
  private nfcProductos = new Map<string, { tiendaId: string; productoId: string }>();
  private personal = new Set<string>();
  private oyentes: Array<() => void> = [];

  /** Avisa cuando cambian reglas, modo, equipos, productos o estantes. */
  alCambiar(f: () => void): void {
    this.oyentes.push(f);
  }

  cambio(): void {
    for (const f of this.oyentes) f();
  }

  cargarArchivoNfc(ruta: string | URL): void {
    const a = JSON.parse(readFileSync(ruta, "utf8")) as ArchivoNfc;
    this.nfcProductos.clear();
    for (const [uid, p] of Object.entries(a.productos ?? {})) this.nfcProductos.set(normalizarUid(uid), p);
    this.personal = new Set((a.personal ?? []).map(normalizarUid));
  }

  /** Producto de un UID: primero el nfcUid de Firestore, luego borde/nfc.json. */
  productoDeUid(uid: string): ProductoBorde | undefined {
    const u = normalizarUid(uid);
    for (const p of this.productos.values()) if (p.nfcUid && normalizarUid(p.nfcUid) === u) return p;
    const a = this.nfcProductos.get(u);
    return a ? this.productos.get(`${a.tiendaId}/${a.productoId}`) : undefined;
  }

  esPersonal(uid: string): boolean {
    return this.personal.has(normalizarUid(uid));
  }

  ventaAbierta(tiendaId: string, cajaId: string): VentaAbierta | undefined {
    return this.ventas.get(`${tiendaId}|${cajaId}`);
  }

  /** Configuración completa de cada estante instrumentado (con los datos de su producto). */
  configEstantes(): ConfigEstante[] {
    const salida: ConfigEstante[] = [];
    for (const e of this.estantes.values()) {
      const p = this.productos.get(`${e.tiendaId}/${e.productoId}`);
      if (!p) continue;
      salida.push({
        tiendaId: e.tiendaId,
        estanteId: e.estanteId,
        dispositivoId: e.dispositivoId,
        productoId: e.productoId,
        nombreProducto: p.nombre,
        tara_g: e.tara_g,
        pesoUnitario_g: p.pesoUnitario_g,
        umbralMin: p.umbralMin,
      });
    }
    return salida;
  }

  /** Equipos que cobran el bono de turno: todos los activos en demo; el equipo en turno de la tienda en normal. */
  equiposTurno(): string[] {
    if (this.modo === "demo") return [...this.equipos.entries()].filter(([, e]) => e.activo).map(([id]) => id);
    const t = this.equipoEnTurno.get("barrio");
    return t ? [t] : [];
  }
}

/** Estado de partida con la semilla: sirve en modo seco y mientras llega Firestore. */
export function estadoDesdeSemilla(e = new EstadoNegocio()): EstadoNegocio {
  e.reglas = structuredClone(REGLAS_SEMILLA);
  for (const [id, eq] of Object.entries(EQUIPOS_SEMILLA)) e.equipos.set(id, eq);
  for (const [id, p] of Object.entries(PRODUCTOS_SEMILLA)) {
    e.productos.set(`barrio/${id}`, {
      tiendaId: "barrio",
      productoId: id,
      nombre: p.nombre,
      precio: p.precio,
      nfcUid: p.nfcUid,
      pesoUnitario_g: p.pesoUnitario_g,
      umbralMin: p.umbralMin,
    });
  }
  for (const [id, s] of Object.entries(ESTANTES_SEMILLA)) {
    e.estantes.set(`barrio/${id}`, { tiendaId: "barrio", estanteId: id, dispositivoId: s.dispositivoId, productoId: s.productoId, tara_g: s.tara_g });
  }
  return e;
}
