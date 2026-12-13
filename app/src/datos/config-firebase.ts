// Configuración web de Firebase (Android en Expo Go y web). Sale de app/.env.local, copiado de
// C:\dev\secretos\firebase.env (paso 9 de firebase/LEEME.md). Expo solo inserta las variables
// escritas así, con punto: process.env.EXPO_PUBLIC_X.
// No es secreta (viaja en cualquier app web: la seguridad la dan las reglas y las cuentas), pero
// por la regla del proyecto no va al repositorio. Sin ella, la app ofrece el modo demostración.
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigurado = Boolean(
  firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId,
);
