// Lo que las pantallas ven. Dos fuentes cumplen este contrato:
//  - fuente-firebase.ts: Firestore en vivo (lo que escribe el borde).
//  - fuente-demo.ts: un mundo simulado en memoria, para ver y ensayar la app sin Firebase.
import type { EstadoMision, Rol, TipoMision, TiendaId } from '@/modelo/tipos';

export type Baja = () => void;

export interface Sesion {
  uid: string;
  nombre: string;
  rol: Rol;
  equipoId: string | null;
  /** true si la sesión es del modo demostración (sin Firebase). */
  demo: boolean;
}

export interface EquipoVista {
  id: string;
  nombre: string;
  color: string;
  orden: number;
  total: number;
}

export interface MisionVista {
  id: string;
  tipo: TipoMision;
  tiendaId: string;
  dispositivoId: string | null;
  texto: string;
  estado: EstadoMision;
  creadaMs: number;
  venceMs: number;
  reclamadaPor: { uid: string; equipoId: string } | null;
  puntos: number | null;
  simulada: boolean;
}

export type EstadoEquipo = 'en_linea' | 'caido' | 'desconocido';

export interface DispositivoVista {
  tiendaId: TiendaId;
  codigo: string;
  nombre: string;
  tipo: string;
  radio: string;
  estado: EstadoEquipo;
  opcional: boolean;
}

export interface EventoVista {
  id: string;
  tiendaId: string;
  dispositivoId: string;
  tipo: string;
  ts: number;
  payload: Record<string, unknown>;
  simulado: boolean;
}

export interface EstanteVista {
  tiendaId: string;
  estanteId: string;
  nombre: string;
  productoId: string;
  nombreProducto: string;
  unidades: number | null;
  capacidad: number;
  umbral: number;
}

export interface LineaVista {
  id: string;
  productoId: string;
  nombre: string;
  cantidad: number;
  precioUnit: number;
  fuente: string;
}

export interface VentaVista {
  id: string;
  tiendaId: string;
  cajaId: string;
  estado: 'abierta' | 'cerrada' | 'anulada';
  equipoId: string | null;
  actorUid: string;
  abiertaMs: number;
  lineas: LineaVista[];
}

export type ModoJuego = 'normal' | 'demo';

export interface FuenteDatos {
  readonly tipo: 'firebase' | 'demo';
  escucharSesion(cb: (s: Sesion | null) => void): Baja;
  entrar(correo: string, clave: string): Promise<void>;
  salir(): Promise<void>;

  escucharEquipos(cb: (e: EquipoVista[]) => void): Baja;
  /** Misiones abiertas o reclamadas y las últimas cerradas, las más nuevas primero. */
  escucharMisiones(cb: (m: MisionVista[]) => void): Baja;
  reclamar(misionId: string): Promise<void>;

  escucharDispositivos(cb: (d: DispositivoVista[]) => void): Baja;
  escucharEventos(tiendas: readonly TiendaId[], cb: (e: EventoVista[]) => void): Baja;
  escucharEstantes(cb: (e: EstanteVista[]) => void): Baja;

  /** La venta abierta más reciente en esa caja (de cualquier equipo), con sus líneas. */
  escucharVentaAbierta(tiendaId: TiendaId, cajaId: string, cb: (v: VentaVista | null) => void): Baja;
  abrirVenta(tiendaId: TiendaId, cajaId: string): Promise<void>;
  cerrarVenta(v: VentaVista): Promise<void>;
  anularVenta(v: VentaVista): Promise<void>;

  escucharModo(cb: (m: ModoJuego) => void): Baja;
  cambiarModo(m: ModoJuego): Promise<void>;
}

export const totalVenta = (v: VentaVista) => v.lineas.reduce((s, l) => s + l.cantidad * l.precioUnit, 0);
