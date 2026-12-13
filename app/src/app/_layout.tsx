import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { ProveedorSesion } from '@/datos/sesion';
import { C } from '@/ui/kit';

SplashScreen.preventAutoHideAsync();

const tema = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.fondo, primary: C.acento } };

export default function Raiz() {
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return (
    <ThemeProvider value={tema}>
      <ProveedorSesion>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="entrar" />
          <Stack.Screen name="(personal)" />
          <Stack.Screen name="tablero" />
          <Stack.Screen name="control" />
        </Stack>
      </ProveedorSesion>
    </ThemeProvider>
  );
}
