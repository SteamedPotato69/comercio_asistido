// Traductor Zigbee2MQTT → eventos de negocio del borde.
//
// Principio del diseño (§5): los dispositivos reportan hechos, el borde interpreta.
// Este módulo es puro (no abre conexiones): recibe (tópico, mensaje, hora) y devuelve
// los eventos del catálogo 6.3 más una lectura de telemetría cruda. El servicio de borde
// lo importa tal cual; el monitor y las pruebas también.
//
// Hechos verificados en el código de Zigbee2MQTT 2.14.4 (lib/state.ts y lib/extension/availability.ts):
//  - `action` NO se guarda en caché: cada pulsación llega una sola vez.
//  - `vibration`, `occupancy`, `contact` y `battery` SÍ se guardan: vuelven a llegar en
//    reportes posteriores (por ejemplo, de batería). Por eso aquí se detectan FLANCOS.
//  - La disponibilidad llega en `<base>/<nombre>/availability` como {"state":"online"|"offline"}, retenida.
//  - El estado del puente llega en `<base>/bridge/state` como {"state":"online"|"offline"}, retenido y con LWT.
import type { Catalogo, Dispositivo } from "./catalogo.js";

export type TipoEvento =
  | "asistencia.solicitada"
  | "asistencia.atendida"
  | "asistencia.cancelada"
  | "alerta.manipulacion"
  | "zona.ocupada"
  | "zona.libre"
  | "puerta.abierta"
  | "puerta.cerrada"
  | "dispositivo.en_linea"
  | "dispositivo.caido"
  | "dispositivo.bateria_baja";

export interface EventoNegocio {
  /** Determinista: el borde lo usa como id del documento para no duplicar al sincronizar (NFR4). */
  eventoId: string;
  tipo: TipoEvento;
  tiendaId: string;
  dispositivoId: string;
  ts: number;
  payload: Record<string, unknown>;
  fuente: "zigbee";
}

/** Telemetría cruda: va a SQLite del borde, nunca a Firestore (NFR3). */
export interface Lectura {
  dispositivoId: string;
  tiendaId: string;
  ts: number;
  linkquality?: number;
  battery?: number;
  voltage?: number;
}

export interface Resultado {
  eventos: EventoNegocio[];
  lectura?: Lectura;
  /** Algo que la persona debe ver (equipo sin código, payload raro…). No es un error fatal. */
  aviso?: string;
}

export interface OpcionesTraductor {
  /** % de batería en o por debajo del cual se emite `dispositivo.bateria_baja`. */
  umbralBateria: number;
  /** Puntos que la batería debe subir sobre el umbral para rearmar el aviso. */
  histeresisBateria: number;
  /** Dos acciones iguales del mismo botón dentro de esta ventana cuentan como una. */
  ventanaAccionMs: number;
}

export const OPCIONES_POR_DEFECTO: OpcionesTraductor = {
  umbralBateria: 20,
  histeresisBateria: 5,
  ventanaAccionMs: 300,
};

/** SNZB-01P: valores de `action` según Zigbee2MQTT → eventos del diseño (§6.3). */
export const ACCIONES_BOTON: Readonly<Record<string, TipoEvento>> = {
  single: "asistencia.solicitada",
  double: "asistencia.atendida",
  long: "asistencia.cancelada",
};

interface Estado {
  disponible?: boolean;
  vibracion?: boolean;
  ocupado?: boolean;
  contacto?: boolean;
  bateriaBaja?: boolean;
  ultimaAccion?: { valor: string; ts: number };
}

const VACIO: Resultado = Object.freeze({ eventos: [] }) as Resultado;

export class TraductorZigbee {
  private readonly estados = new Map<string, Estado>();
  private readonly opciones: OpcionesTraductor;

  constructor(
    private readonly catalogo: Catalogo,
    opciones: Partial<OpcionesTraductor> = {},
  ) {
    this.opciones = { ...OPCIONES_POR_DEFECTO, ...opciones };
  }

  procesar(topico: string, mensaje: string | Uint8Array, ts: number = Date.now()): Resultado {
    const base = this.catalogo.baseTopic + "/";
    if (!topico.startsWith(base)) return VACIO;
    const resto = topico.slice(base.length);
    const texto = typeof mensaje === "string" ? mensaje : new TextDecoder().decode(mensaje);

    if (resto === "bridge/state") {
      const coord = this.catalogo.coordinador();
      return coord ? this.disponibilidad(coord, texto, ts) : VACIO;
    }
    if (resto.startsWith("bridge/")) return VACIO; // eventos del puente: los muestra el monitor

    let nombre = resto;
    let esDisponibilidad = false;
    if (resto.endsWith("/availability")) {
      nombre = resto.slice(0, -"/availability".length);
      esDisponibilidad = true;
    } else if (resto.includes("/")) {
      return VACIO; // <nombre>/set, <nombre>/get… los publica otro cliente, no el equipo
    }

    const disp = this.catalogo.porCodigo(nombre);
    if (!disp) {
      if (esDisponibilidad) return VACIO;
      return {
        eventos: [],
        aviso: `«${nombre}» no está en el catálogo: si es un equipo recién unido, renómbralo con su código (npm run renombrar -- --ultimo <código>)`,
      };
    }
    if (esDisponibilidad) return this.disponibilidad(disp, texto, ts);
    if (disp.rol === "coordinador") return VACIO;

    let datos: unknown;
    try {
      datos = JSON.parse(texto);
    } catch {
      return { eventos: [], aviso: `${disp.codigo}: el mensaje no es JSON (${texto.slice(0, 60)})` };
    }
    if (typeof datos !== "object" || datos === null || Array.isArray(datos)) {
      return { eventos: [], aviso: `${disp.codigo}: se esperaba un objeto JSON` };
    }
    const d = datos as Record<string, unknown>;
    const estado = this.estado(disp.codigo);
    const eventos: EventoNegocio[] = [];
    let aviso: string | undefined;

    switch (disp.rol) {
      case "boton": {
        const accion = d.action;
        if (typeof accion === "string" && accion !== "") {
          const tipo = ACCIONES_BOTON[accion];
          if (!tipo) {
            aviso = `${disp.codigo}: acción «${accion}» sin evento asociado`;
          } else {
            const previa = estado.ultimaAccion;
            const repetida = previa && previa.valor === accion && ts - previa.ts < this.opciones.ventanaAccionMs;
            estado.ultimaAccion = { valor: accion, ts };
            if (!repetida) eventos.push(this.evento(disp, tipo, ts, { accion }));
          }
        }
        break;
      }
      case "vibracion": {
        if (typeof d.vibration === "boolean") {
          // Alarma: solo el flanco de subida. `vibration` queda en caché hasta que vence vibration_timeout.
          if (d.vibration && estado.vibracion !== true) {
            const payload: Record<string, unknown> = {};
            if (d.sensitivity !== undefined) payload.sensibilidad = d.sensitivity;
            eventos.push(this.evento(disp, "alerta.manipulacion", ts, payload));
          }
          estado.vibracion = d.vibration;
        }
        break;
      }
      case "movimiento": {
        if (typeof d.occupancy === "boolean") {
          // Estado: se emite la primera observación y cada cambio.
          if (estado.ocupado !== d.occupancy) {
            eventos.push(this.evento(disp, d.occupancy ? "zona.ocupada" : "zona.libre", ts, {}));
          }
          estado.ocupado = d.occupancy;
        }
        break;
      }
      case "puerta": {
        if (typeof d.contact === "boolean") {
          // En Zigbee2MQTT, contact = true significa CERRADA (imán junto al sensor).
          if (estado.contacto !== d.contact) {
            eventos.push(this.evento(disp, d.contact ? "puerta.cerrada" : "puerta.abierta", ts, {}));
          }
          estado.contacto = d.contact;
        }
        break;
      }
      case "router":
        break; // solo aporta disponibilidad y calidad de enlace
    }

    const bateria = this.bateria(disp, d, estado, ts);
    if (bateria) eventos.push(bateria);

    return { eventos, lectura: this.lectura(disp, d, ts), aviso };
  }

  /** Borra la memoria de flancos (por ejemplo, al reiniciar una demo). */
  reiniciar(): void {
    this.estados.clear();
  }

  private disponibilidad(disp: Dispositivo, texto: string, ts: number): Resultado {
    if (texto.trim() === "") return VACIO; // Zigbee2MQTT borra el retenido al renombrar
    let valor: unknown = texto.trim();
    try {
      const j = JSON.parse(texto) as unknown;
      if (typeof j === "object" && j !== null && "state" in j) valor = (j as { state: unknown }).state;
      else if (typeof j === "string") valor = j;
    } catch {
      /* formato antiguo: texto plano online/offline */
    }
    if (valor !== "online" && valor !== "offline") {
      return { eventos: [], aviso: `${disp.codigo}: disponibilidad desconocida «${String(valor)}»` };
    }
    const disponible = valor === "online";
    const estado = this.estado(disp.codigo);
    if (estado.disponible === disponible) return VACIO;
    estado.disponible = disponible;
    return { eventos: [this.evento(disp, disponible ? "dispositivo.en_linea" : "dispositivo.caido", ts, {})] };
  }

  private bateria(disp: Dispositivo, d: Record<string, unknown>, estado: Estado, ts: number): EventoNegocio | undefined {
    const pct = typeof d.battery === "number" ? d.battery : undefined;
    const bajoPorBandera = d.battery_low === true;
    const bajoPorPorcentaje = pct !== undefined && pct <= this.opciones.umbralBateria;
    if (bajoPorBandera || bajoPorPorcentaje) {
      if (estado.bateriaBaja) return undefined;
      estado.bateriaBaja = true;
      const payload: Record<string, unknown> = {};
      if (pct !== undefined) payload.porcentaje = pct;
      if (typeof d.voltage === "number") payload.voltaje_mV = d.voltage;
      return this.evento(disp, "dispositivo.bateria_baja", ts, payload);
    }
    if (estado.bateriaBaja) {
      // Rearme con histéresis: la batería debe subir claramente (pila nueva), no oscilar en el umbral.
      const sobreHisteresis = pct !== undefined && pct > this.opciones.umbralBateria + this.opciones.histeresisBateria;
      const banderaSola = pct === undefined && d.battery_low === false;
      if (sobreHisteresis || banderaSola) estado.bateriaBaja = false;
    }
    return undefined;
  }

  private lectura(disp: Dispositivo, d: Record<string, unknown>, ts: number): Lectura | undefined {
    const l: Lectura = { dispositivoId: disp.codigo, tiendaId: disp.tiendaId, ts };
    let hay = false;
    for (const clave of ["linkquality", "battery", "voltage"] as const) {
      const v = d[clave];
      if (typeof v === "number") {
        l[clave] = v;
        hay = true;
      }
    }
    return hay ? l : undefined;
  }

  private evento(disp: Dispositivo, tipo: TipoEvento, ts: number, payload: Record<string, unknown>): EventoNegocio {
    return {
      eventoId: `${disp.codigo}:${tipo}:${ts}`,
      tipo,
      tiendaId: disp.tiendaId,
      dispositivoId: disp.codigo,
      ts,
      payload,
      fuente: "zigbee",
    };
  }

  private estado(codigo: string): Estado {
    let e = this.estados.get(codigo);
    if (!e) {
      e = {};
      this.estados.set(codigo, e);
    }
    return e;
  }
}
