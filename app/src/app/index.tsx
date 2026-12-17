// Puerta de entrada: lleva a cada cuenta a su pantalla según el rol del token.
import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useSesion } from '@/datos/sesion';
import { C } from '@/ui/kit';

export default function Inicio() {
  const { sesion, cargando } = useSesion();
  if (cargando) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.fondo }}>
        <ActivityIndicator color={C.acento} size="large" />
      </View>
    );
  }
  if (!sesion) return <Redirect href="/entrar" />;
  if (sesion.rol === 'tablero') return <Redirect href="/tablero" />;
  if (sesion.rol === 'admin') return <Redirect href="/control" />;
  return <Redirect href="/misiones" />;
}
