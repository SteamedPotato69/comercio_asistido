import { test } from "node:test";
import assert from "node:assert/strict";
import { decidirCumplimiento, esTransitorio } from "../borde/escritor.js";
import { idMision, idPunto, idSeguro } from "../modelo/rutas.js";

const base = { creadaMs: 0, venceMs: 180_000, eventoCumplimiento: null };
const reclamada = { ...base, estado: "reclamada" as const, reclamadaPor: { uid: "u1", equipoId: "azul" } };
const d = (ts: number, eventoId = "ev-1") => ({ eventoId, ts, puntos: 30, bonoRapido: 15 });

test("misión reclamada y cumplida a tiempo: paga al equipo que la reclamó", () => {
  assert.deepEqual(decidirCumplimiento(reclamada, d(120_000)), { accion: "pagar", puntos: 30, equipoId: "azul", uid: "u1" });
});

test("bono rápido si se cumple antes de la mitad de la ventana", () => {
  assert.deepEqual(decidirCumplimiento(reclamada, d(60_000)), { accion: "pagar", puntos: 45, equipoId: "azul", uid: "u1" });
});

test("antitrampa: cumplida sin reclamo no paga (diseño §6.5)", () => {
  const abierta = { ...base, estado: "abierta" as const, reclamadaPor: null };
  assert.deepEqual(decidirCumplimiento(abierta, d(10_000)), { accion: "cumplir_sin_puntos" });
});

test("evento físico después del plazo: la misión vence, sin puntos", () => {
  assert.deepEqual(decidirCumplimiento(reclamada, d(180_001)), { accion: "vencer" });
});

test("idempotencia: el mismo evento otra vez no paga dos veces", () => {
  const cumplida = { ...reclamada, estado: "cumplida" as const, eventoCumplimiento: "ev-1" };
  assert.deepEqual(decidirCumplimiento(cumplida, d(1_000, "ev-1")), { accion: "nada", motivo: "ya_cumplida" });
  assert.deepEqual(decidirCumplimiento(cumplida, d(1_000, "ev-2")), { accion: "nada", motivo: "otro_evento" });
});

test("vencida o cancelada: ya no cambia", () => {
  for (const estado of ["vencida", "cancelada"] as const) {
    assert.deepEqual(decidirCumplimiento({ ...reclamada, estado }, d(1_000)), { accion: "nada", motivo: "cerrada" });
  }
});

test("errores: red y capacidad se reintentan; datos y permisos no", () => {
  assert.equal(esTransitorio(Object.assign(new Error("x"), { code: 14 })), true); // UNAVAILABLE
  assert.equal(esTransitorio(Object.assign(new Error("x"), { code: 4 })), true); // DEADLINE_EXCEEDED
  assert.equal(esTransitorio(Object.assign(new Error("x"), { code: 8 })), true); // RESOURCE_EXHAUSTED (cuota)
  assert.equal(esTransitorio(Object.assign(new Error("x"), { code: "ENOTFOUND" })), true);
  assert.equal(esTransitorio(Object.assign(new Error("x"), { code: 3 })), false); // INVALID_ARGUMENT
  assert.equal(esTransitorio(Object.assign(new Error("x"), { code: 7 })), false); // PERMISSION_DENIED
  assert.equal(esTransitorio(new Error("Operación desconocida")), false);
});

test("ids deterministas y válidos para Firestore", () => {
  assert.equal(idMision("asistencia", "A-E01:asistencia.solicitada:1765400000000"), "asistencia__A-E01:asistencia.solicitada:1765400000000");
  assert.equal(idPunto("m1", "azul"), "m1__azul");
  assert.equal(idSeguro("a/b"), "a_b");
  assert.equal(idSeguro("__x__"), "_x_");
  assert.throws(() => idSeguro(".."));
});
