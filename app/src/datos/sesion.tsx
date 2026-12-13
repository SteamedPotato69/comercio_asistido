// Contexto de la app: qué fuente de datos se usa (Firebase o demostración) y quién entró.
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from 'react';

import { firebaseConfigurado } from './config-firebase';
import { crearFuenteDemo } from './fuente-demo';
import type { Baja, FuenteDatos, Sesion } from './tipos';

interface ValorSesion {
  fuente: FuenteDatos;
  sesion: Sesion | null;
  cargando: boolean;
  firebaseDisponible: boolean;
  /** Cambia entre Firebase y el modo demostración (cierra la sesión de la fuente anterior). */
  usarFuente: (tipo: 'firebase' | 'demo') => FuenteDatos;
}

const Contexto = createContext<ValorSesion | null>(null);

let demo: FuenteDatos | null = null;
let firebase: FuenteDatos | null = null;

function obtener(tipo: 'firebase' | 'demo'): FuenteDatos {
  if (tipo === 'firebase' && firebaseConfigurado) {
    // Import diferido: sin .env.local, Firebase ni siquiera se inicializa.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    firebase ??= (require('./fuente-firebase') as typeof import('./fuente-firebase')).crearFuenteFirebase();
    return firebase;
  }
  demo ??= crearFuenteDemo();
  return demo;
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [fuente, setFuente] = useState<FuenteDatos>(() => obtener(firebaseConfigurado ? 'firebase' : 'demo'));
  // Sesión junto con la fuente que la dio: al cambiar de fuente, hasta que la nueva responda, se está cargando.
  const [estado, setEstado] = useState<{ de: FuenteDatos | null; sesion: Sesion | null }>({ de: null, sesion: null });
  const cargando = estado.de !== fuente;
  const sesion = cargando ? null : estado.sesion;

  useEffect(() => fuente.escucharSesion((s) => setEstado({ de: fuente, sesion: s })), [fuente]);

  const valor = useMemo<ValorSesion>(
    () => ({
      fuente,
      sesion,
      cargando,
      firebaseDisponible: firebaseConfigurado,
      usarFuente: (tipo) => {
        const nueva = obtener(tipo);
        if (nueva !== fuente) {
          void fuente.salir().catch(() => {});
          setFuente(nueva);
        }
        return nueva;
      },
    }),
    [fuente, sesion, cargando],
  );

  return <Contexto value={valor}>{children}</Contexto>;
}

export function useSesion(): ValorSesion {
  const v = use(Contexto);
  if (!v) throw new Error('useSesion fuera de ProveedorSesion');
  return v;
}

/** Suscripción a la fuente: devuelve el último valor y se da de baja al desmontar. */
export function useEscuchar<T>(suscribir: (f: FuenteDatos, cb: (v: T) => void) => Baja, inicial: T, deps: readonly unknown[] = []): T {
  const { fuente, sesion } = useSesion();
  const [valor, setValor] = useState<T>(inicial);
  useEffect(() => {
    if (!sesion) return;
    return suscribir(fuente, setValor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fuente, sesion?.uid, ...deps]);
  return valor;
}

/** Re-render cada `ms` (cuentas regresivas). */
export function useReloj(ms = 1000): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return ahora;
}
