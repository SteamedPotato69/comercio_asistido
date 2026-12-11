// Simulador Zigbee: publica EXACTAMENTE los tópicos y formatos nativos de Zigbee2MQTT
// (§6.4 del diseño: «el simulador publica exactamente estos tópicos»), para probar el
// borde y la app sin hardware, o para dar ritmo en la demo si un equipo falla.
//
//   npm run simulador               modo interactivo (teclas)
//   npm run simulador -- --guion    secuencia fija y sale (pruebas y ensayos)
//   npm run simulador -- --forzar   aunque Zigbee2MQTT real esté en línea
//
// Teclas: 1 botón single · 2 double · 3 long · v vibración · m movimiento · p puerta
//         r router en línea/caído · b batería baja (movimiento) · q salir
import { emitKeypressEvents } from "node:readline";
import type { MqttClient } from "mqtt";
import { cargarCatalogo, type Rol } from "./catalogo.js";
import { color, conectar, hora } from "./conexion.js";

const args = new Set(process.argv.slice(2));
const catalogo = cargarCatalogo();
const base = catalogo.baseTopic;
const codigoDe = (rol: Rol) => {
  const d = catalogo.equipos().find((x) => x.rol === rol);
  if (!d) throw new Error(`El catálogo no tiene un equipo con rol «${rol}»`);
  return d.codigo;
};
const BOTON = codigoDe("boton");
const VIBRACION = codigoDe("vibracion");
const MOVIMIENTO = codigoDe("movimiento");
const PUERTA = codigoDe("puerta");
const ROUTER = codigoDe("router");

// Estado simulado (lo que Zigbee2MQTT tendría en su caché)
const estado = {
  ocupado: false,
  contacto: true, // cerrada
  routerEnLinea: true,
  bateriaMov: 90,
};
const lqi = () => 60 + Math.floor(Math.random() * 120);
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function publicar(c: MqttClient, codigo: string, datos: Record<string, unknown>) {
  const texto = JSON.stringify({ linkquality: lqi(), ...datos });
  await c.publishAsync(`${base}/${codigo}`, texto, { qos: 1 });
  console.log(`${color.gris(hora())} → ${base}/${codigo} ${texto}`);
}

async function disponibilidad(c: MqttClient, codigo: string, enLinea: boolean) {
  const texto = JSON.stringify({ state: enLinea ? "online" : "offline" });
  await c.publishAsync(`${base}/${codigo}/availability`, texto, { qos: 1, retain: true });
  console.log(`${color.gris(hora())} → ${base}/${codigo}/availability ${texto}`);
}

const acciones: Record<string, (c: MqttClient) => Promise<void>> = {
  "1": (c) => publicar(c, BOTON, { action: "single", battery: 100, voltage: 3100 }),
  "2": (c) => publicar(c, BOTON, { action: "double", battery: 100, voltage: 3100 }),
  "3": (c) => publicar(c, BOTON, { action: "long", battery: 100, voltage: 3100 }),
  v: async (c) => {
    await publicar(c, VIBRACION, { vibration: true, sensitivity: "medium", battery: 95, voltage: 3000 });
    // vibration_timeout real: 90 s por defecto; aquí 5 s para no esperar en la demo
    setTimeout(() => void publicar(c, VIBRACION, { vibration: false, sensitivity: "medium", battery: 95, voltage: 3000 }), 5000);
  },
  m: async (c) => {
    estado.ocupado = !estado.ocupado;
    await publicar(c, MOVIMIENTO, { occupancy: estado.ocupado, battery: estado.bateriaMov, battery_low: estado.bateriaMov <= 20 });
  },
  p: async (c) => {
    estado.contacto = !estado.contacto;
    await publicar(c, PUERTA, { contact: estado.contacto, tamper: false, battery: 88, battery_low: false });
  },
  r: async (c) => {
    estado.routerEnLinea = !estado.routerEnLinea;
    await disponibilidad(c, ROUTER, estado.routerEnLinea);
  },
  b: async (c) => {
    estado.bateriaMov = estado.bateriaMov > 20 ? 15 : 90;
    await publicar(c, MOVIMIENTO, { occupancy: estado.ocupado, battery: estado.bateriaMov, battery_low: estado.bateriaMov <= 20 });
  },
};

/** ¿Hay un Zigbee2MQTT real en línea? Lee el retenido de bridge/state. */
async function puenteRealEnLinea(c: MqttClient): Promise<boolean> {
  return new Promise((resolve) => {
    const t = setTimeout(() => {
      c.removeListener("message", oir);
      resolve(false);
    }, 1500);
    const oir = (topico: string, m: Buffer) => {
      if (topico !== `${base}/bridge/state`) return;
      clearTimeout(t);
      c.removeListener("message", oir);
      const s = m.toString();
      resolve(s.includes('"online"') || s === "online");
    };
    c.on("message", oir);
    void c.subscribeAsync(`${base}/bridge/state`);
  });
}

async function limpiarRetenidos(c: MqttClient) {
  // Borra la disponibilidad simulada para no confundir al Zigbee2MQTT real después.
  for (const d of catalogo.equipos()) await c.publishAsync(`${base}/${d.codigo}/availability`, "", { qos: 1, retain: true });
}

async function guion(c: MqttClient) {
  const pasos: [string, string][] = [
    ["m", "alguien entra a la zona de góndolas"],
    ["p", "se abre la puerta"],
    ["1", "un cliente pide asistencia"],
    ["v", "golpe en la vitrina"],
    ["2", "el empleado llega y confirma (doble pulsación)"],
    ["p", "se cierra la puerta"],
    ["m", "la zona queda libre"],
    ["r", "el router se cae"],
    ["r", "el router vuelve"],
    ["b", "batería baja en el sensor de movimiento"],
  ];
  for (const [tecla, que] of pasos) {
    console.log(color.cian(`· ${que}`));
    await acciones[tecla]!(c);
    await esperar(300);
  }
}

async function main() {
  const c = await conectar("simulador-zigbee");
  if (!args.has("--forzar") && (await puenteRealEnLinea(c))) {
    console.error(color.rojo("Zigbee2MQTT real está en línea: el simulador mezclaría datos falsos con los reales."));
    console.error(color.rojo("Detén Zigbee2MQTT o usa --forzar (por ejemplo, en la demo si un equipo falla)."));
    await c.endAsync();
    process.exit(2);
  }
  for (const d of catalogo.equipos()) await disponibilidad(c, d.codigo, true);

  if (args.has("--guion")) {
    await guion(c);
    await esperar(5500); // deja pasar el vibration:false
    await limpiarRetenidos(c);
    await c.endAsync();
    return;
  }

  console.log(color.negrita("\nSimulador Zigbee — teclas:"));
  console.log(`  1 botón single · 2 double · 3 long · v vibración · m movimiento · p puerta`);
  console.log(`  r router en línea/caído · b batería baja · q salir\n`);
  emitKeypressEvents(process.stdin);
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.on("keypress", async (_s, tecla: { name?: string; sequence?: string; ctrl?: boolean }) => {
    const k = (tecla.sequence ?? tecla.name ?? "").toLowerCase();
    if (k === "q" || (tecla.ctrl && tecla.name === "c")) {
      await limpiarRetenidos(c);
      await c.endAsync();
      process.exit(0);
    }
    const accion = acciones[k];
    if (accion) await accion(c);
  });
}

main().catch((e) => {
  console.error(color.rojo(e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
