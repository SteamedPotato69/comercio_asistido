// Textos en español para eventos, misiones y equipos.
import type { TipoMision } from '@/modelo/tipos';

import type { EventoVista } from './tipos';

export const NOMBRE_TIENDA: Record<string, string> = {
  barrio: 'Tienda de barrio',
  almacen: 'Almacén',
  plaza: 'Plaza de mercado',
};

export const NOMBRE_MISION: Record<TipoMision, string> = {
  reposicion: 'Reposición',
  asistencia: 'Asistencia',
  alerta: 'Alerta',
  conteo: 'Conteo',
};

/** Qué hacer físicamente para cumplir cada tipo de misión (lo muestra la tarjeta reclamada). */
export const COMO_CUMPLIR: Record<TipoMision, string> = {
  reposicion: 'Pon el producto en el estante: la balanza lo confirma sola.',
  asistencia: 'Ve al botón del almacén y púlsalo dos veces.',
  alerta: 'Ve a la tienda y pasa la tarjeta de personal por la caja.',
  conteo: 'Cuenta el producto y registra la cantidad.',
};

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const dinero = (n: number) => pesos.format(n);

export function hace(ms: number, ahora = Date.now()): string {
  const s = Math.max(0, Math.round((ahora - ms) / 1000));
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  return `hace ${Math.round(m / 60)} h`;
}

export function restante(venceMs: number, ahora = Date.now()): string {
  const s = Math.max(0, Math.round((venceMs - ahora) / 1000));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, '0')}` : `${s} s`;
}

/** Una línea legible para el registro del tablero y la pantalla de movilidad. */
export function describirEvento(e: EventoVista): string {
  const p = e.payload;
  switch (e.tipo) {
    case 'estante.unidades_cambiaron':
      return `Estante: ${String(p.antes ?? '?')} → ${String(p.despues)} unidades`;
    case 'estante.bajo_umbral':
      return `Quedan pocas unidades de ${String(p.nombreProducto ?? p.productoId)} (${String(p.unidades)})`;
    case 'estante.repuesto':
      return `Estante repuesto (${String(p.unidades)} unidades)`;
    case 'nfc.leida':
      return p.personal ? 'Tarjeta de personal en la caja' : `Etiqueta NFC leída${p.sinVenta ? ' (sin venta abierta)' : ''}`;
    case 'nfc.desconocida':
      return `Etiqueta NFC sin asociar (${String(p.uid)})`;
    case 'venta.linea_agregada':
      return `Venta: ${String(p.nombreProducto ?? p.productoId)} ${dinero(Number(p.precioUnit ?? 0))}`;
    case 'venta.cerrada':
      return `Venta cerrada por ${dinero(Number(p.total ?? 0))}`;
    case 'asistencia.solicitada':
      return 'Un cliente pidió asistencia';
    case 'asistencia.atendida':
      return 'Asistencia atendida';
    case 'asistencia.cancelada':
      return 'Asistencia cancelada';
    case 'alerta.manipulacion':
      return 'Vibración en la vitrina';
    case 'alerta.atendida':
      return 'Alerta atendida';
    case 'zona.ocupada':
      return 'Hay alguien en la zona';
    case 'zona.libre':
      return 'La zona quedó libre';
    case 'puerta.abierta':
      return 'Puerta abierta';
    case 'puerta.cerrada':
      return 'Puerta cerrada';
    case 'baliza.cerca':
      return `El empleado está cerca (${String(p.rssi ?? '')} dBm)`;
    case 'baliza.lejos':
      return 'El empleado se alejó';
    case 'plaza.entrada':
      return `Entraron ${String(p.nuevas ?? 1)} a la plaza (total ${String(p.entradas)})`;
    case 'cadena_frio.temperatura_alta':
      return `Nevera a ${String(p.temperatura_c)} °C: cadena de frío en riesgo`;
    case 'dispositivo.en_linea':
      return 'En línea';
    case 'dispositivo.caido':
      return 'Sin conexión';
    case 'dispositivo.bateria_baja':
      return 'Batería baja';
    default:
      return e.tipo;
  }
}

/** Eventos que interesan en la pantalla de movilidad. */
export const TIPOS_MOVILIDAD = new Set([
  'baliza.cerca',
  'baliza.lejos',
  'zona.ocupada',
  'zona.libre',
  'puerta.abierta',
  'puerta.cerrada',
  'plaza.entrada',
  'cadena_frio.temperatura_alta',
]);
