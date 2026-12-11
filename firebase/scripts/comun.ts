// Utilidades compartidas por los scripts: secretos, Admin SDK, configuración web y registro.
//
// Secretos (regla del proyecto: nunca al chat ni al repositorio), en C:\dev\secretos:
//   firebase-borde.json  clave de la cuenta de servicio (Admin SDK). La usa SOLO el PC del borde.
//   firebase.env         id del proyecto, ruta de la clave y la configuración web (EXPO_PUBLIC_…).
//   cuentas-firebase.txt contraseñas de las cuentas creadas por `npm run usuarios`.
// Los crea `npm run configurar`.
import { randomInt } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { cert, getApps, initializeApp, type App } from "firebase-admin/app";

export const RAIZ = fileURLToPath(new URL("..", import.meta.url));
export const LOGS = join(RAIZ, "logs");

export const SECRETOS =
  process.env.SECRETOS_DIR ?? (process.platform === "win32" ? "C:\\dev\\secretos" : join(RAIZ, ".secretos"));
export const RUTA_ENV = process.env.FIREBASE_ENV ?? join(SECRETOS, "firebase.env");
export const RUTA_CLAVE = join(SECRETOS, "firebase-borde.json");
export const RUTA_CUENTAS = join(SECRETOS, "cuentas-firebase.txt");

// ---------- Configuración web (la que muestra la consola al registrar la app web) ----------
export const CLAVES_WEB = {
  apiKey: "EXPO_PUBLIC_FIREBASE_API_KEY",
  authDomain: "EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN",
  projectId: "EXPO_PUBLIC_FIREBASE_PROJECT_ID",
  storageBucket: "EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET",
  messagingSenderId: "EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
  appId: "EXPO_PUBLIC_FIREBASE_APP_ID",
} as const;
export type ConfigWeb = Record<keyof typeof CLAVES_WEB, string>;
const OBLIGATORIAS_WEB: Array<keyof typeof CLAVES_WEB> = ["apiKey", "authDomain", "projectId", "messagingSenderId", "appId"];

/**
 * Extrae la configuración web del bloque que se copia de la consola:
 *   const firebaseConfig = { apiKey: "…", authDomain: "…", … };
 * Acepta comillas simples o dobles y claves con o sin comillas. Ignora measurementId.
 */
export function leerBloqueConfigWeb(texto: string): ConfigWeb {
  const v: Partial<ConfigWeb> = {};
  const re = /["']?(\w+)["']?\s*:\s*["']([^"']+)["']/g;
  for (const m of texto.matchAll(re)) {
    const k = m[1] as keyof typeof CLAVES_WEB;
    if (k in CLAVES_WEB && m[2]) v[k] = m[2].trim();
  }
  const faltan = OBLIGATORIAS_WEB.filter((k) => !v[k]);
  if (faltan.length) throw new Error(`Al bloque pegado le faltan: ${faltan.join(", ")}`);
  return { storageBucket: "", ...v } as ConfigWeb;
}

export interface ConfigFirebase {
  projectId: string;
  rutaClave: string;
  web: ConfigWeb;
}

/** Lee firebase.env (lo escribe `npm run configurar`). */
export function cargarConfig(): ConfigFirebase {
  if (!existsSync(RUTA_ENV)) {
    throw new Error(`No existe ${RUTA_ENV}. Corre primero: npm run configurar`);
  }
  process.loadEnvFile(RUTA_ENV);
  const web = {} as ConfigWeb;
  for (const [k, env] of Object.entries(CLAVES_WEB) as Array<[keyof ConfigWeb, string]>) {
    web[k] = process.env[env] ?? "";
  }
  const projectId = process.env.FIREBASE_PROJECT_ID ?? web.projectId;
  const rutaClave = process.env.GOOGLE_APPLICATION_CREDENTIALS ?? RUTA_CLAVE;
  if (!projectId) throw new Error(`${RUTA_ENV} no tiene FIREBASE_PROJECT_ID`);
  if (web.projectId && web.projectId !== projectId) {
    throw new Error(`La configuración web es del proyecto «${web.projectId}», pero el borde usa «${projectId}»`);
  }
  return { projectId, rutaClave, web };
}

export interface ClaveServicio {
  type: string;
  project_id: string;
  client_email: string;
  private_key: string;
}

export function validarClave(texto: string): ClaveServicio {
  let j: Partial<ClaveServicio>;
  try {
    j = JSON.parse(texto) as Partial<ClaveServicio>;
  } catch {
    throw new Error("El archivo de la cuenta de servicio no es JSON válido");
  }
  if (j.type !== "service_account" || !j.project_id || !j.client_email || !j.private_key?.includes("PRIVATE KEY")) {
    throw new Error("El archivo no parece una clave de cuenta de servicio de Firebase (type, project_id, client_email, private_key)");
  }
  return j as ClaveServicio;
}

/** Admin SDK con la cuenta de servicio. Comprueba que la clave sea del mismo proyecto. */
export function appAdmin(cfg: ConfigFirebase = cargarConfig()): App {
  const existente = getApps()[0];
  if (existente) return existente;
  if (!existsSync(cfg.rutaClave)) {
    throw new Error(`No existe la clave del borde en ${cfg.rutaClave}. Corre: npm run configurar`);
  }
  const clave = validarClave(readFileSync(cfg.rutaClave, "utf8"));
  if (clave.project_id !== cfg.projectId) {
    throw new Error(`La clave es del proyecto «${clave.project_id}», pero firebase.env dice «${cfg.projectId}»`);
  }
  return initializeApp({ credential: cert({ projectId: clave.project_id, clientEmail: clave.client_email, privateKey: clave.private_key }), projectId: cfg.projectId });
}

// ---------- Registro: consola + logs\<script>_<fecha>.log (sin claves) ----------
export class Registro {
  readonly ruta: string;
  private ok = 0;
  private fallas = 0;

  constructor(nombre: string) {
    mkdirSync(LOGS, { recursive: true });
    const f = new Date();
    const p = (n: number) => String(n).padStart(2, "0");
    const sello = `${f.getFullYear()}-${p(f.getMonth() + 1)}-${p(f.getDate())}_${p(f.getHours())}${p(f.getMinutes())}`;
    this.ruta = join(LOGS, `${nombre}_${sello}.log`);
    this.escribir(`# ${nombre} — ${f.toString()}`);
  }

  private escribir(linea: string) {
    appendFileSync(this.ruta, linea + "\n", "utf8");
  }

  info(msg: string) {
    console.log(msg);
    this.escribir(msg);
  }
  bien(msg: string) {
    this.ok++;
    this.info(`  ✔ ${msg}`);
  }
  mal(msg: string) {
    this.fallas++;
    this.info(`  ✘ ${msg}`);
  }
  get resumen() {
    return { ok: this.ok, fallas: this.fallas, total: this.ok + this.fallas };
  }
}

/** Oculta un valor dejando ver el principio (para registrar sin filtrar). */
export const ocultar = (s: string, ver = 6) => (s.length <= ver ? "***" : `${s.slice(0, ver)}…`);

export function mensajeError(e: unknown): string {
  if (e instanceof Error) return e.message.split("\n")[0] ?? e.message;
  return String(e);
}

/** Contraseña de 14 caracteres legibles en grupos (abcd-efgh-jkmn), sin 0/O/1/l/I: se puede dictar o imprimir. */
export function generarClave(): string {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const grupo = () => Array.from({ length: 4 }, () => abc[randomInt(abc.length)]).join("");
  return `${grupo()}-${grupo()}-${grupo()}`;
}
