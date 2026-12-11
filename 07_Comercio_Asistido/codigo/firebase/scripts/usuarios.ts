// npm run usuarios — crea (o actualiza) las cuentas de Firebase Auth y sus roles.
//
// - Cuentas: semilla/datos.ts (admin, una por equipo, tablero). Correos .test inventados: no hay
//   datos personales reales (anti-objetivo del diseño, Ley 1581 de 2012).
// - El rol y el equipo van como custom claims del token (los leen las reglas sin gastar lecturas)
//   y además en usuarios/{uid} para mostrar nombres.
// - Las contraseñas las genera ESTE script en tu PC y las guarda en C:\dev\secretos\cuentas-firebase.txt.
//   No salen en pantalla ni en logs\. Claude nunca las ve.
//
// Opciones:  --reiniciar <correo>|todas   nueva contraseña para esa cuenta (o todas)
import { appendFileSync } from "node:fs";
import { getAuth, type UserRecord } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { CUENTAS_SEMILLA } from "../semilla/datos.js";
import { rutas } from "../modelo/rutas.js";
import { RUTA_CUENTAS, Registro, appAdmin, generarClave, mensajeError } from "./comun.js";

const reg = new Registro("usuarios");
const args = process.argv.slice(2);
const iReiniciar = args.indexOf("--reiniciar");
const reiniciar = iReiniciar >= 0 ? (args[iReiniciar + 1] ?? "") : "";

async function main() {
  const app = appAdmin();
  const auth = getAuth(app);
  const db = getFirestore(app);
  const nuevas: string[] = [];

  for (const c of CUENTAS_SEMILLA) {
    let u: UserRecord | undefined;
    try {
      u = await auth.getUserByEmail(c.correo);
    } catch (e) {
      if ((e as { code?: string }).code !== "auth/user-not-found") throw e;
    }
    let accion: string;
    if (!u) {
      const clave = generarClave();
      u = await auth.createUser({ email: c.correo, password: clave, displayName: c.nombre, emailVerified: true });
      nuevas.push(`${c.correo}\t${clave}\t${c.rol}${c.equipoId ? ` (${c.equipoId})` : ""}`);
      accion = "creada";
    } else if (reiniciar === "todas" || reiniciar === c.correo) {
      const clave = generarClave();
      await auth.updateUser(u.uid, { password: clave, displayName: c.nombre });
      nuevas.push(`${c.correo}\t${clave}\t${c.rol}${c.equipoId ? ` (${c.equipoId})` : ""}`);
      accion = "contraseña nueva";
    } else {
      await auth.updateUser(u.uid, { displayName: c.nombre });
      accion = "ya existía";
    }
    const claims = c.equipoId ? { rol: c.rol, equipoId: c.equipoId } : { rol: c.rol };
    await auth.setCustomUserClaims(u.uid, claims);
    await db.doc(rutas.usuario(u.uid)).set({ nombre: c.nombre, rol: c.rol, equipoId: c.equipoId ?? null });
    reg.bien(`${c.correo} — ${accion}; rol ${c.rol}${c.equipoId ? `, equipo ${c.equipoId}` : ""}`);
  }

  if (nuevas.length) {
    appendFileSync(
      RUTA_CUENTAS,
      [`# ${new Date().toLocaleString("es-CO")} — npm run usuarios`, "correo\tcontraseña\trol", ...nuevas, ""].join("\n"),
      "utf8",
    );
    reg.info(`\n${nuevas.length} contraseña(s) guardada(s) en ${RUTA_CUENTAS} (ábrelo con el Bloc de notas).`);
  }
  reg.info("Si una cuenta ya tenía la sesión abierta, debe cerrar sesión y volver a entrar para recibir el rol nuevo.");
  const r = reg.resumen;
  reg.info(`\nResultado: ${r.ok} de ${r.total} cuentas. Registro: ${reg.ruta}`);
}

main().catch((e) => {
  reg.mal(mensajeError(e));
  if (/CONFIGURATION_NOT_FOUND|auth\/configuration-not-found|operation-not-allowed/i.test(String(e))) {
    reg.info("→ Activa Authentication → Correo/contraseña en la consola (paso 2 de la guía).");
  }
  reg.info(`Registro: ${reg.ruta}`);
  process.exit(1);
});
