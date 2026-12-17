// Fuente en vivo: Firestore. Solo lee lo que escribe el borde y pide lo que permiten las reglas
// (reclamar misiones, abrir, cerrar y anular ventas, cambiar el modo si es admin).
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  addDoc,
  type DocumentData,
  type Timestamp,
} from 'firebase/firestore';

import { COL, rutas } from '@/modelo/rutas';
import { TIENDAS, type Rol } from '@/modelo/tipos';

import { abrirFirebase } from './firebase';
import {
  totalVenta,
  type DispositivoVista,
  type EquipoVista,
  type EstanteVista,
  type EventoVista,
  type FuenteDatos,
  type LineaVista,
  type MisionVista,
  type Sesion,
  type VentaVista,
} from './tipos';

const ms = (t: unknown): number => (t && typeof (t as Timestamp).toMillis === 'function' ? (t as Timestamp).toMillis() : typeof t === 'number' ? t : 0);

function aMision(id: string, d: DocumentData): MisionVista {
  const objetivo = (d.objetivo ?? {}) as Record<string, unknown>;
  return {
    id,
    tipo: d.tipo,
    tiendaId: d.tiendaId,
    dispositivoId: d.dispositivoId ?? null,
    texto: typeof objetivo.texto === 'string' ? objetivo.texto : d.tipo,
    estado: d.estado,
    creadaMs: ms(d.creadaEn),
    venceMs: ms(d.venceEn),
    reclamadaPor: d.reclamadaPor ?? null,
    puntos: d.puntos ?? null,
    simulada: d.simulada === true,
  };
}

/** Une varias suscripciones en una sola baja. */
const juntar = (...bajas: (() => void)[]) => () => bajas.forEach((b) => b());

export function crearFuenteFirebase(): FuenteDatos {
  const { auth, db } = abrirFirebase();
  const productos = new Map<string, string>(); // tienda/producto → nombre

  return {
    tipo: 'firebase',

    escucharSesion(cb) {
      return onAuthStateChanged(auth, async (u) => {
        if (!u) return cb(null);
        const t = await u.getIdTokenResult();
        const rol = t.claims.rol as Rol | undefined;
        if (!rol) {
          cb(null);
          await signOut(auth);
          return;
        }
        const s: Sesion = {
          uid: u.uid,
          nombre: u.email ?? 'Cuenta',
          rol,
          equipoId: (t.claims.equipoId as string | undefined) ?? null,
          demo: false,
        };
        cb(s);
      });
    },
    async entrar(correo, clave) {
      await signInWithEmailAndPassword(auth, correo.trim(), clave);
      const t = await auth.currentUser?.getIdTokenResult();
      if (!t?.claims.rol) {
        await signOut(auth);
        throw new Error('Esta cuenta no tiene rol. Corre «npm run usuarios» en firebase/.');
      }
    },
    salir: () => signOut(auth),

    escucharEquipos(cb) {
      const equipos = new Map<string, DocumentData>();
      const totales = new Map<string, number>();
      const emitir = () =>
        cb(
          [...equipos.entries()]
            .filter(([, e]) => e.activo !== false)
            .map(([id, e]): EquipoVista => ({ id, nombre: e.nombre, color: e.color, orden: e.orden ?? 0, total: totales.get(id) ?? 0 }))
            .sort((a, b) => a.orden - b.orden),
        );
      return juntar(
        onSnapshot(collection(db, COL.equipos), (s) => {
          equipos.clear();
          s.docs.forEach((d) => equipos.set(d.id, d.data()));
          emitir();
        }),
        onSnapshot(collection(db, COL.marcadores), (s) => {
          totales.clear();
          s.docs.forEach((d) => totales.set(d.id, Number(d.data().total ?? 0)));
          emitir();
        }),
      );
    },

    escucharMisiones(cb) {
      let activas: MisionVista[] = [];
      let cerradas: MisionVista[] = [];
      const emitir = () => cb([...activas, ...cerradas].sort((a, b) => b.creadaMs - a.creadaMs));
      const col = collection(db, COL.misiones);
      return juntar(
        onSnapshot(query(col, where('estado', 'in', ['abierta', 'reclamada']), orderBy('creadaEn', 'desc'), limit(20)), (s) => {
          activas = s.docs.map((d) => aMision(d.id, d.data()));
          emitir();
        }),
        onSnapshot(query(col, where('estado', '==', 'cumplida'), orderBy('creadaEn', 'desc'), limit(8)), (s) => {
          cerradas = s.docs.map((d) => aMision(d.id, d.data()));
          emitir();
        }),
      );
    },
    async reclamar(misionId) {
      const u = auth.currentUser;
      if (!u) throw new Error('Inicia sesión');
      const equipoId = (await u.getIdTokenResult()).claims.equipoId as string | undefined;
      if (!equipoId) throw new Error('Esta cuenta no pertenece a un equipo');
      await updateDoc(doc(db, rutas.mision(misionId)), {
        estado: 'reclamada',
        reclamadaPor: { uid: u.uid, equipoId },
        reclamadaEn: serverTimestamp(),
      });
    },

    escucharDispositivos(cb) {
      const porTienda = new Map<string, DispositivoVista[]>();
      return juntar(
        ...TIENDAS.map((t) =>
          onSnapshot(collection(db, rutas.sub(t, 'dispositivos')), (s) => {
            porTienda.set(
              t,
              s.docs.map((d) => {
                const x = d.data();
                return { tiendaId: t, codigo: d.id, nombre: x.nombre, tipo: x.tipo, radio: x.radio, estado: x.estado ?? 'desconocido', opcional: x.opcional === true };
              }),
            );
            cb(TIENDAS.flatMap((k) => porTienda.get(k) ?? []));
          }),
        ),
      );
    },

    escucharEventos(tiendas, cb) {
      const porTienda = new Map<string, EventoVista[]>();
      return juntar(
        ...tiendas.map((t) =>
          onSnapshot(query(collection(db, rutas.sub(t, 'eventos')), orderBy('ts', 'desc'), limit(25)), (s) => {
            porTienda.set(
              t,
              s.docs.map((d) => {
                const x = d.data();
                return { id: d.id, tiendaId: t, dispositivoId: x.dispositivoId, tipo: x.tipo, ts: ms(x.ts), payload: x.payload ?? {}, simulado: x.simulado === true };
              }),
            );
            cb(
              tiendas
                .flatMap((k) => porTienda.get(k) ?? [])
                .sort((a, b) => b.ts - a.ts)
                .slice(0, 30),
            );
          }),
        ),
      );
    },

    escucharEstantes(cb) {
      const prod = new Map<string, DocumentData>();
      let estantes: { id: string; d: DocumentData }[] = [];
      const emitir = () =>
        cb(
          estantes.map(({ id, d }): EstanteVista => {
            const p = prod.get(d.productoId);
            return {
              tiendaId: 'barrio',
              estanteId: id,
              nombre: d.nombre,
              productoId: d.productoId,
              nombreProducto: p?.nombre ?? d.productoId,
              unidades: d.unidadesExhibidas ?? null,
              capacidad: d.capacidad_und ?? 0,
              umbral: p?.umbralMin ?? 0,
            };
          }),
        );
      return juntar(
        onSnapshot(collection(db, rutas.sub('barrio', 'productos')), (s) => {
          prod.clear();
          s.docs.forEach((d) => {
            prod.set(d.id, d.data());
            productos.set(`barrio/${d.id}`, d.data().nombre);
          });
          emitir();
        }),
        onSnapshot(collection(db, rutas.sub('barrio', 'estantes')), (s) => {
          estantes = s.docs.map((d) => ({ id: d.id, d: d.data() }));
          emitir();
        }),
      );
    },

    escucharVentaAbierta(tiendaId, cajaId, cb) {
      let bajaLineas: (() => void) | null = null;
      let ventaId: string | null = null;
      const bajaProductos = onSnapshot(collection(db, rutas.sub(tiendaId, 'productos')), (s) =>
        s.docs.forEach((d) => productos.set(`${tiendaId}/${d.id}`, d.data().nombre)),
      );
      // Igualdad en dos campos: no necesita índice compuesto. Se ordena aquí.
      const q = query(collection(db, rutas.sub(tiendaId, 'ventas')), where('estado', '==', 'abierta'), where('cajaId', '==', cajaId));
      const bajaVentas = onSnapshot(q, (s) => {
        const ultima = s.docs.map((d) => ({ id: d.id, d: d.data() })).sort((a, b) => ms(b.d.abiertaEn) - ms(a.d.abiertaEn))[0];
        if (!ultima) {
          bajaLineas?.();
          bajaLineas = null;
          ventaId = null;
          return cb(null);
        }
        const base: Omit<VentaVista, 'lineas'> = {
          id: ultima.id,
          tiendaId,
          cajaId,
          estado: 'abierta',
          equipoId: ultima.d.equipoId ?? null,
          actorUid: ultima.d.actorUid,
          abiertaMs: ms(ultima.d.abiertaEn) || Date.now(),
        };
        if (ventaId === ultima.id) return;
        bajaLineas?.();
        ventaId = ultima.id;
        cb({ ...base, lineas: [] });
        bajaLineas = onSnapshot(collection(db, `${rutas.sub(tiendaId, 'ventas')}/${ultima.id}/lineas`), (ls) => {
          const lineas: LineaVista[] = ls.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              productoId: x.productoId,
              nombre: productos.get(`${tiendaId}/${x.productoId}`) ?? x.productoId,
              cantidad: x.cantidad,
              precioUnit: x.precioUnit,
              fuente: x.fuente,
            };
          });
          cb({ ...base, lineas });
        });
      });
      return () => {
        bajaLineas?.();
        bajaVentas();
        bajaProductos();
      };
    },
    async abrirVenta(tiendaId, cajaId) {
      const u = auth.currentUser;
      if (!u) throw new Error('Inicia sesión');
      const equipoId = ((await u.getIdTokenResult()).claims.equipoId as string | undefined) ?? null;
      await addDoc(collection(db, rutas.sub(tiendaId, 'ventas')), {
        cajaId,
        estado: 'abierta',
        total: 0,
        actorUid: u.uid,
        equipoId,
        abiertaEn: serverTimestamp(),
      });
    },
    async cerrarVenta(v) {
      const u = auth.currentUser;
      if (!u) throw new Error('Inicia sesión');
      // Cierre + salida de inventario (movimientos VENTA) en una sola escritura atómica.
      const lote = writeBatch(db);
      lote.update(doc(db, `${rutas.sub(v.tiendaId, 'ventas')}/${v.id}`), { estado: 'cerrada', total: totalVenta(v), cerradaEn: serverTimestamp() });
      const porProducto = new Map<string, number>();
      for (const l of v.lineas) porProducto.set(l.productoId, (porProducto.get(l.productoId) ?? 0) + l.cantidad);
      for (const [productoId, cantidad] of porProducto) {
        lote.set(doc(collection(db, rutas.sub(v.tiendaId, 'movimientos'))), {
          tipo: 'VENTA',
          productoId,
          cantidad: -cantidad,
          fuente: 'nfc',
          ventaId: v.id,
          actorUid: u.uid,
          ts: serverTimestamp(),
        });
      }
      await lote.commit();
    },
    async anularVenta(v) {
      await updateDoc(doc(db, `${rutas.sub(v.tiendaId, 'ventas')}/${v.id}`), { estado: 'anulada', total: 0 });
    },

    escucharModo(cb) {
      return onSnapshot(doc(db, rutas.configJuego()), (d) => cb(d.data()?.modo === 'demo' ? 'demo' : 'normal'));
    },
    async cambiarModo(m) {
      await setDoc(doc(db, rutas.configJuego()), { modo: m }, { merge: true });
    },
  };
}

