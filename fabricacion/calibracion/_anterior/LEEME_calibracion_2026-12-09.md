# Calibración · miércoles 9 de diciembre, laboratorio de máquinas (desde las 6 pm)

Objetivo: salir con cinco números que deciden todos los archivos del fin de semana.
1. La velocidad a la que el S1 40 W corta tu MDF.
2. El kerf, es decir, lo que quema el láser.
3. La ranura que queda firme para tu MDF.
4. La holgura de tu X1E.
5. Cuál vía del láser funciona mejor: SVG o `.xcs`.

**Tiempo estimado:** 1 hora con las mediciones.
**Regla del laboratorio:** no te alejes de ninguna de las dos máquinas mientras trabajan.

## Qué llevar
- Una lámina de MDF de 3 mm (bastan dos retazos de 15 × 15 cm y uno de 10 × 5 cm).
- PLA.
- El calibrador.
- El portátil con esta carpeta.
- Un tornillo M3.

## Orden

### 1 · Primero la impresora
Así trabaja sola, bajo tu vista, mientras usas el láser.
- Abre `CAL-3D_cupon.3mf` en Bambu Studio.
- Configura: impresora X1E, PLA, perfil 0,20 mm Standard, sin soportes. El relleno no importa aquí: la placa mide 4 mm y sale casi maciza.
- Lamina y anota los gramos y el tiempo que dice Bambu Studio. Luego imprime.
- Ese tiempo real nos dice cuántos gramos por hora rinde tu X1E, y con eso planeamos el jueves.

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
2. Comprueba que mida **132 × 134 mm**. Si no, anota cuánto mide.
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

### 5 · Mide y compara (unos 15 min)
- **Peine de kerf:** junta las 10 barras, bien apretadas, y mide el largo total. La guía calcula el kerf: (100 − largo) ÷ 10.
- **Cuadro de 40 mm:** mide el cuadro que cae y el hueco que deja.
- **Ranuras:** mete la lengüeta en cada ranura. La buena entra con presión de los dedos y no se cae al voltear la placa.
- **Baldosas y «T-03»:** ¿las líneas se ven como juntas de baldosa? ¿El código se lee?
- **SVG contra `.xcs`:** ¿cuál abrió sin tocar nada, cuál midió exacto, cuál se ve mejor?

### 6 · Cupón impreso
- Prueba el pin en cada agujero de la fila A. Los números son centésimas de holgura.
- Prueba un pedazo de MDF en cada ranura de la fila B.
- Prueba el tornillo M3 en la fila C: dónde se enrosca y dónde pasa libre.

### 7 · Mándame los resultados
Llena la sección **8 · Calibración** de la guía de medición del artefacto de la maqueta, toca **Copiar medidas** y pégalas en el chat.

## De dónde salen los números de partida
- **Corte, marcado y grabado:** son los parámetros oficiales del S1 40 W para contrachapado de tilo de 3 mm (100 % · 15 mm/s; 50 % · 100 mm/s; 20 % · 250 mm/s). Vienen en el archivo de tutorial del S1 de tu xTool Studio.
- **Por qué CAL-0 prueba desde 6 mm/s:** el MDF es más denso que el tilo, así que probablemente corte más lento.
- **Formato `.xcs`:** se generó copiando la estructura de ese mismo tutorial (`_referencia/plantilla_xcs_s1.json`).
- **Colores de capa:** son los de la paleta de xTool Studio: rojo #fe0002, azul #2366ff y negro #000000.
