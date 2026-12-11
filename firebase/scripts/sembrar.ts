// npm run sembrar — carga los datos de partida en Firestore (tiendas, productos, estante,
// dispositivos, equipos, reglas, configuración del juego, stock inicial y marcadores en 0).
//
// Se puede repetir sin miedo: actualiza los campos fijos (nombres, precios, reglas) y NO toca lo
// que escribe el borde (estado de los dispositivos, unidades exhibidas, marcadores, puntos).
// Datos: semilla/datos.ts. Dispositivos Zigbee: ../zigbee/dispositivos.json (fuente única).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getFirestore, Timestamp, type DocumentReference, type Firestore } from "firebase-admin/firestore";
import {
  DISPOSITIVOS_NO_ZIGBEE,
  EQUIPOS_SEMILLA,
  ESTANTES_SEMILLA,
  PRODUCTOS_SEMILLA,
  REGLAS_SEMILLA,
  STOCK_INICIAL,
  TIENDAS_SEMILLA,
  TIPO_DE_ROL_ZIGBEE,
  type DispositivoSemilla,
} from "../semilla/datos.js";
import { rutas } from "../modelo/rutas.js";
import { RAIZ, Registro, appAdmin, mensajeError } from "./comun.js";

const reg = new Registro("sembrar");
const RUTA_ZIGBEE = join(RAIZ, "..", "zigbee", "dispositivos.json");

interface ZigbeeJson {
  dispositivos: Array<{ codigo: string; nombre: string; rol: string; modelo: string; tiendaId: string; alimentacion?: string }>;
}

/** Escribe los campos fijos siempre; los iniciales solo si el documento no existía. */
async function sembrarDoc(ref: DocumentReference, fijos: object, iniciales: object = {}): Promise<"nuevo" | "actualizado"> {
  const snap = await ref.get();
  if (snap.exists) {
    if (Object.keys(fijos).length) await ref.set(fijos, { merge: true });
    return "actualizado";
  }
  await ref.set({ ...fijos, ...iniciales });
  return "nuevo";
}

function dispositivosZigbee(): DispositivoSemilla[] {
  if (!existsSync(RUTA_ZIGBEE)) {
    reg.mal(`No encontré ${RUTA_ZIGBEE}: los equipos Zigbee no se sembraron (¿copiaste también la carpeta zigbee\\?).`);
    return [];
  }
  const z = JSON.parse(readFileSync(RUTA_ZIGBEE, "utf8")) as ZigbeeJson;
  return z.dispositivos.map((d) => ({
    codigo: d.codigo,
    tiendaId: d.tiendaId,
    nombre: d.nombre,
    tipo: TIPO_DE_ROL_ZIGBEE[d.rol] ?? "router",
    radio: d.rol === "coordinador" ? "usb" : "zigbee",
    modelo: d.modelo,
    ubicacion: d.alimentacion ? `Alimentación: ${d.alimentacion}` : "",
    opcional: false,
  }));
}

async function main() {
  const db: Firestore = getFirestore(appAdmin());
  const ahora = Timestamp.now();
  const cuenta = { nuevo: 0, actualizado: 0 };
  const anotar = (r: "nuevo" | "actualizado") => void cuenta[r]++;

  // Tiendas
  for (const [id, t] of Object.entries(TIENDAS_SEMILLA)) {
    const { equipoEnTurno, ...fijos } = t;
    anotar(await sembrarDoc(db.doc(rutas.tienda(id)), fijos, { equipoEnTurno }));
  }
  reg.bien(`Tiendas: ${Object.keys(TIENDAS_SEMILLA).join(", ")}`);

  // Productos, estante y stock inicial (tienda de barrio)
  for (const [id, p] of Object.entries(PRODUCTOS_SEMILLA)) {
    const { nfcUid, ...fijos } = p; // nfcUid lo asocia el admin desde la app: no se pisa
    anotar(await sembrarDoc(db.doc(rutas.doc("barrio", "productos", id)), fijos, { nfcUid }));
  }
  for (const [id, e] of Object.entries(ESTANTES_SEMILLA)) {
    anotar(await sembrarDoc(db.doc(rutas.estante("barrio", id)), e, { unidadesExhibidas: null }));
  }
  for (const [productoId, unidades] of Object.entries(STOCK_INICIAL)) {
    // Movimiento ENTRADA con id fijo: repetir la siembra no duplica el stock.
    const mov = db.doc(rutas.doc("barrio", "movimientos", `semilla-${productoId}`));
    if (!(await mov.get()).exists) {
      await mov.set({ tipo: "ENTRADA", productoId, cantidad: unidades, fuente: "borde", actorUid: "semilla", ts: ahora });
      await db.doc(rutas.stock("barrio", productoId)).set({ unidades, actualizadoEn: ahora });
      cuenta.nuevo += 2;
    }
  }
  reg.bien(`Productos ${Object.keys(PRODUCTOS_SEMILLA).join(", ")}; estante ${Object.keys(ESTANTES_SEMILLA).join(", ")}; stock inicial`);

  // Dispositivos
  const todos = [...DISPOSITIVOS_NO_ZIGBEE, ...dispositivosZigbee()];
  for (const d of todos) {
    const { tiendaId, ...fijos } = d;
    anotar(await sembrarDoc(db.doc(rutas.dispositivo(tiendaId, d.codigo)), fijos, { estado: "desconocido", ultimaVez: null }));
  }
  reg.bien(`Dispositivos: ${todos.length} (${todos.map((d) => d.codigo).join(" ")})`);

  // Juego
  for (const [id, e] of Object.entries(EQUIPOS_SEMILLA)) {
    anotar(await sembrarDoc(db.doc(rutas.equipo(id)), e));
    anotar(await sembrarDoc(db.doc(rutas.marcador(id)), {}, { total: 0, actualizadoEn: ahora }));
  }
  reg.bien(`Equipos y marcadores: ${Object.keys(EQUIPOS_SEMILLA).join(", ")}`);
  for (const [id, r] of Object.entries(REGLAS_SEMILLA)) {
    anotar(await sembrarDoc(db.doc(rutas.regla(id)), r));
  }
  reg.bien(`Reglas: ${Object.keys(REGLAS_SEMILLA).join(", ")}`);
  anotar(await sembrarDoc(db.doc(rutas.configJuego()), {}, { modo: "normal", sesionDemoId: null }));
  reg.bien("Configuración del juego (modo normal)");

  const r = reg.resumen;
  reg.info(`\nDocumentos: ${cuenta.nuevo} nuevos, ${cuenta.actualizado} actualizados (≈ ${cuenta.nuevo + cuenta.actualizado} escrituras de 20.000 diarias).`);
  reg.info(`Resultado: ${r.ok} de ${r.total} grupos. Registro: ${reg.ruta}`);
  if (r.fallas) process.exit(1);
}

main().catch((e) => {
  reg.mal(mensajeError(e));
  if (/NOT_FOUND|does not exist/i.test(String(e))) reg.info("→ ¿Creaste la base de datos de Firestore (paso 3 de la guía)?");
  reg.info(`Registro: ${reg.ruta}`);
  process.exit(1);
});
