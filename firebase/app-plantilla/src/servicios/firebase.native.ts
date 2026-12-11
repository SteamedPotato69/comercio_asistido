// Firebase para Android (Expo Go). Solo SDK JS: Expo Go no trae módulos nativos de terceros
// como @react-native-firebase (diseño §3).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth, type Auth } from "firebase/auth";
// getReactNativePersistence existe en el build «react-native» de @firebase/auth, que es el que Metro
// carga en Android; los tipos públicos de firebase/auth no lo declaran (por eso la marca).
// @ts-expect-error -- ver comentario anterior
import { getReactNativePersistence } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { firebaseConfig } from "./configFirebase";

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Sin esto la sesión se pierde cada vez que se cierra la app.
function crearAuth(): Auth {
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app); // recarga en caliente: ya estaba inicializado
  }
}
export const auth = crearAuth();

// En el teléfono la caché es en memoria (la cola sin conexión en el celular quedó fuera de alcance).
export const db = getFirestore(app);
