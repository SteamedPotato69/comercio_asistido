# Bitácora de corte láser · xTool S1 40 W (diodo, con aire) · comercio asistido

Una fila por lámina o prueba cortada. Las fotos van en `07_Comercio_Asistido\fabricacion\fotos\laser\` y se nombran `AAAA-MM-DD_<lámina>_<n>.jpg`.
**Exitosa** = todo cayó sin repetir pasada + medida crítica dentro de ±0,2 mm + encaja + códigos legibles + foto. Ver `LEEME_laser.md`.
Los resultados numéricos de la calibración van en `..\calibracion\LEEME_calibracion.md` (paso 9) y en `claude/comercio-06-uniones-sashimono.md` (§5b). Aquí se registra el **corte**.

## Registro
| # | Fecha y hora | Lámina / archivo | Versión | Vía (SVG / `.xcs`) | MDF medido | Corte (potencia · velocidad · pasadas · aire) | min est. | min real | ¿Cayó todo? | Medida crítica: diseño → medida | ¿Encaja? | Resultado | Defectos y causa | Cambio en `params_laser.py` | Foto |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-10 | CAL-0_velocidad | v0 | | 3,06 | 100 % · 6 / 9 / 12 / 15 · 1 · sí | 3 | | | — | — | | | `CORTE["speed"]` | |
| 2 | 2026-12-10 | CAL-1_SVG | v1 (lengüeta 12 × 40) | SVG | | 100 % · CAL-0 · 1 · sí | 5 | | | cuadro 40,00 → ; peine 100 → | ranura | | | `KERF` | |
| 3 | 2026-12-10 | CAL-1_XCS | v1 (lengüeta 12 × 40) | `.xcs` | | 100 % · CAL-0 · 1 · sí | 5 | | | cuadro 40,00 → ; peine 100 → | ranura | | | vía ganadora | |
| 4 | 2026-12-10 | CAL-2_uniones | v0 | ganadora | | 100 % · CAL-0 · 1 · sí | 4–6 | | | M / H / C / k / P → | | | | `UNION_*` | |
| 5 | | LAM-T1_tienda_estructura (piloto) | v1 | ganadora | | 100 % · CAL-0 · 1 · sí | ≈ 17 | | | costilla 394 → ; cruce → | cruce + L07 | | | | |
| 6 | | LAM-A1_almacen_estructura | v1 | | | | ≈ 17 | | | | | | | | |
| 7 | | LAM-M1_plaza_estructura | v1 | | | | ≈ 17 | | | | | | | | |
| 8 | | LAM-G1_tarima | v1 | | | | ≈ 7 | | | G-L01 480 → | | | | | |
| 9 | | LAM-G2_tarima | v1 | | | | ≈ 5 | | | espiga 11,6 → | cuña | | | | |
| 10 | | LAM-G3_tarima | v1 | | | | ≈ 8 | | | cruce → | cruce + cuñas | | | | |

## Resumen para el informe (se llena al final)
- Láminas cortadas: … · exitosas a la primera: … · repetidas: …
- MDF usado: … láminas de 490 × 310 · tiempo total de láser: … h
- Uniones: … sin pegante · … con cola (solo piezas diminutas)
- Lecciones: …
