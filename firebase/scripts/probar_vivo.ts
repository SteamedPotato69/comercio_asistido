// npm run probar:vivo — prueba de punta a punta contra TU proyecto real de Firebase.
//
// Qué comprueba (todo queda en logs\probar_vivo_<fecha>.log, sin claves):
//  A. Reglas de seguridad desplegadas: con una cuenta de equipo temporal (SDK cliente, el mismo de
//     la app), intenta lo prohibido (escribir puntos, marcadores, eventos, stock; reclamar para otro
//     equipo; editar movimientos) y lo permitido (reclamar su misión, abrir venta, registrar entrada).
//  B. Escritor del borde (Admin SDK): idempotencia de eventos y puntos, y que una misión reclamada
//     se pague una sola vez con su bono.
//  C. Latencia borde → Firestore → cliente: 10 escrituras al marcador y el tiempo hasta que el
//     listener del cliente las ve (la parte de NFR1 que depende de Firebase).
// Al final borra todo lo que creó (tienda «prueba», misiones, puntos, marcador y la cuenta temporal).
// Gasto aproximado: ≈ 60 escrituras y ≈ 60 lecturas (0,3 % de la cuota diaria).
import { deleteApp, initializeApp as iniciarCliente } from "firebase/app";
import { getAuth as authCliente, getIdTokenResult, signInWithEmailAndPassword, signOut } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore as firestoreCliente,
  onSnapshot,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
} from "firebase/firestore";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { EscritorFirestore } from "../borde/escritor.js";
import { rutas } from "../modelo/rutas.js";
import type { Evento } from "../modelo/tipos.js";
import { Registro, appAdmin, cargarConfig, generarClave, mensajeError } from "./comun.js";

const reg = new Registro("probar_vivo");
const T = "prueba"; // tienda de pruebas
const EQ = "prueba"; // equipo de pruebas
const corrida = Date.now().toString(36);
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function esperado(nombre: string, debe: "permitido" | "denegado", fn: () => Promise<unknown>) {
  try {
    await fn();
    if (debe === "permitido") reg.bien(`${nombre}: permitido`);
    else reg.mal(`${nombre}: SE PERMITIÓ y debía negarse`);
  } catch (e) {
    const codigo = (e as { code?: string }).code;
    if (debe === "denegado" && codigo === "permission-denied") reg.bien(`${nombre}: denegado`);
    else reg.mal(`${nombre}: ${codigo ?? ""} ${mensajeError(e)}`);
  }
}

function percentil(xs: number[], p: number): number {
  const o = [...xs].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.ceil((p / 100) * o.length) - 1)] ?? NaN;
}

async function main() {
  const cfg = cargarConfig();
  const admin = appAdmin(cfg);
  const db = getFirestore(admin);
  const authAdmin = getAuth(admin);
  const escritor = new EscritorFirestore(db);
  reg.info(`Proyecto: ${cfg.projectId} · corrida ${corrida}`);

  if (!(await db.doc(rutas.configJuego()).get()).exists) {
    reg.info("Aviso: no existe config/juego. ¿Corriste npm run sembrar? (La prueba sigue: no lo necesita.)");
  }

  // ---------- Cuenta temporal de equipo ----------
  const correo = `prueba-${corrida}@comercio.test`;
  const clave = generarClave();
  const u = await authAdmin.createUser({ email: correo, password: clave, displayName: "Prueba automática" });
  await authAdmin.setCustomUserClaims(u.uid, { rol: "personal", equipoId: EQ });

  const cliente = iniciarCliente(cfg.web, `prueba-${corrida}`);
  const authC = authCliente(cliente);
  const dbC = firestoreCliente(cliente);
  const ids = { m1: `prueba__m1-${corrida}`, m2: `prueba__m2-${corrida}` };
  let desuscribir: (() => void) | undefined;

  try {
    reg.info("\nA. Reglas de seguridad (cuenta de equipo, SDK cliente)");
    const cred = await signInWithEmailAndPassword(authC, correo, clave);
    const token = await getIdTokenResult(cred.user, true);
    if (token.claims.rol === "personal" && token.claims.equipoId === EQ) reg.bien("Inicio de sesión con rol y equipo en el token");
    else reg.mal(`El token no trae el rol/equipo esperado: ${JSON.stringify({ rol: token.claims.rol, equipoId: token.claims.equipoId })}`);

    // Misiones de prueba creadas por el borde.
    const ahora = Date.now();
    await escritor.crearMision({ reglaId: "prueba", tipo: "asistencia", tiendaId: T, dispositivoId: "A-E01", objetivo: {}, eventoOrigenId: `m1-${corrida}`, ts: ahora, ventana_s: 300 });
    await escritor.crearMision({ reglaId: "prueba", tipo: "asistencia", tiendaId: T, dispositivoId: "A-E01", objetivo: {}, eventoOrigenId: `m2-${corrida}`, ts: ahora, ventana_s: 300 });

    await esperado("Leer marcadores", "permitido", () => getDoc(doc(dbC, rutas.marcador("azul"))));
    await esperado("Escribir puntos desde la app", "denegado", () => setDoc(doc(dbC, rutas.punto(`trampa-${corrida}`)), { equipoId: EQ, puntos: 1000 }));
    await esperado("Escribir el marcador desde la app", "denegado", () => setDoc(doc(dbC, rutas.marcador(EQ)), { total: 1000 }));
    await esperado("Inventar un evento desde la app", "denegado", () => setDoc(doc(dbC, rutas.evento(T, `x-${corrida}`)), { tipo: "estante.repuesto" }));
    await esperado("Cambiar el stock desde la app", "denegado", () => setDoc(doc(dbC, rutas.stock(T, "P1")), { unidades: 99 }));
    await esperado("Crear una misión desde la app", "denegado", () => setDoc(doc(dbC, rutas.mision(`x-${corrida}`)), { estado: "abierta" }));
    await esperado("Marcar una misión como cumplida desde la app", "denegado", () => updateDoc(doc(dbC, rutas.mision(ids.m2)), { estado: "cumplida" }));
    await esperado("Reclamar una misión para OTRO equipo", "denegado", () =>
      updateDoc(doc(dbC, rutas.mision(ids.m2)), { estado: "reclamada", reclamadaPor: { uid: cred.user.uid, equipoId: "azul" }, reclamadaEn: serverTimestamp() }),
    );
    await esperado("Reclamar una misión para su equipo", "permitido", () =>
      updateDoc(doc(dbC, rutas.mision(ids.m1)), { estado: "reclamada", reclamadaPor: { uid: cred.user.uid, equipoId: EQ }, reclamadaEn: serverTimestamp() }),
    );
    await esperado("Reclamar otra vez la misma misión", "denegado", () =>
      updateDoc(doc(dbC, rutas.mision(ids.m1)), { estado: "reclamada", reclamadaPor: { uid: cred.user.uid, equipoId: EQ }, reclamadaEn: serverTimestamp() }),
    );

    let ventaId = "";
    await esperado("Abrir una venta", "permitido", async () => {
      const r = await addDoc(collection(dbC, rutas.sub(T, "ventas")), {
        cajaId: "T-E04", estado: "abierta", total: 0, actorUid: cred.user.uid, equipoId: EQ, abiertaEn: serverTimestamp(),
      });
      ventaId = r.id;
    });
    if (ventaId) {
      await esperado("Agregar una línea manual a la venta abierta", "permitido", () =>
        addDoc(collection(dbC, `${rutas.sub(T, "ventas")}/${ventaId}/lineas`), { productoId: "P1", cantidad: 1, precioUnit: 4500, fuente: "manual" }),
      );
      await esperado("Agregar una línea «nfc» desde la app", "denegado", () =>
        addDoc(collection(dbC, `${rutas.sub(T, "ventas")}/${ventaId}/lineas`), { productoId: "P1", cantidad: 1, precioUnit: 4500, fuente: "nfc" }),
      );
      await esperado("Cerrar la venta", "permitido", () =>
        updateDoc(doc(dbC, rutas.doc(T, "ventas", ventaId)), { estado: "cerrada", total: 4500, cerradaEn: serverTimestamp() }),
      );
      await esperado("Anular una venta cerrada sin ser admin", "denegado", () =>
        updateDoc(doc(dbC, rutas.doc(T, "ventas", ventaId)), { estado: "anulada" }),
      );
    }

    let movId = "";
    await esperado("Registrar una ENTRADA de inventario", "permitido", async () => {
      const r = await addDoc(collection(dbC, rutas.sub(T, "movimientos")), {
        tipo: "ENTRADA", productoId: "P1", cantidad: 5, fuente: "app", actorUid: cred.user.uid, ts: serverTimestamp(),
      });
      movId = r.id;
    });
    if (movId) {
      await esperado("Editar un movimiento (libro inmutable)", "denegado", () => updateDoc(doc(dbC, rutas.doc(T, "movimientos", movId)), { cantidad: 500 }));
      await esperado("Borrar un movimiento (libro inmutable)", "denegado", () => deleteDoc(doc(dbC, rutas.doc(T, "movimientos", movId))));
    }
    await esperado("Registrar un AJUSTE desde la app", "denegado", () =>
      addDoc(collection(dbC, rutas.sub(T, "movimientos")), {
        tipo: "AJUSTE", productoId: "P1", cantidad: -3, fuente: "app", actorUid: cred.user.uid, ts: serverTimestamp(),
      }),
    );

    // ---------- B. Escritor del borde ----------
    reg.info("\nB. Escritor del borde (Admin SDK): idempotencia y pago único");
    const ev: Evento = {
      eventoId: `A-E01:asistencia.atendida:${ahora}`,
      tipo: "asistencia.atendida",
      tiendaId: T,
      dispositivoId: "A-E01",
      ts: ahora,
      payload: { accion: "double" },
      fuente: "zigbee",
    };
    const e1 = await escritor.evento(ev);
    const e2 = await escritor.evento(ev);
    if (e1 === "creado" && e2 === "ya_existia") reg.bien("Evento repetido no se duplica (creado → ya_existia)");
    else reg.mal(`Evento: ${e1} → ${e2}`);

    const c1 = await escritor.cumplirMision(ids.m1, { eventoId: ev.eventoId, ts: Date.now(), puntos: 30, bonoRapido: 15 });
    const c2 = await escritor.cumplirMision(ids.m1, { eventoId: ev.eventoId, ts: Date.now(), puntos: 30, bonoRapido: 15 });
    if (c1.resultado === "pagada" && c1.puntos === 45 && c2.resultado === "ya_cumplida") reg.bien("Misión reclamada: paga 30 + 15 de bono una sola vez");
    else reg.mal(`Cumplir misión: ${JSON.stringify(c1)} → ${JSON.stringify(c2)}`);

    const c3 = await escritor.cumplirMision(ids.m2, { eventoId: `otro-${corrida}`, ts: Date.now(), puntos: 30, bonoRapido: 15 });
    if (c3.resultado === "cumplida_sin_reclamo") reg.bien("Misión sin reclamar: se cumple sin puntos (antitrampa)");
    else reg.mal(`Misión sin reclamar: ${JSON.stringify(c3)}`);

    const p1 = await escritor.puntosDirectos({ origenId: `venta-${corrida}`, equipoId: EQ, uid: cred.user.uid, puntos: 2, motivo: "venta", eventoId: `venta-${corrida}`, ts: Date.now() });
    const p2 = await escritor.puntosDirectos({ origenId: `venta-${corrida}`, equipoId: EQ, uid: cred.user.uid, puntos: 2, motivo: "venta", eventoId: `venta-${corrida}`, ts: Date.now() });
    const total = (await db.doc(rutas.marcador(EQ)).get()).data()?.total;
    if (p1 === "creado" && p2 === "ya_existia" && total === 47) reg.bien("Puntos directos idempotentes; marcador = 45 + 2 = 47");
    else reg.mal(`Puntos directos: ${p1} → ${p2}; marcador ${total} (esperado 47)`);

    // ---------- C. Latencia ----------
    reg.info("\nC. Latencia borde → Firestore → cliente (10 muestras)");
    let ultimo = typeof total === "number" ? total : 0;
    const esperas: Array<{ meta: number; resolver: () => void }> = [];
    desuscribir = onSnapshot(doc(dbC, rutas.marcador(EQ)), (s) => {
      const v = s.data()?.total as number | undefined;
      if (typeof v !== "number") return;
      for (const e of esperas.filter((x) => v >= x.meta)) {
        e.resolver();
        esperas.splice(esperas.indexOf(e), 1);
      }
    });
    await esperar(1500); // primera instantánea
    const escritura: number[] = [];
    const extremo: number[] = [];
    for (let i = 1; i <= 10; i++) {
      const meta = ++ultimo;
      const llego = new Promise<void>((resolver, rechazar) => {
        esperas.push({ meta, resolver });
        setTimeout(() => rechazar(new Error("el cliente no vio el cambio en 10 s")), 10_000);
      });
      const t0 = performance.now();
      await escritor.puntosDirectos({ origenId: `lat-${corrida}-${i}`, equipoId: EQ, uid: null, puntos: 1, motivo: "latencia", eventoId: `lat-${corrida}-${i}`, ts: Date.now() });
      escritura.push(performance.now() - t0);
      await llego;
      extremo.push(performance.now() - t0);
      await esperar(300);
    }
    const f = (x: number) => `${Math.round(x)} ms`;
    reg.info(`  Escritura del borde: p50 ${f(percentil(escritura, 50))} · p95 ${f(percentil(escritura, 95))}`);
    reg.info(`  Hasta el cliente:    p50 ${f(percentil(extremo, 50))} · p95 ${f(percentil(extremo, 95))} · máx ${f(Math.max(...extremo))}`);
    if (percentil(extremo, 95) <= 1500) reg.bien("Latencia p95 ≤ 1,5 s: deja ≥ 0,5 s para sensor → borde (NFR1: ≤ 2 s)");
    else reg.mal("Latencia p95 > 1,5 s: revisa la red (¿Wi-Fi del laboratorio?) o la ubicación de la base de datos");

    // Sin sesión no se lee nada.
    desuscribir();
    desuscribir = undefined;
    await signOut(authC);
    await esperado("Leer sin iniciar sesión", "denegado", () => getDoc(doc(dbC, rutas.marcador("azul"))));
  } finally {
    reg.info("\nLimpieza");
    try {
      desuscribir?.();
      await terminate(dbC);
      await deleteApp(cliente);
      await db.recursiveDelete(db.doc(rutas.tienda(T)));
      for (const id of Object.values(ids)) await db.doc(rutas.mision(id)).delete();
      const puntos = await db.collection("puntos").where("equipoId", "==", EQ).get();
      const lote = db.batch();
      puntos.forEach((d) => lote.delete(d.ref));
      lote.delete(db.doc(rutas.marcador(EQ)));
      await lote.commit();
      await authAdmin.deleteUser(u.uid);
      reg.info(`  Borrados: tienda «${T}», 2 misiones, ${puntos.size} entradas de puntos, marcador «${EQ}» y la cuenta temporal.`);
    } catch (e) {
      reg.mal(`Limpieza incompleta: ${mensajeError(e)} (se puede borrar a mano en la consola)`);
    }
  }

  const r = reg.resumen;
  reg.info(`\nResultado: ${r.ok} de ${r.total} pruebas. Registro: ${reg.ruta}`);
  process.exit(r.fallas ? 1 : 0);
}

main().catch((e) => {
  reg.mal(mensajeError(e));
  const s = String(e);
  if (/auth\/operation-not-allowed|CONFIGURATION_NOT_FOUND/i.test(s)) reg.info("→ Activa Authentication → Correo/contraseña (paso 2).");
  if (/NOT_FOUND|database .* does not exist/i.test(s)) reg.info("→ ¿Creaste la base de datos de Firestore (paso 3)?");
  if (/api-key-not-valid|invalid-api-key/i.test(s)) reg.info("→ La configuración web no es correcta: npm run configurar -- --web-nueva");
  reg.info(`Registro: ${reg.ruta}`);
  process.exit(1);
});
