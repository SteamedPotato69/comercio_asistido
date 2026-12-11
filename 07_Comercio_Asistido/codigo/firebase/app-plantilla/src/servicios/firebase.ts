// Firebase para la app WEB (Expo web y Firebase Hosting).
// Metro usa este archivo en web y firebase.native.ts en Android: ambos exportan lo mismo.
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { firebaseConfig } from "./configFirebase";

export const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// En el navegador la sesión persiste sola (IndexedDB).
export const auth = getAuth(app);

// Caché persistente: la app web sigue mostrando datos si se cae internet (diseño §2, no-objetivos).
function crearDb(): Firestore {
  try {
    return initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) });
  } catch {
    return getFirestore(app); // recarga en caliente: ya estaba inicializado
  }
}
export const db = crearDb();
