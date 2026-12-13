// Control del administrador (tendero): modo de juego, estado de los equipos y accesos rápidos.
// Lo demás (cuentas, semilla, reglas) se hace con los scripts de firebase/.
import { Link, Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useEscuchar, useSesion } from '@/datos/sesion';
import { NOMBRE_TIENDA } from '@/datos/textos';
import type { DispositivoVista, ModoJuego } from '@/datos/tipos';
import { TIENDAS } from '@/modelo/tipos';
import { AvisoDemo, Boton, C, COLOR_ESTADO, Fila, Pantalla, Punto, Seccion, Tarjeta, Texto, Titulo } from '@/ui/kit';

export default function Control() {
  const { sesion, cargando, fuente } = useSesion();
  const [ocupado, setOcupado] = useState(false);
  const modo = useEscuchar<ModoJuego>((f, cb) => f.escucharModo(cb), 'normal');
  const dispositivos = useEscuchar<DispositivoVista[]>((f, cb) => f.escucharDispositivos(cb), []);

  if (!cargando && !sesion) return <Redirect href="/entrar" />;
  if (sesion && sesion.rol !== 'admin') return <Redirect href="/" />;

  async function cambiar(m: ModoJuego) {
    setOcupado(true);
    try {
      await fuente.cambiarModo(m);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Pantalla>
      {sesion?.demo ? <AvisoDemo /> : null}
      <Titulo sub={sesion?.nombre}>Control</Titulo>

      <Seccion>Modo de juego</Seccion>
      <Tarjeta>
        <Texto>
          {modo === 'demo'
            ? 'Modo demo: ventanas cortas (30–90 s) y el bono de turno va a todos los equipos. Para la exposición.'
            : 'Modo normal: ventanas de operación real (2–10 min).'}
        </Texto>
        <Fila>
          <View style={{ flex: 1 }}>
            <Boton tipo={modo === 'normal' ? 'primario' : 'secundario'} onPress={() => cambiar('normal')} ocupado={ocupado && modo !== 'normal'}>
              Normal
            </Boton>
          </View>
          <View style={{ flex: 1 }}>
            <Boton tipo={modo === 'demo' ? 'primario' : 'secundario'} onPress={() => cambiar('demo')} ocupado={ocupado && modo !== 'demo'}>
              Demo
            </Boton>
          </View>
        </Fila>
      </Tarjeta>

      <Seccion>Pantallas</Seccion>
      <Fila>
        {[
          { href: '/tablero', texto: 'Tablero' },
          { href: '/misiones', texto: 'Misiones' },
          { href: '/caja', texto: 'Caja' },
          { href: '/movilidad', texto: 'Movilidad' },
        ].map((l) => (
          <Link key={l.href} href={l.href as '/tablero'} asChild>
            <Pressable style={s.enlace}>
              <Text style={s.enlaceTexto}>{l.texto}</Text>
            </Pressable>
          </Link>
        ))}
      </Fila>

      <Seccion>Equipos de la maqueta</Seccion>
      {TIENDAS.map((t) => (
        <Tarjeta key={t}>
          <Texto negrita>{NOMBRE_TIENDA[t]}</Texto>
          {dispositivos
            .filter((d) => d.tiendaId === t)
            .map((d) => (
              <Fila key={d.codigo}>
                <Punto color={COLOR_ESTADO[d.estado]} />
                <Text style={s.codigo}>{d.codigo}</Text>
                <Text style={s.nombre} numberOfLines={1}>
                  {d.nombre}
                  {d.opcional ? ' (opcional)' : ''}
                </Text>
                <Text style={[s.estado, { color: COLOR_ESTADO[d.estado] }]}>
                  {d.estado === 'en_linea' ? 'en línea' : d.estado === 'caido' ? 'caído' : 'sin datos'}
                </Text>
              </Fila>
            ))}
        </Tarjeta>
      ))}

      <Boton tipo="secundario" onPress={() => void fuente.salir()}>
        Salir
      </Boton>
    </Pantalla>
  );
}

const s = StyleSheet.create({
  enlace: { flex: 1, backgroundColor: C.tarjeta, borderColor: C.linea, borderWidth: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  enlaceTexto: { color: C.acento, fontWeight: '800', fontSize: 15 },
  codigo: { fontWeight: '800', color: C.tinta, width: 52 },
  nombre: { flex: 1, color: C.tinta },
  estado: { fontSize: 13, fontWeight: '700' },
});
