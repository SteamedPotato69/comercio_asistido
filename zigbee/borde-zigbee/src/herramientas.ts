// Herramientas de la red Zigbee vía la API MQTT de Zigbee2MQTT (bridge/request/...).
// Evitan escribir JSON a mano en PowerShell.
//
//   npm run emparejar [-- 180]                      abre la red N s (por defecto 120) y muestra quién entra
//   npm run renombrar -- <desde> <código>           ej.: npm run renombrar -- 0x00124b0029d1a2b3 A-E01
//   npm run renombrar -- --ultimo <código>          renombra el último equipo que se unió
//   npm run opcion -- <código> clave=valor ...      opciones del equipo en Z2M (ej.: T-E06 vibration_timeout=20)
//   npm run set -- <código> clave=valor ...         ajustes que van al equipo (ej.: T-E06 sensitivity=medium)
//   npm run dispositivos                            lista lo que hay en la red y lo compara con el catálogo
import { randomUUID } from "node:crypto";
import type { MqttClient } from "mqtt";
import { cargarCatalogo } from "./catalogo.js";
import { color, conectar, hora, paresClaveValor } from "./conexion.js";

const catalogo = cargarCatalogo();
const base = catalogo.baseTopic;
const [comando, ...resto] = process.argv.slice(2);

/** Envía bridge/request/<tema> y espera bridge/response/<tema> con el mismo transaction. */
async function pedir(c: MqttClient, tema: string, datos: Record<string, unknown>, esperaMs = 10000): Promise<any> {
  const transaction = randomUUID().slice(0, 8);
  const respuesta = `${base}/bridge/response/${tema}`;
  await c.subscribeAsync(respuesta, { qos: 1 });
  const promesa = new Promise<any>((resolve, reject) => {
    const t = setTimeout(() => {
      c.removeListener("message", oir);
      reject(new Error(`Zigbee2MQTT no respondió a ${tema} en ${esperaMs / 1000} s. ¿Está corriendo? (iniciar_z2m.ps1)`));
    }, esperaMs);
    const oir = (topico: string, m: Buffer) => {
      if (topico !== respuesta) return;
      let r: any;
      try {
        r = JSON.parse(m.toString());
      } catch {
        return;
      }
      if (r.transaction !== undefined && r.transaction !== transaction) return;
      clearTimeout(t);
      c.removeListener("message", oir);
      resolve(r);
    };
    c.on("message", oir);
  });
  await c.publishAsync(`${base}/bridge/request/${tema}`, JSON.stringify({ ...datos, transaction }), { qos: 1 });
  const r = await promesa;
  if (r.status !== "ok") throw new Error(`Zigbee2MQTT respondió error en ${tema}: ${r.error ?? JSON.stringify(r)}`);
  return r;
}

async function emparejar(c: MqttClient) {
  const segundos = Number(resto[0] ?? 120);
  if (!Number.isInteger(segundos) || segundos < 1 || segundos > 254) throw new Error("Los segundos van de 1 a 254");
  await c.subscribeAsync(`${base}/bridge/event`, { qos: 1 });
  c.on("message", (topico, m) => {
    if (topico !== `${base}/bridge/event`) return;
    const e = JSON.parse(m.toString());
    const d = e.data ?? {};
    if (e.type === "device_joined") console.log(`${hora()} ${color.cian("se unió")} ${d.ieee_address}`);
    if (e.type === "device_interview" && d.status === "successful") {
      const def = d.definition ?? {};
      console.log(`${hora()} ${color.verde("entrevista OK")} ${d.friendly_name}: ${def.vendor} ${def.model} — ${def.description}`);
      const sugerido = catalogo.sugerir(`${def.vendor ?? ""} ${def.model ?? ""}`);
      if (sugerido) console.log(color.amarillo(`   → es ${sugerido.nombre}: npm run renombrar -- ${d.friendly_name} ${sugerido.codigo}`));
      else console.log(color.amarillo(`   → npm run renombrar -- ${d.friendly_name} <código>   (códigos: ${catalogo.equipos().map((x) => x.codigo).join(", ")})`));
    }
    if (e.type === "device_interview" && d.status === "failed") console.log(color.rojo(`${hora()} entrevista FALLIDA ${d.friendly_name}: acércalo al dongle y repite`));
  });
  await pedir(c, "permit_join", { time: segundos });
  console.log(color.verde(`Red abierta ${segundos} s. Pon el equipo en modo emparejamiento ahora (ver LEEME, paso 6).`));
  await new Promise((r) => setTimeout(r, segundos * 1000));
  await pedir(c, "permit_join", { time: 0 });
  console.log("Red cerrada.");
}

async function renombrar(c: MqttClient) {
  let datos: Record<string, unknown>;
  let hacia: string | undefined;
  if (resto[0] === "--ultimo") {
    hacia = resto[1];
    datos = { last: true, to: hacia };
  } else {
    hacia = resto[1];
    datos = { from: resto[0], to: hacia };
  }
  if (!hacia) throw new Error("Uso: npm run renombrar -- <desde> <código>   o   npm run renombrar -- --ultimo <código>");
  if (!catalogo.porCodigo(hacia)) console.log(color.amarillo(`Ojo: «${hacia}» no está en dispositivos.json; el traductor lo ignorará.`));
  const r = await pedir(c, "device/rename", datos);
  console.log(color.verde(`Renombrado: ${r.data?.from} → ${r.data?.to}`));
}

async function opcion(c: MqttClient) {
  const [id, ...pares] = resto;
  if (!id || pares.length === 0) throw new Error("Uso: npm run opcion -- <código> clave=valor ...");
  const r = await pedir(c, "device/options", { id, options: paresClaveValor(pares) });
  console.log(color.verde(`Opciones de ${id}: ${JSON.stringify(r.data?.to)}`) + (r.data?.restart_required ? color.amarillo(" (requiere reiniciar Z2M)") : ""));
}

async function set(c: MqttClient) {
  const [id, ...pares] = resto;
  if (!id || pares.length === 0) throw new Error("Uso: npm run set -- <código> clave=valor ...");
  const datos = paresClaveValor(pares);
  await c.publishAsync(`${base}/${id}/set`, JSON.stringify(datos), { qos: 1 });
  console.log(color.verde(`Enviado a ${id}: ${JSON.stringify(datos)}`));
  console.log(color.gris("Los equipos con pila solo lo reciben al despertar: pulsa el botón o mueve el sensor."));
}

async function dispositivos(c: MqttClient) {
  const lista = await new Promise<any[]>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("No llegó bridge/devices. ¿Está corriendo Zigbee2MQTT?")), 5000);
    c.on("message", (topico, m) => {
      if (topico !== `${base}/bridge/devices`) return;
      clearTimeout(t);
      resolve(JSON.parse(m.toString()));
    });
    void c.subscribeAsync(`${base}/bridge/devices`);
  });
  const enRed = new Set<string>();
  console.log(color.negrita("En la red:"));
  for (const d of lista) {
    enRed.add(d.friendly_name);
    const enCatalogo = d.type === "Coordinator" || catalogo.porCodigo(d.friendly_name);
    const marca = enCatalogo ? color.verde("✓") : color.amarillo("?");
    console.log(`  ${marca} ${String(d.friendly_name).padEnd(22)} ${String(d.type).padEnd(11)} ${d.definition?.vendor ?? ""} ${d.definition?.model ?? ""} ${d.interview_completed === false ? color.rojo("(entrevista incompleta)") : ""}`);
  }
  const faltan = catalogo.equipos().filter((d) => !enRed.has(d.codigo));
  if (faltan.length) console.log(color.amarillo(`\nFaltan por emparejar o renombrar: ${faltan.map((d) => `${d.codigo} (${d.nombre})`).join(", ")}`));
  else console.log(color.verde("\nTodos los equipos del catálogo están en la red."));
}

const comandos: Record<string, (c: MqttClient) => Promise<void>> = { emparejar, renombrar, opcion, set, dispositivos };

async function main() {
  const fn = comando ? comandos[comando] : undefined;
  if (!fn) {
    console.log(`Comandos: ${Object.keys(comandos).join(", ")}`);
    process.exit(1);
  }
  const c = await conectar(`herramientas-${comando}`);
  try {
    await fn(c);
  } finally {
    await c.endAsync();
  }
}

main().catch((e) => {
  console.error(color.rojo(e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
