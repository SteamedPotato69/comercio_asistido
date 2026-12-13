// Motor del juego: misiones (crear, una activa por dispositivo, cumplir, cancelar, vencer),
// puntos de venta, alerta atendida con tarjeta de personal y turno sin quiebres.
import { test } from "node:test";
import assert from "node:assert/strict";
import { REGLAS_SEMILLA } from "../../firebase/semilla/datos.js";
import type { Evento, TipoEvento } from "../../firebase/modelo/tipos.js";
import { MotorJuego } from "../src/motor.js";
import { crearEvento } from "../src/contrato.js";

const motor = (modo: "normal" | "demo" = "normal", ahora = 0) =>
  new MotorJuego({ reglas: structuredClone(REGLAS_SEMILLA), modo, equiposTurno: () => (modo === "demo" ? ["azul", "verde", "naranja"] : ["azul"]) }, ahora);

const ev = (tipo: TipoEvento, dispositivoId: string, ts: number, payload: Record<string, unknown> = {}, tiendaId = "barrio"): Evento =>
  crearEvento(tipo, tiendaId, dispositivoId, ts, payload, "borde");

const nombres = (ops: { op: string }[]) => ops.map((o) => o.op);

test("reposición: bajo umbral crea misión (una sola), repuesto la cumple", () => {
  const m = motor("demo");
  const bajo = ev("estante.bajo_umbral", "T-E01", 1000, { estanteId: "EST-1", productoId: "P2", nombreProducto: "Café", unidades: 1 });
  const ops = m.procesar(bajo);
  assert.deepEqual(nombres(ops), ["evento", "crearMision"]);
  const nueva = ops[1]!.datos as [Record<string, unknown>];
  assert.equal(nueva[0].ventana_s, 90, "ventana de demo");
  assert.match(String((nueva[0].objetivo as { texto: string }).texto), /Café/);
  assert.deepEqual(nombres(m.procesar(ev("estante.bajo_umbral", "T-E01", 2000))), ["evento"], "no duplica");
  const cumple = m.procesar(ev("estante.repuesto", "T-E01", 5000, { estanteId: "EST-1" }));
  assert.deepEqual(nombres(cumple), ["evento", "cumplirMision"]);
  const [misionId, datos] = cumple[1]!.datos as [string, { puntos: number; bonoRapido: number }];
  assert.equal(misionId, `reposicion__${bajo.eventoId}`);
  assert.deepEqual([datos.puntos, datos.bonoRapido], [50, 25]);
  assert.equal(m.misionesActivas.length, 0);
});

test("asistencia: cancelación sin puntos y vencimiento por tiempo", () => {
  const m = motor("normal");
  m.procesar(ev("asistencia.solicitada", "A-E01", 0));
  assert.deepEqual(nombres(m.procesar(ev("asistencia.cancelada", "A-E01", 1000))), ["evento", "cancelarMision"]);
  m.procesar(ev("asistencia.solicitada", "A-E01", 10_000, {}, "almacen"));
  assert.deepEqual(nombres(m.revisar(10_000 + 179_000)), [], "aún no vence (180 s)");
  assert.deepEqual(nombres(m.revisar(10_000 + 180_000)), ["vencerMision"]);
});

test("venta: línea NFC escribe la línea y paga 2 puntos al equipo de la venta", () => {
  const m = motor();
  const ops = m.procesar(
    ev("venta.linea_agregada", "T-E04", 0, { ventaId: "v1", equipoId: "verde", actorUid: "u1", productoId: "P2", cantidad: 1, precioUnit: 14900 }),
  );
  assert.deepEqual(nombres(ops), ["evento", "lineaNfc", "puntosDirectos"]);
  const p = (ops[2]!.datos as [{ equipoId: string; puntos: number; motivo: string }])[0];
  assert.deepEqual([p.equipoId, p.puntos, p.motivo], ["verde", 2, "venta"]);
});

test("alerta: tarjeta de personal en la caja de la misma tienda la cumple", () => {
  const m = motor();
  m.procesar(ev("alerta.manipulacion", "T-E06", 0));
  assert.deepEqual(nombres(m.procesar(ev("nfc.leida", "T-E04", 1000, { uid: "X", personal: false }))), ["evento"]);
  const ops = m.procesar(ev("nfc.leida", "T-E04", 2000, { uid: "CAFE01", personal: true }));
  assert.deepEqual(nombres(ops), ["evento", "evento", "cumplirMision"], "evento de la tarjeta, alerta.atendida derivado y cumplimiento");
  const derivado = (ops[1]!.datos as [Evento])[0];
  assert.equal(derivado.tipo, "alerta.atendida");
  assert.equal(derivado.dispositivoId, "T-E06");
  // Una alerta en otra tienda no se cumple con la tarjeta de la tienda de barrio
  m.procesar(ev("alerta.manipulacion", "X-1", 3000, {}, "almacen"));
  assert.deepEqual(nombres(m.procesar(ev("nfc.leida", "T-E04", 9000, { uid: "CAFE01", personal: true }))), ["evento"]);
});

test("estados y unidades del estante se reflejan en Firestore", () => {
  const m = motor();
  assert.deepEqual(nombres(m.procesar(ev("dispositivo.caido", "T-E01", 0))), ["evento", "estadoDispositivo"]);
  const ops = m.procesar(ev("estante.unidades_cambiaron", "T-E01", 0, { estanteId: "EST-1", despues: 3 }));
  assert.deepEqual(ops[1]!.datos, ["barrio", "EST-1", 3, 0]);
});

test("turno sin quiebres: paga solo si ningún estante quedó bajo el umbral", () => {
  const m = motor("demo", 0);
  const pagos = m.revisar(300_000).filter((o) => o.op === "puntosDirectos");
  assert.equal(pagos.length, 3, "los tres equipos en demo");
  m.procesar(ev("estante.bajo_umbral", "T-E01", 310_000, { estanteId: "EST-1" }));
  m.procesar(ev("estante.repuesto", "T-E01", 320_000, { estanteId: "EST-1" }));
  assert.equal(m.revisar(600_000).filter((o) => o.op === "puntosDirectos").length, 0, "hubo un quiebre en el turno");
  assert.equal(m.revisar(900_000).filter((o) => o.op === "puntosDirectos").length, 3, "turno siguiente limpio");
});

test("reglas inactivas no crean misiones; restaurar evita duplicados tras reinicio", () => {
  const m = motor();
  m.actualizarContexto({ reglas: { ...structuredClone(REGLAS_SEMILLA), reposicion: { ...REGLAS_SEMILLA.reposicion!, activa: false } } });
  assert.deepEqual(nombres(m.procesar(ev("estante.bajo_umbral", "T-E01", 0, { estanteId: "EST-1" }))), ["evento"]);
  const r = motor();
  r.restaurar([{ misionId: "asistencia__x", reglaId: "asistencia", tipo: "asistencia", tiendaId: "almacen", dispositivoId: "A-E01", creadaMs: 0, venceMs: 999_999 }]);
  assert.deepEqual(nombres(r.procesar(ev("asistencia.solicitada", "A-E01", 10, {}, "almacen"))), ["evento"], "ya había una activa");
  const c = r.procesar(ev("asistencia.atendida", "A-E01", 20, {}, "almacen"));
  assert.equal((c[1]!.datos as unknown[])[0], "asistencia__x");
});
