// Simulador de los nodos Wi-Fi, BLE y LoRa (G9): publica EXACTAMENTE el contrato de contrato.ts,
// como lo harían los ESP32 del estante y de la caja, el gateway BLE y el LT-22222-L.
// Todo mensaje lleva "sim": true, así el tablero rotula lo simulado. (Zigbee: npm run simulador en zigbee/borde-zigbee.)
//
//   npm run simulador               teclas (abajo)
//   npm run simulador -- --auto     además, una acción al azar cada 20–40 s (ritmo para la demo)
//   npm run simulador -- --guion    secuencia fija y sale (pruebas y ensayo)
//
// Teclas: a sacar un frasco del estante · s reponer uno · l llenar el estante
//         1 2 3 pasar P1, P2 o P3 por la caja · t tarjeta de personal · x etiqueta desconocida
//         c baliza cerca/lejos · e entrada a la plaza · f nevera caliente/fría
//         k estante caído/vuelve · q salir
import { emitKeypressEvents } from "node:readline";
import type { MqttClient } from "mqtt";
import { color, conectar, hora } from "../../zigbee/borde-zigbee/src/conexion.js";
import { ESTANTES_SEMILLA, PRODUCTOS_SEMILLA } from "../../firebase/semilla/datos.js";
import { topicos } from "./contrato.js";

const args = new Set(process.argv.slice(2));
const TIENDA = "barrio";
const ESTANTE = ESTANTES_SEMILLA["EST-1"]!;
const PRODUCTO_ESTANTE = PRODUCTOS_SEMILLA[ESTANTE.productoId]!;
const CAJA = "T-E04";
const GATEWAY_BLE = { tienda: "almacen", id: "A-E02" };
const LORA = { tienda: "plaza", id: "M-E01" };

const estado = {
  unidades: ESTANTE.capacidad_und,
  estanteVivo: true,
  balizaCerca: false,
  entradas: 0,
  neveraC: 4.0,
};

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ruido = (amplitud: number) => (Math.random() * 2 - 1) * amplitud;

async function publicar(c: MqttClient, topico: string, datos: Record<string, unknown>, mostrar = true) {
  const texto = JSON.stringify({ ...datos, sim: true });
  await c.publishAsync(topico, texto, { qos: 1 });
  if (mostrar) console.log(`${color.gris(hora())} → ${topico} ${texto}`);
}

const pesoActual = () => ESTANTE.tara_g + estado.unidades * PRODUCTO_ESTANTE.pesoUnitario_g + ruido(2);

const acciones: Record<string, [string, (c: MqttClient) => Promise<void>]> = {
  a: ["sacar un producto del estante", async () => void (estado.unidades = Math.max(0, estado.unidades - 1))],
  s: ["reponer un producto", async () => void (estado.unidades = Math.min(ESTANTE.capacidad_und, estado.unidades + 1))],
  l: ["llenar el estante", async () => void (estado.unidades = ESTANTE.capacidad_und)],
  "1": ["pasar P1 por la caja", (c) => publicar(c, topicos.nfc(TIENDA, CAJA), { uid: "SIM-P1" })],
  "2": ["pasar P2 por la caja", (c) => publicar(c, topicos.nfc(TIENDA, CAJA), { uid: "SIM-P2" })],
  "3": ["pasar P3 por la caja", (c) => publicar(c, topicos.nfc(TIENDA, CAJA), { uid: "SIM-P3" })],
  t: ["tarjeta de personal en la caja", (c) => publicar(c, topicos.nfc(TIENDA, CAJA), { uid: "SIM-PERSONAL" })],
  x: ["etiqueta desconocida", (c) => publicar(c, topicos.nfc(TIENDA, CAJA), { uid: `SIM-${Math.floor(Math.random() * 1e6)}` })],
  c: ["la baliza del empleado se acerca / se aleja", async () => void (estado.balizaCerca = !estado.balizaCerca)],
  e: [
    "entra alguien a la plaza",
    async (c) => {
      estado.entradas++;
      await publicar(c, topicos.lectura(LORA.tienda, LORA.id), { temperatura_c: estado.neveraC, entradas: estado.entradas });
    },
  ],
  f: [
    "la nevera se calienta / se enfría",
    async (c) => {
      estado.neveraC = estado.neveraC < 8 ? 10.5 : 4.0;
      await publicar(c, topicos.lectura(LORA.tienda, LORA.id), { temperatura_c: estado.neveraC, entradas: estado.entradas });
    },
  ],
  k: ["el estante se cae / vuelve (deja de publicar)", async () => void (estado.estanteVivo = !estado.estanteVivo)],
};

/** Publicaciones periódicas, como el hardware real. */
function latidos(c: MqttClient): () => void {
  const peso = setInterval(() => {
    if (estado.estanteVivo) void publicar(c, topicos.peso(TIENDA, ESTANTE.dispositivoId), { g: Math.round(pesoActual() * 10) / 10 }, false);
  }, 500);
  const ble = setInterval(() => {
    const rssi = Math.round((estado.balizaCerca ? -58 : -84) + ruido(3));
    void publicar(c, topicos.baliza(GATEWAY_BLE.tienda, GATEWAY_BLE.id), { id: "G-E01", rssi }, false);
  }, 1000);
  const lora = setInterval(() => {
    void publicar(c, topicos.lectura(LORA.tienda, LORA.id), { temperatura_c: Math.round((estado.neveraC + ruido(0.2)) * 10) / 10, entradas: estado.entradas }, false);
  }, 15_000);
  return () => {
    clearInterval(peso);
    clearInterval(ble);
    clearInterval(lora);
  };
}

async function anunciar(c: MqttClient, enLinea: boolean) {
  // Lo que en el hardware haría el LWT: estado retenido de los equipos que no publican seguido.
  for (const [t, d] of [[TIENDA, CAJA], [LORA.tienda, LORA.id]] as const) {
    await c.publishAsync(topicos.estado(t, d), enLinea ? "en_linea" : "caido", { qos: 1, retain: true });
  }
}

async function guion(c: MqttClient) {
  const pasos: Array<[string, number]> = [
    ["2", 300], // P2 por la caja
    ["1", 300], // P1
    ["a", 2600], // sacar del estante (5 → 4)
    ["a", 2600], // 4 → 3
    ["a", 2600], // 3 → 2
    ["a", 2600], // 2 → 1: bajo el umbral (2) → misión de reposición
    ["s", 2600], // 1 → 2: repuesto → misión cumplida
    ["c", 4000], // baliza cerca
    ["c", 4000], // baliza lejos
    ["e", 300], // entrada a la plaza (línea base)
    ["e", 300], // otra entrada
    ["f", 300], // nevera caliente
    ["t", 300], // tarjeta de personal
  ];
  for (const [tecla, pausa] of pasos) {
    const [que, hacer] = acciones[tecla]!;
    console.log(color.cian(`· ${que}`));
    await hacer(c);
    await esperar(pausa);
  }
}

async function main() {
  const c = await conectar("simulador-borde");
  await anunciar(c, true);
  const parar = latidos(c);

  if (args.has("--guion")) {
    await esperar(2000); // el estante publica unos segundos antes del guion
    await guion(c);
    await esperar(1000);
    parar();
    await anunciar(c, false);
    await c.endAsync();
    return;
  }

  if (args.has("--auto")) {
    const azar = ["a", "s", "2", "1", "3", "c", "e"];
    const ciclo = () => {
      const tecla = azar[Math.floor(Math.random() * azar.length)]!;
      const [que, hacer] = acciones[tecla]!;
      console.log(color.cian(`· [auto] ${que}`));
      void hacer(c);
      setTimeout(ciclo, 20_000 + Math.random() * 20_000);
    };
    setTimeout(ciclo, 5000);
  }

  console.log(color.negrita("\nSimulador del borde (estante, caja NFC, baliza BLE, LoRa) — teclas:"));
  for (const [k, [que]] of Object.entries(acciones)) console.log(`  ${k}  ${que}`);
  console.log(`  q  salir\n`);
  emitKeypressEvents(process.stdin);
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  process.stdin.on("keypress", async (_s, tecla: { name?: string; sequence?: string; ctrl?: boolean }) => {
    const k = (tecla.sequence ?? tecla.name ?? "").toLowerCase();
    if (k === "q" || (tecla.ctrl && tecla.name === "c")) {
      parar();
      await anunciar(c, false);
      await c.endAsync();
      process.exit(0);
    }
    const a = acciones[k];
    if (a) {
      await a[1](c);
      console.log(color.cian(`· ${a[0]}${k === "a" || k === "s" || k === "l" ? ` (quedan ${estado.unidades})` : ""}`));
    }
  });
}

main().catch((e) => {
  console.error(color.rojo(e instanceof Error ? e.message : String(e)));
  process.exit(1);
});
