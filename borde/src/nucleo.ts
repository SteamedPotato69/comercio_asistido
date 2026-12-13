// Núcleo del borde: mensaje MQTT → traductor → eventos → motor → operaciones para la bandeja.
// No sabe de Firestore ni de MQTT: recibe (tópico, mensaje) y entrega operaciones a `salida`.
// Lo usan el servicio real, el modo seco y las pruebas.
import type { Evento } from "../../firebase/modelo/tipos.js";
import type { Operacion } from "../../firebase/borde/bandeja.js";
import { Catalogo, cargarCatalogo } from "../../zigbee/borde-zigbee/src/catalogo.js";
import { TraductorZigbee } from "../../zigbee/borde-zigbee/src/traductor.js";
import { TraductorCaja } from "./caja.js";
import { crearEvento, leerJson, leerTopico } from "./contrato.js";
import { TraductorEstante } from "./estante.js";
import type { EstadoNegocio } from "./estado.js";
import { MotorJuego } from "./motor.js";
import { TraductorBaliza, TraductorLora } from "./movilidad.js";

export type Salida = (ops: Operacion[]) => void;

export interface OpcionesBorde {
  /** Silencio tras el cual un equipo que publica seguido (estante, gateway BLE) se da por caído (NFR6 ≤ 30 s). */
  silencioMs: number;
  catalogoZigbee?: Catalogo;
  /** Registro legible (consola y archivo). */
  registrar?: (linea: string, ev?: Evento) => void;
}

interface Visto {
  tiendaId: string;
  ultimo: number;
  estado: "en_linea" | "caido";
  vigilar: boolean;
  simulado: boolean;
}

/** Clases de tópico que publican periódicamente: su silencio significa «caído». */
const PERIODICOS = new Set(["estante", "ble"]);

export class Borde {
  readonly motor: MotorJuego;
  private readonly zigbee: TraductorZigbee;
  private readonly caja: TraductorCaja;
  private readonly baliza = new TraductorBaliza();
  private readonly lora = new TraductorLora();
  private readonly estantes = new Map<string, TraductorEstante>(); // por dispositivoId
  private readonly vistos = new Map<string, Visto>(); // tienda/dispositivo
  private readonly op: OpcionesBorde;
  private readonly baseZigbee: string;

  constructor(
    private readonly estado: EstadoNegocio,
    private readonly salida: Salida,
    opciones: Partial<OpcionesBorde> = {},
    ahora = Date.now(),
  ) {
    this.op = { silencioMs: 30_000, ...opciones };
    const catalogo = this.op.catalogoZigbee ?? cargarCatalogo();
    this.baseZigbee = catalogo.baseTopic + "/";
    this.zigbee = new TraductorZigbee(catalogo);
    this.caja = new TraductorCaja({
      producto: (uid) => estado.productoDeUid(uid),
      esPersonal: (uid) => estado.esPersonal(uid),
      ventaAbierta: (t, c) => estado.ventaAbierta(t, c),
    });
    this.motor = new MotorJuego({ reglas: estado.reglas, modo: estado.modo, equiposTurno: () => estado.equiposTurno() }, ahora);
    this.sincronizar();
    estado.alCambiar(() => this.sincronizar());
  }

  /** Aplica cambios de reglas, modo y estantes sin perder el estado de los traductores. */
  private sincronizar(): void {
    const modoAntes = this.motor.modo;
    this.motor.actualizarContexto({ reglas: this.estado.reglas, modo: this.estado.modo });
    if (modoAntes !== this.estado.modo) {
      this.motor.reiniciarTurno(Date.now());
      this.registrar(`Modo de juego: ${this.estado.modo}`);
    }
    for (const cfg of this.estado.configEstantes()) {
      const t = this.estantes.get(cfg.dispositivoId);
      if (t) t.actualizar(cfg);
      else this.estantes.set(cfg.dispositivoId, new TraductorEstante(cfg));
    }
  }

  private registrar(linea: string, ev?: Evento): void {
    this.op.registrar?.(linea, ev);
  }

  /** Procesa un mensaje MQTT. Devuelve los eventos producidos (para pruebas y registro). */
  mensaje(topico: string, mensaje: string | Uint8Array, ahora = Date.now()): Evento[] {
    const eventos = this.traducir(topico, mensaje, ahora);
    for (const ev of eventos) this.despachar(ev);
    return eventos;
  }

  /** Procesa un evento ya formado (lo usa el servicio para eventos que nacen en la app). */
  despachar(ev: Evento): void {
    const ops = this.motor.procesar(ev);
    this.registrar(describir(ev), ev);
    for (const o of ops) {
      if (o.op !== "evento" && o.op !== "estadoDispositivo" && o.op !== "unidadesExhibidas") this.registrar(`    → ${o.op}`);
    }
    if (ops.length) this.salida(ops);
  }

  private traducir(topico: string, mensaje: string | Uint8Array, ahora: number): Evento[] {
    if (topico.startsWith(this.baseZigbee)) {
      const r = this.zigbee.procesar(topico, mensaje, ahora);
      if (r.aviso) this.registrar(`  ! ${r.aviso}`);
      return r.eventos;
    }
    const t = leerTopico(topico);
    if (!t) return [];
    const texto = typeof mensaje === "string" ? mensaje : new TextDecoder().decode(mensaje);

    if (t.canal === "estado") {
      const valor = texto.trim().replace(/"/g, "");
      if (valor !== "en_linea" && valor !== "caido") return [];
      return this.marcar(t.tiendaId, t.dispositivoId, valor, ahora, false, false);
    }

    const datos = leerJson(texto);
    if (!datos) {
      this.registrar(`  ! ${topico}: el mensaje no es un objeto JSON`);
      return [];
    }
    const sim = datos.sim === true;
    const salida = this.marcar(t.tiendaId, t.dispositivoId, "en_linea", ahora, PERIODICOS.has(t.clase), sim);

    switch (t.canal) {
      case "peso": {
        const tr = this.estantes.get(t.dispositivoId);
        if (!tr) {
          this.registrar(`  ! ${t.dispositivoId}: no hay estante asociado a este dispositivo (colección estantes)`);
          break;
        }
        salida.push(...tr.procesar(Number(datos.g), ahora, sim));
        break;
      }
      case "nfc":
        if (typeof datos.uid === "string") salida.push(...this.caja.procesar(t.tiendaId, t.dispositivoId, datos.uid, ahora, sim));
        break;
      case "baliza":
        salida.push(...this.baliza.procesar(t.tiendaId, t.dispositivoId, String(datos.id ?? "baliza"), Number(datos.rssi), ahora, sim));
        break;
      case "lectura":
        salida.push(...this.lora.procesar(t.tiendaId, t.dispositivoId, datos, ahora, sim));
        break;
    }
    return salida;
  }

  /** Estado en línea / caído de los equipos Wi-Fi, BLE y LoRa (los Zigbee los da Zigbee2MQTT). */
  private marcar(tiendaId: string, dispositivoId: string, estado: "en_linea" | "caido", ahora: number, vigilar: boolean, sim: boolean): Evento[] {
    const clave = `${tiendaId}/${dispositivoId}`;
    const v = this.vistos.get(clave);
    if (v) {
      v.ultimo = ahora;
      v.vigilar ||= vigilar;
      v.simulado = sim;
      if (v.estado === estado) return [];
      v.estado = estado;
    } else {
      this.vistos.set(clave, { tiendaId, ultimo: ahora, estado, vigilar, simulado: sim });
    }
    const tipo = estado === "en_linea" ? "dispositivo.en_linea" : "dispositivo.caido";
    return [crearEvento(tipo, tiendaId, dispositivoId, ahora, {}, "borde", sim)];
  }

  /** Llamar cada segundo: silencios, balizas que se alejan, misiones vencidas y turno sin quiebres. */
  revisar(ahora = Date.now()): void {
    for (const [clave, v] of this.vistos) {
      if (v.vigilar && v.estado === "en_linea" && ahora - v.ultimo > this.op.silencioMs) {
        v.estado = "caido";
        const dispositivoId = clave.slice(v.tiendaId.length + 1);
        this.despachar(crearEvento("dispositivo.caido", v.tiendaId, dispositivoId, ahora, { silencio_s: Math.round((ahora - v.ultimo) / 1000) }, "borde", v.simulado));
      }
    }
    for (const ev of this.baliza.revisar(ahora)) this.despachar(ev);
    const ops = this.motor.revisar(ahora);
    for (const o of ops) this.registrar(`  · ${o.op} ${describirOp(o)}`);
    if (ops.length) this.salida(ops);
  }
}

export function describir(ev: Evento): string {
  const p = ev.payload;
  const extra: string[] = [];
  for (const k of ["despues", "unidades", "uid", "nombreProducto", "balizaId", "rssi", "temperatura_c", "entradas", "accion"]) {
    if (p[k] !== undefined && p[k] !== null) extra.push(`${k}=${String(p[k])}`);
  }
  return `${ev.simulado ? "[sim] " : ""}${ev.tiendaId}/${ev.dispositivoId} ${ev.tipo}${extra.length ? " " + extra.join(" ") : ""}`;
}

function describirOp(o: Operacion): string {
  const d = o.datos as unknown[];
  return typeof d[0] === "string" ? d[0] : "";
}
