# Comercio asistido — uniones sin pegante (sashimono adaptado a MDF láser)
Creado: 2026-12-10 ~15:35 Bogotá. **Documento vivo** del chat de maqueta y fabricación. Unidades: mm.
Etiquetas: `[usuario]` decisión de Johan · `[Claude]` propuesta de diseño, corregible · `[industria]` práctica de carpintería o de corte láser (no es material del curso) · `[CAL-2]` se fija con la prueba de esta noche.

## 1. Decisión
- **2026-12-10 14:48** `[usuario]`: quiere que las piezas de MDF encajen como en la carpintería japonesa (*sashimono*), para no usar pegante.
- **15:20** `[usuario]`: pidió generar CAL-2 y documentar. Todavía no había cortado CAL-1 (ninguna calibración: se hacen todas esta noche).
- **Alcance** `[Claude]`: cero pegante en la estructura y en los muebles grandes. En las piezas diminutas (1:50 y 1:100, de 7–9 mm de ancho), casi cero: van atrapadas de canto y, solo si bailan, llevan una gota de cola blanca. El PLA no cambia (props y soporte de la celda).
- **Ventaja para la exposición:** la estructura se desarma para el transporte y se monta rápido (poco tiempo para montar, §1 del contexto vivo). Además da una diapositiva: «estructura sin pegante, inspirada en el sashimono».

## 2. Qué es y por qué se adapta, no se copia `[industria]`
- **Qué es:** el sashimono es la carpintería japonesa de muebles sin clavos, unidos con ensambles tallados en las tablas. Sus técnicas datan de los periodos Heian y Edo. El nombre viene de *monosashi*, la regla del carpintero.
- **Por qué el láser no lo copia:** los ensambles clásicos son tridimensionales (espigas ciegas, colas de milano, ingletes con espiga oculta) y se tallan en madera con veta. El xTool S1 solo corta perfiles pasantes en 2D: no hace cajas ciegas, ni ángulos, ni ingletes.
- **Por qué el material importa:** el MDF no tiene veta y se desmorona en secciones delgadas. Hay ensayos de uniones fresadas por CNC en los que el contrachapado aguanta más que el MDF.
- **Consecuencia:** se usan los ensambles que sí existen en un plano y se compensa el MDF con más material alrededor de cada corte.

## 3. Catálogo de uniones `[Claude: propuesta; medidas finales con CAL-2]`
| # | Unión japonesa | Versión láser | Dónde va (códigos del contexto vivo, §4d) | Medida que fija CAL-2 |
|---|---|---|---|---|
| U1 | *Tōshi hozo*, espiga pasante | Lengüeta que atraviesa una ranura pasante | Costillas ●-L01 a L06 → tapas ●-L07, L08, L09; muros ●-L11 a L13 → piso ●-L08 | Mortaja M |
| U2 | *Kusabi*, cuña (como en el *nuki*) | Espiga larga con un agujero; una cuña de MDF la traba contra la cara de la placa | Muros de los tres escenarios; tarima de la plaza G-L01 a L06; costillas extremas ●-L05/L06 | Mortaja M + agujero H |
| U3 | *Ai-gaki*, media madera en cruz | Ranuras abiertas hasta la mitad, con boca en V | Costillas L01–L04 × L05/L06; travesaños de la tarima G-L05/L06; cabeceras de góndola A-L20 a L23; vigas y cumbrera M-L11 a L13 | Cruce C |
| U4 | *Kumi-te*, dedos de caja | Finger joints + una pieza que los atrapa (tapa, base o techo con lengüetas U1) | Nevera T-L19; mostrador T-L20; nevera mural A-L18/L19; puestos M-L17 a L22; cajitas M-L23/L24 | Kerf de dedos k |
| U5 | *Komisen*, pasador | Palito de pincho que atraviesa dos piezas | Columnas de la plaza → vigas y tapas de los puestos; varillas de los toldos | Pasador P |

**Descartados:**
- ***Jigoku hozo*** («espiga del infierno»): una vez acuñada no se puede sacar, y queremos desarmar.
- **Cuña de una pieza que se suelta a martillazo:** también es irreversible.
- **Dedos sin pieza que los atrape:** se separan deslizándolos el espesor del material.

## 4. Reglas de diseño `[Claude]` (MDF de 3,06 mm, `[usuario, calibrador]`)
1. **Lengüetas:** ninguna de menos de 6 mm de ancho (≈ 2 espesores). Las estructurales con cuña miden 13 mm.
2. **Respaldo:** detrás de cualquier ranura, agujero o punta quedan al menos 4 mm de material (≈ 1,5 espesores). Si no, el borde del MDF revienta.
3. **Ajuste por tipo de unión:**
   - **fricción** (U1 sin cuña, U3, U4): ajuste firme de CAL-1 o CAL-2;
   - **con cuña** (U2): ranura deslizante (M), porque la cuña pone la presión.
4. **Espiga con cuña (U2):**
   - espiga de 13 mm de ancho y 11,6 mm de largo, con la punta achaflanada 0,6 mm;
   - agujero de H × 5 mm que empieza 0,5 mm *dentro* del espesor de la placa, para que la cuña apriete contra su cara;
   - 4 mm de material hasta la punta.
5. **Cuña:** MDF de 30 mm de largo, de 3,5 a 7 mm de ancho; pendiente 1:8,6, así que empujarla 8,6 mm cierra 1 mm. Absorbe la variación de espesor entre láminas, que una unión por fricción no tolera.
6. **Dedos (U4):** de 6 mm, con profundidad igual al espesor. Cada dedo crece `e = kerf/2 + 0,0125` mm por lado, para una interferencia real de unos 0,025 mm por cara, 0,05 mm por dedo (presión suave), si el kerf real coincide con el supuesto.
7. **Cruces (U3):** profundidad igual a la mitad de la altura de la pieza, con boca en V de 0,4 mm por lado en los primeros 0,8 mm, para que entren derechos.
8. **Dónde no:** en las piezas de menos de 6 + 4 mm de ancho útil (repisas de góndola de 120 × 9 y 120 × 7, entrepaños de 17, pendolones de 3 × 12) no caben lengüetas. Ahí la pieza va atrapada de canto en ranuras de los laterales y lleva cola blanca solo si baila.

## 5. CAL-2: la prueba que fija los números
- **Archivos:** `fabricacion\calibracion\CAL-2_uniones_SVG.svg` y `CAL-2_uniones_XCS.xcs`, con sus vistas `.png`.
- **Generador:** `fabricacion\generadores\cal2_uniones.py`, que usa `laser.py` (ahora con `poligono` y `circulo`) y toma de `calibracion.py` los parámetros de corte y grabado.
- **Tamaño y tiempo:** 200 × 104 mm, 16 piezas, 2315 mm de corte → 4,3 min a 9 mm/s o 6,4 min a 6 mm/s, más el grabado. Rojo = corte y negro = grabado. Verificado: el `.xcs` tiene 55 objetos (27 cortes y 28 grabados) y cabe en el área del S1.
- **Procedimiento:** `fabricacion\calibracion\LEEME_calibracion.md`, pasos 6 y 7, con la plantilla de resultados del paso 9.

| Prueba | Variantes (medida dibujada) | Se elige | Parámetro de las láminas v1 |
|---|---|---|---|
| Mortaja M | 13 × 3,0 · 3,1 · 3,2 | la más angosta en la que la espiga entra a mano | `UNION_MORTAJA` |
| Agujero de cuña H | 3,0 · 3,1 · 3,2 × 5 | por el que la cuña se desliza a mano | `UNION_AGUJERO_CUNA` |
| Apriete de la cuña | — | cuánto sobresale la punta (ideal 3–8 mm, firme) | `UNION_METIDA` (0,5 si está bien) |
| Cruce C | 2,8 · 2,9 · 3,0 · 3,1 | entra a presión de dedos, a escuadra y con los cantos parejos | `UNION_CRUCE` |
| Dedos k | kerf supuesto 0,10 · 0,15 · 0,20 | el par firme que no se separa; se compara con el peine de CAL-1 | `KERF_DEDOS` |
| Pasador P | Ø 2,4 · 2,6 · 2,8 · 3,0 · 3,2 | entra girando el palito / el siguiente, libre | `PASADOR_AJUSTADO`, `PASADOR_LIBRE` |

## 5b. Resultados de CAL-2 (se llenan esta noche)
| Parámetro | Valor elegido | Observación |
|---|---|---|
| Mortaja M | | |
| Agujero de cuña H | | |
| Punta de la cuña que sobresale (mm) | | |
| Cruce C | | |
| Dedos k | | ¿coincide con el kerf del peine de CAL-1? |
| Palito de pincho (Ø medido) → pasador ajustado / libre | | |
| Bordes rotos | | |

## 6. Registro de cambios
- **2026-12-10, CAL-1 corregida** `[Claude]`: la lengüeta de prueba medía 20 × 40 mm y no cabía en ninguna de las ranuras de 15 mm de largo. Ahora mide 12 × 40 mm y lleva una «L» grabada. Se regeneraron `CAL-1_SVG.svg`/`.png` y `CAL-1_XCS.xcs`/`.png`. Además, el LEEME decía «132 × 134 mm», pero las piezas miden 132 × 132 (la hoja del SVG trae 2 mm de margen abajo).
- **2026-12-10, calibración movida al jueves 10** `[usuario]`: CAL-0, CAL-1 y CAL-3D no se alcanzaron a hacer el miércoles. Se hacen esta noche junto con CAL-2.
- **2026-12-10, generadores** `[Claude]`: `laser.py` ganó `poligono` y `circulo` (Bézier); `calibracion.py` usa rutas relativas (`..\_referencia`, `..\calibracion`) y ya no regenera CAL-0/CAL-1 al importarse. CAL-0 no cambió. La CAL-1 vieja se movió a `calibracion\_anterior\`; se comprobó que la nueva solo difiere en la lengüeta.
- **2026-12-10, carpeta de xTool Studio revisada:** el usuario conectó `C:\Program Files\xTool Studio`. Solo tiene la instalación. El tutorial del S1 (`exts.zip`) ya se había usado para la plantilla `.xcs`, y la biblioteca de materiales (MDF) no está guardada en local.

## 7. Fuentes `[industria]`
- Edo Sashimono, *Traditional Crafts of Tokyo* (Gobierno Metropolitano de Tokio): https://www.dento-tokyo.metro.tokyo.lg.jp/english/items/16.html
- «Sashimono: the subtle art of Japanese wood joinery», *Interesting Engineering*: https://interestingengineering.com/culture/sashimono-the-subtle-art-of-japanese-wood-joinery
- «Good Design: Japanese Wood Joinery», BYU Design Review: https://www.designreview.byu.edu/collections/good-design-japanese-wood-joinery
- JAANUS (Japanese Architecture and Art Net Users System): *tōshi hozo* https://projects.mcah.columbia.edu/jaanus/record/toshihozo · *kusabi* https://projects.mcah.columbia.edu/jaanus/record/kusabi · *jigoku hozo* https://projects.mcah.columbia.edu/jaanus/record/jigokuhozo
- Uniones japonesas y cómo transmiten la carga (*nuki* con *kusabi*), Arch2O: https://www.arch2o.com/japanese-wood-joinery/
- Llave + lengüeta + ranura (*tusk tenon*) en piezas láser, SendCutSend: https://sendcutsend.com/blog/how-to-join-laser-cut-parts-without-fasteners
- Dedos y cuñas en corte láser, Fab Academy Charlotte 2024: https://fabacademy.org/2024/labs/charlotte/assignments/week03c/
- Resistencia de uniones CNC en contrachapado y MDF, *BioResources* 14(1): https://bioresources.cnr.ncsu.edu/?p=22335
- Cuña de una pieza para láser (descartada por irreversible), Hackaday: https://hackaday.com/2023/12/04/this-laser-cut-one-piece-wedge-tenon-locks-wood-joints-tight
