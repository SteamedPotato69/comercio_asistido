// Conexión MQTT compartida por el monitor, el simulador y las herramientas.
// Las credenciales NO viven en esta carpeta (va a OneDrive y al repositorio):
// se leen de C:\dev\secretos\mqtt.env, que crea mosquitto\configurar_mosquitto.ps1.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mqtt, { type MqttClient } from "mqtt";

const RUTAS_ENV = [
  process.env.MQTT_ENV, // ruta explícita, si se quiere otra
  "C:\\dev\\secretos\\mqtt.env",
  fileURLToPath(new URL("../.env", import.meta.url)), // solo para pruebas fuera de Windows (en .gitignore)
].filter((r): r is string => typeof r === "string" && r.length > 0);

export interface ConfigMqtt {
  url: string;
  usuario?: string;
  clave?: string;
  origen: string;
}

export function leerConfig(): ConfigMqtt {
  let origen = "variables de entorno";
  if (!process.env.MQTT_URL) {
    for (const ruta of RUTAS_ENV) {
      if (existsSync(ruta)) {
        process.loadEnvFile(ruta);
        origen = ruta;
        break;
      }
    }
  }
  return {
    url: process.env.MQTT_URL ?? "mqtt://localhost:1883",
    usuario: process.env.MQTT_USUARIO || undefined,
    clave: process.env.MQTT_CLAVE || undefined,
    origen,
  };
}

export async function conectar(nombre: string): Promise<MqttClient> {
  const c = leerConfig();
  try {
    return await mqtt.connectAsync(c.url, {
      clientId: `${nombre}-${process.pid}`,
      username: c.usuario,
      password: c.clave,
      reconnectPeriod: 2000,
      connectTimeout: 8000,
    });
  } catch (e) {
    throw new Error(explicarError(e, c));
  }
}

function explicarError(e: unknown, c: ConfigMqtt): string {
  const msg = e instanceof Error ? e.message : String(e);
  const codigo = (e as { code?: unknown })?.code;
  if (codigo === "ECONNREFUSED" || /ECONNREFUSED/.test(msg)) {
    return `No hay broker en ${c.url}. ¿Está corriendo el servicio de Mosquitto? (Get-Service mosquitto)`;
  }
  if (codigo === 4 || codigo === 5 || codigo === 134 || codigo === 135 || /not authori[sz]ed|bad user ?name or password/i.test(msg)) {
    return `Mosquitto rechazó el usuario «${c.usuario ?? "(anónimo)"}». Revisa ${c.origen} o vuelve a crear el usuario con configurar_mosquitto.ps1.`;
  }
  return `No se pudo conectar a ${c.url}: ${msg}`;
}

/** Hora local legible para la consola. */
export function hora(ts: number = Date.now()): string {
  return new Date(ts).toLocaleTimeString("es-CO", { hour12: false });
}

/** Colores ANSI mínimos (Windows Terminal y PowerShell 7 los muestran). */
export const color = {
  verde: (s: string) => `\x1b[32m${s}\x1b[0m`,
  amarillo: (s: string) => `\x1b[33m${s}\x1b[0m`,
  rojo: (s: string) => `\x1b[31m${s}\x1b[0m`,
  cian: (s: string) => `\x1b[36m${s}\x1b[0m`,
  gris: (s: string) => `\x1b[90m${s}\x1b[0m`,
  negrita: (s: string) => `\x1b[1m${s}\x1b[0m`,
};

/** Convierte "clave=valor" en un objeto, con números y booleanos reales. */
export function paresClaveValor(args: string[]): Record<string, unknown> {
  const salida: Record<string, unknown> = {};
  for (const a of args) {
    const i = a.indexOf("=");
    if (i <= 0) throw new Error(`Se esperaba clave=valor y llegó «${a}»`);
    const clave = a.slice(0, i);
    const crudo = a.slice(i + 1);
    let valor: unknown = crudo;
    if (crudo === "true" || crudo === "false") valor = crudo === "true";
    else if (crudo !== "" && !Number.isNaN(Number(crudo))) valor = Number(crudo);
    salida[clave] = valor;
  }
  return salida;
}
