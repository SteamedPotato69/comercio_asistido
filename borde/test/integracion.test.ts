// De punta a punta sin hardware ni Firebase: broker MQTT en memoria (aedes), los DOS simuladores
// reales como procesos aparte (Zigbee y el del borde) y el núcleo del borde escuchando como en vivo.
// Se revisan las operaciones que irían a la bandeja → Firestore.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server, type AddressInfo } from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Aedes } from "aedes";
import type { MqttClient } from "mqtt";
import type { Operacion } from "../../firebase/borde/bandeja.js";
import type { Evento } from "../../firebase/modelo/tipos.js";
import { SUSCRIPCIONES, topicos } from "../src/contrato.js";
import { estadoDesdeSemilla } from "../src/estado.js";
import { Borde } from "../src/nucleo.js";

let broker: Aedes;
let servidor: Server;
let oyente: MqttClient;
const ops: Operacion[] = [];
const eventos: Evento[] = [];
let borde: Borde;

before(async () => {
  broker = await Aedes.createBroker();
  servidor = createServer(broker.handle);
  await new Promise<void>((r) => servidor.listen(0, "127.0.0.1", r));
  process.env.MQTT_URL = `mqtt://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  process.env.MQTT_USUARIO = "";
  process.env.MQTT_CLAVE = "";

  const estado = estadoDesdeSemilla();
  estado.cargarArchivoNfc(new URL("../nfc.json", import.meta.url));
  estado.ventas.set("barrio|T-E04", { ventaId: "v-prueba", equipoId: "naranja", actorUid: "u-naranja", abiertaMs: 0 });
  estado.modo = "demo";
  borde = new Borde(estado, (o) => {
    ops.push(...o);
    for (const x of o) if (x.op === "evento") eventos.push((x.datos as [Evento])[0]);
  });
  const { conectar } = await import("../../zigbee/borde-zigbee/src/conexion.js");
  oyente = await conectar("prueba-borde");
  await oyente.subscribeAsync([...SUSCRIPCIONES, "zigbee2mqtt/#"], { qos: 1 });
  oyente.on("message", (t, m) => borde.mensaje(t, m));
});

after(async () => {
  await oyente.endAsync();
  await new Promise<void>((r) => broker.close(() => r()));
  await new Promise<void>((r) => servidor.close(() => r()));
});

async function correr(carpeta: string, guion: string): Promise<void> {
  const cwd = fileURLToPath(new URL(carpeta, import.meta.url));
  const hijo = spawn(process.execPath, ["--import", "tsx", guion, "--guion"], { cwd, env: { ...process.env }, stdio: ["ignore", "pipe", "pipe"] });
  let errores = "";
  hijo.stderr.on("data", (d) => (errores += d));
  const codigo = await new Promise<number | null>((r) => hijo.on("close", r));
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(codigo, 0, `el simulador terminó con error: ${errores}`);
}

const opsDe = (nombre: string) => ops.filter((o) => o.op === nombre);
const tipos = () => eventos.map((e) => `${e.dispositivoId} ${e.tipo}`);

test("simulador Zigbee → misiones de asistencia (creada y cumplida) y de alerta (abierta)", { timeout: 60_000 }, async () => {
  await correr("../../zigbee/borde-zigbee/", "src/simulador.ts");
  const creadas = opsDe("crearMision").map((o) => (o.datos as [{ reglaId: string; ventana_s: number }])[0]);
  assert.deepEqual(creadas.map((c) => c.reglaId).sort(), ["alerta", "asistencia"]);
  assert.ok(creadas.every((c) => c.ventana_s <= 90), "ventanas cortas del modo demo");
  assert.equal(opsDe("cumplirMision").length, 1, "la asistencia se cumplió con la doble pulsación");
  assert.ok(borde.motor.misionesActivas.some((m) => m.tipo === "alerta"), "la alerta de la vitrina sigue abierta");
});

test("simulador del borde → venta NFC, reposición, baliza, LoRa y la tarjeta que atiende la alerta", { timeout: 90_000 }, async () => {
  const antes = eventos.length;
  await correr("../", "src/simulador.ts");
  const nuevos = tipos().slice(antes);

  // Venta: dos líneas a la venta abierta del equipo naranja, 2 puntos cada una
  const lineas = opsDe("lineaNfc").map((o) => (o.datos as [string, string, { productoId: string; precioUnit: number }])[2]);
  assert.deepEqual(lineas.map((l) => `${l.productoId}:${l.precioUnit}`), ["P2:14900", "P1:4500"]);
  const pagos = opsDe("puntosDirectos").map((o) => (o.datos as [{ equipoId: string; puntos: number; motivo: string }])[0]);
  assert.deepEqual(pagos.filter((p) => p.motivo === "venta").map((p) => `${p.equipoId}:${p.puntos}`), ["naranja:2", "naranja:2"]);

  // Estante: 5 → 1 (bajo umbral → misión) → 2 (repuesto → cumplida); unidades en exhibición escritas
  const unidades = opsDe("unidadesExhibidas").map((o) => (o.datos as [string, string, number])[2]);
  assert.deepEqual(unidades, [5, 4, 3, 2, 1, 2], `Eventos: ${nuevos.join(" | ")}`);
  const orden = ["T-E01 estante.bajo_umbral", "T-E01 estante.repuesto", "A-E02 baliza.cerca", "A-E02 baliza.lejos", "M-E01 cadena_frio.temperatura_alta"];
  let i = -1;
  for (const o of orden) {
    const j = nuevos.indexOf(o, i + 1);
    assert.ok(j > i, `falta «${o}» en orden. Eventos: ${nuevos.join(" | ")}`);
    i = j;
  }
  assert.ok(nuevos.includes("M-E01 plaza.entrada"), "entrada a la plaza por LoRa");
  assert.ok(nuevos.includes("T-E06 alerta.atendida"), "la tarjeta de personal atendió la alerta");

  const reglasCumplidas = opsDe("cumplirMision").map((o) => String((o.datos as [string])[0]).split("__")[0]);
  assert.deepEqual(reglasCumplidas, ["asistencia", "reposicion", "alerta"]);
  assert.equal(borde.motor.misionesActivas.length, 0);
  assert.ok(eventos.slice(antes).filter((e) => e.fuente !== "borde").every((e) => e.simulado === true), "todo lo del simulador queda rotulado");
});

test("un estante que deja de publicar se da por caído a los 30 s (NFR6)", () => {
  const estado = estadoDesdeSemilla();
  const salida: Operacion[] = [];
  const b = new Borde(estado, (o) => salida.push(...o), {}, 0);
  b.mensaje(topicos.peso("barrio", "T-E01"), JSON.stringify({ g: 690 }), 1000);
  b.revisar(20_000);
  assert.equal(salida.filter((o) => o.op === "estadoDispositivo").length, 1, "solo el en_linea inicial");
  b.revisar(31_500);
  const estados = salida.filter((o) => o.op === "estadoDispositivo").map((o) => (o.datos as unknown[])[2]);
  assert.deepEqual(estados, ["en_linea", "caido"]);
  b.mensaje(topicos.estado("barrio", "T-E04"), "caido", 32_000);
  assert.equal(salida.filter((o) => o.op === "estadoDispositivo").length, 3, "el LWT de la caja también");
});
