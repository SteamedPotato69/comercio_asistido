// Modo demostración: un mundo simulado en memoria, sin Firebase ni borde.
// Sirve para ver y ensayar la app (y el tablero en el proyector) antes de tener todo conectado.
// Imita al borde: cada tanto pasa algo en la maqueta (el estante se vacía, un cliente pide ayuda,
// vibra la vitrina) y aparece una misión. Los equipos rivales reclaman y cumplen solos; tu equipo
// reclama desde la app y, unos segundos después, «alguien» hace la acción física.
import type { EstadoMision, TiendaId, TipoMision } from '@/modelo/tipos';

import {
  totalVenta,
  type Baja,
  type DispositivoVista,
  type EquipoVista,
  type EstanteVista,
  type EventoVista,
  type FuenteDatos,
  type MisionVista,
  type ModoJuego,
  type Sesion,
  type VentaVista,
} from './tipos';

/** Cuentas del modo demostración: el «correo» elige el rol (no hay contraseñas). */
export const CUENTAS_DEMO: { correo: string; etiqueta: string }[] = [
  { correo: 'azul', etiqueta: 'Equipo Azul' },
  { correo: 'verde', etiqueta: 'Equipo Verde' },
  { correo: 'naranja', etiqueta: 'Equipo Naranja' },
  { correo: 'tablero', etiqueta: 'Tablero' },
  { correo: 'admin', etiqueta: 'Administrador' },
];

const PRODUCTOS: Record<string, { nombre: string; precio: number }> = {
  P1: { nombre: 'Té en caja', precio: 4500 },
  P2: { nombre: 'Café en frasco', precio: 14900 },
  P3: { nombre: 'Jabón', precio: 3800 },
};

const PUNTOS: Record<TipoMision, { puntos: number; bono: number; normal: number; demo: number }> = {
  reposicion: { puntos: 50, bono: 25, normal: 600, demo: 90 },
  asistencia: { puntos: 30, bono: 0, normal: 180, demo: 30 },
  alerta: { puntos: 40, bono: 0, normal: 120, demo: 30 },
  conteo: { puntos: 20, bono: 0, normal: 600, demo: 90 },
};

const azar = <T>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!;
const entre = (a: number, b: number) => a + Math.random() * (b - a);

class Emisor<T> {
  private oyentes = new Set<(v: T) => void>();
  constructor(private obtener: () => T) {}
  escuchar(cb: (v: T) => void): Baja {
    this.oyentes.add(cb);
    cb(this.obtener());
    return () => this.oyentes.delete(cb);
  }
  avisar() {
    const v = this.obtener();
    this.oyentes.forEach((cb) => cb(v));
  }
}

export function crearFuenteDemo(): FuenteDatos {
  let sesion: Sesion | null = null;
  let modo: ModoJuego = 'demo';
  let contador = 0;
  const id = (p: string) => `${p}-${Date.now()}-${++contador}`;

  const equipos: EquipoVista[] = [
    { id: 'azul', nombre: 'Equipo Azul', color: '#2366FF', orden: 1, total: 120 },
    { id: 'verde', nombre: 'Equipo Verde', color: '#1E9E5A', orden: 2, total: 95 },
    { id: 'naranja', nombre: 'Equipo Naranja', color: '#F28C28', orden: 3, total: 140 },
  ];
  const dispositivos: DispositivoVista[] = [
    { tiendaId: 'barrio', codigo: 'T-E01', nombre: 'Estante (balanza)', tipo: 'estante', radio: 'wifi', estado: 'en_linea', opcional: false },
    { tiendaId: 'barrio', codigo: 'T-E04', nombre: 'Caja NFC', tipo: 'caja', radio: 'wifi', estado: 'en_linea', opcional: false },
    { tiendaId: 'barrio', codigo: 'T-E06', nombre: 'Sensor de vibración', tipo: 'vibracion', radio: 'zigbee', estado: 'en_linea', opcional: false },
    { tiendaId: 'almacen', codigo: 'A-E04', nombre: 'Coordinador Zigbee', tipo: 'coordinador', radio: 'usb', estado: 'en_linea', opcional: false },
    { tiendaId: 'almacen', codigo: 'A-E01', nombre: 'Botón de asistencia', tipo: 'boton', radio: 'zigbee', estado: 'en_linea', opcional: false },
    { tiendaId: 'almacen', codigo: 'A-E05', nombre: 'Sensor de movimiento', tipo: 'movimiento', radio: 'zigbee', estado: 'en_linea', opcional: false },
    { tiendaId: 'almacen', codigo: 'A-E06', nombre: 'Sensor de puerta', tipo: 'puerta', radio: 'zigbee', estado: 'en_linea', opcional: false },
    { tiendaId: 'almacen', codigo: 'A-E07', nombre: 'Router Zigbee', tipo: 'router', radio: 'zigbee', estado: 'en_linea', opcional: false },
    { tiendaId: 'almacen', codigo: 'A-E02', nombre: 'Gateway BLE', tipo: 'ble', radio: 'ble', estado: 'en_linea', opcional: true },
    { tiendaId: 'plaza', codigo: 'M-E01', nombre: 'Nodo LoRa (nevera y entradas)', tipo: 'lora', radio: 'lora', estado: 'en_linea', opcional: true },
    { tiendaId: 'plaza', codigo: 'M-E02', nombre: 'Gateway LoRa', tipo: 'gateway_lora', radio: 'lora', estado: 'en_linea', opcional: true },
  ];
  const estante: EstanteVista = {
    tiendaId: 'barrio',
    estanteId: 'EST-1',
    nombre: 'Estante del café',
    productoId: 'P2',
    nombreProducto: 'Café en frasco',
    unidades: 5,
    capacidad: 5,
    umbral: 2,
  };
  let misiones: MisionVista[] = [];
  let eventos: EventoVista[] = [];
  let venta: VentaVista | null = null;
  let entradasPlaza = 37;

  const eSesion = new Emisor(() => sesion);
  const eEquipos = new Emisor(() => [...equipos].sort((a, b) => a.orden - b.orden));
  const eMisiones = new Emisor(() =>
    misiones
      .filter((m) => m.estado === 'abierta' || m.estado === 'reclamada' || m.estado === 'cumplida')
      .slice(0, 24),
  );
  const eDispositivos = new Emisor(() => [...dispositivos]);
  const eEventos = new Emisor(() => eventos);
  const eEstantes = new Emisor(() => [{ ...estante }]);
  const eVenta = new Emisor(() => venta);
  const eModo = new Emisor(() => modo);

  function evento(tiendaId: TiendaId, dispositivoId: string, tipo: string, payload: Record<string, unknown> = {}) {
    eventos = [{ id: id('ev'), tiendaId, dispositivoId, tipo, ts: Date.now(), payload, simulado: true }, ...eventos].slice(0, 60);
    eEventos.avisar();
  }

  function sumar(equipoId: string, puntos: number) {
    const e = equipos.find((x) => x.id === equipoId);
    if (e) e.total += puntos;
    eEquipos.avisar();
  }

  function crearMision(tipo: TipoMision, tiendaId: TiendaId, dispositivoId: string, texto: string) {
    if (misiones.some((m) => m.tipo === tipo && m.dispositivoId === dispositivoId && (m.estado === 'abierta' || m.estado === 'reclamada'))) return;
    const ventana = (modo === 'demo' ? PUNTOS[tipo].demo : PUNTOS[tipo].normal) * 1000;
    const ahora = Date.now();
    const m: MisionVista = {
      id: id(tipo),
      tipo,
      tiendaId,
      dispositivoId,
      texto,
      estado: 'abierta',
      creadaMs: ahora,
      venceMs: ahora + ventana,
      reclamadaPor: null,
      puntos: null,
      simulada: true,
    };
    misiones = [m, ...misiones];
    eMisiones.avisar();
    // Un equipo rival la reclama a veces, si nadie lo hace antes.
    if (Math.random() < 0.55) {
      setTimeout(() => {
        if (m.estado !== 'abierta') return;
        const rivales = equipos.filter((e) => e.id !== sesion?.equipoId);
        reclamarComo(m, azar(rivales).id, 'bot');
      }, entre(6000, 14000));
    }
  }

  function reclamarComo(m: MisionVista, equipoId: string, uid: string) {
    m.estado = 'reclamada';
    m.reclamadaPor = { equipoId, uid };
    eMisiones.avisar();
    // La acción física llega unos segundos después.
    setTimeout(() => cumplir(m), entre(5000, 11000));
  }

  function cumplir(m: MisionVista) {
    if (m.estado !== 'reclamada' && m.estado !== 'abierta') return;
    const ahora = Date.now();
    if (ahora > m.venceMs) return cerrar(m, 'vencida');
    const regla = PUNTOS[m.tipo];
    const mitad = m.creadaMs + (m.venceMs - m.creadaMs) / 2;
    const puntos = m.reclamadaPor ? regla.puntos + (ahora <= mitad ? regla.bono : 0) : 0;
    m.puntos = puntos;
    cerrar(m, 'cumplida');
    if (m.reclamadaPor) sumar(m.reclamadaPor.equipoId, puntos);
    if (m.tipo === 'reposicion') {
      estante.unidades = estante.capacidad;
      eEstantes.avisar();
      evento('barrio', 'T-E01', 'estante.repuesto', { unidades: estante.capacidad });
    } else if (m.tipo === 'asistencia') {
      evento('almacen', 'A-E01', 'asistencia.atendida');
    } else if (m.tipo === 'alerta') {
      evento('barrio', 'T-E04', 'nfc.leida', { personal: true });
      evento('barrio', 'T-E06', 'alerta.atendida');
    }
  }

  function cerrar(m: MisionVista, estado: EstadoMision) {
    m.estado = estado;
    eMisiones.avisar();
  }

  // ---------- Lo que pasa en la maqueta ----------
  const sucesos: (() => void)[] = [
    () => {
      if (estante.unidades === null || estante.unidades <= 0) return;
      estante.unidades -= 1;
      eEstantes.avisar();
      evento('barrio', 'T-E01', 'estante.unidades_cambiaron', { despues: estante.unidades });
      if (estante.unidades < estante.umbral) {
        evento('barrio', 'T-E01', 'estante.bajo_umbral', { nombreProducto: estante.nombreProducto, unidades: estante.unidades });
        crearMision('reposicion', 'barrio', 'T-E01', `Repongan ${estante.nombreProducto} en el estante (quedan ${estante.unidades})`);
      }
    },
    () => {
      evento('almacen', 'A-E01', 'asistencia.solicitada');
      crearMision('asistencia', 'almacen', 'A-E01', 'Un cliente pide ayuda en el almacén: lleguen al botón y pulsen dos veces');
    },
    () => {
      evento('barrio', 'T-E06', 'alerta.manipulacion');
      crearMision('alerta', 'barrio', 'T-E06', 'Vibró la vitrina de la tienda: vayan y pasen la tarjeta de personal por la caja');
    },
    () => evento('almacen', 'A-E02', azar(['baliza.cerca', 'baliza.lejos']), { rssi: Math.round(entre(-80, -55)) }),
    () => evento('almacen', 'A-E05', azar(['zona.ocupada', 'zona.libre'])),
    () => evento('almacen', 'A-E06', azar(['puerta.abierta', 'puerta.cerrada'])),
    () => {
      const nuevas = 1 + Math.floor(Math.random() * 3);
      entradasPlaza += nuevas;
      evento('plaza', 'M-E01', 'plaza.entrada', { entradas: entradasPlaza, nuevas });
    },
  ];

  let reloj: ReturnType<typeof setTimeout> | null = null;
  let vencimientos: ReturnType<typeof setInterval> | null = null;
  let nfc: ReturnType<typeof setInterval> | null = null;

  function arrancar() {
    if (reloj) return;
    const ciclo = () => {
      azar(sucesos)();
      reloj = setTimeout(ciclo, modo === 'demo' ? entre(5000, 10000) : entre(15000, 30000));
    };
    // Arranque con algo en pantalla.
    sucesos[1]!();
    reloj = setTimeout(ciclo, 3000);
    vencimientos = setInterval(() => {
      const ahora = Date.now();
      for (const m of misiones) if ((m.estado === 'abierta' || m.estado === 'reclamada') && ahora > m.venceMs) cerrar(m, 'vencida');
      misiones = misiones.filter((m) => m.estado !== 'vencida' && m.estado !== 'cancelada').slice(0, 40);
    }, 1000);
  }

  function detener() {
    if (reloj) clearTimeout(reloj);
    if (vencimientos) clearInterval(vencimientos);
    if (nfc) clearInterval(nfc);
    reloj = vencimientos = nfc = null;
  }

  return {
    tipo: 'demo',

    escucharSesion: (cb) => eSesion.escuchar(cb),
    async entrar(cuenta) {
      const c = cuenta.trim().toLowerCase();
      const equipo = equipos.find((e) => e.id === c);
      if (equipo) sesion = { uid: `demo-${c}`, nombre: equipo.nombre, rol: 'personal', equipoId: equipo.id, demo: true };
      else if (c === 'tablero') sesion = { uid: 'demo-tablero', nombre: 'Tablero', rol: 'tablero', equipoId: null, demo: true };
      else if (c === 'admin') sesion = { uid: 'demo-admin', nombre: 'Administrador', rol: 'admin', equipoId: null, demo: true };
      else throw new Error('Cuenta de demostración desconocida');
      arrancar();
      eSesion.avisar();
    },
    async salir() {
      sesion = null;
      detener();
      eSesion.avisar();
    },

    escucharEquipos: (cb) => eEquipos.escuchar(cb),
    escucharMisiones: (cb) => eMisiones.escuchar(cb),
    async reclamar(misionId) {
      const m = misiones.find((x) => x.id === misionId);
      if (!sesion?.equipoId) throw new Error('Esta cuenta no pertenece a un equipo');
      if (!m || m.estado !== 'abierta') throw new Error('Otro equipo ya la reclamó o se cerró');
      if (Date.now() > m.venceMs) throw new Error('La misión ya venció');
      reclamarComo(m, sesion.equipoId, sesion.uid);
    },

    escucharDispositivos: (cb) => eDispositivos.escuchar(cb),
    escucharEventos: (tiendas, cb) => eEventos.escuchar((evs) => cb(evs.filter((e) => tiendas.includes(e.tiendaId as TiendaId)).slice(0, 30))),
    escucharEstantes: (cb) => eEstantes.escuchar(cb),

    escucharVentaAbierta: (tiendaId, cajaId, cb) =>
      eVenta.escuchar((v) => cb(v && v.tiendaId === tiendaId && v.cajaId === cajaId ? { ...v, lineas: [...v.lineas] } : null)),
    async abrirVenta(tiendaId, cajaId) {
      if (venta) throw new Error('Ya hay una venta abierta en esa caja');
      venta = { id: id('venta'), tiendaId, cajaId, estado: 'abierta', equipoId: sesion?.equipoId ?? null, actorUid: sesion?.uid ?? '', abiertaMs: Date.now(), lineas: [] };
      eVenta.avisar();
      // El «cliente» pasa sus productos por el lector NFC.
      let pasadas = 2 + Math.floor(Math.random() * 3);
      nfc = setInterval(() => {
        if (!venta || pasadas-- <= 0) {
          if (nfc) clearInterval(nfc);
          nfc = null;
          return;
        }
        const productoId = azar(Object.keys(PRODUCTOS));
        const p = PRODUCTOS[productoId]!;
        venta.lineas.push({ id: id('linea'), productoId, nombre: p.nombre, cantidad: 1, precioUnit: p.precio, fuente: 'nfc' });
        evento('barrio', 'T-E04', 'venta.linea_agregada', { nombreProducto: p.nombre, precioUnit: p.precio });
        if (venta.equipoId) sumar(venta.equipoId, 2);
        eVenta.avisar();
      }, 2500);
    },
    async cerrarVenta(v) {
      if (!venta || venta.id !== v.id) return;
      evento('barrio', 'T-E04', 'venta.cerrada', { total: totalVenta(venta) });
      venta = null;
      eVenta.avisar();
    },
    async anularVenta(v) {
      if (!venta || venta.id !== v.id) return;
      venta = null;
      eVenta.avisar();
    },

    escucharModo: (cb) => eModo.escuchar(cb),
    async cambiarModo(m) {
      modo = m;
      eModo.avisar();
    },
  };
}
