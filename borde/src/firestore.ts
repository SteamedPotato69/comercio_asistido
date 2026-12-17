// Lo que el borde ESCUCHA de Firestore (lo que escriben el admin y la app):
// reglas, modo de juego, equipos, equipo en turno, productos, estantes, ventas abiertas y movimientos.
// De los movimientos deriva el stock (diseño §6.2: el stock es la suma del libro de movimientos).
// Cuota: son ≈ 20 documentos pequeños; cada cambio cuesta una lectura.
import type { Firestore } from "../../firebase/borde/conexion.js";
import type { Equipo, Estante, Producto, Regla, Tienda } from "../../firebase/modelo/tipos.js";
import { TIENDAS } from "../../firebase/modelo/tipos.js";
import { COL, rutas } from "../../firebase/modelo/rutas.js";
import type { EstadoNegocio } from "./estado.js";
import type { MisionActiva, MotorJuego } from "./motor.js";
import type { Salida } from "./nucleo.js";

type Registrar = (linea: string) => void;

export function escucharNegocio(db: Firestore, estado: EstadoNegocio, salida: Salida, registrar: Registrar): () => void {
  const bajas: Array<() => void> = [];
  const error = (que: string) => (e: Error) => registrar(`  ! Firestore (${que}): ${e.message.split("\n")[0]}`);

  bajas.push(
    db.collection(COL.reglas).onSnapshot((s) => {
      if (s.empty) return; // sin sembrar: se quedan las de la semilla
      estado.reglas = Object.fromEntries(s.docs.map((d) => [d.id, d.data() as Regla]));
      estado.cambio();
    }, error("reglas")),
  );
  bajas.push(
    db.doc(rutas.configJuego()).onSnapshot((d) => {
      const modo = d.data()?.modo === "demo" ? "demo" : "normal";
      if (modo !== estado.modo) {
        estado.modo = modo;
        estado.cambio();
      }
    }, error("config/juego")),
  );
  bajas.push(
    db.collection(COL.equipos).onSnapshot((s) => {
      estado.equipos.clear();
      for (const d of s.docs) estado.equipos.set(d.id, d.data() as Equipo);
      estado.cambio();
    }, error("equipos")),
  );

  const stockEscrito = new Map<string, number>();
  for (const t of TIENDAS) {
    bajas.push(
      db.doc(rutas.tienda(t)).onSnapshot((d) => {
        estado.equipoEnTurno.set(t, (d.data() as Tienda | undefined)?.equipoEnTurno ?? null);
      }, error(`tiendas/${t}`)),
    );
    bajas.push(
      db.collection(rutas.sub(t, "productos")).onSnapshot((s) => {
        for (const k of [...estado.productos.keys()]) if (k.startsWith(`${t}/`)) estado.productos.delete(k);
        for (const d of s.docs) {
          const p = d.data() as Producto;
          estado.productos.set(`${t}/${d.id}`, {
            tiendaId: t,
            productoId: d.id,
            nombre: p.nombre,
            precio: p.precio,
            nfcUid: p.nfcUid ?? null,
            pesoUnitario_g: p.pesoUnitario_g,
            umbralMin: p.umbralMin,
          });
        }
        estado.cambio();
      }, error(`${t}/productos`)),
    );
    bajas.push(
      db.collection(rutas.sub(t, "estantes")).onSnapshot((s) => {
        for (const k of [...estado.estantes.keys()]) if (k.startsWith(`${t}/`)) estado.estantes.delete(k);
        for (const d of s.docs) {
          const e = d.data() as Estante;
          estado.estantes.set(`${t}/${d.id}`, { tiendaId: t, estanteId: d.id, dispositivoId: e.dispositivoId, productoId: e.productoId, tara_g: e.tara_g ?? 0 });
        }
        estado.cambio();
      }, error(`${t}/estantes`)),
    );
    bajas.push(
      db
        .collection(rutas.sub(t, "ventas"))
        .where("estado", "==", "abierta")
        .onSnapshot((s) => {
          for (const k of [...estado.ventas.keys()]) if (k.startsWith(`${t}|`)) estado.ventas.delete(k);
          for (const d of s.docs) {
            const v = d.data();
            const clave = `${t}|${String(v.cajaId)}`;
            const abiertaMs = typeof v.abiertaEn?.toMillis === "function" ? (v.abiertaEn.toMillis() as number) : Date.now();
            const previa = estado.ventas.get(clave);
            // Si hay dos abiertas en la misma caja, manda la más reciente.
            if (!previa || abiertaMs > previa.abiertaMs) {
              estado.ventas.set(clave, { ventaId: d.id, equipoId: (v.equipoId as string | null) ?? null, actorUid: String(v.actorUid ?? ""), abiertaMs });
            }
          }
          registrar(`  Ventas abiertas en ${t}: ${s.size}`);
        }, error(`${t}/ventas`)),
    );
    bajas.push(
      db.collection(rutas.sub(t, "movimientos")).onSnapshot((s) => {
        const suma = new Map<string, number>();
        for (const d of s.docs) {
          const m = d.data();
          if (typeof m.productoId !== "string" || typeof m.cantidad !== "number") continue;
          suma.set(m.productoId, (suma.get(m.productoId) ?? 0) + m.cantidad);
        }
        const ops = [];
        for (const [productoId, unidades] of suma) {
          const clave = `${t}/${productoId}`;
          if (stockEscrito.get(clave) === unidades) continue;
          stockEscrito.set(clave, unidades);
          ops.push({ op: "stock", datos: [t, productoId, unidades, Date.now()] });
        }
        if (ops.length) {
          registrar(`  Stock de ${t}: ${[...suma].map(([p, u]) => `${p}=${u}`).join(" ")}`);
          salida(ops);
        }
      }, error(`${t}/movimientos`)),
    );
  }
  return () => {
    for (const b of bajas) b();
  };
}

/** Al arrancar: misiones abiertas o reclamadas que dejó una ejecución anterior. */
export async function restaurarMisiones(db: Firestore, motor: MotorJuego): Promise<number> {
  const s = await db.collection(COL.misiones).where("estado", "in", ["abierta", "reclamada"]).get();
  const activas: MisionActiva[] = s.docs.map((d) => {
    const m = d.data();
    return {
      misionId: d.id,
      reglaId: String(m.reglaId),
      tipo: m.tipo,
      tiendaId: String(m.tiendaId),
      dispositivoId: (m.dispositivoId as string | null) ?? null,
      creadaMs: m.creadaEn.toMillis() as number,
      venceMs: m.venceEn.toMillis() as number,
    };
  });
  motor.restaurar(activas);
  return activas.length;
}
