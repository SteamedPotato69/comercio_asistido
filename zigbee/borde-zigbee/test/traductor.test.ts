import { test } from "node:test";
import assert from "node:assert/strict";
import { cargarCatalogo, Catalogo } from "../src/catalogo.js";
import { TraductorZigbee } from "../src/traductor.js";

const catalogo = cargarCatalogo();
const nuevo = () => new TraductorZigbee(catalogo);
const tipos = (r: { eventos: { tipo: string }[] }) => r.eventos.map((e) => e.tipo);
const j = (o: unknown) => JSON.stringify(o);

test("el catálogo real carga y tiene coordinador y cinco equipos", () => {
  assert.equal(catalogo.coordinador()?.codigo, "A-E04");
  assert.deepEqual(catalogo.equipos().map((d) => d.codigo).sort(), ["A-E01", "A-E05", "A-E06", "A-E07", "T-E06"]);
});

test("el catálogo rechaza códigos repetidos, roles desconocidos y la barra «/»", () => {
  const base = { baseTopic: "zigbee2mqtt", dispositivos: [{ codigo: "X", nombre: "c", rol: "coordinador", modelo: "m", tiendaId: "t" }] };
  assert.throws(() => new Catalogo({ ...base, dispositivos: [...base.dispositivos, ...base.dispositivos] } as never), /repetido/);
  assert.throws(() => new Catalogo({ ...base, dispositivos: [{ ...base.dispositivos[0], rol: "lampara" }] } as never), /rol/);
  assert.throws(() => new Catalogo({ ...base, dispositivos: [{ ...base.dispositivos[0], codigo: "A/1" }] } as never), /«\/»/);
});

test("la sugerencia de código por modelo apunta al equipo correcto", () => {
  assert.equal(catalogo.sugerir("SONOFF SNZB-01P")?.codigo, "A-E01");
  assert.equal(catalogo.sugerir("SONOFF SNZB-03")?.codigo, "A-E05");
  assert.equal(catalogo.sugerir("Tuya TS0210")?.codigo, "T-E06");
  assert.equal(catalogo.sugerir("Tuya TS0203")?.codigo, "A-E06");
  assert.equal(catalogo.sugerir("Espressif ZigbeeRangeExtender")?.codigo, "A-E07");
  assert.equal(catalogo.sugerir("IKEA TRADFRI"), undefined);
});

test("botón SNZB-01P: single, double y long → eventos de asistencia del §6.3", () => {
  const t = nuevo();
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E01", j({ action: "single", battery: 100, linkquality: 120 }), 1000)), ["asistencia.solicitada"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E01", j({ action: "double" }), 5000)), ["asistencia.atendida"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E01", j({ action: "long" }), 9000)), ["asistencia.cancelada"]);
});

test("botón: un reporte de batería sin action no inventa pulsaciones", () => {
  const t = nuevo();
  t.procesar("zigbee2mqtt/A-E01", j({ action: "single" }), 1000);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E01", j({ battery: 99, voltage: 3000, linkquality: 90 }), 2000)), []);
});

test("botón: la misma acción repetida en < 300 ms cuenta una vez; separada, dos veces", () => {
  const t = nuevo();
  assert.equal(t.procesar("zigbee2mqtt/A-E01", j({ action: "single" }), 1000).eventos.length, 1);
  assert.equal(t.procesar("zigbee2mqtt/A-E01", j({ action: "single" }), 1100).eventos.length, 0);
  assert.equal(t.procesar("zigbee2mqtt/A-E01", j({ action: "single" }), 2000).eventos.length, 1);
});

test("vibración: solo el flanco de subida genera alerta, aunque el true siga en caché", () => {
  const t = nuevo();
  const r = t.procesar("zigbee2mqtt/T-E06", j({ vibration: true, sensitivity: "high", battery: 90 }), 1000);
  assert.deepEqual(tipos(r), ["alerta.manipulacion"]);
  assert.equal(r.eventos[0]!.tiendaId, "barrio");
  assert.deepEqual(r.eventos[0]!.payload, { sensibilidad: "high" });
  // reporte de batería con vibration aún en true (caché de Z2M): no repite la alerta
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/T-E06", j({ vibration: true, battery: 89 }), 3000)), []);
  // vence vibration_timeout → false, y un nuevo golpe sí alerta
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/T-E06", j({ vibration: false }), 92000)), []);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/T-E06", j({ vibration: true }), 95000)), ["alerta.manipulacion"]);
});

test("movimiento SNZB-03: primera observación y cada cambio de ocupación", () => {
  const t = nuevo();
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ occupancy: false }), 1)), ["zona.libre"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ occupancy: true }), 2)), ["zona.ocupada"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ occupancy: true, battery: 80 }), 3)), []);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ occupancy: false }), 4)), ["zona.libre"]);
});

test("puerta: contact=true es CERRADA y contact=false es ABIERTA (convención de Z2M)", () => {
  const t = nuevo();
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E06", j({ contact: true }), 1)), ["puerta.cerrada"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E06", j({ contact: false, tamper: false }), 2)), ["puerta.abierta"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E06", j({ contact: false, battery: 70 }), 3)), []);
  // la variante TS0203_1 expone action: en el rol puerta se ignora
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E06", j({ action: "single" }), 4)), []);
});

test("disponibilidad: JSON de Z2M 2.x, texto plano antiguo, vacío al renombrar", () => {
  const t = nuevo();
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E07/availability", j({ state: "online" }), 1)), ["dispositivo.en_linea"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E07/availability", j({ state: "online" }), 2)), []);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E07/availability", "offline", 3)), ["dispositivo.caido"]);
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E07/availability", "", 4)), []);
});

test("bridge/state es la disponibilidad del coordinador A-E04 (incluye el LWT de Z2M)", () => {
  const t = nuevo();
  const r = t.procesar("zigbee2mqtt/bridge/state", j({ state: "online" }), 1);
  assert.deepEqual(tipos(r), ["dispositivo.en_linea"]);
  assert.equal(r.eventos[0]!.dispositivoId, "A-E04");
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/bridge/state", j({ state: "offline" }), 2)), ["dispositivo.caido"]);
});

test("batería baja: por bandera o por umbral, una sola vez, y se rearma con histéresis", () => {
  const t = nuevo();
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ battery: 30 }), 1)), []);
  const r = t.procesar("zigbee2mqtt/A-E05", j({ battery: 20, voltage: 2600 }), 2);
  assert.deepEqual(tipos(r), ["dispositivo.bateria_baja"]);
  assert.deepEqual(r.eventos[0]!.payload, { porcentaje: 20, voltaje_mV: 2600 });
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ battery: 22 }), 3)), []); // dentro de la histéresis
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ battery: 19 }), 4)), []); // sigue baja: no repite
  t.procesar("zigbee2mqtt/A-E05", j({ battery: 100 }), 5); // pila nueva
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E05", j({ battery_low: true }), 6)), ["dispositivo.bateria_baja"]);
});

test("la telemetría cruda sale como lectura, no como evento (NFR3)", () => {
  const t = nuevo();
  const r = t.procesar("zigbee2mqtt/A-E07", j({ linkquality: 150 }), 7);
  assert.deepEqual(r.eventos, []);
  assert.deepEqual(r.lectura, { dispositivoId: "A-E07", tiendaId: "almacen", ts: 7, linkquality: 150 });
});

test("el eventoId es determinista (idempotencia al sincronizar, NFR4)", () => {
  const a = nuevo().procesar("zigbee2mqtt/A-E01", j({ action: "single" }), 1234).eventos[0]!;
  const b = nuevo().procesar("zigbee2mqtt/A-E01", j({ action: "single" }), 1234).eventos[0]!;
  assert.equal(a.eventoId, "A-E01:asistencia.solicitada:1234");
  assert.equal(a.eventoId, b.eventoId);
});

test("equipos sin código, /set y mensajes rotos: avisos, nunca excepciones", () => {
  const t = nuevo();
  assert.match(t.procesar("zigbee2mqtt/0x00124b0029d1a2b3", j({ action: "single" })).aviso ?? "", /renombrar/);
  assert.deepEqual(t.procesar("zigbee2mqtt/T-E06/set", j({ sensitivity: "low" })), { eventos: [] });
  assert.match(t.procesar("zigbee2mqtt/T-E06", "no es json").aviso ?? "", /no es JSON/);
  assert.match(t.procesar("zigbee2mqtt/T-E06", "[1,2]").aviso ?? "", /objeto/);
  assert.deepEqual(t.procesar("otra/cosa", "x"), { eventos: [] });
  assert.deepEqual(t.procesar("zigbee2mqtt/bridge/devices", "[]"), { eventos: [] });
});

test("acepta Buffer (lo que entrega mqtt.js) además de texto", () => {
  const t = nuevo();
  assert.deepEqual(tipos(t.procesar("zigbee2mqtt/A-E01", Buffer.from(j({ action: "single" })), 1)), ["asistencia.solicitada"]);
});
