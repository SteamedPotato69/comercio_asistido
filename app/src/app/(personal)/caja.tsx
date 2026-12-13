// Caja de la tienda de barrio (APP-3): el equipo abre la venta aquí y pasa los productos por el
// lector NFC; el borde agrega cada línea y paga 2 puntos. Al cerrar se descuenta el inventario.
import { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';

import { useEscuchar, useSesion } from '@/datos/sesion';
import { dinero } from '@/datos/textos';
import { totalVenta, type EquipoVista, type EstanteVista, type VentaVista } from '@/datos/tipos';
import { AvisoDemo, Boton, C, Fila, Insignia, Pantalla, Seccion, Tarjeta, Texto, Titulo, Vacio } from '@/ui/kit';

const TIENDA = 'barrio';
const CAJA = 'T-E04';

function avisar(texto: string) {
  if (Platform.OS === 'web') globalThis.alert?.(texto);
  else Alert.alert('No se pudo', texto);
}

function Estante({ e }: { e: EstanteVista }) {
  const u = e.unidades;
  const bajo = u !== null && u < e.umbral;
  return (
    <Tarjeta borde={bajo ? C.peligro : C.ok}>
      <Fila>
        <Texto negrita>{e.nombreProducto}</Texto>
        <Texto suave>{e.nombre}</Texto>
        <Text style={[s.unidades, bajo && { color: C.peligro }]}>{u === null ? '—' : `${u}/${e.capacidad}`}</Text>
      </Fila>
      <View style={s.celdas}>
        {Array.from({ length: Math.max(e.capacidad, 1) }, (_, i) => (
          <View key={i} style={[s.celda, { backgroundColor: u !== null && i < u ? (bajo ? C.peligro : C.ok) : C.linea }]} />
        ))}
      </View>
      <Texto suave>{u === null ? 'Sin lectura de la balanza todavía.' : bajo ? 'Bajo el mínimo: hay misión de reposición.' : `Mínimo: ${e.umbral} unidades.`}</Texto>
    </Tarjeta>
  );
}

export default function Caja() {
  const { sesion, fuente } = useSesion();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const venta = useEscuchar<VentaVista | null>((f, cb) => f.escucharVentaAbierta(TIENDA, CAJA, cb), null);
  const equipos = useEscuchar<EquipoVista[]>((f, cb) => f.escucharEquipos(cb), []);
  const estantes = useEscuchar<EstanteVista[]>((f, cb) => f.escucharEstantes(cb), []);

  const miEquipo = sesion?.equipoId ?? null;
  const deOtro = venta && venta.equipoId !== miEquipo && !(sesion?.rol === 'admin');
  const equipoVenta = equipos.find((e) => e.id === venta?.equipoId);

  async function hacer(clave: string, accion: () => Promise<void>) {
    setOcupado(clave);
    try {
      await accion();
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(null);
    }
  }

  return (
    <Pantalla>
      {sesion?.demo ? <AvisoDemo /> : null}
      <Titulo sub="Tienda de barrio · caja con lector NFC (T-E04)">Caja</Titulo>

      {!venta ? (
        <Tarjeta>
          <Texto>No hay una venta abierta en la caja.</Texto>
          <Boton onPress={() => hacer('abrir', () => fuente.abrirVenta(TIENDA, CAJA))} ocupado={ocupado === 'abrir'} deshabilitado={!miEquipo}>
            Abrir venta
          </Boton>
          {!miEquipo ? <Texto suave>Solo las cuentas de equipo abren ventas.</Texto> : null}
        </Tarjeta>
      ) : deOtro ? (
        <Tarjeta borde={equipoVenta?.color}>
          <Fila>
            <Insignia color={equipoVenta?.color ?? C.suave}>{equipoVenta?.nombre ?? 'Otro equipo'}</Insignia>
            <Texto>está usando la caja.</Texto>
          </Fila>
          <Texto suave>Espera a que cierre su venta.</Texto>
        </Tarjeta>
      ) : (
        <Tarjeta borde={equipoVenta?.color ?? C.acento}>
          <Fila>
            <Texto negrita>Venta abierta</Texto>
            <Insignia color={C.acento}>Pasa los productos por el lector</Insignia>
          </Fila>
          {venta.lineas.length === 0 ? <Vacio>Esperando la primera etiqueta NFC…</Vacio> : null}
          {venta.lineas.map((l) => (
            <Fila key={l.id} estilo={s.linea}>
              <Text style={s.producto}>{l.nombre}</Text>
              <Text style={s.cantidad}>×{l.cantidad}</Text>
              <Text style={s.precio}>{dinero(l.cantidad * l.precioUnit)}</Text>
            </Fila>
          ))}
          <Fila estilo={{ justifyContent: 'space-between', marginTop: 4 }}>
            <Text style={s.totalEtiqueta}>Total</Text>
            <Text style={s.total}>{dinero(totalVenta(venta))}</Text>
          </Fila>
          <Fila>
            <View style={{ flex: 1 }}>
              <Boton tipo="secundario" onPress={() => hacer('anular', () => fuente.anularVenta(venta))} ocupado={ocupado === 'anular'}>
                Anular
              </Boton>
            </View>
            <View style={{ flex: 2 }}>
              <Boton
                onPress={() => hacer('cerrar', () => fuente.cerrarVenta(venta))}
                ocupado={ocupado === 'cerrar'}
                deshabilitado={venta.lineas.length === 0}>
                Cobrar y cerrar
              </Boton>
            </View>
          </Fila>
          <Texto suave>Cada producto leído suma 2 puntos a tu equipo.</Texto>
        </Tarjeta>
      )}

      <Seccion>Estante instrumentado</Seccion>
      {estantes.length === 0 ? <Vacio>Sin estantes registrados.</Vacio> : estantes.map((e) => <Estante key={e.estanteId} e={e} />)}
    </Pantalla>
  );
}

const s = StyleSheet.create({
  unidades: { marginLeft: 'auto', fontSize: 20, fontWeight: '800', color: C.tinta },
  celdas: { flexDirection: 'row', gap: 6 },
  celda: { flex: 1, height: 22, borderRadius: 6 },
  linea: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.linea },
  producto: { flex: 1, fontSize: 16, color: C.tinta },
  cantidad: { fontSize: 15, color: C.suave, width: 36, textAlign: 'right' },
  precio: { fontSize: 16, fontWeight: '700', color: C.tinta, width: 100, textAlign: 'right' },
  totalEtiqueta: { fontSize: 16, fontWeight: '700', color: C.suave },
  total: { fontSize: 26, fontWeight: '900', color: C.tinta },
});
