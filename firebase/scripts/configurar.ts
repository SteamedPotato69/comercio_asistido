// npm run configurar — guarda los secretos de Firebase en C:\dev\secretos y elige el proyecto.
//
// 1. Mueve la clave de la cuenta de servicio (el .json que descargaste de la consola) de Descargas
//    a C:\dev\secretos\firebase-borde.json. Así no queda en Descargas, ni en OneDrive, ni en Git.
// 2. Te pide pegar el bloque `firebaseConfig` de la app web y lo guarda en C:\dev\secretos\firebase.env.
// 3. Escribe .firebaserc con el id del proyecto (para `firebase deploy`).
// Nada de esto se imprime completo ni va a logs\.
//
// Opciones:  --clave <ruta del .json>   si no está en Descargas
//            --web <archivo.txt>        si prefieres guardar el bloque en un archivo en vez de pegarlo
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import {
  CLAVES_WEB,
  RAIZ,
  RUTA_CLAVE,
  RUTA_ENV,
  SECRETOS,
  Registro,
  leerBloqueConfigWeb,
  mensajeError,
  ocultar,
  validarClave,
  type ConfigWeb,
} from "./comun.js";

const reg = new Registro("configurar");
const args = process.argv.slice(2);
const opcion = (n: string) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};

function prepararCarpetaSecretos() {
  const nueva = !existsSync(SECRETOS);
  mkdirSync(SECRETOS, { recursive: true });
  if (process.platform === "win32") {
    // Igual que configurar_mosquitto.ps1: solo tu usuario, SYSTEM y Administradores.
    const r = spawnSync(
      "icacls",
      [SECRETOS, "/inheritance:r", "/grant:r", `${process.env.USERNAME}:(OI)(CI)F`, "*S-1-5-18:(OI)(CI)F", "*S-1-5-32-544:(OI)(CI)F"],
      { encoding: "utf8" },
    );
    if (r.status === 0) reg.info(`Carpeta ${SECRETOS} ${nueva ? "creada" : "revisada"}: solo tu usuario, SYSTEM y Administradores.`);
    else reg.info(`Aviso: no se pudieron restringir los permisos de ${SECRETOS} (${(r.stderr || r.stdout || "").trim()}). Sigue funcionando.`);
  } else {
    reg.info(`Carpeta de secretos: ${SECRETOS}`);
  }
}

function buscarClaveEnDescargas(): string | undefined {
  const dirs = [join(homedir(), "Downloads"), join(homedir(), "Descargas")].filter((d) => existsSync(d));
  const candidatos: Array<{ ruta: string; t: number }> = [];
  for (const d of dirs) {
    for (const f of readdirSync(d)) {
      if (/firebase-adminsdk.*\.json$/i.test(f)) {
        const ruta = join(d, f);
        candidatos.push({ ruta, t: statSync(ruta).mtimeMs });
      }
    }
  }
  candidatos.sort((a, b) => b.t - a.t);
  return candidatos[0]?.ruta;
}

function mover(origen: string, destino: string) {
  try {
    renameSync(origen, destino);
  } catch {
    copyFileSync(origen, destino);
    unlinkSync(origen);
  }
}

async function leerBloquePegado(): Promise<string> {
  const rutaWeb = opcion("--web");
  if (rutaWeb) return readFileSync(rutaWeb, "utf8");
  const rl = createInterface({ input: stdin, output: stdout });
  console.log("\nPega aquí el bloque «const firebaseConfig = { … };» de la consola y pulsa Enter.");
  console.log("(Consola → ⚙ Configuración del proyecto → General → Tus apps → app web → Configuración)\n");
  const lineas: string[] = [];
  let abiertas = 0;
  let empezo = false;
  for await (const linea of rl) {
    lineas.push(linea);
    for (const ch of linea) {
      if (ch === "{") { abiertas++; empezo = true; }
      if (ch === "}") abiertas--;
    }
    if (empezo && abiertas <= 0) break;
  }
  rl.close();
  return lineas.join("\n");
}

async function main() {
  prepararCarpetaSecretos();

  // ---------- 1. Clave de la cuenta de servicio ----------
  const origen = opcion("--clave") ?? (existsSync(RUTA_CLAVE) ? undefined : buscarClaveEnDescargas());
  if (origen) {
    const clave = validarClave(readFileSync(origen, "utf8"));
    mover(origen, RUTA_CLAVE);
    reg.bien(`Clave de la cuenta de servicio movida a ${RUTA_CLAVE} (proyecto ${clave.project_id}, ${clave.client_email}).`);
  } else if (existsSync(RUTA_CLAVE)) {
    reg.bien(`Ya existe ${RUTA_CLAVE}; se conserva (para cambiarla: npm run configurar -- --clave <ruta>).`);
  } else {
    throw new Error(
      "No encontré el .json de la cuenta de servicio en Descargas. Descárgalo (paso 4 de la guía) o pasa la ruta: npm run configurar -- --clave <ruta>",
    );
  }
  const clave = validarClave(readFileSync(RUTA_CLAVE, "utf8"));

  // ---------- 2. Configuración web ----------
  let web: ConfigWeb;
  if (existsSync(RUTA_ENV) && !opcion("--web") && !args.includes("--web-nueva")) {
    process.loadEnvFile(RUTA_ENV);
    web = Object.fromEntries(Object.entries(CLAVES_WEB).map(([k, env]) => [k, process.env[env] ?? ""])) as ConfigWeb;
    reg.bien(`Ya existe ${RUTA_ENV}; se conserva (para pegarla de nuevo: npm run configurar -- --web-nueva).`);
  } else {
    web = leerBloqueConfigWeb(await leerBloquePegado());
  }
  if (web.projectId !== clave.project_id) {
    throw new Error(`La app web es del proyecto «${web.projectId}» y la clave de «${clave.project_id}»: deben ser el mismo.`);
  }

  const env = [
    "# Firebase del comercio asistido. NO va al repositorio ni a OneDrive. Lo escribió npm run configurar.",
    `FIREBASE_PROJECT_ID=${clave.project_id}`,
    `GOOGLE_APPLICATION_CREDENTIALS=${RUTA_CLAVE}`,
    "# Configuración web (la usa la app Expo: copia estas líneas a app\\.env.local)",
    ...Object.entries(CLAVES_WEB).map(([k, envName]) => `${envName}=${web[k as keyof ConfigWeb]}`),
    "",
  ].join("\n");
  writeFileSync(RUTA_ENV, env, "utf8");
  reg.bien(`Configuración guardada en ${RUTA_ENV} (apiKey ${ocultar(web.apiKey)}, appId ${ocultar(web.appId, 8)}).`);

  // ---------- 3. Proyecto por defecto del CLI ----------
  writeFileSync(join(RAIZ, ".firebaserc"), JSON.stringify({ projects: { default: clave.project_id } }, null, 2) + "\n", "utf8");
  reg.bien(`.firebaserc → proyecto «${clave.project_id}».`);

  const r = reg.resumen;
  reg.info(`\nResultado: ${r.ok} de ${r.total} pasos. Siguiente: npm run login (si no lo has hecho) y npm run desplegar.`);
  reg.info(`Registro: ${reg.ruta}`);
}

main().catch((e) => {
  reg.mal(mensajeError(e));
  reg.info(`Registro: ${reg.ruta}`);
  process.exit(1);
});
