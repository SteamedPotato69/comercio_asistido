# Bitácora de impresión 3D · Bambu Lab X1E (AMS) · comercio asistido

Una fila por plate. Las fotos van en `07_Comercio_Asistido\fabricacion\fotos\impresion\` y se nombran `AAAA-MM-DD_<plate>_<n>.jpg`.
**Exitosa** = completa + medida crítica dentro de ±0,2 mm + encaja con el equipo real + foto. Ver `LEEME_3d.md`.

## Registro
| # | Fecha y hora | Plate / archivo | Versión | Filamento y color | Perfil (capa · paredes · relleno) | g est. | min est. | g real | min real | Medida crítica: diseño → medida | ¿Encaja? | Resultado | Defectos y causa | Cambio en `params.py` | Foto |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 2026-12-09 | CAL-3D_cupon | v0 | PLA | 0,20 Standard | | | | | Pin Ø 6,00 → | | | | H_PRESION, H_DESLIZA, RANURA_MDF, M3_ROSCA, M3_LIBRE | |
| 2 | | PLATE_N_negro_funcionales | v1 | PLA negro | por pieza (ver LEEME) | | | | | celda 12,7 → ; RC522 60 × 40 → | | | | | |
| 3 | | PLATE_B_blanco_props | v1 | PLA blanco | 0,20 · 2 paredes · 0 % | | | | | faldón de la tapa → | | | | | |

## Resumen para el informe (se llena al final)
- Plates impresos: … · exitosos a la primera: … · reimpresos: …
- PLA total: … g (meta ≤ 150 g) · tiempo total de máquina: … h
- Lecciones: …
