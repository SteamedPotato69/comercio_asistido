// Firebase para Android (Expo Go). Solo SDK JS: Expo Go no trae módulos nativos de terceros.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, type Auth } from 'firebase/auth';
// getReactNativePersistence existe en el build «react-native» de @firebase/auth, que es el que
// Metro carga en Android; los tipos públicos de firebase/auth no lo declaran.
// @ts-expect-error -- ver comentario anterior
import { getReactNativePersistence } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

import { firebaseConfig } from './config-firebase';

let abierto: { auth: Auth; db: Firestore } | null = null;

export function abrirFirebase(): { auth: Auth; db: Firestore } {
  if (abierto) return abierto;
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  let auth: Auth;
  try {
    // Sin esto la sesión se pierde cada vez que se cierra la app.
    auth = initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    auth = getAuth(app); // recarga en caliente: ya estaba inicializado
  }
  abierto = { auth, db: getFirestore(app) };
  return abierto;
}
