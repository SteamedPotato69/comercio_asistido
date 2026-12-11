# Corte láser · comercio asistido · v0 (10 dic 2026)

Todo en mm. Máquina: xTool S1 40 W (diodo) **con asistencia de aire** `[usuario]`. Software: xTool Studio. Lámina: MDF de **3,06 mm** `[usuario, calibrador]` en hojas de **490 × 310** `[usuario]`.
**Estado:** v0 con uniones provisionales. **No se corta ninguna lámina antes de CAL-0, CAL-1 y CAL-2** (`..\calibracion\LEEME_calibracion.md`). Con tus resultados de esta noche cambio `gen\params_laser.py`, regenero en segundos y sale la v1 de **LAM-T1 como lámina piloto**.
**Reparto de chats** `[usuario, 10 dic]`: FINAL_3D hizo CAL-2 y las uniones (`claude/comercio-06-uniones-sashimono.md`); desde ahí, todo el láser (láminas, kerf, bitácora de corte) vive en el chat del láser.

## Carpetas
| Carpeta | Qué hay |
|---|---|
| `gen\` | Generadores en Python. `params_laser.py` tiene todas las medidas, cada una con su origen. `piezas.py` dibuja las piezas con sus uniones. `generar.py` acomoda, exporta y revisa. `python generar.py` rehace todo (necesita `shapely`, `rectpack`, `svgelements` y `matplotlib`; normalmente lo corre Claude y te deja los archivos aquí). Usan `..\generadores\laser.py` (la misma base de CAL-0, CAL-1 y CAL-2). |
| `out\` | Por lámina: `.xcs` (vía nativa), `.svg` (vía de importar) y `.png` (vista previa). Además, `REVISION_laminas_v0.png` y `registro_v0.json` (revisión automática). |
| `bitacora_corte.md` | Una fila por lámina cortada. |
| `..\fotos\laser\` | Fotos de cada lámina cortada y armada: `AAAA-MM-DD_<lámina>_<n>.jpg`. |

## Qué trae la v0
Lo que **no depende del escenario**: el doble fondo de las tres bases y la tarima de la plaza. Tiempos a 9 mm/s (provisional); a 6 mm/s, el total sube a unos 100 min.

| Lámina | Piezas | Corte | Tiempo de máquina |
|---|---|---|---|
| **LAM-T1** tienda | T-L01 a T-L04 (costillas), T-L05 y T-L06 (travesaños), T-L07 (tapa técnica), 14 separadores G-L07 | 8,4 m | ≈ 17 min |
| **LAM-A1** almacén | A-L01 a A-L07, 13 separadores | 8,4 m | ≈ 17 min |
| **LAM-M1** plaza | M-L01 a M-L07, 13 separadores | 8,4 m | ≈ 17 min |
| **LAM-G1** tarima | G-L01 y G-L02 (costados largos) | 2,9 m | ≈ 7 min |
| **LAM-G2** tarima | G-L03 y G-L04 (costados cortos, con espigas) | 2,5 m | ≈ 5 min |
| **LAM-G3** tarima | G-L05 y G-L06 (travesaños en cruz), 16 cuñas | 3,7 m | ≈ 8 min |
| **Total** | 83 piezas en 6 láminas | 34,3 m | **≈ 70 min** + cambiar lámina |

**Cambios frente al catálogo** (§4d del contexto vivo; los códigos no cambian):
- **G-L07 separadores: Ø 11 en vez de Ø 8.** Con Ø 8 y un agujero de 3 mm el anillo medía 2,5 mm, menos que los 4 mm de respaldo de la regla 2 (comercio-06), y el MDF se desmorona. Lo detectó la revisión automática. **Ojo:** si chocan con los pines del ESP32, se cambian por separadores de nailon M3 o se pasan los pines por ranuras en L09. Se decide al medir los agujeros.
- **G-L03 y G-L04 miden 417 de largo** (393,9 de cuerpo más dos espigas con cuña de 11,6), y **G-L05 también**: así lo exige la unión con cuña (U2).
- **La tarima tiene las cuñas por delante y por detrás.** Asoman unos 15 mm. La huella total queda en ≈ 400 + 15 + 400 + 15 = 830 mm de fondo, dentro de los 840 del plan.

### Lo que falta (v1, después de CAL-2 y de las medidas)
- **●-L08** piso del escenario: mortajas para las costillas y los muros, y huellas grabadas de muros y muebles.
- **●-L09** franja 1:1: agujeros de montaje de cada equipo, pasacables y rótulos.
- **●-L10** placa con el nombre. Pasa a 140 × 24, colgada de L09 con dos lengüetas entre las costillas del centro.
- Muros y muebles de los tres escenarios (T-L11…, A-L11…, M-L11…). Según el catálogo, son unas 9 a 10 láminas más.

## Convención de dibujo: la misma de CAL-2
- **Todo se dibuja sobre la línea central del corte, sin compensar el kerf.** Las ranuras que elijas en CAL-2 ya traen el kerf real de tu láser a tu velocidad, así que se usan tal cual. Las piezas salen unos 0,15 mm más pequeñas por fuera, lo que no importa en la maqueta.
- Por eso:
  1. **la compensación de kerf de xTool Studio va apagada** (el `.xcs` ya la trae apagada);
  2. **las láminas se cortan a la misma velocidad y con el mismo aire que CAL-2**, porque el kerf cambia con la velocidad.

## Uniones de la v0 (comercio-06)
| Unión | Dónde | Medida (dibujada) | Sale de |
|---|---|---|---|
| **U1** lengüeta pasante | costillas y travesaños → tapa L07 (y L08/L09 en la v1); la tapa se levanta | lengüeta 13 × 3,06 · mortaja `UNION_MORTAJA` × 13,3 | CAL-2 «M» (deslizante) |
| **U2** espiga con cuña | 4 esquinas de la tarima y las dos puntas de G-L05 (2 espigas por punta) | espiga 13 × 11,6 · agujero `UNION_AGUJERO_CUNA` × 5, 0,5 mm dentro de la placa · cuña de 30 mm (3,5 → 7) | CAL-2 «H» y apriete |
| **U3** media madera | L01–L04 × L05/L06 (15 + 15 de 30); G-L05 × G-L06 (72 + 72 de 144) | ranura `UNION_CRUCE`, boca en V de 0,4 × 0,8 | CAL-2 «C» |

Valores provisionales hasta CAL-2: mortaja 3,1 · agujero de cuña 3,1 · cruce 2,9 · velocidad de corte 9 mm/s.

## Lo útil de `C:\Program Files\xTool Studio` `[xTool]`
Revisé la extensión del S1 que trae la instalación (`resources\exts.zip` → `S1\`, paquete `@xtool/xcs-ext-d2` 1.7.22). La biblioteca de materiales no está en local (ya lo había visto FINAL_3D), pero salieron cinco cosas que sirven:
1. **Compensación de kerf de xTool:** dilata cada trazo cerrado hacia afuera (valor +) o hacia adentro (valor −), sin distinguir piezas de huecos. En nuestras láminas cada hueco es un trazo aparte, así que con el valor + las mortajas y los agujeros saldrían todavía más grandes y las uniones quedarían flojas. **Se deja apagada** y se usa la convención de CAL-2.
2. **Puntos de quiebre** (*break points*): por defecto son 2 puentes de 0,5 mm por contorno. **La v0 los activa en el `.xcs` solo para las piezas pequeñas** (separadores y cuñas, en azul en la vista previa). Así no se caen por la cama ni se voltean bajo el cabezal. Se sueltan con los dedos. En la vía SVG hay que activarlos a mano en esas piezas.
3. **«Coborde»** (*co-edge*): fusiona líneas rectas paralelas de piezas vecinas, pero no se puede usar junto con la compensación de kerf. No se usa: ahorraría poco y complica el armado.
4. **Espesor en el archivo:** el `.xcs` guarda el espesor del material para enfocar. La plantilla traía 3; **la v0 lleva 3,06**. Si el S1 mide la distancia solo, deja que la mida.
5. **Corte de adentro hacia afuera:** el proceso de corte vectorial corta primero los huecos y después el contorno, así que la pieza no se mueve antes de tiempo.

## Lista para el S1 (cada lámina)
1. Lámina plana y bien apoyada, sin pandeo. Si está combada, sujétala por las esquinas, fuera de las piezas (quedan 3 mm de margen).
2. Abre el `.xcs` de la lámina. Si usas la vía SVG, importa el `.svg` y asigna rojo = corte, negro = grabado de relleno, y activa los puentes en las piezas pequeñas.
3. **No elijas material en el panel:** si lo haces, xTool cambia los parámetros por los suyos.
4. Velocidad de corte = la de CAL-0. Aire igual que en CAL-0 y CAL-2.
5. **Kerf de xTool apagado.**
6. **Encuadre** (*framing*) antes de cortar: todo debe caer dentro de la lámina.
7. **Supervisa el corte completo** (regla del laboratorio). El MDF puede encenderse: no te alejes.
8. **Antes de mover la lámina**, empuja suavemente una pieza grande. Si no cayó, repite el corte en el mismo lugar, sin mover nada.
9. Foto y fila en la bitácora.

## Corte exitoso: cómo se define y se documenta
Una lámina es **exitosa** si cumple cinco cosas:
1. Todas las piezas cayeron solas, o con un empujón leve, sin repetir pasadas y sin llama.
2. La medida crítica, tomada con calibrador, cae dentro de ±0,2 mm del diseño. Son dos: el largo de una costilla (394 menos el kerf) y el ancho de una ranura de cruce.
3. **Encaja:** el cruce entra a presión de dedos y a escuadra, y la tapa L07 entra y se levanta con la mano.
4. Los códigos se leen.
5. Tiene foto en `..\fotos\laser\`.

Si falla algo, se anota la causa y el cambio en `params_laser.py`, y la lámina se corta otra vez como «v1.1».

## Cómo se revisa antes de cortar
1. Abre `out\REVISION_laminas_v0.png` (en la v1, el de la v1) y la `.png` de cada lámina.
2. `out\registro_v0.json` trae la revisión automática:
   - todas las piezas del catálogo están acomodadas;
   - cada pieza queda dentro del margen de 3 mm;
   - hay al menos 2,5 mm entre piezas;
   - la lámina cabe en el área del S1 (498 × 319);
   - **respaldo ≥ 4 mm** detrás de cada hueco;
   - **ninguna zona de menos de 3,8 mm de ancho**;
   - los grabados quedan dentro de su pieza.
   **La v0 pasa todo.**

## Armado del doble fondo (sin pegante)
1. **L05** atrás y **L06** adelante, de pie, con las ranuras hacia arriba (sobre B01 si ya la tienes; si no, sobre la mesa).
2. **L01 a L04** de izquierda a derecha, con «ATRÁS» hacia L05. Cada costilla baja por su cruce, y el código grabado junto a cada ranura de L05/L06 dice cuál va ahí.
3. Pasa los cables por las muescas de abajo.
4. **L07** encima, atrás: las lengüetas entran en sus mortajas, que llevan grabado el código de la pieza que va ahí. L08 y L09 llegan en la v1.

**Tarima:** G-L01 y G-L02 de pie. Luego G-L03, G-L04 y G-L05 con sus espigas a través de las mortajas, y una cuña en cada agujero, punta angosta primero. Se empuja con el pulgar y se da un toque con el mango del destornillador, sin martillo. Por último, G-L06 baja cruzada sobre G-L05.
