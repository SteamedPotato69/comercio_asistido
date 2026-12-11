import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Bandeja, despachadorDe, type Operacion } from "../borde/bandeja.js";
import { esTransitorio } from "../borde/escritor.js";

function carpeta() {
  const dir = mkdtempSync(join(tmpdir(), "bandeja-"));
  return { ruta: join(dir, "borde.sqlite"), limpiar: () => rmSync(dir, { recursive: true, force: true }) };
}

const errRed = () => Object.assign(new Error("14 UNAVAILABLE: No connection established"), { code: 14 });
const errDatos = () => Object.assign(new Error("3 INVALID_ARGUMENT: bad"), { code: 3 });

test("envía en orden FIFO y vacía la cola", async () => {
  const c = carpeta();
  const b = new Bandeja(c.ruta);
  const vistas: string[] = [];
  for (const op of ["crearMision", "reclamo", "cumplirMision"]) b.encolar({ op, datos: { n: op } });
  const inf = await b.vaciar(async (o) => void vistas.push(o.op), { esTransitorio });
  assert.deepEqual(vistas, ["crearMision", "reclamo", "cumplirMision"]);
  assert.equal(inf.enviadas, 3);
  assert.equal(inf.quedan, 0);
  b.cerrar();
  c.limpiar();
});

test("sin internet: se detiene en la primera, conserva el orden y reintenta después", async () => {
  const c = carpeta();
  const b = new Bandeja(c.ruta);
  b.encolar({ op: "a", datos: 1 });
  b.encolar({ op: "b", datos: 2 });
  let enLinea = false;
  const vistas: string[] = [];
  const despachar = async (o: Operacion) => {
    if (!enLinea) throw errRed();
    vistas.push(o.op);
  };
  const i1 = await b.vaciar(despachar, { esTransitorio });
  assert.equal(i1.enviadas, 0);
  assert.equal(i1.quedan, 2);
  assert.match(i1.detenidaPor ?? "", /UNAVAILABLE/);
  enLinea = true;
  const i2 = await b.vaciar(despachar, { esTransitorio });
  assert.deepEqual(vistas, ["a", "b"]);
  assert.equal(i2.quedan, 0);
  b.cerrar();
  c.limpiar();
});

test("error permanente: pasa a fallidas y la cola sigue", async () => {
  const c = carpeta();
  const b = new Bandeja(c.ruta);
  b.encolar({ op: "mala", datos: {} });
  b.encolar({ op: "buena", datos: {} });
  const vistas: string[] = [];
  const inf = await b.vaciar(
    async (o) => {
      if (o.op === "mala") throw errDatos();
      vistas.push(o.op);
    },
    { esTransitorio },
  );
  assert.equal(inf.fallidas, 1);
  assert.equal(inf.enviadas, 1);
  assert.deepEqual(vistas, ["buena"]);
  assert.equal(b.fallidas().length, 1);
  assert.equal(b.fallidas()[0]?.op, "mala");
  b.cerrar();
  c.limpiar();
});

test("la cola sobrevive a un reinicio del borde (persistencia en disco)", async () => {
  const c = carpeta();
  const b1 = new Bandeja(c.ruta);
  b1.encolar({ op: "evento", datos: { eventoId: "x1" } });
  b1.cerrar();
  const b2 = new Bandeja(c.ruta);
  assert.equal(b2.pendientes(), 1);
  const datos: unknown[] = [];
  await b2.vaciar(async (o) => void datos.push(o.datos));
  assert.deepEqual(datos, [{ eventoId: "x1" }]);
  b2.cerrar();
  c.limpiar();
});

test("despachadorDe llama al método del escritor con los argumentos", async () => {
  const llamadas: unknown[][] = [];
  const escritorFalso = {
    async evento(ev: unknown) { llamadas.push(["evento", ev]); return "creado"; },
    async estadoDispositivo(...a: unknown[]) { llamadas.push(["estado", ...a]); },
  };
  const d = despachadorDe(escritorFalso);
  await d({ op: "evento", datos: { eventoId: "e1" } });
  await d({ op: "estadoDispositivo", datos: ["almacen", "A-E01", "caido", 5] });
  assert.deepEqual(llamadas, [
    ["evento", { eventoId: "e1" }],
    ["estado", "almacen", "A-E01", "caido", 5],
  ]);
  await assert.rejects(d({ op: "noExiste", datos: {} }), /desconocida/);
});

test("iniciar(): vacía sola cuando vuelve la conexión", async () => {
  const c = carpeta();
  const b = new Bandeja(c.ruta);
  let enLinea = false;
  let enviadas = 0;
  b.iniciar(
    async () => {
      if (!enLinea) throw errRed();
      enviadas++;
    },
    { esTransitorio, intervaloMs: 10, maxEsperaMs: 40 },
  );
  b.encolar({ op: "a", datos: 1 });
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(enviadas, 0);
  enLinea = true;
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(enviadas, 1);
  assert.equal(b.pendientes(), 0);
  b.cerrar();
  c.limpiar();
});
