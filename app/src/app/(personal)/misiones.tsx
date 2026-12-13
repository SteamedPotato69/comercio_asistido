// Misiones del equipo (APP-1): el borde las crea a partir de lo que pasa en la maqueta; el equipo
// las reclama aquí y las cumple con la acción física, que el borde verifica.
import { useState } from 'react';
import { Alert, Platform, StyleSheet, Text, View } from 'react-native';

import { COMO_CUMPLIR, NOMBRE_MISION, NOMBRE_TIENDA, hace, restante } from '@/datos/textos';
import { useEscuchar, useReloj, useSesion } from '@/datos/sesion';
import type { EquipoVista, MisionVista } from '@/datos/tipos';
import { AvisoDemo, Boton, C, COLOR_MISION, Fila, Insignia, Pantalla, Seccion, Tarjeta, Texto, Vacio } from '@/ui/kit';

function avisar(texto: string) {
  if (Platform.OS === 'web') globalThis.alert?.(texto);
  else Alert.alert('No se pudo', texto);
}

function Marcador({ equipos, miEquipo }: { equipos: EquipoVista[]; miEquipo: string | null }) {
  const orden = [...equipos].sort((a, b) => b.total - a.total);
  const max = Math.max(1, ...orden.map((e) => e.total));
  return (
    <Tarjeta>
      {orden.map((e, i) => (
        <View key={e.id} style={{ gap: 4 }}>
          <Fila>
            <Text style={[s.puesto, { color: e.color }]}>{i + 1}</Text>
            <Text style={[s.equipo, e.id === miEquipo && { fontWeight: '800' }]}>
              {e.nombre}
              {e.id === miEquipo ? ' (tu equipo)' : ''}
            </Text>
            <Text style={s.total}>{e.total}</Text>
          </Fila>
          <View style={s.barraFondo}>
            <View style={[s.barra, { width: `${(e.total / max) * 100}%`, backgroundColor: e.color }]} />
          </View>
        </View>
      ))}
    </Tarjeta>
  );
}

function TarjetaMision({ m, miEquipo, equipos, ahora }: { m: MisionVista; miEquipo: string | null; equipos: EquipoVista[]; ahora: number }) {
  const { fuente } = useSesion();
  const [ocupado, setOcupado] = useState(false);
  const color = COLOR_MISION[m.tipo] ?? C.acento;
  const deOtro = m.reclamadaPor && m.reclamadaPor.equipoId !== miEquipo;
  const mia = m.reclamadaPor?.equipoId === miEquipo;
  const equipo = equipos.find((e) => e.id === m.reclamadaPor?.equipoId);
  const urgente = m.venceMs - ahora < 20_000;

  async function reclamar() {
    setOcupado(true);
    try {
      await fuente.reclamar(m.id);
    } catch (e) {
      avisar(e instanceof Error ? e.message : String(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Tarjeta borde={color} estilo={deOtro ? { opacity: 0.6 } : undefined}>
      <Fila>
        <Insignia color={color} relleno>
          {NOMBRE_MISION[m.tipo]}
        </Insignia>
        <Texto suave>
          {NOMBRE_TIENDA[m.tiendaId] ?? m.tiendaId}
          {m.simulada ? ' · simulada' : ''}
        </Texto>
        <Text style={[s.reloj, urgente && { color: C.peligro }]}>{restante(m.venceMs, ahora)}</Text>
      </Fila>
      <Texto negrita>{m.texto}</Texto>
      {m.estado === 'abierta' ? (
        miEquipo ? (
          <Boton onPress={reclamar} ocupado={ocupado}>
            Reclamar para mi equipo
          </Boton>
        ) : (
          <Texto suave>Abierta: la reclaman los equipos desde su celular.</Texto>
        )
      ) : mia ? (
        <View style={s.mia}>
          <Text style={s.miaTitulo}>Reclamada por tu equipo</Text>
          <Text style={s.miaTexto}>{COMO_CUMPLIR[m.tipo]}</Text>
        </View>
      ) : (
        <Fila>
          <Insignia color={equipo?.color ?? C.suave}>{equipo?.nombre ?? 'Otro equipo'}</Insignia>
          <Texto suave>ya la reclamó</Texto>
        </Fila>
      )}
    </Tarjeta>
  );
}

export default function Misiones() {
  const { sesion, fuente } = useSesion();
  const ahora = useReloj(1000);
  const equipos = useEscuchar<EquipoVista[]>((f, cb) => f.escucharEquipos(cb), []);
  const misiones = useEscuchar<MisionVista[]>((f, cb) => f.escucharMisiones(cb), []);
  const miEquipo = sesion?.equipoId ?? null;
  const yo = equipos.find((e) => e.id === miEquipo);

  const activas = misiones.filter((m) => (m.estado === 'abierta' || m.estado === 'reclamada') && m.venceMs > ahora);
  const cerradas = misiones.filter((m) => m.estado === 'cumplida').slice(0, 6);

  return (
    <Pantalla>
      {sesion?.demo ? <AvisoDemo /> : null}
      <Fila estilo={{ justifyContent: 'space-between' }}>
        <View style={{ flexShrink: 1 }}>
          <Text style={[s.hola, { color: yo?.color ?? C.tinta }]}>{yo?.nombre ?? sesion?.nombre}</Text>
          <Texto suave>{yo ? `${yo.total} puntos` : 'Vista de administración'}</Texto>
        </View>
        <View style={{ width: 92 }}>
          <Boton tipo="secundario" onPress={() => void fuente.salir()}>
            Salir
          </Boton>
        </View>
      </Fila>

      <Seccion>Misiones activas</Seccion>
      {activas.length === 0 ? <Vacio>Todo en orden. Cuando algo pase en la maqueta, aparece aquí.</Vacio> : null}
      {activas.map((m) => (
        <TarjetaMision key={m.id} m={m} miEquipo={miEquipo} equipos={equipos} ahora={ahora} />
      ))}

      <Seccion>Marcador</Seccion>
      <Marcador equipos={equipos} miEquipo={miEquipo} />

      {cerradas.length ? <Seccion>Cumplidas hace poco</Seccion> : null}
      {cerradas.map((m) => {
        const e = equipos.find((x) => x.id === m.reclamadaPor?.equipoId);
        return (
          <Fila key={m.id} estilo={s.cumplida}>
            <Text style={{ color: COLOR_MISION[m.tipo], fontWeight: '700' }}>{NOMBRE_MISION[m.tipo]}</Text>
            <Text style={{ color: C.suave, flex: 1 }} numberOfLines={1}>
              {e ? e.nombre : 'sin reclamar'} · {hace(m.creadaMs, ahora)}
            </Text>
            <Text style={{ fontWeight: '800', color: e?.color ?? C.suave }}>+{m.puntos ?? 0}</Text>
          </Fila>
        );
      })}
    </Pantalla>
  );
}

const s = StyleSheet.create({
  hola: { fontSize: 26, fontWeight: '800', letterSpacing: -0.4 },
  puesto: { fontSize: 18, fontWeight: '900', width: 22 },
  equipo: { flex: 1, fontSize: 16, color: C.tinta, fontWeight: '600' },
  total: { fontSize: 18, fontWeight: '800', color: C.tinta },
  barraFondo: { height: 6, borderRadius: 3, backgroundColor: C.linea, overflow: 'hidden' },
  barra: { height: 6, borderRadius: 3 },
  reloj: { marginLeft: 'auto', fontSize: 16, fontWeight: '800', color: C.tinta, fontVariant: ['tabular-nums'] },
  mia: { backgroundColor: C.acentoSuave, borderRadius: 10, padding: 10, gap: 2 },
  miaTitulo: { color: C.acento, fontWeight: '800', fontSize: 15 },
  miaTexto: { color: C.acento, fontSize: 15 },
  cumplida: { paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.linea },
});
