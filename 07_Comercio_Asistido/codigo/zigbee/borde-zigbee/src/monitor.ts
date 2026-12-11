// Monitor Zigbee: escucha zigbee2mqtt/#, traduce con el mismo traductor del borde
// y muestra los eventos de negocio en vivo. Guarda todo en logs\monitor_<fecha>.jsonl
// para que Claude pueda leer las pruebas.
//
//   npm run monitor                 eventos y avisos
//   npm run monitor -- --lecturas   además, calidad de enlace y batería
//   npm run monitor -- --crudo      además, cada mensaje tal como llega
import { appendFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cargarCatalogo } from "./catalogo.js";
import { color, conectar, hora, leerConfig } from "./conexion.js";
import { TraductorZigbee, type EventoNegocio } from "./traductor.js";

const args = new Set(process.argv.slice(2));
const verLecturas = args.has("--lecturas");
const verCrudo = args.has("--crudo");

const catalogo = cargarCatalogo();
const traductor = new TraductorZigbee(catalogo);
const base = catalogo.baseTopic;

const carpetaLogs = fileURLToPath(new URL("../../logs/", import.meta.url));
mkdirSync(carpetaLogs, { recursive: true });
const fecha = new Date().toISOString().slice(0, 10);
const archivoLog = `${carpetaLogs}monitor_${fecha}.jsonl`;
const registrar = (obj: Record<string, unknown>) => appendFileSync(archivoLog, JSON.stringify(obj) + "\n");

const conteo = new Map<string, number>();
const nombreDe = (codigo: string) => catalogo.porCodigo(codigo)?.nombre ?? codigo;

function mostrarEvento(e: EventoNegocio) {
  conteo.set(e.tipo, (conteo.get(e.tipo) ?? 0) + 1);
  const alarma = e.tipo.startsWith("alerta") || e.tipo === "dispositivo.caido" || e.tipo === "dispositivo.bateria_baja";
  const pintar = alarma ? color.rojo : color.verde;
  const extra = Object.keys(e.payload).length ? " " + color.gris(JSON.stringify(e.payload)) : "";
  console.log(`${color.gris(hora(e.ts))} ${pintar(color.negrita(e.tipo.padEnd(26)))} ${e.dispositivoId} · ${nombreDe(e.dispositivoId)} [${e.tiendaId}]${extra}`);
  registrar({ clase: "evento", ...e });
}

function mostrarPuente(subtopico: string, texto: string, ts: number) {
  let datos: any;
  try {
    datos = JSON.parse(texto);
  } catch {
    return;
  }
  if (subtopico === "bridge/event") {
    const d = datos?.data ?? {};
    const quien = d.friendly_name ?? d.ieee_address ?? "?";
    if (datos.type === "device_joined") console.log(`${color.gris(hora(ts))} ${color.cian("se unió")} ${quien} (${d.ieee_address})`);
    else if (datos.type === "device_interview") {
      if (d.status === "successful") {
        const def = d.definition ?? {};
        const sugerido = catalogo.sugerir(`${def.vendor ?? ""} ${def.model ?? ""}`)?.codigo;
        console.log(`${color.gris(hora(ts))} ${color.cian("entrevista OK")} ${quien}: ${def.vendor ?? "?"} ${def.model ?? "?"} — ${def.description ?? ""}`);
        if (!catalogo.porCodigo(quien)) {
          console.log(color.amarillo(`   → renómbralo con su código: npm run renombrar -- ${quien} ${sugerido ?? "<código>"}`));
        }
      } else if (d.status === "failed") {
        console.log(color.rojo(`${hora(ts)} entrevista FALLIDA de ${quien}: acércalo al dongle, quítale la pila 10 s y vuelve a emparejar`));
      } else {
        console.log(`${color.gris(hora(ts))} entrevista ${d.status} ${quien}`);
      }
    } else if (datos.type === "device_leave") console.log(color.amarillo(`${hora(ts)} salió de la red: ${quien}`));
    registrar({ clase: "puente", ts, subtopico, datos });
  } else if (subtopico.startsWith("bridge/response/")) {
    const ok = datos?.status === "ok";
    console.log(`${color.gris(hora(ts))} ${ok ? color.verde("respuesta ok") : color.rojo("respuesta con error")} ${subtopico.slice(16)} ${ok ? "" : datos?.error ?? ""}`);
    registrar({ clase: "puente", ts, subtopico, datos });
  }
}

async function main() {
  const cfg = leerConfig();
  console.log(color.negrita("Monitor Zigbee — comercio asistido"));
  console.log(color.gris(`broker ${cfg.url} · usuario ${cfg.usuario ?? "(anónimo)"} · credenciales de ${cfg.origen}`));
  console.log(color.gris(`registro en ${archivoLog}`));
  const cliente = await conectar("monitor-zigbee");
  await cliente.subscribeAsync(`${base}/#`, { qos: 1 });
  console.log(color.verde(`escuchando ${base}/# — Ctrl+C para salir\n`));

  cliente.on("message", (topico, mensaje) => {
    const ts = Date.now();
    const texto = mensaje.toString("utf8");
    if (verCrudo) console.log(color.gris(`  ${hora(ts)} ${topico} ${texto.slice(0, 200)}`));
    registrar({ clase: "crudo", ts, topico, texto });

    const sub = topico.slice(base.length + 1);
    if (sub.startsWith("bridge/") && sub !== "bridge/state") {
      mostrarPuente(sub, texto, ts);
      return;
    }
    const r = traductor.procesar(topico, mensaje, ts);
    for (const e of r.eventos) mostrarEvento(e);
    if (r.aviso) {
      console.log(color.amarillo(`${hora(ts)} aviso: ${r.aviso}`));
      registrar({ clase: "aviso", ts, topico, aviso: r.aviso });
    }
    if (r.lectura) {
      registrar({ clase: "lectura", ...r.lectura });
      if (verLecturas) {
        const { dispositivoId, linkquality, battery, voltage } = r.lectura;
        console.log(color.gris(`${hora(ts)} lectura ${dispositivoId}: LQI ${linkquality ?? "–"} · batería ${battery ?? "–"} % · ${voltage ?? "–"} mV`));
      }
    }
  });
  cliente.on("reconnect", () => console.log(color.amarillo("reconectando con el broker…")));
  cliente.on("error", (e) => console.log(color.rojo(`error MQTT: ${e.message}`)));

  process.on("SIGINT", async () => {
    console.log("\n" + color.negrita("Resumen de eventos:"));
    if (conteo.size === 0) console.log("  (ninguno)");
    for (const [tipo, n] of [...conteo].sort()) console.log(`  ${tipo.padEnd(26)} ${n}`);
    await cliente.endAsync();
    process.exit(0);
  });
}

main().catch((e) => {
  console.error(color.rojo(e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
