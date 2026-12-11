// npm run estado — foto rápida de lo que hay en Firestore (sirve para revisar la siembra y,
// en el ensayo, para ver marcadores, misiones y dispositivos sin abrir la consola).
// Usa consultas de conteo: cada una cuesta 1 lectura por cada 1.000 documentos contados.
import { getFirestore } from "firebase-admin/firestore";
import { TIENDAS } from "../modelo/tipos.js";
import { COL, SUB, rutas } from "../modelo/rutas.js";
import { Registro, appAdmin, mensajeError } from "./comun.js";

const reg = new Registro("estado");

async function main() {
  const db = getFirestore(appAdmin());
  const contar = async (ruta: string) => (await db.collection(ruta).count().get()).data().count;

  reg.info("Raíz (juego)");
  for (const c of [COL.equipos, COL.usuarios, COL.reglas, COL.misiones, COL.puntos, COL.marcadores, COL.sesionesDemo]) {
    reg.info(`  ${c.padEnd(14)} ${await contar(c)}`);
  }
  const juego = (await db.doc(rutas.configJuego()).get()).data();
  reg.info(`  modo de juego  ${juego?.modo ?? "(sin config/juego: corre npm run sembrar)"}`);

  for (const t of TIENDAS) {
    reg.info(`\ntiendas/${t}`);
    for (const s of [SUB.productos, SUB.estantes, SUB.dispositivos, SUB.movimientos, SUB.stock, SUB.ventas, SUB.eventos]) {
      reg.info(`  ${s.padEnd(14)} ${await contar(`${COL.tiendas}/${t}/${s}`)}`);
    }
    const disp = await db.collection(rutas.sub(t, "dispositivos")).get();
    if (!disp.empty) {
      reg.info("  " + disp.docs.map((d) => `${d.id}:${d.data().estado ?? "?"}`).join("  "));
    }
  }

  reg.info("\nMarcadores");
  const marc = await db.collection(COL.marcadores).get();
  for (const d of marc.docs) reg.info(`  ${d.id.padEnd(10)} ${d.data().total ?? 0}`);
  const abiertas = await db.collection(COL.misiones).where("estado", "in", ["abierta", "reclamada"]).count().get();
  reg.info(`\nMisiones abiertas o reclamadas: ${abiertas.data().count}`);
  reg.info(`\nRegistro: ${reg.ruta}`);
}

main().catch((e) => {
  reg.mal(mensajeError(e));
  reg.info(`Registro: ${reg.ruta}`);
  process.exit(1);
});
