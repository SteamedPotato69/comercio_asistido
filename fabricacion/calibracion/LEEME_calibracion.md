# Calibración · jueves 10 de diciembre, laboratorio de máquinas (desde las 6 pm)

Se pasó del miércoles al jueves: no se alcanzó a cortar. Actualizado el 10 dic a las 15:35, con CAL-2 y la corrección de CAL-1.

Objetivo: salir con los números que deciden todos los archivos del fin de semana.
1. La velocidad a la que el S1 40 W corta tu MDF (CAL-0).
2. El kerf, es decir, lo que quema el láser (CAL-1).
3. La ranura que queda firme para tu MDF de 3,06 mm (CAL-1).
4. Cuál vía del láser funciona mejor: SVG o `.xcs` (CAL-1).
5. **Las medidas de las uniones sin pegante (CAL-2):** mortaja, agujero de la cuña, cruce a media madera, dedos y pasador.
6. La holgura de tu X1E (CAL-3D).

**Tiempo estimado:** 1 h 20 min con las mediciones.
**Regla del laboratorio:** no te alejes de ninguna de las dos máquinas mientras trabajan.

## Dónde está cada archivo
Todo está en esta misma carpeta: `07_Comercio_Asistido\fabricacion\calibracion\`.

| Prueba | Vía SVG | Vía `.xcs` | Vista previa |
|---|---|---|---|
| CAL-0 velocidad | `CAL-0_velocidad.svg` | `CAL-0_velocidad.xcs` | `CAL-0_velocidad.png` |
| CAL-1 kerf y ranuras | `CAL-1_SVG.svg` | `CAL-1_XCS.xcs` | `CAL-1_SVG.png`, `CAL-1_XCS.png` |
| CAL-2 uniones (nuevo) | `CAL-2_uniones_SVG.svg` | `CAL-2_uniones_XCS.xcs` | `CAL-2_uniones_SVG.png`, `CAL-2_uniones_XCS.png` |
| CAL-3D cupón | — | — | `CAL-3D_cupon.3mf` (Bambu Studio), `CAL-3D_cupon.png` |

Los generadores están en `..\generadores\`: `calibracion.py` hace CAL-0 y CAL-1, `cal2_uniones.py` hace CAL-2 y `laser.py` es la base común.

La versión anterior de CAL-1 (con la lengüeta que no cabía) quedó en `_anterior\`. **No la uses.**

**Corrección del 10 dic en CAL-1:** la lengüeta medía 20 × 40 mm y ninguno de sus lados cabía en las ranuras, que miden 15 mm de largo. Ahora mide **12 × 40 mm**, lleva una «L» grabada y entra de canto por su lado de 12 mm. Si tenías impresa la vista vieja, usa la nueva.

## Qué llevar
- MDF de 3 mm. Bastan retazos de:
  - 15 × 15 cm (CAL-1 SVG);
  - 15 × 15 cm (CAL-1 `.xcs`);
  - 10 × 5 cm (CAL-0);
  - **21 × 11 cm (CAL-2)**.
- PLA.
- El calibrador.
- El portátil con esta carpeta.
- Un tornillo M3.
- **Dos o tres palitos de pincho**, para probar los pasadores.

## Orden

### 1 · Primero la impresora
Así trabaja sola, bajo tu vista, mientras usas el láser.
1. Abre `CAL-3D_cupon.3mf` en Bambu Studio.
2. Configura: impresora X1E, PLA, perfil 0,20 mm Standard, sin soportes. El relleno no importa aquí: la placa mide 4 mm y sale casi maciza.
3. Lamina y anota los gramos y el tiempo que dice Bambu Studio. Luego imprime.

Ese tiempo real nos dice cuántos gramos por hora rinde tu X1E.

### 2 · CAL-0: velocidad de corte (unos 3 min)
Abre `CAL-0_velocidad.xcs`. Si no abre, importa `CAL-0_velocidad.svg` y asigna esta tabla:

| Color | Qué es | Proceso | Potencia | Velocidad | Pasadas |
|---|---|---|---|---|---|
| Rojo | contorno de la tira | Corte | 100 % | 6 mm/s | 2 |
| Naranja | cuadro «6» | Corte | 100 % | 6 mm/s | 1 |
| Amarillo | cuadro «9» | Corte | 100 % | 9 mm/s | 1 |
| Verde | cuadro «12» | Corte | 100 % | 12 mm/s | 1 |
| Cian | cuadro «15» | Corte | 100 % | 15 mm/s | 1 |
| Azul | línea «50» | Grabado de línea (score) | 50 % | 100 mm/s | 1 |
| Morado | línea «30» | Grabado de línea (score) | 30 % | 100 mm/s | 1 |
| Negro | números | Grabado de relleno | 20 % | 250 mm/s | 1 |

- Levanta la tira sin empujar los cuadros. Los que se quedan en la cama cayeron solos.
- **Velocidad de corte:** la más rápida que cayó sola. Si quedó justa (borde peludo o un punto pegado), usa la siguiente más lenta.
- **Marcado:** la línea que se ve bien y no atraviesa.

### 3 · CAL-1 por la vía SVG (unos 5 min)
1. Importa `CAL-1_SVG.svg`.
2. Comprueba que las piezas midan **132 × 132 mm** en conjunto. La hoja del SVG mide 132 × 134 mm porque trae 2 mm de margen abajo; si xTool Studio te muestra 134 de alto, también está bien. Si no, anota cuánto mide.
3. Asigna los procesos por color:
   - **Rojo:** corte, 100 %, con la velocidad de CAL-0, 1 pasada.
   - **Azul:** grabado de línea, con la potencia de CAL-0, a 100 mm/s.
   - **Negro:** grabado de relleno, 20 %, 250 mm/s.
4. Corta.

### 4 · CAL-1 por la vía `.xcs` (unos 5 min)
1. Abre `CAL-1_XCS.xcs`. Ya trae los procesos asignados, con el corte provisional a 100 % y 9 mm/s.
2. **Cambia la velocidad de todos los objetos rojos por la de CAL-0.** El kerf depende de la velocidad, así que la calibración tiene que hacerse a la velocidad con la que vas a cortar.
3. No cambies el material en el panel. El archivo usa parámetros propios y, si eliges un material, xTool los reemplaza por los suyos.
4. Corta. La pieza dice «CAL-1 XCS», para no confundirla con la otra.

### 5 · Mide CAL-1 (unos 15 min)
- **Peine de kerf:** junta las 10 barras, bien apretadas, y mide el largo total. Kerf = (100 − largo) ÷ 10.
- **Cuadro de 40 mm:** mide el cuadro que cae y el hueco que deja.
- **Ranuras:** mete la lengüeta «L», de canto por su lado de 12 mm, en cada ranura. La buena entra con presión de los dedos y no se cae al voltear la placa.
- **Baldosas y «T-03»:** ¿las líneas se ven como juntas de baldosa? ¿El código se lee?
- **SVG contra `.xcs`:** ¿cuál abrió sin tocar nada, cuál midió exacto, cuál se ve mejor? **Esa vía es la que usas para CAL-2 y para todas las láminas.**

### 6 · CAL-2: uniones sin pegante (4–6 min de corte, según la velocidad de CAL-0)
Un solo corte, por la vía que ganó en el paso 5:
- **Vía `.xcs`:** abre `CAL-2_uniones_XCS.xcs`, cambia la velocidad de todos los objetos rojos por la de CAL-0 y no toques el material.
- **Vía SVG:** importa `CAL-2_uniones_SVG.svg`. Comprueba que mida **200 × 104 mm** y asigna rojo = corte (velocidad de CAL-0) y negro = grabado de relleno (20 %, 250 mm/s).

Salen 16 piezas:

| Grupo | Piezas | Unión que prueba |
|---|---|---|
| **Placa** «CAL-2» | 76 × 46, con 3 mortajas (M3,0 · M3,1 · M3,2) y 5 agujeros de pasador (2,4 a 3,2) | espiga pasante y pasador |
| **H** | 3 barras con espiga de 13 mm y agujero de cuña (H3,0 · H3,1 · H3,2) | cuña |
| — | 4 cuñas de 30 mm (de 3,5 a 7 mm de ancho) | cuña |
| **A, B** | 2 peines de 84 × 20 con 4 ranuras hasta la mitad (2,8 · 2,9 · 3,0 · 3,1) | cruce a media madera |
| **k** | 3 pares de esquinas de dedos (k0,10 · k0,15 · k0,20, piezas a y b) | dedos |

Los números grabados son la medida **dibujada**. El láser quita medio kerf a cada lado, así que lo real sale un poco más ancho en los huecos y un poco más angosto en las piezas. Para eso se prueban varias.

### 7 · Prueba CAL-2 (unos 15 min, sin pegante y sin martillo)
1. **Mortaja (M):** mete una barra H por cada mortaja de la placa «CAL-2», empezando por la espiga. Elige **la más angosta en la que la espiga entra con la mano sin forzar** y casi no baila.
2. **Cuña (H):** con la espiga metida en esa mortaja, pasa una cuña por el agujero de cada barra, punta angosta primero. Elige **el agujero por el que la cuña se desliza con la mano**.
3. **Apriete de la cuña:** empuja la cuña con el pulgar hasta que pare y dale un toque suave con el mango del destornillador, no con martillo. Mide cuánto sobresale la punta angosta por el otro lado. Lo ideal es de 3 a 8 mm, con la placa y la barra firmes, sin juego:
   - **si la cuña pasa entera sin apretar:** el agujero quedó muy lejos de la placa;
   - **si no entra ni la punta:** el agujero quedó muy cerca.
4. **Cruce (A × B):** voltea el peine B y crúzalo con el A ranura con ranura (2,8 con 2,8, 2,9 con 2,9…). Elige **el que entra con presión de los dedos, queda a escuadra y con los cantos parejos** (20 mm de alto en total).
5. **Dedos (k):** arma cada par a + b en ángulo recto. Elige **el que entra con presión firme y no se separa al levantarlo de una sola pieza**. Su número debería parecerse al kerf del peine de CAL-1: si no se parece, anótalo, que ahí hay algo que revisar.
6. **Pasador (P):** mide el palito de pincho con el calibrador. Elige:
   - el agujero en el que **entra girándolo** (pasador ajustado);
   - el siguiente más grande (pasador libre).
7. **Bonus:** desarma todo. ¿Se rompió algún borde? ¿Dónde? Si alguna punta de MDF se desmoronó, dímelo: hay que darle más material en las láminas.

### 8 · Cupón impreso
- Prueba el pin en cada agujero de la fila A. Los números son centésimas de holgura.
- Prueba un pedazo de MDF en cada ranura de la fila B.
- Prueba el tornillo M3 en la fila C: dónde se enrosca y dónde pasa libre.

### 9 · Mándame los resultados
Copia esto en el chat, llénalo y agrega fotos de CAL-1 y CAL-2 armados. Las fotos guárdalas también en `fabricacion\fotos\calibracion\`.

```
CALIBRACIÓN 10 DIC
CAL-0  velocidad de corte: __ mm/s · marcado: 50 % / 30 %
CAL-1  vía ganadora: SVG / XCS · medida del conjunto: ___ × ___ mm
       peine: largo de las 10 barras = ___ mm  (kerf = (100 − largo) / 10)
       cuadro: pieza ___ × ___ mm · hueco ___ × ___ mm
       ranura firme: ___ · ranura que entra suelta: ___
       baldosas y T-03: se ven bien / no
CAL-2  mortaja: M___ · agujero de cuña: H___ · la punta de la cuña sobresale ___ mm · ¿firme? sí/no
       cruce: ___ · dedos: k___ · palito Ø ___ mm → pasador ajustado ___ / libre ___
       bordes rotos: ninguno / dónde: ___
CAL-3D gramos ___ / tiempo estimado ___ / tiempo real ___
       pin firme: fila A ___ · pin a mano: ___ · MDF firme: fila B ___
       M3 rosca: ___ · M3 libre: ___
```

## De dónde salen los números de partida
- **Corte, marcado y grabado:** son los parámetros oficiales del S1 40 W para contrachapado de tilo de 3 mm (100 % · 15 mm/s; 50 % · 100 mm/s; 20 % · 250 mm/s). Vienen en el archivo de tutorial del S1 de tu xTool Studio. La instalación de xTool Studio (`C:\Program Files\xTool Studio`) no guarda la biblioteca de materiales: el MDF no tiene parámetros locales.
- **Por qué CAL-0 prueba desde 6 mm/s:** el MDF es más denso que el tilo, así que probablemente corte más lento.
- **Formato `.xcs`:** se generó copiando la estructura de ese mismo tutorial (`_referencia/plantilla_xcs_s1.json`).
- **Colores de capa:** son los de la paleta de xTool Studio: rojo #fe0002, azul #2366ff y negro #000000.
- **Medidas de CAL-2:** están explicadas en el proyecto, en `claude/comercio-06-uniones-sashimono.md`, y en el encabezado de `cal2_uniones.py`. En resumen:
  - MDF de 3,06 mm;
  - espiga de 13 mm de ancho y 11,6 mm de largo;
  - el agujero de la cuña empieza 0,5 mm dentro del espesor de la placa y deja 4 mm de material hasta la punta;
  - cuña con pendiente de 1:8,6;
  - dedos de 6 mm (dos espesores);
  - ningún borde con menos de 4 mm de material.
