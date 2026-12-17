// Servicio de borde (épica E6): corre en el PC junto a Mosquitto y Zigbee2MQTT.
//
//   npm run iniciar              en vivo: MQTT → eventos → juego → Firestore (bandeja SQLite)
//   npm run iniciar -- --seco    sin Firebase: mismo procesamiento, las escrituras solo se muestran
//
// Necesita: Mosquitto corriendo y C:\dev\secretos\mqtt.env (usuario «borde» o el que tengas);
// en vivo, además, C:\dev\secretos\firebase.env y firebase-borde.json (npm run configurar en firebase/).
// Registro: borde/logs/borde_<fecha>.log (sin claves) para que Claude lo lea.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { conectar, color, hora } from "../../zigbee/borde-zigbee/src/conexion.js";
import { Bandeja, despachadorDe, type Operacion } from "../../firebase/borde/bandeja.js";
import { EscritorFirestore, esTransitorio } from "../../firebase/borde/escritor.js";
import { SUSCRIPCIONES } from "./contrato.js";
import { estadoDesdeSemilla } from "./estado.js";
import { escucharNegocio, restaurarMisiones } from "./firestore.js";
import { Borde, type Salida } from "./nucleo.js";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const args = new Set(process.argv.slice(2));
const SECO = args.has("--seco");

// ---------- Registro ----------
mkdirSync(join(RAIZ, "logs"), { recursive: true });
const f = new Date();
const p2 = (n: number) => String(n).padStart(2, "0");
const RUTA_LOG = join(RAIZ, "logs", `borde_${f.getFullYear()}-${p2(f.getMonth() + 1)}-${p2(f.getDate())}_${p2(f.getHours())}${p2(f.getMinutes())}.log`);
function registrar(linea: string) {
  const l = `${hora()} ${linea}`;
  console.log(l.includes(" ! ") ? color.amarillo(l) : l);
  appendFileSync(RUTA_LOG, l + "\n", "utf8");
}

async function main() {
  registrar(`Borde del comercio asistido — ${SECO ? "MODO SECO (sin Firebase)" : "en vivo"}`);
  const estado = estadoDesdeSemilla();
  estado.cargarArchivoNfc(new URL("../nfc.json", import.meta.url));

  let salida: Salida;
  let cerrar: () => void = () => {};
  let alArrancar: ((b: Borde) => Promise<void>) | undefined;

  if (SECO) {
    // Una venta abierta de mentira en la caja de la tienda, para ver el flujo NFC completo.
    estado.ventas.set("barrio|T-E04", { ventaId: "venta-seco", equipoId: "azul", actorUid: "seco", abiertaMs: Date.now() });
    registrar("  Venta de prueba abierta en barrio/T-E04 para el equipo azul");
    salida = (ops: Operacion[]) => {
      for (const o of ops) if (o.op !== "evento") registrar(color.gris(`    [seco] ${o.op} ${JSON.stringify(o.datos).slice(0, 140)}`));
    };
  } else {
    const { abrirFirestore } = await import("../../firebase/borde/conexion.js");
    const { db, projectId } = abrirFirestore();
    registrar(`  Firestore: proyecto ${projectId}`);
    mkdirSync(join(RAIZ, "datos"), { recursive: true });
    const bandeja = new Bandeja(join(RAIZ, "datos", "borde.sqlite"));
    const escritor = new EscritorFirestore(db);
    bandeja.iniciar(despachadorDe(escritor), {
      esTransitorio,
      alInformar: (i) => {
        if (i.fallidas) registrar(`  ! Bandeja: ${i.fallidas} operación(es) fallaron (ver tabla bandeja_fallidas)`);
        if (i.detenidaPor) registrar(`  ! Bandeja detenida (reintenta sola): ${i.detenidaPor.slice(0, 120)} · pendientes ${i.quedan}`);
      },
    });
    const pendientes = bandeja.pendientes();
    if (pendientes) registrar(`  Bandeja: ${pendientes} operación(es) pendientes de una ejecución anterior`);
    salida = (ops: Operacion[]) => {
      for (const o of ops) bandeja.encolar(o);
    };
    const dejar = escucharNegocio(db, estado, (ops) => salida(ops), (l) => registrar(l));
    alArrancar = async (b) => {
      const n = await restaurarMisiones(db, b.motor);
      registrar(`  Misiones activas restauradas: ${n}`);
    };
    cerrar = () => {
      dejar();
      bandeja.cerrar();
    };
  }

  const borde = new Borde(estado, (ops) => salida(ops), { registrar: (l) => registrar(l) });
  if (alArrancar) await alArrancar(borde).catch((e) => registrar(`  ! No se pudieron restaurar misiones: ${String(e).slice(0, 160)}`));

  const mqtt = await conectar("borde");
  await mqtt.subscribeAsync([...SUSCRIPCIONES, "zigbee2mqtt/#"], { qos: 1 });
  registrar(`  MQTT conectado; escuchando ${SUSCRIPCIONES.join(", ")} y zigbee2mqtt/#`);
  mqtt.on("message", (topico, m) => {
    try {
      borde.mensaje(topico, m);
    } catch (e) {
      registrar(`  ! Error con ${topico}: ${e instanceof Error ? e.message : String(e)}`);
    }
  });
  mqtt.on("offline", () => registrar("  ! MQTT sin conexión: reintentando…"));
  mqtt.on("reconnect", () => registrar("  MQTT reconectando…"));

  const reloj = setInterval(() => borde.revisar(), 1000);
  registrar(color.verde(`Listo. Registro: ${RUTA_LOG}. Ctrl+C para salir.`));

  const salir = async () => {
    clearInterval(reloj);
    await mqtt.endAsync().catch(() => {});
    cerrar();
    registrar("Borde detenido.");
    process.exit(0);
  };
  process.on("SIGINT", () => void salir());
  process.on("SIGTERM", () => void salir());
}

main().catch((e) => {
  registrar(color.rojo(`Error: ${e instanceof Error ? e.message : String(e)}`));
  process.exit(1);
});
