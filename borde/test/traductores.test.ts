// Traductores del borde: estante (peso), caja NFC, baliza BLE y LoRa. Sin red ni hardware.
import { test } from "node:test";
import assert from "node:assert/strict";
import { TraductorEstante, type ConfigEstante } from "../src/estante.js";
import { TraductorCaja, normalizarUid } from "../src/caja.js";
import { TraductorBaliza, TraductorLora } from "../src/movilidad.js";
import { leerTopico } from "../src/contrato.js";

const CFG: ConfigEstante = {
  tiendaId: "barrio",
  estanteId: "EST-1",
  dispositivoId: "T-E01",
  productoId: "P2",
  nombreProducto: "Café en frasco",
  tara_g: 40,
  pesoUnitario_g: 130,
  umbralMin: 2,
};

/** Publica `n` muestras de peso cada 500 ms y devuelve los tipos de evento. */
function alimentar(t: TraductorEstante, g: number, desde: number, n = 5, ruido = 0) {
  const tipos: string[] = [];
  let ts = desde;
  for (let i = 0; i < n; i++) {
    ts = desde + i * 500;
    for (const e of t.procesar(g + (i % 2 ? ruido : -ruido), ts)) tipos.push(`${e.tipo}:${String(e.payload.despues ?? e.payload.unidades)}`);
  }
  return { tipos, ts };
}

test("estante: peso estable → unidades; con ruido pequeño no cambia", () => {
  const t = new TraductorEstante(CFG);
  const r = alimentar(t, 40 + 5 * 130, 0, 5, 2);
  assert.deepEqual(r.tipos, ["estante.unidades_cambiaron:5"]);
  assert.deepEqual(alimentar(t, 40 + 5 * 130 + 3, r.ts + 500).tipos, []);
});

test("estante: mientras se mueve el peso no hay evento; bajo umbral y repuesto son flancos", () => {
  const t = new TraductorEstante(CFG);
  let ts = alimentar(t, 40 + 3 * 130, 0).ts;
  // Mano sobre la bandeja: el peso salta → nada
  const inestable = [400, 300, 520, 200].flatMap((g, i) => t.procesar(g, ts + 500 * (i + 1)));
  assert.equal(inestable.length, 0);
  ts += 2000;
  const bajo = alimentar(t, 40 + 1 * 130, ts + 500);
  assert.deepEqual(bajo.tipos, ["estante.unidades_cambiaron:1", "estante.bajo_umbral:1"]);
  const sigueBajo = alimentar(t, 40, bajo.ts + 500);
  assert.deepEqual(sigueBajo.tipos, ["estante.unidades_cambiaron:0"], "no repite bajo_umbral");
  const repuesto = alimentar(t, 40 + 2 * 130, sigueBajo.ts + 500);
  assert.deepEqual(repuesto.tipos, ["estante.unidades_cambiaron:2", "estante.repuesto:2"]);
});

test("estante: publicaciones cada 505 ms (reloj real del ESP32) también se aceptan", () => {
  const t = new TraductorEstante(CFG);
  const tipos = [0, 505, 1010, 1515, 2020].flatMap((ts) => t.procesar(40 + 4 * 130, ts)).map((e) => e.tipo);
  assert.deepEqual(tipos, ["estante.unidades_cambiaron"]);
});

test("estante: un peso ambiguo (media unidad) no hace oscilar el conteo", () => {
  const t = new TraductorEstante(CFG);
  const r = alimentar(t, 40 + 2 * 130, 0);
  assert.deepEqual(alimentar(t, 40 + 2.5 * 130, r.ts + 500).tipos, []);
});

const fuentes = (venta = true) => ({
  producto: (uid: string) => (uid === "04A1B2" ? { productoId: "P2", nombre: "Café en frasco", precio: 14900 } : undefined),
  esPersonal: (uid: string) => uid === "CAFE01",
  ventaAbierta: () => (venta ? { ventaId: "v1", equipoId: "azul", actorUid: "u-azul" } : undefined),
});

test("caja: producto con venta abierta → línea; antirrebote de 1,5 s", () => {
  const c = new TraductorCaja(fuentes());
  const e1 = c.procesar("barrio", "T-E04", "04:a1:b2", 1000);
  assert.deepEqual(e1.map((e) => e.tipo), ["nfc.leida", "venta.linea_agregada"]);
  assert.equal(e1[1]!.payload.ventaId, "v1");
  assert.equal(e1[1]!.payload.precioUnit, 14900);
  assert.deepEqual(c.procesar("barrio", "T-E04", "04A1B2", 2000), [], "misma etiqueta quieta sobre el lector");
  assert.equal(c.procesar("barrio", "T-E04", "04A1B2", 4000).length, 2, "pasada nueva");
});

test("caja: sin venta, desconocida y tarjeta de personal", () => {
  const sin = new TraductorCaja(fuentes(false)).procesar("barrio", "T-E04", "04A1B2", 0);
  assert.deepEqual(sin.map((e) => e.tipo), ["nfc.leida"]);
  assert.equal(sin[0]!.payload.sinVenta, true);
  const c = new TraductorCaja(fuentes());
  assert.deepEqual(c.procesar("barrio", "T-E04", "FFFF", 0).map((e) => e.tipo), ["nfc.leida", "nfc.desconocida"]);
  const p = c.procesar("barrio", "T-E04", "cafe01", 0);
  assert.equal(p.length, 1);
  assert.equal(p[0]!.payload.personal, true);
  assert.equal(normalizarUid("04 a2-1b"), "04A2-1B");
});

test("baliza: cerca y lejos con histéresis y por silencio", () => {
  const b = new TraductorBaliza();
  const tipos = (rssis: number[], desde: number) => rssis.flatMap((r, i) => b.procesar("almacen", "A-E02", "G-E01", r, desde + i * 1000)).map((e) => e.tipo);
  assert.deepEqual(tipos([-85, -84, -86], 0), ["baliza.lejos"]);
  assert.deepEqual(tipos([-60, -58, -59], 3000), ["baliza.cerca"]);
  assert.deepEqual(tipos([-70, -71, -69], 6000), [], "zona gris: se queda cerca");
  assert.deepEqual(b.revisar(9000 + 11_000).map((e) => e.tipo), ["baliza.lejos"]);
});

test("LoRa: entradas por contador y alerta de cadena de frío con rearme", () => {
  const l = new TraductorLora();
  assert.deepEqual(l.procesar("plaza", "M-E01", { entradas: 10, temperatura_c: 4 }, 0), [], "línea base");
  assert.deepEqual(l.procesar("plaza", "M-E01", { entradas: 12, temperatura_c: 9 }, 1).map((e) => `${e.tipo}:${String(e.payload.nuevas ?? "")}`), [
    "cadena_frio.temperatura_alta:",
    "plaza.entrada:2",
  ]);
  assert.deepEqual(l.procesar("plaza", "M-E01", { temperatura_c: 10 }, 2), [], "no repite mientras siga caliente");
  l.procesar("plaza", "M-E01", { temperatura_c: 5 }, 3);
  assert.equal(l.procesar("plaza", "M-E01", { temperatura_c: 9 }, 4).length, 1, "se rearmó al enfriarse");
});

test("contrato: tópicos válidos e inválidos", () => {
  assert.deepEqual(leerTopico("tienda/barrio/estante/T-E01/peso"), { tiendaId: "barrio", clase: "estante", dispositivoId: "T-E01", canal: "peso" });
  assert.equal(leerTopico("tienda/barrio/caja/T-E04/peso"), undefined);
  assert.equal(leerTopico("zigbee2mqtt/A-E01"), undefined);
});
