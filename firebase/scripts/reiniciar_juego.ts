// npm run reiniciar-juego -- --si [--demo|--normal]
// Deja el juego en cero para un ensayo o para la exposición: borra misiones y puntos, pone los
// marcadores en 0 y, si se pide, cambia el modo (demo = ventanas cortas de las reglas).
// NO toca el negocio (productos, ventas, movimientos, eventos) ni las cuentas.
// Sin --si solo muestra cuánto borraría.
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { COL, rutas } from "../modelo/rutas.js";
import { Registro, appAdmin, mensajeError } from "./comun.js";

const reg = new Registro("reiniciar_juego");
const args = process.argv.slice(2);

async function main() {
  const db = getFirestore(appAdmin());
  const nMis = (await db.collection(COL.misiones).count().get()).data().count;
  const nPun = (await db.collection(COL.puntos).count().get()).data().count;
  const marc = await db.collection(COL.marcadores).get();
  if (!args.includes("--si")) {
    reg.info(`Borraría ${nMis} misiones y ${nPun} entradas de puntos, y pondría ${marc.size} marcadores en 0.`);
    reg.info("Para hacerlo: npm run reiniciar-juego -- --si   (agrega --demo o --normal para cambiar el modo)");
    return;
  }
  await db.recursiveDelete(db.collection(COL.misiones));
  await db.recursiveDelete(db.collection(COL.puntos));
  const lote = db.batch();
  const ahora = Timestamp.now();
  marc.forEach((d) => lote.set(d.ref, { total: 0, actualizadoEn: ahora }));
  if (args.includes("--demo") || args.includes("--normal")) {
    lote.set(db.doc(rutas.configJuego()), { modo: args.includes("--demo") ? "demo" : "normal" }, { merge: true });
  }
  await lote.commit();
  reg.bien(`Borradas ${nMis} misiones y ${nPun} entradas de puntos; ${marc.size} marcadores en 0.`);
  if (args.includes("--demo")) reg.bien("Modo demo (ventanas cortas)");
  if (args.includes("--normal")) reg.bien("Modo normal");
  reg.info(`Registro: ${reg.ruta}`);
}

main().catch((e) => {
  reg.mal(mensajeError(e));
  reg.info(`Registro: ${reg.ruta}`);
  process.exit(1);
});
