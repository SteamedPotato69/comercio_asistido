// Tablero (APP-2): pantalla grande para el proyector o un segundo monitor. Marcador, misiones en
// curso, plano vivo de la maqueta (estado de cada equipo de las tres tiendas) y registro de eventos.
import { Redirect } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useEscuchar, useReloj, useSesion } from '@/datos/sesion';
import { NOMBRE_MISION, NOMBRE_TIENDA, describirEvento, restante } from '@/datos/textos';
import type { DispositivoVista, EquipoVista, EstanteVista, EventoVista, MisionVista, ModoJuego } from '@/datos/tipos';
import { TIENDAS } from '@/modelo/tipos';
import { COLOR_ESTADO, COLOR_MISION } from '@/ui/kit';

const T = {
  fondo: '#0E1013',
  panel: '#171A1F',
  linea: '#2A2E36',
  tinta: '#F2F0EA',
  suave: '#9AA0AA',
  ok: '#3DDC84',
  peligro: '#FF5A4E',
};

function Panel({ titulo, children, flex = 1 }: { titulo: string; children: ReactNode; flex?: number }) {
  return (
    <View style={[s.panel, { flex }]}>
      <Text style={s.panelTitulo}>{titulo}</Text>
      {children}
    </View>
  );
}

function Ranking({ equipos }: { equipos: EquipoVista[] }) {
  const orden = [...equipos].sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...orden.map((e) => e.total));
  return (
    <View style={{ gap: 14 }}>
      {orden.map((e, i) => (
        <View key={e.id} style={{ gap: 6 }}>
          <View style={s.fila}>
            <Text style={[s.rankPuesto, { color: e.color }]}>{i + 1}</Text>
            <Text style={s.rankNombre}>{e.nombre}</Text>
            <Text style={[s.rankTotal, { color: e.color }]}>{e.total}</Text>
          </View>
          <View style={s.rankBarraFondo}>
            <View style={[s.rankBarra, { width: `${(e.total / max) * 100}%`, backgroundColor: e.color }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

function Misiones({ misiones, equipos, ahora }: { misiones: MisionVista[]; equipos: EquipoVista[]; ahora: number }) {
  const activas = misiones.filter((m) => (m.estado === 'abierta' || m.estado === 'reclamada') && m.venceMs > ahora);
  if (!activas.length) return <Text style={s.vacio}>Sin misiones activas. La maqueta está en orden.</Text>;
  return (
    <View style={{ gap: 10 }}>
      {activas.slice(0, 6).map((m) => {
        const eq = equipos.find((e) => e.id === m.reclamadaPor?.equipoId);
        const total = Math.max(1, m.venceMs - m.creadaMs);
        const queda = Math.max(0, (m.venceMs - ahora) / total);
        return (
          <View key={m.id} style={[s.mision, { borderLeftColor: COLOR_MISION[m.tipo] }]}>
            <View style={s.fila}>
              <Text style={[s.misionTipo, { color: COLOR_MISION[m.tipo] }]}>{NOMBRE_MISION[m.tipo].toUpperCase()}</Text>
              <Text style={s.misionTienda}>{NOMBRE_TIENDA[m.tiendaId]}</Text>
              {m.simulada ? <Text style={s.sim}>SIM</Text> : null}
              <Text style={[s.misionReloj, queda < 0.25 && { color: T.peligro }]}>{restante(m.venceMs, ahora)}</Text>
            </View>
            <Text style={s.misionTexto}>{m.texto}</Text>
            <View style={s.fila}>
              {eq ? (
                <Text style={[s.reclamo, { backgroundColor: eq.color }]}>{eq.nombre}</Text>
              ) : (
                <Text style={[s.reclamo, { backgroundColor: T.linea }]}>Sin reclamar</Text>
              )}
              <View style={s.tiempoFondo}>
                <View style={[s.tiempo, { width: `${queda * 100}%`, backgroundColor: queda < 0.25 ? T.peligro : COLOR_MISION[m.tipo] }]} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Plano({ dispositivos, estantes }: { dispositivos: DispositivoVista[]; estantes: EstanteVista[] }) {
  return (
    <View style={{ gap: 10 }}>
      {TIENDAS.map((t) => {
        const ds = dispositivos.filter((d) => d.tiendaId === t);
        const caidos = ds.filter((d) => d.estado === 'caido').length;
        return (
          <View key={t} style={s.tienda}>
            <View style={s.fila}>
              <Text style={s.tiendaNombre}>{NOMBRE_TIENDA[t]}</Text>
              <Text style={[s.tiendaEstado, { color: caidos ? T.peligro : T.ok }]}>{caidos ? `${caidos} sin conexión` : 'todo en línea'}</Text>
            </View>
            <View style={s.equipos}>
              {ds.map((d) => (
                <View key={d.codigo} style={[s.equipo, { borderColor: COLOR_ESTADO[d.estado] }]}>
                  <View style={[s.puntoEstado, { backgroundColor: COLOR_ESTADO[d.estado] }]} />
                  <Text style={s.equipoCodigo}>{d.codigo}</Text>
                  <Text style={s.equipoTipo}>{d.tipo}</Text>
                </View>
              ))}
            </View>
            {t === 'barrio'
              ? estantes.map((e) => (
                  <View key={e.estanteId} style={s.fila}>
                    <Text style={s.estanteNombre}>{e.nombreProducto}</Text>
                    <View style={s.celdas}>
                      {Array.from({ length: Math.max(1, e.capacidad) }, (_, i) => (
                        <View
                          key={i}
                          style={[
                            s.celda,
                            { backgroundColor: e.unidades !== null && i < e.unidades ? (e.unidades < e.umbral ? T.peligro : T.ok) : T.linea },
                          ]}
                        />
                      ))}
                    </View>
                  </View>
                ))
              : null}
          </View>
        );
      })}
    </View>
  );
}

function Registro({ eventos, ahora }: { eventos: EventoVista[]; ahora: number }) {
  const visibles = eventos.filter((e) => e.tipo !== 'dispositivo.en_linea' && e.tipo !== 'estante.unidades_cambiaron').slice(0, 12);
  if (!visibles.length) return <Text style={s.vacio}>Esperando eventos del borde…</Text>;
  return (
    <View style={{ gap: 6 }}>
      {visibles.map((e) => (
        <View key={e.id} style={s.fila}>
          <Text style={s.regHora}>{Math.max(0, Math.round((ahora - e.ts) / 1000))} s</Text>
          <Text style={s.regTexto} numberOfLines={1}>
            {describirEvento(e)}
            <Text style={{ color: T.suave }}> · {e.dispositivoId}</Text>
          </Text>
          {e.simulado ? <Text style={s.sim}>SIM</Text> : null}
        </View>
      ))}
    </View>
  );
}

export default function Tablero() {
  const { sesion, cargando, fuente } = useSesion();
  const { width } = useWindowDimensions();
  const ahora = useReloj(1000);
  const equipos = useEscuchar<EquipoVista[]>((f, cb) => f.escucharEquipos(cb), []);
  const misiones = useEscuchar<MisionVista[]>((f, cb) => f.escucharMisiones(cb), []);
  const dispositivos = useEscuchar<DispositivoVista[]>((f, cb) => f.escucharDispositivos(cb), []);
  const estantes = useEscuchar<EstanteVista[]>((f, cb) => f.escucharEstantes(cb), []);
  const eventos = useEscuchar<EventoVista[]>((f, cb) => f.escucharEventos(TIENDAS, cb), []);
  const modo = useEscuchar<ModoJuego>((f, cb) => f.escucharModo(cb), 'normal');

  if (!cargando && !sesion) return <Redirect href="/entrar" />;
  const ancho = width >= 1000;
  const hora = new Date(ahora).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <SafeAreaView style={s.raiz}>
      <View style={s.cabecera}>
        <Text style={s.titulo}>Comercio asistido</Text>
        <Text style={[s.modo, modo === 'demo' && { backgroundColor: '#F28C28', color: '#111' }]}>{modo === 'demo' ? 'MODO DEMO' : 'MODO NORMAL'}</Text>
        {sesion?.demo ? <Text style={s.sim}>DATOS SIMULADOS</Text> : null}
        <Text style={s.hora}>{hora}</Text>
        <Pressable onPress={() => void fuente.salir()} accessibilityRole="button">
          <Text style={s.salir}>Salir</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={[s.cuerpo, ancho && { flexDirection: 'row', alignItems: 'stretch' }]}>
        <View style={[s.columna, ancho && { flex: 1 }]}>
          <Panel titulo="Marcador">
            <Ranking equipos={equipos} />
          </Panel>
          <Panel titulo="Registro del borde">
            <Registro eventos={eventos} ahora={ahora} />
          </Panel>
        </View>
        <View style={[s.columna, ancho && { flex: 1.3 }]}>
          <Panel titulo="Misiones en curso">
            <Misiones misiones={misiones} equipos={equipos} ahora={ahora} />
          </Panel>
        </View>
        <View style={[s.columna, ancho && { flex: 1.1 }]}>
          <Panel titulo="Plano vivo de la maqueta">
            <Plano dispositivos={dispositivos} estantes={estantes} />
          </Panel>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: T.fondo },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: T.linea },
  titulo: { color: T.tinta, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  modo: { color: T.tinta, backgroundColor: T.linea, fontWeight: '800', fontSize: 13, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  hora: { marginLeft: 'auto', color: T.suave, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  salir: { color: T.suave, fontSize: 14 },
  cuerpo: { padding: 14, gap: 14 },
  columna: { gap: 14 },
  panel: { backgroundColor: T.panel, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: T.linea, gap: 12 },
  panelTitulo: { color: T.suave, fontSize: 13, fontWeight: '800', letterSpacing: 1.5, textTransform: 'uppercase' },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rankPuesto: { fontSize: 28, fontWeight: '900', width: 28 },
  rankNombre: { flex: 1, color: T.tinta, fontSize: 22, fontWeight: '700' },
  rankTotal: { fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'] },
  rankBarraFondo: { height: 8, borderRadius: 4, backgroundColor: T.linea, overflow: 'hidden' },
  rankBarra: { height: 8, borderRadius: 4 },
  vacio: { color: T.suave, fontSize: 16, paddingVertical: 12 },
  mision: { backgroundColor: '#1E2228', borderRadius: 12, padding: 12, gap: 8, borderLeftWidth: 6 },
  misionTipo: { fontWeight: '900', fontSize: 14, letterSpacing: 1 },
  misionTienda: { color: T.suave, fontSize: 14 },
  misionReloj: { marginLeft: 'auto', color: T.tinta, fontSize: 24, fontWeight: '900', fontVariant: ['tabular-nums'] },
  misionTexto: { color: T.tinta, fontSize: 18, fontWeight: '600', lineHeight: 24 },
  reclamo: { color: '#FFFFFF', fontWeight: '800', fontSize: 13, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, overflow: 'hidden' },
  tiempoFondo: { flex: 1, height: 6, borderRadius: 3, backgroundColor: T.linea, overflow: 'hidden' },
  tiempo: { height: 6, borderRadius: 3 },
  sim: { color: '#111', backgroundColor: '#E9C766', fontSize: 11, fontWeight: '900', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  tienda: { borderWidth: 1, borderColor: T.linea, borderRadius: 12, padding: 12, gap: 10 },
  tiendaNombre: { color: T.tinta, fontSize: 18, fontWeight: '800', flex: 1 },
  tiendaEstado: { fontSize: 13, fontWeight: '700' },
  equipos: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  equipo: { borderWidth: 1.5, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, minWidth: 74, gap: 2 },
  puntoEstado: { width: 8, height: 8, borderRadius: 4 },
  equipoCodigo: { color: T.tinta, fontWeight: '800', fontSize: 14 },
  equipoTipo: { color: T.suave, fontSize: 11 },
  estanteNombre: { color: T.tinta, fontSize: 14, width: 120 },
  celdas: { flex: 1, flexDirection: 'row', gap: 4 },
  celda: { flex: 1, height: 16, borderRadius: 4 },
  regHora: { color: T.suave, width: 52, fontSize: 13, fontVariant: ['tabular-nums'] },
  regTexto: { flex: 1, color: T.tinta, fontSize: 15 },
});
