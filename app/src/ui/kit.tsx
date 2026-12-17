// Piezas visuales comunes. Claro para el celular; el tablero usa su propia paleta oscura.
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const C = {
  fondo: '#F4F1EA',
  tarjeta: '#FFFFFF',
  tinta: '#1C1B19',
  suave: '#6E6A62',
  linea: '#E3DED3',
  acento: '#1F4D3A',
  acentoSuave: '#DCE8E1',
  ok: '#1E9E5A',
  aviso: '#C98A00',
  peligro: '#C8402F',
  apagado: '#A39E93',
};

export const COLOR_MISION: Record<string, string> = {
  reposicion: '#2F6FDB',
  asistencia: '#8A4FD1',
  alerta: '#C8402F',
  conteo: '#4B7F52',
};

export const COLOR_ESTADO = { en_linea: C.ok, caido: C.peligro, desconocido: C.apagado } as const;

export function Pantalla({ children, desplazar = true, estilo }: { children: ReactNode; desplazar?: boolean; estilo?: StyleProp<ViewStyle> }) {
  const cuerpo = <View style={[s.cuerpo, estilo]}>{children}</View>;
  return (
    <SafeAreaView style={s.pantalla} edges={['top', 'left', 'right']}>
      {desplazar ? <ScrollView contentContainerStyle={s.desplazable}>{cuerpo}</ScrollView> : cuerpo}
    </SafeAreaView>
  );
}

export function Titulo({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.titulo}>{children}</Text>
      {sub ? <Text style={s.sub}>{sub}</Text> : null}
    </View>
  );
}

export function Texto({ children, suave, negrita, estilo }: { children: ReactNode; suave?: boolean; negrita?: boolean; estilo?: StyleProp<TextStyle> }) {
  return <Text style={[s.texto, suave && { color: C.suave }, negrita && { fontWeight: '700' }, estilo]}>{children}</Text>;
}

export function Seccion({ children }: { children: ReactNode }) {
  return <Text style={s.seccion}>{children}</Text>;
}

export function Tarjeta({ children, borde, estilo }: { children: ReactNode; borde?: string; estilo?: StyleProp<ViewStyle> }) {
  return <View style={[s.tarjeta, borde ? { borderLeftWidth: 5, borderLeftColor: borde } : null, estilo]}>{children}</View>;
}

export function Boton({
  children,
  onPress,
  tipo = 'primario',
  deshabilitado,
  ocupado,
}: {
  children: ReactNode;
  onPress: () => void;
  tipo?: 'primario' | 'secundario' | 'peligro';
  deshabilitado?: boolean;
  ocupado?: boolean;
}) {
  const fondo = tipo === 'primario' ? C.acento : tipo === 'peligro' ? C.peligro : 'transparent';
  const color = tipo === 'secundario' ? C.acento : '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={deshabilitado || ocupado}
      style={({ pressed }) => [
        s.boton,
        { backgroundColor: fondo, borderColor: tipo === 'secundario' ? C.acento : fondo },
        (deshabilitado || ocupado) && { opacity: 0.45 },
        pressed && { opacity: 0.75 },
      ]}>
      {ocupado ? <ActivityIndicator color={color} /> : <Text style={[s.botonTexto, { color }]}>{children}</Text>}
    </Pressable>
  );
}

export function Insignia({ children, color, relleno }: { children: ReactNode; color: string; relleno?: boolean }) {
  return (
    <View style={[s.insignia, { borderColor: color, backgroundColor: relleno ? color : 'transparent' }]}>
      <Text style={[s.insigniaTexto, { color: relleno ? '#FFFFFF' : color }]}>{children}</Text>
    </View>
  );
}

export function Punto({ color, tam = 10 }: { color: string; tam?: number }) {
  return <View style={{ width: tam, height: tam, borderRadius: tam / 2, backgroundColor: color }} />;
}

export function Fila({ children, estilo }: { children: ReactNode; estilo?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, estilo]}>{children}</View>;
}

export function Vacio({ children }: { children: ReactNode }) {
  return <Text style={s.vacio}>{children}</Text>;
}

export function AvisoDemo() {
  return (
    <View style={s.avisoDemo}>
      <Text style={s.avisoDemoTexto}>Modo demostración: datos simulados, sin Firebase</Text>
    </View>
  );
}

const s = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  desplazable: { flexGrow: 1, paddingBottom: 96 },
  cuerpo: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center', padding: 16, gap: 10 },
  titulo: { fontSize: 28, fontWeight: '800', color: C.tinta, letterSpacing: -0.5 },
  sub: { fontSize: 15, color: C.suave, marginTop: 2 },
  texto: { fontSize: 15, lineHeight: 21, color: C.tinta },
  seccion: { fontSize: 13, fontWeight: '700', color: C.suave, textTransform: 'uppercase', letterSpacing: 1, marginTop: 10 },
  tarjeta: { backgroundColor: C.tarjeta, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.linea, gap: 8 },
  boton: { minHeight: 46, borderRadius: 12, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  botonTexto: { fontSize: 16, fontWeight: '700' },
  insignia: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2, alignSelf: 'flex-start' },
  insigniaTexto: { fontSize: 12, fontWeight: '700' },
  vacio: { color: C.suave, fontSize: 15, textAlign: 'center', paddingVertical: 24 },
  avisoDemo: { backgroundColor: '#FFF4D6', borderColor: '#E9C766', borderWidth: 1, borderRadius: 10, paddingVertical: 6, paddingHorizontal: 10 },
  avisoDemoTexto: { color: '#7A5A00', fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
