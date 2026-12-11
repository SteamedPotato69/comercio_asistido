// Datos de partida de Firestore. Todo es [Claude], corregible: se cambia aquí y se vuelve a
// correr `npm run sembrar` (no borra nada y respeta lo que el borde ya escribió).
//
// Códigos = catálogo de piezas de la maqueta (comercio-00 §4d): lo que se ve grabado en el MDF es
// lo que se ve en Firestore y en la app.
import type { Equipo, Estante, Producto, Regla, Tienda, TipoDispositivo, Radio } from "../modelo/tipos.js";

export const TIENDAS_SEMILLA: Record<string, Tienda> = {
  barrio: {
    nombre: "Tienda de barrio",
    escala: "1:20",
    descripcion: "Estante con peso (Wi-Fi), caja NFC (Wi-Fi + NFC) y vitrina con sensor de vibración (Zigbee).",
    equipoEnTurno: null,
  },
  almacen: {
    nombre: "Almacén pequeño",
    escala: "1:50",
    descripcion: "Tipo supermercado El Vecino (Popayán): botón de asistencia, movimiento, puerta y router Zigbee; baliza BLE.",
    equipoEnTurno: null,
  },
  plaza: {
    nombre: "Plaza de mercado",
    escala: "1:100",
    descripcion: "Tipo plaza del Bolívar o La Esmeralda (Popayán): cadena de frío por LoRa (opcional).",
    equipoEnTurno: null,
  },
};

/** Productos de prueba = props impresos P1–P3 (comercio-00 §4b; masas de la v0, por confirmar). */
export const PRODUCTOS_SEMILLA: Record<string, Producto> = {
  P1: {
    sku: "G-I01",
    nombre: "Té en caja",
    unidad: "und",
    precio: 4500,
    codigoBarras: "CA-P1",
    nfcUid: null,
    pesoUnitario_g: 90,
    estanteId: null,
    umbralMin: 1,
  },
  P2: {
    sku: "G-I02",
    nombre: "Café en frasco",
    unidad: "und",
    precio: 14900,
    codigoBarras: "CA-P2",
    nfcUid: null,
    pesoUnitario_g: 130,
    estanteId: "EST-1",
    umbralMin: 2,
  },
  P3: {
    sku: "G-I03",
    nombre: "Jabón de barra",
    unidad: "und",
    precio: 3800,
    codigoBarras: "CA-P3",
    nfcUid: null,
    pesoUnitario_g: 60,
    estanteId: null,
    umbralMin: 1,
  },
};

/** Stock inicial: se escribe como movimiento ENTRADA (el stock es la suma de movimientos). */
export const STOCK_INICIAL: Record<string, number> = { P1: 10, P2: 10, P3: 10 };

/** Estante instrumentado: el producto más pesado da la mejor resolución en la celda de 1 kg (NFR5). */
export const ESTANTES_SEMILLA: Record<string, Omit<Estante, "unidadesExhibidas">> = {
  "EST-1": {
    nombre: "Estante de la tienda (bandeja T-L21)",
    dispositivoId: "T-E01",
    productoId: "P2",
    tara_g: 0, // se calibra con la bandeja vacía
    capacidad_und: 5, // 5 × 130 g = 650 g + bandeja < 1 kg
  },
};

export interface DispositivoSemilla {
  codigo: string;
  tiendaId: string;
  nombre: string;
  tipo: TipoDispositivo;
  radio: Radio;
  modelo: string;
  ubicacion: string;
  opcional: boolean;
}

/** Equipos que no son Zigbee. Los Zigbee se leen de ../zigbee/dispositivos.json (fuente única). */
export const DISPOSITIVOS_NO_ZIGBEE: DispositivoSemilla[] = [
  { codigo: "T-E01", tiendaId: "barrio", nombre: "ESP32 del estante (HX711 + celda de 1 kg)", tipo: "estante", radio: "wifi", modelo: "ESP32 DevKit", ubicacion: "Franja 1:1, izquierda", opcional: false },
  { codigo: "T-E04", tiendaId: "barrio", nombre: "ESP32 de la caja NFC (RC522)", tipo: "caja", radio: "wifi", modelo: "ESP32 DevKit + RC522", ubicacion: "Franja 1:1, derecha", opcional: false },
  { codigo: "A-E02", tiendaId: "almacen", nombre: "ESP32 gateway Wi-Fi/BLE (escanea la baliza)", tipo: "ble", radio: "ble", modelo: "ESP32 (firmware gateway del curso)", ubicacion: "Franja 1:1, centro", opcional: true },
  { codigo: "M-E01", tiendaId: "plaza", nombre: "Dragino LT-22222-L (LM35 + reed de la nevera)", tipo: "lora", radio: "lora", modelo: "LT-22222-L AU915", ubicacion: "Franja 1:1, izquierda", opcional: true },
  { codigo: "M-E02", tiendaId: "plaza", nombre: "Gateway LoRa monocanal", tipo: "gateway_lora", radio: "lora", modelo: "Dragino LG01-P", ubicacion: "Franja técnica, derecha", opcional: true },
];

/** Traducción de los roles de dispositivos.json (paquete Zigbee) a tipos del modelo. */
export const TIPO_DE_ROL_ZIGBEE: Record<string, TipoDispositivo> = {
  coordinador: "coordinador",
  boton: "boton",
  vibracion: "vibracion",
  movimiento: "movimiento",
  puerta: "puerta",
  router: "router",
};

/** Equipos del juego (diseño §6.5: clasificación por equipos, sin sanciones). */
export const EQUIPOS_SEMILLA: Record<string, Equipo> = {
  azul: { nombre: "Equipo Azul", color: "#2366FF", orden: 1, activo: true },
  verde: { nombre: "Equipo Verde", color: "#1E9E5A", orden: 2, activo: true },
  naranja: { nombre: "Equipo Naranja", color: "#F28C28", orden: 3, activo: true },
};

/** Cuentas de acceso. Las contraseñas las genera `npm run usuarios` en tu PC (no Claude). */
export interface CuentaSemilla {
  correo: string;
  nombre: string;
  rol: "admin" | "personal" | "tablero";
  equipoId?: string;
}
export const CUENTAS_SEMILLA: CuentaSemilla[] = [
  { correo: "admin@comercio.test", nombre: "Administrador (tendero)", rol: "admin" },
  { correo: "azul@equipos.comercio.test", nombre: "Equipo Azul", rol: "personal", equipoId: "azul" },
  { correo: "verde@equipos.comercio.test", nombre: "Equipo Verde", rol: "personal", equipoId: "verde" },
  { correo: "naranja@equipos.comercio.test", nombre: "Equipo Naranja", rol: "personal", equipoId: "naranja" },
  { correo: "tablero@comercio.test", nombre: "Tablero (proyector)", rol: "tablero" },
];

/** Reglas del juego: valores de partida del diseño §6.5 + eventos Zigbee nuevos (comercio-09 §4). */
export const REGLAS_SEMILLA: Record<string, Regla> = {
  reposicion: {
    nombre: "Reposición",
    tipo: "reposicion",
    activa: true,
    disparador: "estante.bajo_umbral",
    cumplimiento: "estante.repuesto",
    cancelacion: null,
    puntos: 50,
    bonoRapido: 25,
    ventana_s: { normal: 600, demo: 90 },
    descripcion: "El estante bajó del umbral: repónganlo. La celda de carga certifica la reposición.",
  },
  asistencia: {
    nombre: "Asistencia",
    tipo: "asistencia",
    activa: true,
    disparador: "asistencia.solicitada",
    cumplimiento: "asistencia.atendida",
    cancelacion: "asistencia.cancelada",
    puntos: 30,
    bonoRapido: 0,
    ventana_s: { normal: 180, demo: 30 },
    descripcion: "Un cliente pulsó el botón: lleguen y hagan doble pulsación (prueba física de presencia).",
  },
  alerta: {
    nombre: "Alerta de manipulación",
    tipo: "alerta",
    activa: true,
    disparador: "alerta.manipulacion",
    cumplimiento: "alerta.atendida",
    cancelacion: null,
    puntos: 40,
    bonoRapido: 0,
    ventana_s: { normal: 120, demo: 30 },
    descripcion: "Vibró la vitrina: revisen y confirmen.",
  },
  venta: {
    nombre: "Venta registrada",
    tipo: "venta",
    activa: true,
    disparador: "venta.linea_agregada",
    cumplimiento: null,
    cancelacion: null,
    puntos: 2,
    bonoRapido: 0,
    ventana_s: { normal: 0, demo: 0 },
    descripcion: "Cada producto pasado por la caja NFC suma al equipo que abrió la venta.",
  },
  conteo: {
    nombre: "Conteo del día",
    tipo: "conteo",
    activa: true,
    disparador: null,
    cumplimiento: "conteo.registrado",
    cancelacion: null,
    puntos: 20,
    bonoRapido: 0,
    ventana_s: { normal: 86400, demo: 180 },
    descripcion: "Escaneen el QR de los productos asignados y registren la cantidad.",
  },
  sin_quiebres: {
    nombre: "Turno sin quiebres",
    tipo: "sin_quiebres",
    activa: true,
    disparador: null,
    cumplimiento: null,
    cancelacion: null,
    puntos: 100,
    bonoRapido: 0,
    ventana_s: { normal: 3600, demo: 300 },
    descripcion: "Ningún estante bajo el umbral durante la ventana (premia prevenir, no rescatar).",
  },
};
