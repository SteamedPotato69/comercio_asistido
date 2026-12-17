// Inicio de sesión. Con Firebase: correo y contraseña de las cuentas que crea `npm run usuarios`.
// Sin Firebase (o para ensayar): modo demostración, un botón por rol.
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { CUENTAS_DEMO } from '@/datos/fuente-demo';
import { useSesion } from '@/datos/sesion';
import { Boton, C, Pantalla, Seccion, Tarjeta, Texto, Titulo } from '@/ui/kit';

function mensaje(e: unknown): string {
  const codigo = (e as { code?: string })?.code ?? '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-email/.test(codigo)) return 'Correo o contraseña incorrectos.';
  if (/network-request-failed/.test(codigo)) return 'Sin conexión a internet.';
  if (/too-many-requests/.test(codigo)) return 'Demasiados intentos: espera un momento.';
  return e instanceof Error ? e.message : String(e);
}

export default function Entrar() {
  const { sesion, firebaseDisponible, usarFuente } = useSesion();
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  if (sesion) return <Redirect href="/" />;

  async function entrarFirebase() {
    setError(null);
    setOcupado('firebase');
    try {
      await usarFuente('firebase').entrar(correo, clave);
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(null);
    }
  }

  async function entrarDemo(cuenta: string) {
    setError(null);
    setOcupado(cuenta);
    try {
      await usarFuente('demo').entrar(cuenta, '');
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(null);
    }
  }

  return (
    <Pantalla>
      <View style={{ height: 24 }} />
      <Titulo sub="Maqueta de comercio asistido · tienda de barrio, almacén y plaza de mercado">Comercio asistido</Titulo>

      {firebaseDisponible ? (
        <Tarjeta>
          <Seccion>Entrar con tu cuenta</Seccion>
          <TextInput
            style={s.campo}
            placeholder="Correo (p. ej. azul@equipos.comercio.test)"
            placeholderTextColor={C.apagado}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            value={correo}
            onChangeText={setCorreo}
          />
          <TextInput
            style={s.campo}
            placeholder="Contraseña"
            placeholderTextColor={C.apagado}
            secureTextEntry
            value={clave}
            onChangeText={setClave}
            onSubmitEditing={entrarFirebase}
          />
          <Boton onPress={entrarFirebase} ocupado={ocupado === 'firebase'} deshabilitado={!correo || !clave}>
            Entrar
          </Boton>
        </Tarjeta>
      ) : (
        <Tarjeta borde={C.aviso}>
          <Texto negrita>Firebase todavía no está configurado en esta app.</Texto>
          <Texto suave>
            Copia los valores de C:\dev\secretos\firebase.env en app\.env.local (paso 9 de firebase\LEEME.md) y reinicia con «npx expo
            start -c». Mientras tanto, prueba el modo demostración.
          </Texto>
        </Tarjeta>
      )}

      {error ? <Text style={s.error}>{error}</Text> : null}

      <Seccion>Modo demostración (sin Firebase)</Seccion>
      <Texto suave>Datos simulados para ver y ensayar las pantallas. Nada se guarda.</Texto>
      <View style={s.demo}>
        {CUENTAS_DEMO.map((c) => (
          <View key={c.correo} style={{ flexGrow: 1, flexBasis: 140 }}>
            <Boton tipo="secundario" onPress={() => entrarDemo(c.correo)} ocupado={ocupado === c.correo}>
              {c.etiqueta}
            </Boton>
          </View>
        ))}
      </View>
    </Pantalla>
  );
}

const s = StyleSheet.create({
  campo: {
    borderWidth: 1,
    borderColor: C.linea,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: C.tinta,
    backgroundColor: '#FBFAF7',
  },
  error: { color: C.peligro, fontWeight: '600', fontSize: 15 },
  demo: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
