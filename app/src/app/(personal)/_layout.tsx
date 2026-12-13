// Pestañas del personal: Misiones · Caja · Movilidad. Pestañas «headless» de expo-router/ui:
// el mismo código en Android y en web, con una barra propia abajo.
import { Redirect } from 'expo-router';
import { TabList, TabSlot, TabTrigger, Tabs, type TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSesion } from '@/datos/sesion';
import { C } from '@/ui/kit';

type PropsBoton = Omit<TabTriggerSlotProps, 'ref'> & Pick<ComponentProps<typeof Pressable>, 'ref'> & { etiqueta: string };

function BotonPestana({ etiqueta, isFocused, ...props }: PropsBoton) {
  return (
    <Pressable {...props} style={({ pressed }) => [s.boton, isFocused && s.botonActivo, pressed && { opacity: 0.7 }]}>
      <Text style={[s.texto, isFocused && s.textoActivo]}>{etiqueta}</Text>
    </Pressable>
  );
}

export default function PestanasPersonal() {
  const { sesion, cargando } = useSesion();
  const abajo = useSafeAreaInsets().bottom;
  if (!cargando && !sesion) return <Redirect href="/entrar" />;
  if (sesion?.rol === 'tablero') return <Redirect href="/tablero" />;

  return (
    <Tabs>
      <TabSlot style={{ flex: 1 }} />
      <TabList asChild>
        <View style={StyleSheet.flatten([s.barra, { paddingBottom: Math.max(abajo, 8) }])}>
          <TabTrigger name="misiones" href="/misiones" asChild>
            <BotonPestana etiqueta="Misiones" />
          </TabTrigger>
          <TabTrigger name="caja" href="/caja" asChild>
            <BotonPestana etiqueta="Caja" />
          </TabTrigger>
          <TabTrigger name="movilidad" href="/movilidad" asChild>
            <BotonPestana etiqueta="Movilidad" />
          </TabTrigger>
        </View>
      </TabList>
    </Tabs>
  );
}

const s = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingTop: 8,
    backgroundColor: C.tarjeta,
    borderTopWidth: 1,
    borderTopColor: C.linea,
  },
  boton: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10 },
  botonActivo: { backgroundColor: C.acentoSuave },
  texto: { fontSize: 15, fontWeight: '600', color: C.suave },
  textoActivo: { color: C.acento, fontWeight: '800' },
});
