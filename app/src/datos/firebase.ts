// Firebase para la app WEB (Expo web y Firebase Hosting). Metro usa este archivo en web y
// firebase.native.ts en Android: ambos exportan abrirFirebase().
// Se inicializa solo al elegir Firebase: sin .env.local la app funciona en modo demostración.
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

import { firebaseConfig } from './config-firebase';

let abierto: { auth: Auth; db: Firestore } | null = null;

export function abrirFirebase(): { auth: Auth; db: Firestore } {
  if (abierto) return abierto;
  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  let db: Firestore;
  try {
    // Caché persistente: la app web sigue mostrando datos si se cae internet.
    db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    db = getFirestore(app); // recarga en caliente: ya estaba inicializado
  }
  abierto = { auth: getAuth(app), db };
  return abierto;
}
