// COPIA de firebase/modelo/rutas.ts para la app (Metro no importa fuera de app/). Si cambia el original, se vuelve a copiar.
// Rutas de Firestore: un solo lugar para no escribir cadenas a mano en el borde, los scripts y la app.
// Sin dependencias de SDK.

export const COL = {
  config: "config",
  equipos: "equipos",
  usuarios: "usuarios",
  reglas: "reglas",
  misiones: "misiones",
  puntos: "puntos",
  marcadores: "marcadores",
  sesionesDemo: "sesionesDemo",
  tiendas: "tiendas",
} as const;

export const SUB = {
  productos: "productos",
  estantes: "estantes",
  dispositivos: "dispositivos",
  movimientos: "movimientos",
  stock: "stock",
  ventas: "ventas",
  lineas: "lineas",
  eventos: "eventos",
  ajustesPendientes: "ajustesPendientes",
} as const;

export const rutas = {
  configJuego: () => `${COL.config}/juego`,
  equipo: (equipoId: string) => `${COL.equipos}/${equipoId}`,
  usuario: (uid: string) => `${COL.usuarios}/${uid}`,
  regla: (reglaId: string) => `${COL.reglas}/${reglaId}`,
  mision: (misionId: string) => `${COL.misiones}/${misionId}`,
  punto: (puntoId: string) => `${COL.puntos}/${puntoId}`,
  marcador: (equipoId: string) => `${COL.marcadores}/${equipoId}`,
  tienda: (t: string) => `${COL.tiendas}/${t}`,
  sub: (t: string, sub: keyof typeof SUB) => `${COL.tiendas}/${t}/${SUB[sub]}`,
  doc: (t: string, sub: keyof typeof SUB, id: string) => `${COL.tiendas}/${t}/${SUB[sub]}/${id}`,
  evento: (t: string, eventoId: string) => `${COL.tiendas}/${t}/${SUB.eventos}/${eventoId}`,
  dispositivo: (t: string, codigo: string) => `${COL.tiendas}/${t}/${SUB.dispositivos}/${codigo}`,
  estante: (t: string, id: string) => `${COL.tiendas}/${t}/${SUB.estantes}/${id}`,
  stock: (t: string, productoId: string) => `${COL.tiendas}/${t}/${SUB.stock}/${productoId}`,
  linea: (t: string, ventaId: string, lineaId: string) => `${COL.tiendas}/${t}/${SUB.ventas}/${ventaId}/${SUB.lineas}/${lineaId}`,
};

/** Firestore no admite «/» en un id, ni ids «.» o «..», ni el patrón __.*__. */
export function idSeguro(texto: string): string {
  const limpio = texto.replace(/\//g, "_").replace(/^__(.*)__$/, "_$1_");
  if (limpio === "" || limpio === "." || limpio === "..") throw new Error(`id inválido para Firestore: «${texto}»`);
  if (new TextEncoder().encode(limpio).length > 1500) throw new Error("id de Firestore demasiado largo (> 1500 bytes)");
  return limpio;
}

/** Id determinista de una misión: la misma regla y el mismo evento de origen nunca crean dos misiones. */
export const idMision = (reglaId: string, eventoOrigenId: string) => idSeguro(`${reglaId}__${eventoOrigenId}`);

/** Id determinista de una entrada de puntos: una misión (o un evento) paga una sola vez a cada equipo. */
export const idPunto = (origenId: string, equipoId: string) => idSeguro(`${origenId}__${equipoId}`);
