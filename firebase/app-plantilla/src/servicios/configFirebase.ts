// Configuración web de Firebase para la app Expo (Android en Expo Go y web).
// Los valores salen de app\.env.local, que se copia de C:\dev\secretos\firebase.env (paso 9 de la guía).
// Expo solo inserta las variables EXPO_PUBLIC_… escritas así, con punto: process.env.EXPO_PUBLIC_X.
// Nota: esta configuración NO es secreta (viaja dentro de cualquier app web); la seguridad la dan
// las reglas de Firestore y las cuentas. Aun así no va al repositorio, por la regla del proyecto.
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

const faltan = Object.entries(firebaseConfig)
  .filter(([k, v]) => !v && k !== "storageBucket")
  .map(([k]) => k);
if (faltan.length) {
  throw new Error(`Falta la configuración de Firebase (${faltan.join(", ")}). Copia firebase.env a app/.env.local y reinicia: npx expo start -c`);
}
