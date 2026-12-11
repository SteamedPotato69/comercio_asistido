# Impresión 3D · comercio asistido · v0 (9 dic 2026)

Todo en mm. Impresora: Bambu Lab X1E con AMS. Software: Bambu Studio.
**Estado:** v0 con medidas provisionales. **No se imprime todavía, salvo el cupón CAL-3D.**
Esta noche, con la calibración y «Copiar medidas», se cambian los números de `gen/params.py` y sale la v1. La v1 se revisa el jueves al mediodía.

## Carpetas
| Carpeta | Qué hay |
|---|---|
| `gen/` | Generadores en Python (build123d 0.14). `params.py` tiene todas las medidas, cada una con su origen. `python generar.py` rehace todo. |
| `out/props/`, `out/funcionales/` | Por pieza: STEP (para editar), STL, 3MF y PNG con 3 vistas. |
| `out/PLATE_*.3mf` | Plates listos para abrir en Bambu Studio: un color por plate. |
| `out/REVISION_*.png` | Hojas de revisión con todas las piezas. |
| `out/registro_v0.json` | Revisión automática de cada pieza: malla cerrada, una sola pieza, cabe en la cama de 256 mm, apoyada en la cama. **Las 11 piezas pasan.** |
| `bitacora_impresion.md` | Bitácora: una fila por plate impreso. |

## Por qué props impresos huecos con arena `[usuario propuso; Claude analizó]`
En el juego, el producto sale del estante (lo ve la celda de carga) y pasa por la caja (lo lee el RC522). Por eso el mismo objeto tiene que cumplir tres cosas a la vez:
1. Pesar 50 g o más, y distinto de los demás productos (NFR5).
2. No ser de metal, porque la NTAG215 no lee sobre metal.
3. Llevar la calcomanía.

La lata vacía cumple la 1 pero falla la 2. Un prop hueco con arena cumple las tres, y además se le puede ajustar el peso exacto.

- **Calcomanía adentro:** se pega sobre el piso interior, centrada en el anillo guía, antes de echar la arena. Queda protegida y el lector la lee a través de 1 mm de PLA.
- **Arena seca**, pesada en balanza de cocina hasta la masa objetivo. Antes de tapar, una bolsa delgada adentro o un poco de pegante en el faldón: que no se riegue sobre la electrónica.
- **Aspecto:** cuerpo blanco y etiqueta de producto impresa en papel. Así queda un solo plate blanco, sin purgas del AMS.

| Prop | Medidas (mm) | PLA (g) | Arena máx. (g) | Masa objetivo (g) | Arena a echar (g) | Llenado |
|---|---|---|---|---|---|---|
| P1 cajita de té (de pie) | 45 × 30 × 60 | 13,5 | 99 | **90** | 77 | 77 % |
| P2 frasco con tapa estriada | Ø 50 × 60 | 18,3 | 149 | **130** | 112 | 75 % |
| P3 jabón (acostado) | 60 × 40 × 25 | 12,8 | 64 | **60** | 47 | 74 % |

- **Separación entre productos:** ≥ 30 g. La celda distingue cuál se retiró.
- **Carga total:** los tres suman 280 g sobre la bandeja, bien por debajo de 1 kg.
- **Bandeja de 160 × 90 mm:** caben juntos (45 + 50 + 60 = 155 mm de frente).
- **Densidad de la arena:** 1,5 g/cm³ `[industria, conservador]`. Con arena más densa sobra espacio.

## Piezas funcionales (provisionales hasta medir)
| Pieza | Para qué | Medida que falta | Perfil |
|---|---|---|---|
| F1 soporte fijo de la celda | extremo fijo de la barra en voladizo; 15 mm de luz para que flexione | Ø, entre centros y posición de los agujeros de la celda; rosca M4/M5 | 4 paredes, 40 % gyroid |
| F2 separador de la bandeja | extremo libre: la bandeja solo toca la celda ahí | ídem | 4 paredes, 40 % gyroid |
| F3 cuna del RC522 | sostiene el lector bajo la ventana; labios de retención, sin tornillos | largo, ancho y alto con pines; lado de la tira | 2 paredes, 10 % |
| F4 puente del ESP32 (×3) | estante, caja y gateway BLE; apoya en los extremos sin pines; dupont por debajo | largo, ancho, zona libre de pines en cada extremo, USB | 2 paredes, 10 % |
| F5 atril del SNZB-01P | botón de asistencia inclinado 15°; muesca para el dedo; se pega con doble faz | 45 × 45 × 17,7 según la caja: confirmar | 2 paredes, 10 % |

**Tornillería:** 4 M4 × 16 para la celda (2 de cada lado). M3 × 10 con tuerca para fijar F1, F3 y F4 a la tapa del doble fondo.

## Presupuesto de PLA (meta ≤ 150 g) `[estimación de Claude; el número real lo da Bambu Studio]`
| Plate | Color | Contenido | g estimados |
|---|---|---|---|
| CAL-3D | cualquiera | cupón de holgura (hoy) | ≈ 18 |
| B props | blanco | 3 cuerpos + 3 tapas | ≈ 45 |
| N funcionales | negro | F1, F2, F3, F4 × 3, F5 | ≈ 45 |
| Decorativos (v1) | por color | miniaturas, ver abajo | ≤ 40 |
| **Total** | | | **≈ 150** |

F5 es la pieza funcional más pesada (35 g si fuera maciza). Si el presupuesto aprieta, el atril pasa a MDF: tres piezas encajadas.

## Reparto PLA / MDF `[usuario: aprovechar el MDF al máximo; Claude: criterio]`
Criterio: lo plano y lo que es caja va en MDF, plano y encajable (ranura calibrada con CAL-1, sin pegante donde se pueda). En PLA queda solo lo que tiene volumen o curva y es pequeño.

| Escenario | Pasa a MDF (láser, encajable) | Queda en PLA |
|---|---|---|
| Tienda 1:20 | carcasa y repisas de la nevera; mostrador (ya era MDF); estanterías (ya eran MDF) | botellas, productos de la vitrina, caja registradora, báscula |
| Almacén 1:50 | nevera mural (2 módulos); góndolas: base, panel central, repisas y cabeceras; mueble de la caja registradora | carritos, banda y pantalla de la caja, productos de las góndolas (en tiras impresas de una pieza, no sueltos) |
| Plaza 1:100 | mesones de los puestos, vigas, cumbrera, pendolones (tiras); fogón y mesa del comedor | columnas (o palitos de pincho pintados: 0 g), ollas, montoncitos de productos, nevera de carnes |
| Toldos | cartulina impresa a rayas, doblada (0 g de PLA) | — |
| Franja 1:1 | paredes de la caja NFC (con ventana de acetato) y carcasas de los ESP32: cajas de MDF; las cunas F3 y F4 van adentro | F1–F5 |

Las piezas MDF encajables van en las láminas del láser (v1). Los decorativos PLA se generan en la v1, con la escala y el espesor real del MDF.

## Cómo se revisa (jueves al mediodía)
1. Abre `REVISION_props_v0.png` y `REVISION_funcionales_v0.png` (en la v1, los mismos con v1).
2. Abre los dos `PLATE_*.3mf` en Bambu Studio y lamina. Anota gramos y tiempo en la bitácora.
3. Marca qué cambiar: medidas, forma, qué pasa a MDF.

## Cómo se documenta una impresión exitosa
Una fila por plate en `bitacora_impresion.md`. Una impresión es «exitosa» cuando:
1. Las piezas salieron completas, sin despegarse ni hacer espagueti.
2. La medida crítica, tomada con calibrador, cae dentro de ±0,2 mm del diseño.
3. Encaja con su equipo real: la celda, la placa, el botón o el MDF.
4. Hay foto en `fotos\impresion\`.

Si falla algo, se anota la causa y el cambio en `params.py`, y se reimprime como «v1.1».
