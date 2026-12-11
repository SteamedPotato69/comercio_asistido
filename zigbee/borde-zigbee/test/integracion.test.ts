// Prueba de punta a punta sin hardware: broker MQTT en memoria (aedes) con usuario y clave,
// el simulador real (--guion) como proceso aparte y el traductor escuchando como lo hará el borde.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server, type AddressInfo } from "node:net";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { Aedes } from "aedes";
import { cargarCatalogo } from "../src/catalogo.js";
import { TraductorZigbee, type EventoNegocio } from "../src/traductor.js";

const USUARIO = "borde";
const CLAVE = "clave-de-prueba";
let broker: Aedes;
let servidor: Server;
let url = "";

before(async () => {
  broker = await Aedes.createBroker({
    authenticate: (_cliente, usuario, clave, hecho) => {
      const ok = usuario === USUARIO && clave?.toString() === CLAVE;
      if (ok) return hecho(null, true);
      const error = Object.assign(new Error("No autorizado"), { returnCode: 5 });
      hecho(error as never, false);
    },
  });
  servidor = createServer(broker.handle);
  await new Promise<void>((r) => servidor.listen(0, "127.0.0.1", r));
  url = `mqtt://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((r) => broker.close(() => r()));
  await new Promise<void>((r) => servidor.close(() => r()));
});

test("una clave equivocada da un mensaje que dice qué revisar (NFR7)", async () => {
  process.env.MQTT_URL = url;
  process.env.MQTT_USUARIO = USUARIO;
  process.env.MQTT_CLAVE = "otra";
  const { conectar } = await import("../src/conexion.js");
  await assert.rejects(conectar("prueba-mala"), /rechazó el usuario «borde»/);
});

test("simulador --guion → traductor: la secuencia de eventos de negocio es la esperada", async () => {
  process.env.MQTT_URL = url;
  process.env.MQTT_USUARIO = USUARIO;
  process.env.MQTT_CLAVE = CLAVE;
  const { conectar } = await import("../src/conexion.js");
  const catalogo = cargarCatalogo();
  const traductor = new TraductorZigbee(catalogo);
  const eventos: EventoNegocio[] = [];
  const oyente = await conectar("prueba-oyente");
  await oyente.subscribeAsync("zigbee2mqtt/#", { qos: 1 });
  oyente.on("message", (t, m) => eventos.push(...traductor.procesar(t, m).eventos));

  const raiz = fileURLToPath(new URL("..", import.meta.url));
  const hijo = spawn(process.execPath, ["--import", "tsx", "src/simulador.ts", "--guion"], {
    cwd: raiz,
    env: { ...process.env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let errores = "";
  hijo.stderr.on("data", (d) => (errores += d));
  const codigo = await new Promise<number | null>((r) => hijo.on("close", r));
  await new Promise((r) => setTimeout(r, 300));
  await oyente.endAsync();
  assert.equal(codigo, 0, `el simulador terminó con error: ${errores}`);

  const enLineaIniciales = eventos.slice(0, 5);
  assert.ok(enLineaIniciales.every((e) => e.tipo === "dispositivo.en_linea"), "primero, los cinco equipos en línea");
  assert.deepEqual(
    eventos.slice(5).map((e) => `${e.dispositivoId} ${e.tipo}`),
    [
      "A-E05 zona.ocupada",
      "A-E06 puerta.abierta",
      "A-E01 asistencia.solicitada",
      "T-E06 alerta.manipulacion",
      "A-E01 asistencia.atendida",
      "A-E06 puerta.cerrada",
      "A-E05 zona.libre",
      "A-E07 dispositivo.caido",
      "A-E07 dispositivo.en_linea",
      "A-E05 dispositivo.bateria_baja",
    ],
  );
  assert.ok(eventos.every((e) => e.fuente === "zigbee" && e.eventoId.startsWith(e.dispositivoId)));
});
