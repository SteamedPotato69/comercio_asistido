// Consultas y acciones del juego que respetan las reglas de seguridad (firestore.rules).
// Copia también la carpeta modelo\ del paquete firebase a app\src\modelo.
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import { COL, rutas } from "../modelo/rutas";
import type { Claims, Marcador, Mision } from "../modelo/tipos";
import { auth, db } from "./firebase";

export const entrar = (correo: string, clave: string) => signInWithEmailAndPassword(auth, correo, clave);
export const salir = () => signOut(auth);

/** Usuario y claims (rol, equipo). Los claims vienen del token: no cuestan lecturas. */
export function escucharSesion(cb: (u: { user: User; claims: Claims } | null) => void): Unsubscribe {
  return onAuthStateChanged(auth, async (user) => {
    if (!user) return cb(null);
    const t = await user.getIdTokenResult();
    cb({ user, claims: { rol: t.claims.rol as Claims["rol"], equipoId: t.claims.equipoId as string | undefined } });
  });
}

/** Marcadores en vivo (tablero). Cuesta 1 lectura por marcador que cambia. */
export function escucharMarcadores(cb: (m: Array<Marcador & { equipoId: string }>) => void): Unsubscribe {
  return onSnapshot(collection(db, COL.marcadores), (s) =>
    cb(s.docs.map((d) => ({ equipoId: d.id, ...(d.data() as Marcador) }))),
  );
}

/** Misiones abiertas o reclamadas, las más nuevas primero (usa el índice estado + creadaEn). */
export function escucharMisionesActivas(cb: (m: Array<Mision & { id: string }>) => void): Unsubscribe {
  const q = query(collection(db, COL.misiones), where("estado", "in", ["abierta", "reclamada"]), orderBy("creadaEn", "desc"), limit(20));
  return onSnapshot(q, (s) => cb(s.docs.map((d) => ({ id: d.id, ...(d.data() as Mision) }))));
}

/** abierta → reclamada para MI equipo. Las reglas rechazan cualquier otra cosa. */
export async function reclamarMision(misionId: string): Promise<void> {
  const u = auth.currentUser;
  if (!u) throw new Error("Inicia sesión");
  const equipoId = (await u.getIdTokenResult()).claims.equipoId as string | undefined;
  if (!equipoId) throw new Error("Esta cuenta no pertenece a un equipo");
  await updateDoc(doc(db, rutas.mision(misionId)), {
    estado: "reclamada",
    reclamadaPor: { uid: u.uid, equipoId },
    reclamadaEn: serverTimestamp(),
  });
}

/** Abre una venta en una caja (p. ej. T-E04). Las líneas NFC las agrega el borde. */
export async function abrirVenta(tiendaId: string, cajaId: string): Promise<string> {
  const u = auth.currentUser;
  if (!u) throw new Error("Inicia sesión");
  const equipoId = ((await u.getIdTokenResult()).claims.equipoId as string | undefined) ?? null;
  const r = await addDoc(collection(db, rutas.sub(tiendaId, "ventas")), {
    cajaId,
    estado: "abierta",
    total: 0,
    actorUid: u.uid,
    equipoId,
    abiertaEn: serverTimestamp(),
  });
  return r.id;
}
