// Catálogo de dispositivos Zigbee: lee ../../dispositivos.json y lo valida.
// El friendly_name de cada equipo en Zigbee2MQTT es su código de pieza (A-E01, T-E06…).
import { readFileSync } from "node:fs";

export const ROLES = ["coordinador", "boton", "vibracion", "movimiento", "puerta", "router"] as const;
export type Rol = (typeof ROLES)[number];

export interface Dispositivo {
  codigo: string;
  nombre: string;
  rol: Rol;
  modelo: string;
  tiendaId: string;
  alimentacion?: string;
  tipoZigbee?: string;
}

export interface DatosCatalogo {
  baseTopic: string;
  dispositivos: Dispositivo[];
}

export class Catalogo {
  readonly baseTopic: string;
  private readonly porCodigoMap = new Map<string, Dispositivo>();

  constructor(datos: DatosCatalogo) {
    if (!datos.baseTopic || typeof datos.baseTopic !== "string") {
      throw new Error("Catálogo inválido: falta baseTopic");
    }
    this.baseTopic = datos.baseTopic;
    for (const d of datos.dispositivos ?? []) {
      if (!d.codigo || !d.tiendaId) throw new Error(`Catálogo inválido: dispositivo sin código o tiendaId (${JSON.stringify(d)})`);
      if (!ROLES.includes(d.rol)) throw new Error(`Catálogo inválido: rol «${d.rol}» desconocido en ${d.codigo}`);
      if (d.codigo.includes("/")) throw new Error(`Catálogo inválido: el código ${d.codigo} no puede llevar «/» (rompe los tópicos MQTT)`);
      if (this.porCodigoMap.has(d.codigo)) throw new Error(`Catálogo inválido: código repetido ${d.codigo}`);
      this.porCodigoMap.set(d.codigo, d);
    }
    if (this.coordinador() === undefined) throw new Error("Catálogo inválido: falta el dispositivo con rol «coordinador»");
  }

  porCodigo(codigo: string): Dispositivo | undefined {
    return this.porCodigoMap.get(codigo);
  }

  coordinador(): Dispositivo | undefined {
    return [...this.porCodigoMap.values()].find((d) => d.rol === "coordinador");
  }

  todos(): Dispositivo[] {
    return [...this.porCodigoMap.values()];
  }

  /** Equipos que existen en la red Zigbee como dispositivos (todo menos el coordinador). */
  equipos(): Dispositivo[] {
    return this.todos().filter((d) => d.rol !== "coordinador");
  }

  /** Sugiere el código según el fabricante y modelo que reporta la entrevista de Zigbee2MQTT. */
  sugerir(fabricanteYModelo: string): Dispositivo | undefined {
    const t = fabricanteYModelo.toLowerCase();
    const pistas: Partial<Record<Rol, string[]>> = {
      boton: ["snzb-01"],
      movimiento: ["snzb-03"],
      vibracion: ["ts0210", "vibration"],
      puerta: ["ts0203", "door", "contact"],
      router: ["rangeextender", "espressif"],
    };
    return this.equipos().find((d) => (pistas[d.rol] ?? []).some((p) => t.includes(p)));
  }
}

export function cargarCatalogo(ruta?: string | URL): Catalogo {
  const origen = ruta ?? new URL("../../dispositivos.json", import.meta.url);
  const datos = JSON.parse(readFileSync(origen, "utf8")) as DatosCatalogo;
  return new Catalogo(datos);
}
