// Firestore del borde (Admin SDK con la cuenta de servicio de C:\dev\secretos).
//
// Vive en el paquete firebase/ a propósito: el servicio de borde (../../borde) importa este archivo
// en vez de instalar su propia copia de firebase-admin. Con dos copias, los valores especiales
// (FieldValue, Timestamp) de una no los reconoce la otra y las escrituras fallan.
import { getFirestore, Timestamp, type Firestore } from "firebase-admin/firestore";
import { appAdmin, cargarConfig } from "../scripts/comun.js";

export type { Firestore, QuerySnapshot, DocumentSnapshot } from "firebase-admin/firestore";
export { Timestamp };

export function abrirFirestore(): { db: Firestore; projectId: string } {
  const cfg = cargarConfig();
  return { db: getFirestore(appAdmin(cfg)), projectId: cfg.projectId };
}
