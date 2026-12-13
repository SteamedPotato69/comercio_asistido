// Monitoreo de movilidad: dónde está el empleado (baliza BLE), si hay alguien en la zona y la
// puerta del almacén (Zigbee), y cuánta gente entra a la plaza y cómo está la nevera (LoRa).
import { StyleSheet, Text, View } from 'react-native';

import { useEscuchar, useReloj, useSesion } from '@/datos/sesion';
import { NOMBRE_TIENDA, TIPOS_MOVILIDAD, describirEvento, hace } from '@/datos/textos';
import type { DispositivoVista, EventoVista } from '@/datos/tipos';
import { AvisoDemo, C, COLOR_ESTADO, Fila, Pantalla, Punto, Seccion, Tarjeta, Texto, Titulo, Vacio } from '@/ui/kit';

const TIENDAS_MOV = ['almacen', 'plaza'] as const;

function ultimo(eventos: EventoVista[], tipos: string[]): EventoVista | undefined {
  return eventos.find((e) => tipos.includes(e.tipo));
}

function Indicador({ titulo, valor, detalle, color }: { titulo: string; valor: string; detalle?: string; color: string }) {
  return (
    <View style={[s.indicador, { borderColor: color }]}>
      <Text style={s.indTitulo}>{titulo}</Text>
      <Text style={[s.indValor, { color }]}>{valor}</Text>
      {detalle ? <Text style={s.indDetalle}>{detalle}</Text> : null}
    </View>
  );
}

export default function Movilidad() {
  const { sesion } = useSesion();
  const ahora = useReloj(5000);
  const eventos = useEscuchar<EventoVista[]>((f, cb) => f.escucharEventos(TIENDAS_MOV, cb), []);
  const dispositivos = useEscuchar<DispositivoVista[]>((f, cb) => f.escucharDispositivos(cb), []);

  const baliza = ultimo(eventos, ['baliza.cerca', 'baliza.lejos']);
  const zona = ultimo(eventos, ['zona.ocupada', 'zona.libre']);
  const puerta = ultimo(eventos, ['puerta.abierta', 'puerta.cerrada']);
  const entrada = ultimo(eventos, ['plaza.entrada']);
  const frio = ultimo(eventos, ['cadena_frio.temperatura_alta']);
  const registro = eventos.filter((e) => TIPOS_MOVILIDAD.has(e.tipo)).slice(0, 15);

  return (
    <Pantalla>
      {sesion?.demo ? <AvisoDemo /> : null}
      <Titulo sub="Almacén (BLE y Zigbee) · plaza de mercado (LoRa)">Movilidad</Titulo>

      <Seccion>Almacén</Seccion>
      <View style={s.rejilla}>
        <Indicador
          titulo="Empleado (baliza)"
          valor={!baliza ? 'Sin datos' : baliza.tipo === 'baliza.cerca' ? 'Cerca' : 'Lejos'}
          detalle={baliza ? hace(baliza.ts, ahora) : undefined}
          color={!baliza ? C.apagado : baliza.tipo === 'baliza.cerca' ? C.ok : C.aviso}
        />
        <Indicador
          titulo="Zona de clientes"
          valor={!zona ? 'Sin datos' : zona.tipo === 'zona.ocupada' ? 'Ocupada' : 'Libre'}
          detalle={zona ? hace(zona.ts, ahora) : undefined}
          color={!zona ? C.apagado : zona.tipo === 'zona.ocupada' ? C.acento : C.suave}
        />
        <Indicador
          titulo="Puerta"
          valor={!puerta ? 'Sin datos' : puerta.tipo === 'puerta.abierta' ? 'Abierta' : 'Cerrada'}
          detalle={puerta ? hace(puerta.ts, ahora) : undefined}
          color={!puerta ? C.apagado : puerta.tipo === 'puerta.abierta' ? C.aviso : C.ok}
        />
      </View>

      <Seccion>Plaza de mercado</Seccion>
      <View style={s.rejilla}>
        <Indicador
          titulo="Entradas hoy"
          valor={entrada ? String(entrada.payload.entradas ?? '—') : 'Sin datos'}
          detalle={entrada ? `última ${hace(entrada.ts, ahora)}` : undefined}
          color={entrada ? C.acento : C.apagado}
        />
        <Indicador
          titulo="Cadena de frío"
          valor={frio && ahora - frio.ts < 10 * 60_000 ? `${String(frio.payload.temperatura_c)} °C` : 'Normal'}
          detalle={frio ? `alerta ${hace(frio.ts, ahora)}` : 'sin alertas'}
          color={frio && ahora - frio.ts < 10 * 60_000 ? C.peligro : C.ok}
        />
      </View>

      <Seccion>Equipos</Seccion>
      <Tarjeta>
        {dispositivos
          .filter((d) => (TIENDAS_MOV as readonly string[]).includes(d.tiendaId))
          .map((d) => (
            <Fila key={`${d.tiendaId}/${d.codigo}`}>
              <Punto color={COLOR_ESTADO[d.estado]} />
              <Text style={s.codigo}>{d.codigo}</Text>
              <Text style={s.nombre} numberOfLines={1}>
                {d.nombre}
              </Text>
              <Text style={s.radio}>{d.radio.toUpperCase()}</Text>
            </Fila>
          ))}
      </Tarjeta>

      <Seccion>Registro</Seccion>
      {registro.length === 0 ? <Vacio>Sin movimientos todavía.</Vacio> : null}
      {registro.map((e) => (
        <Fila key={e.id} estilo={s.evento}>
          <Text style={s.hora}>{hace(e.ts, ahora)}</Text>
          <Texto estilo={{ flex: 1 }}>
            {describirEvento(e)} <Text style={{ color: C.suave }}>· {NOMBRE_TIENDA[e.tiendaId]}</Text>
          </Texto>
        </Fila>
      ))}
    </Pantalla>
  );
}

const s = StyleSheet.create({
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  indicador: { flexGrow: 1, flexBasis: 150, backgroundColor: C.tarjeta, borderRadius: 14, borderWidth: 1.5, padding: 12, gap: 2 },
  indTitulo: { fontSize: 13, fontWeight: '700', color: C.suave },
  indValor: { fontSize: 24, fontWeight: '900' },
  indDetalle: { fontSize: 12, color: C.suave },
  codigo: { fontWeight: '800', color: C.tinta, width: 52 },
  nombre: { flex: 1, color: C.tinta },
  radio: { fontSize: 12, fontWeight: '700', color: C.suave },
  evento: { paddingVertical: 4, alignItems: 'flex-start' },
  hora: { width: 76, color: C.suave, fontSize: 13, paddingTop: 2 },
});
