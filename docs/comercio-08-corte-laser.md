# Comercio asistido — corte láser (xTool S1 40 W): láminas, kerf y bitácora
Creado: 2026-12-10 ~15:50 Bogotá. **Documento vivo del chat 1b · Láser y armado** (§0 del contexto vivo). Unidades: mm.
Etiquetas: `[usuario]` decisión o hallazgo de Johan · `[Claude]` propuesta de diseño, corregible · `[xTool]` hallado en la instalación de xTool Studio o en su plantilla · `[cal]` lo fija la calibración · `[industria]` práctica fuera del curso.

## 1. Alcance y reparto
- **2026-12-10 15:30** `[usuario]`: este chat se queda con el láser **después de CAL-2**. FINAL_3D generó CAL-2 y `comercio-06`; desde ahí, las láminas, el kerf, la bitácora de corte y el armado viven aquí. FINAL_3D sigue solo con 3D.
- **Archivos en el PC:** `07_Comercio_Asistido\fabricacion\laser\`. Contiene `LEEME_laser.md`, `bitacora_corte.md`, `gen\` y `out\`. Las fotos van en `fabricacion\fotos\laser\`. Paquete de entrega: `fabricacion\_paquetes\laser_v0_2026-12-10.zip`.

## 2. Datos del usuario
| Fecha | Dato |
|---|---|
| 2026-12-10 | **Láminas de MDF de 490 × 310 mm** `[usuario]` (la cantidad está por confirmar). La v0 completa usa 6; el proyecto entero, unas 15 o 16 |
| 2026-12-10 | **El S1 del laboratorio tiene asistencia de aire** `[usuario]` |
| 2026-12-10 | **Calibra esta noche desde las 6 pm** `[usuario]` (CAL-0, CAL-1, CAL-2; CAL-3D va al chat de 3D) |
| 2026-12-09 | MDF de 3,06 mm `[usuario, calibrador]` |

## 3. Decisiones de diseño `[Claude]`
1. **Convención de CAL-2: se dibuja sobre la línea central del corte y no se compensa el kerf.** Las ranuras elegidas en CAL-2 ya traen el kerf real a la velocidad de corte, así que se usan tal cual. La compensación de kerf de xTool va **apagada** y las láminas se cortan a la **misma velocidad y con el mismo aire** que CAL-2. Las piezas quedan unos 0,15 mm más pequeñas por fuera, lo que no importa en la maqueta. Esto **reemplaza** la idea anterior de «compensar en la geometría» (§4b del contexto vivo): habría desajustado los valores de CAL-2.
2. **La v0 trae solo lo que no depende del escenario:** el doble fondo de las tres bases (●-L01 a L07), la tarima (G-L01 a L06), las cuñas y los separadores. L08, L09 y L10, los muros y los muebles quedan para la v1, porque necesitan CAL-2, los agujeros de los equipos y su posición.
3. **Doble fondo:**
   - costillas L01–L04 en x = 12, 160, 320 y 468, con vanos de 160 o menos para la tapa de 3 mm;
   - travesaños L05 (y = 12) y L06 (y = 388), cruzados a media madera, 15 + 15 de 30 (U3);
   - lengüetas U1 de 13 mm en las tapas, con mortaja deslizante, para que las tapas se levanten;
   - muescas para cables de 30 × 10 abajo, y 3 pasacables de 30 × 12 en L07.
4. **Tarima:**
   - G-L03, G-L04 y G-L05 llevan 2 espigas con cuña (U2) por punta y atraviesan G-L01/G-L02;
   - G-L05 × G-L06 se cruzan a media madera (72 + 72 de 144);
   - las cuñas asoman unos 15 mm por delante y por detrás, y la huella queda en 830 mm de fondo, dentro de 840.
5. **G-L07 de Ø 11 (no Ø 8):** con Ø 8 el anillo medía 2,5 mm, por debajo de los 4 mm de respaldo de la regla 2. Lo detectó la revisión automática. Hay que revisarlo contra los pines del ESP32.
6. **L10 pasa a 140 × 24** y cuelga de L09 con dos lengüetas, entre las costillas centrales (v1).
7. **Puentes de sujeción** (*break points* de xTool, 2 × 0,5 mm) solo en las piezas pequeñas (separadores y cuñas).
8. **Grabado:** código de 5 mm en cada pieza y código de destino de 3,2 mm junto a cada ranura o mortaja, siguiendo la regla 2 del catálogo.

## 4. Láminas v0 (provisionales: mortaja 3,1 · agujero de cuña 3,1 · cruce 2,9 · corte 100 % y 9 mm/s)
| Lámina | Contenido | Corte | Tiempo |
|---|---|---|---|
| LAM-T1 | T-L01 a L07 + 14 G-L07 | 8,4 m | ≈ 17 min |
| LAM-A1 | A-L01 a L07 + 13 G-L07 | 8,4 m | ≈ 17 min |
| LAM-M1 | M-L01 a L07 + 13 G-L07 | 8,4 m | ≈ 17 min |
| LAM-G1 | G-L01, G-L02 | 2,9 m | ≈ 7 min |
| LAM-G2 | G-L03, G-L04 | 2,5 m | ≈ 5 min |
| LAM-G3 | G-L05, G-L06 + 16 cuñas | 3,7 m | ≈ 8 min |
| **Total** | 83 piezas | 34,3 m | **≈ 70 min** (≈ 100 a 6 mm/s) |

**Revisión automática:** las 6 láminas y las 83 piezas pasan:
- cada pieza dentro del margen de 3 mm, con al menos 2,5 mm entre piezas;
- todas las láminas caben en el área del S1 (498 × 319);
- respaldo ≥ 4 mm y ninguna zona de menos de 3,8 mm;
- grabados dentro de su pieza.

**`.xcs` validado contra la estructura de CAL-1:** mismas claves, módulo de 40 W, espesor 3,06, material `customize`, objetos dentro del área y puentes solo en las piezas pequeñas.

## 5. Hallazgos en `C:\Program Files\xTool Studio` `[xTool]`
Extensión del S1: `resources\exts.zip` → `S1\`, paquete `@xtool/xcs-ext-d2` 1.7.22.
1. **Compensación de kerf:** dilata cada trazo cerrado hacia afuera (+) o hacia adentro (−), con DILATE_PATH, sin distinguir piezas de huecos. Con huecos como trazos aparte, agrandaría las mortajas. → Apagada.
2. **Puntos de quiebre:** por defecto 2 de 0,5 mm (modo `count`). → Se usan en las piezas pequeñas.
3. **Coborde** (*co-edge*): solo sirve para rectas paralelas y no se puede usar junto con la compensación de kerf. → No se usa.
4. **El `.xcs` guarda el espesor del material** (`LASER_PLANE.thickness`). La plantilla traía 3; la v0 usa 3,06.
5. **El corte vectorial planea de adentro hacia afuera** (`planningMode = InsideFirst`).
6. La biblioteca de materiales no está en local (ya lo había visto FINAL_3D). La extensión enlaza la guía oficial de parámetros del S1, pero desde aquí no se pudo abrir. Los parámetros salen de CAL-0.

## 6. Pendientes
1. **Usuario (esta noche):** CAL-0, CAL-1 y CAL-2. Mandar la plantilla del paso 9 de `LEEME_calibracion.md` a este chat. Indicar si alguna de las uniones rompió un borde.
2. **Claude (esta noche, con esos resultados):**
   - cambiar `params_laser.py` (`CORTE`, `UNION_*`, `KERF`), regenerar y entregar la v1 de LAM-T1 como **lámina piloto**;
   - si la piloto encaja, las otras 5 de la v0 salen igual.
3. **Usuario:** cuántas láminas de 490 × 310 tiene. Hacen falta unas 15 o 16 para todo el proyecto.
4. **Claude (viernes, durante el viaje):**
   - v1 de L08, L09 y L10 con huellas y mortajas;
   - muros y muebles de los tres escenarios, con las uniones U1–U5;
   - necesita los agujeros de montaje de los equipos (`comercio-04`) y su posición en la franja 1:1.
5. **Sábado y domingo:** cortar todo según `bitacora_corte.md`, armar y fotografiar.
