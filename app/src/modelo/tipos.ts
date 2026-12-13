// COPIA de firebase/modelo/tipos.ts para la app (Metro no importa fuera de app/). Si cambia el original, se vuelve a copiar.
// Modelo de datos de Firestore — fuente única de tipos para el borde, los scripts y la app.
// Origen: diseño §6.2 [Claude, aprobado con el diseño] + cambios de comercio-10 §3 [Claude, corregible]:
//   - el JUEGO es global (equipos, misiones, puntos y marcadores en la raíz), porque los equipos
//     juegan sobre las tres tiendas de la maqueta;
//   - el NEGOCIO va por escenario: tiendas/{barrio|almacen|plaza}/…
// Este archivo no importa ningún SDK: lo puede copiar la app Expo tal cual.

/** Marca de tiempo genérica: Timestamp del SDK cliente o del Admin SDK (ambos tienen toMillis). */
export interface MarcaTiempo {
  toMillis(): number;
}

// ---------- Escenarios ----------
export const TIENDAS = ["barrio", "almacen", "plaza"] as const;
export type TiendaId = (typeof TIENDAS)[number];

// ---------- Roles (custom claims del token) ----------
export const ROLES = ["admin", "personal", "tablero"] as const;
export type Rol = (typeof ROLES)[number];
export interface Claims {
  rol: Rol;
  /** Solo cuentas de equipo. */
  equipoId?: string;
}

// ---------- Catálogo de eventos (diseño §6.3 + Zigbee, comercio-09 §4) ----------
export const TIPOS_EVENTO = [
  // Estante (Wi-Fi)
  "estante.unidades_cambiaron",
  "estante.bajo_umbral",
  "estante.repuesto",
  // Caja NFC (Wi-Fi + NFC)
  "nfc.leida",
  "nfc.desconocida",
  "venta.linea_agregada",
  // Zigbee
  "asistencia.solicitada",
  "asistencia.atendida",
  "asistencia.cancelada",
  "alerta.manipulacion",
  "alerta.atendida",
  "zona.ocupada",
  "zona.libre",
  "puerta.abierta",
  "puerta.cerrada",
  // Movilidad (BLE: baliza del empleado; LoRa: entradas a la plaza)
  "baliza.cerca",
  "baliza.lejos",
  "plaza.entrada",
  // Plataforma
  "dispositivo.en_linea",
  "dispositivo.caido",
  "dispositivo.bateria_baja",
  // Inventario (app → borde)
  "conteo.registrado",
  "conteo.discrepancia",
  "inventario.inconsistente",
  // Opcionales
  "afluencia.muestra",
  "cadena_frio.temperatura_alta",
] as const;
export type TipoEvento = (typeof TIPOS_EVENTO)[number];

export type Fuente = "zigbee" | "wifi" | "nfc" | "ble" | "lora" | "app" | "borde" | "simulador";

/** tiendas/{t}/eventos/{eventoId} — inmutable, solo el borde. El id del documento ES eventoId. */
export interface Evento {
  eventoId: string;
  tipo: TipoEvento;
  tiendaId: string;
  dispositivoId: string;
  ts: number; // ms desde 1970, hora del borde (sirve para medir NFR1)
  payload: Record<string, unknown>;
  fuente: Fuente;
  /** true si lo produjo el simulador: el tablero lo rotula. */
  simulado?: boolean;
}

// ---------- Negocio (tiendas/{tiendaId}/…) ----------
export interface Tienda {
  nombre: string;
  escala: string; // "1:20", "1:50", "1:100"
  descripcion: string;
  /** Equipo que recibe el bono «turno sin quiebres» (diseño §6.5). */
  equipoEnTurno: string | null;
}

export interface Producto {
  sku: string;
  nombre: string;
  unidad: "und";
  precio: number; // COP
  codigoBarras: string | null; // contenido del QR
  nfcUid: string | null; // se asocia con el flujo nfc.desconocida
  pesoUnitario_g: number;
  estanteId: string | null;
  umbralMin: number;
}

export interface Estante {
  nombre: string;
  dispositivoId: string;
  productoId: string;
  tara_g: number;
  capacidad_und: number;
  /** Lo escribe el borde a partir del peso. Nunca genera movimientos (diseño §6.2). */
  unidadesExhibidas: number | null;
}

export type TipoDispositivo =
  | "estante" | "caja" | "ble" | "lora" | "gateway_lora"
  | "coordinador" | "boton" | "vibracion" | "movimiento" | "puerta" | "router";
export type Radio = "wifi" | "zigbee" | "ble" | "lora" | "usb";

export interface DispositivoDoc {
  codigo: string; // código de pieza de la maqueta (T-E01, A-E04…) = id del documento
  nombre: string;
  tipo: TipoDispositivo;
  radio: Radio;
  modelo: string;
  ubicacion: string;
  opcional: boolean;
  estado: "en_linea" | "caido" | "desconocido"; // lo actualiza el borde
  ultimaVez: MarcaTiempo | null;
}

export type TipoMovimiento = "ENTRADA" | "VENTA" | "AJUSTE" | "CONTEO";
export interface Movimiento {
  tipo: TipoMovimiento;
  productoId: string;
  cantidad: number; // con signo; CONTEO lleva 0
  contado?: number; // solo CONTEO
  fuente: "app" | "qr" | "manual" | "nfc" | "borde";
  ventaId?: string;
  eventoId?: string;
  actorUid: string; // "borde" cuando lo escribe el borde
  ts: MarcaTiempo;
}

export interface Stock {
  unidades: number;
  actualizadoEn: MarcaTiempo;
}

export interface Venta {
  cajaId: string;
  estado: "abierta" | "cerrada" | "anulada";
  total: number;
  actorUid: string;
  equipoId: string | null;
  abiertaEn: MarcaTiempo;
  cerradaEn?: MarcaTiempo;
}

export interface LineaVenta {
  productoId: string;
  cantidad: number;
  precioUnit: number;
  fuente: "nfc" | "manual" | "qr";
  eventoId?: string;
}

export interface AjustePendiente {
  productoId: string;
  esperado: number;
  contado: number;
  diferencia: number;
  eventoId: string;
  estado: "pendiente" | "aprobado" | "rechazado";
  revisadoPor?: string;
  revisadoEn?: MarcaTiempo;
}

// ---------- Juego (raíz) ----------
export interface ConfigJuego {
  modo: "normal" | "demo";
  sesionDemoId: string | null;
}

export interface Equipo {
  nombre: string;
  color: string; // #rrggbb
  orden: number;
  activo: boolean;
}

export interface UsuarioDoc {
  nombre: string;
  rol: Rol;
  equipoId: string | null;
}

export type TipoMision = "reposicion" | "asistencia" | "alerta" | "conteo";
export type TipoRegla = TipoMision | "venta" | "sin_quiebres" | "informativo";

/** reglas/{reglaId} — valores de partida del diseño §6.5 [Claude], ajustables sin publicar la app. */
export interface Regla {
  nombre: string;
  tipo: TipoRegla;
  activa: boolean;
  /** Evento que crea la misión (o que da puntos directos). */
  disparador: TipoEvento | null;
  /** Evento físico que la cumple. */
  cumplimiento: TipoEvento | null;
  /** Evento que la cancela sin puntos. */
  cancelacion: TipoEvento | null;
  puntos: number;
  /** Bono si se cumple antes de la mitad de la ventana. */
  bonoRapido: number;
  ventana_s: { normal: number; demo: number };
  descripcion: string;
}

export type EstadoMision = "abierta" | "reclamada" | "cumplida" | "vencida" | "cancelada";
export interface Reclamo {
  uid: string;
  equipoId: string;
}

/** misiones/{misionId} — id determinista: `${reglaId}__${eventoOrigenId}`. */
export interface Mision {
  reglaId: string;
  tipo: TipoMision;
  tiendaId: string;
  dispositivoId: string | null;
  estado: EstadoMision;
  objetivo: Record<string, unknown>;
  eventoOrigenId: string;
  creadaEn: MarcaTiempo;
  venceEn: MarcaTiempo;
  reclamadaPor: Reclamo | null;
  reclamadaEn: MarcaTiempo | null;
  cumplidaEn: MarcaTiempo | null;
  eventoCumplimiento: string | null;
  puntos: number | null;
  simulada?: boolean;
}

/** puntos/{puntoId} — libro inmutable, solo el borde. */
export interface Punto {
  equipoId: string;
  uid: string | null;
  puntos: number;
  motivo: string;
  misionId: string | null;
  eventoId: string;
  ts: MarcaTiempo;
}

export interface Marcador {
  total: number;
  actualizadoEn: MarcaTiempo;
}

export interface SesionDemo {
  estado: "preparada" | "activa" | "terminada";
  nombre: string;
  equipos: string[];
  inicio: MarcaTiempo | null;
  fin: MarcaTiempo | null;
}
