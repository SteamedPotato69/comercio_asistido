# Comercio asistido — plan de la app (épicas e historias de usuario)
Creado: 2026-12-10 ~23:30 Bogotá. `[Claude]`, propuesta corregible; **por aprobar por el usuario**.
Base: diseño aprobado (`2026-11-24-comercio-asistido-design.md`, §1, §2, §6 y §9), modelo vigente de `comercio-10-firebase.md` §2 y §3, y código en `firebase/` y `zigbee/`.

## 1. De qué trata la app y para qué sirve
La app **no es la que mide ni la que decide**: los sensores reportan hechos, el **borde** los interpreta y es el único que escribe eventos, stock, misiones, puntos y marcadores. La app **muestra y pide** (diseño §5). Su objetivo es que, el 14 de diciembre:
1. **Se vea en vivo lo que pasa en la maqueta.** Un producto que sale del estante, una lectura NFC en la caja o un botón Zigbee aparecen en pantalla en menos de 2 s (NFR1).
2. **El público juegue por equipos.** Reclama misiones en el celular. La misión **solo se cumple cuando llega el evento físico** que la verifica, así que la radio *certifica* lo que pasó (tesis del proyecto). La tabla de clasificación sube en vivo en el tablero proyectado.
3. **El comercio funcione de verdad:** ventas con líneas por NFC, inventario como libro de movimientos y conteos con QR.

**Quién la usa** (cuentas de `npm run usuarios`, rol en los custom claims):
| Rol | Cuenta | Dónde | Para qué |
|---|---|---|---|
| `personal` | una por equipo: azul, verde, naranja | Android (Expo Go) o web en el celular | reclamar misiones, cobrar en la caja, contar inventario |
| `tablero` | tablero | web en el proyector | marcadores, misiones, eventos y equipos en vivo; solo lectura |
| `admin` | admin (el tendero, Johan) | web en el PC | modo demo, equipo en turno, aprobar ajustes, ver todo |

**¿Tiene sentido?** Sí, con dos condiciones:
- **La app depende del borde.** Sin el servicio de borde (motor de reglas E7) no se crean misiones ni puntos, y la app solo mostraría datos sembrados. El borde (§4) va en el mismo camino crítico que la app, y el simulador debe poder sostener toda la demo.
- **Quedan 3 días con hardware y uno de viaje.** El plan separa lo que **debe** estar el lunes (el juego, el tablero y la caja) de lo que se recorta. Los catálogos se administran con `npm run sembrar` y no con pantallas.

## 2. Épicas
Los códigos de la app (`APP-n`) se cruzan con las épicas del diseño (E1–E9). Prioridad para el 14 de diciembre: **Debe** (sin esto no hay demo) · **Debería** (demuestra un objetivo, se recorta si falta tiempo) · **Podría**.

| Épica | Qué cubre | Diseño | Prioridad |
|---|---|---|---|
| APP-0 Base y sesión | Proyecto Expo limpio, Firebase (paso 9 de la guía), modelo compartido, inicio de sesión, navegación por rol, selector de escenario | E1 (base) | Debe |
| APP-1 Juego del personal | Misiones activas, reclamar, estado en vivo, marcador del equipo | E7 | Debe |
| APP-2 Tablero en vivo y modo demo | Pantalla de proyector: clasificación, misiones, eventos y estado de los equipos; control del modo demo; plano de la maqueta que se enciende con cada evento | E8 | Debe (plano: Debería) |
| APP-3 Caja y ventas | Abrir la venta en una caja, ver llegar las líneas NFC, agregar líneas manuales o por QR, cerrar y anular | E2, E4 | Debe (abrir, ver NFC, cerrar) / Debería (QR, anular) |
| APP-4 Inventario | Stock y unidades en exhibición por escenario, entradas, conteo con QR, aprobación de ajustes | E1, E3, G2 | Debería |
| APP-5 Alertas y dispositivos | Avisos de asistencia, manipulación, puerta, zona y batería; equipos caídos | E5 | Debería |
| APP-6 Publicación y calidad | Hosting web, prueba en Expo Go, presupuesto de lecturas, medición de latencia | NFR1, NFR2 | Debe |
| — Fuera de la app | Servicio de borde y simulador de estante y NFC (§4) | E6, E7, E9 | Debe (bloquea a APP-1, 2 y 3) |
| Recortadas | CRUD de catálogos (lo hace `sembrar`), S1 juego de clientes, S2 afluencia BLE en la app | E1, S1, S2 | — |

## 3. Historias de usuario
Formato: *Como <rol>, quiero <acción>, para <beneficio>*. Cada historia trae criterios de aceptación (CA) y una estimación en horas de Claude (código) + horas del usuario (prueba).

### APP-0 · Base y sesión (Debe)
- **APP-0.1** Como **desarrollador**, quiero limpiar la plantilla de `create-expo-app` y conectar Firebase con `app-plantilla/` y `modelo/`, para que la app comparta tipos y rutas con el borde.
  - CA: se copian `servicios/` y `modelo/`; `.env.local` con las 6 `EXPO_PUBLIC_FIREBASE_…` (fuera de Git); `npx tsc --noEmit` y `npx expo lint` sin errores; abre en Expo Go y en web. · 1 h + 0,5 h
- **APP-0.2** Como **miembro de un equipo**, quiero entrar con la cuenta de mi equipo, para jugar sin crear usuarios.
  - CA: correo y contraseña; error legible en español; la sesión persiste al reabrir; «Salir» visible. · 1 h + 0,25 h
- **APP-0.3** Como **cualquier rol**, quiero ver solo las pantallas de mi rol, para no perderme en lo que no me toca.
  - CA: `personal` → pestañas Misiones · Caja · Inventario · Equipo; `tablero` → solo Tablero a pantalla completa; `admin` → todo, más Control. El rol sale de los claims, no de un documento. · 1 h
- **APP-0.4** Como **personal**, quiero elegir el escenario (tienda de barrio, almacén, plaza), para trabajar sobre el que tengo enfrente.
  - CA: selector con las 3 tiendas sembradas; se recuerda la elección; las misiones muestran su escenario aunque el juego es global. · 0,5 h
- **APP-0.5** Como **usuario**, quiero que la app se vea con el color de mi equipo y en letra grande, para usarla de pie junto a la maqueta.
  - CA: color de `equipos/{id}`; textos ≥ 16 pt; modo claro y oscuro. · 0,5 h

### APP-1 · Juego del personal (Debe)
- **APP-1.1** Como **personal**, quiero ver las misiones abiertas y reclamadas en vivo, con su cuenta regresiva, para saber qué hay que hacer.
  - CA: `escucharMisionesActivas` (`limit(20)`, una sola suscripción); tarjeta con tipo, escenario, equipo que reclamó, objetivo y tiempo restante; aparece ≤ 2 s después del evento (NFR1). · 1,5 h + 0,5 h
- **APP-1.2** Como **personal**, quiero reclamar una misión abierta para mi equipo, para que sus puntos sean nuestros.
  - CA: botón «Reclamar» solo si está abierta y vigente; si otro equipo ganó la carrera, aviso «la reclamó <equipo>»; nunca escribe puntos (las reglas lo impiden). · 1 h
- **APP-1.3** Como **personal**, quiero que la app me diga qué hacer en la maqueta para cumplir la misión, para que el público entienda sin explicación.
  - CA: instrucción por tipo («Repón el frasco en el estante», «Pulsa dos veces el botón de asistencia», «Cuenta los productos y escanea el QR»); al cumplirse: aviso con los puntos ganados, o «cumplida sin reclamo» o «vencida». · 1 h
- **APP-1.4** Como **personal**, quiero ver el marcador de mi equipo y la posición frente a los demás, para motivarme.
  - CA: escucha `marcadores` (3 documentos); clasificación por equipos, sin ranking individual (anti-objetivo). · 0,5 h
- **APP-1.5** (Debería) Como **personal**, quiero ver de dónde salieron nuestros puntos, para confiar en el marcador.
  - CA: últimas 20 entradas de `puntos` del equipo, con motivo y hora; requiere índice `equipoId + ts`. · 1 h

### APP-2 · Tablero en vivo y modo demo (Debe)
- **APP-2.1** Como **público**, quiero ver en el proyector la clasificación por equipos en vivo, para seguir el juego.
  - CA: ruta `/tablero` en web, pantalla completa, sin interacción; barras o cifras grandes por color; se anima al subir. · 1,5 h + 0,5 h
- **APP-2.2** Como **público**, quiero ver las misiones activas y las últimas cumplidas, para saber qué está pasando en la maqueta.
  - CA: columna de misiones con cuenta regresiva y equipo; las cumplidas brillan unos segundos. · 1 h
- **APP-2.3** Como **expositor**, quiero un feed de los últimos eventos de las tres tiendas con su radio (Wi-Fi, NFC, Zigbee, LoRa), para explicar qué tecnología certificó cada hecho.
  - CA: solo el tablero escucha `eventos` (cuota, `comercio-10` §6); últimos 15 por tienda; icono de radio, código de equipo (T-E05, A-E01…) y hora. · 1,5 h
- **APP-2.4** Como **expositor**, quiero ver qué equipos están en línea o caídos, para detectar a tiempo una falla de hardware.
  - CA: estado de `dispositivos` de las 3 tiendas; un caído se marca en rojo ≤ 30 s (NFR6, lo detecta el borde). · 1 h
- **APP-2.5** Como **admin**, quiero activar el modo demo y poner a cero el juego desde la app, para arrancar una ronda con el público.
  - CA: pantalla Control escribe `config/juego.modo` (`normal`/`demo`); confirma antes de cambiar; el reinicio sigue en `npm run reiniciar-juego` (el borde borra los puntos). · 1 h
- **APP-2.6** (Debería) Como **admin**, quiero cambiar el `equipoEnTurno` de cada tienda, para atribuir el «turno sin quiebres». · 0,5 h
- **APP-2.7** (Podría) Como **público**, quiero un QR en el tablero que abra la app web, para unirme desde mi celular. · 0,5 h
- **APP-2.8** (Debería) Como **público**, quiero ver en el tablero un plano de las tres bases donde **se enciende el equipo que produjo cada evento** (T-E05 al pasar un producto, A-E01 al pulsar el botón), con su radio, para relacionar la pantalla con la maqueta que tengo enfrente.
  - CA: plano 2D (SVG) de las 3 bases desde arriba, con la distribución del artefacto de la maqueta (`comercio-00` §0) y los códigos del catálogo §4d; cada evento ilumina su equipo unos segundos con el color de su radio; un equipo caído se ve en gris. Es la «fase 2 · escenarios vivos» del artefacto, llevada a la app sin three.js. · 2 h
  - Si sobra tiempo después del 14: reutilizar el modelo 3D del artefacto (three.js) en la web.

### APP-3 · Caja y ventas (Debe en lo básico)
- **APP-3.1** Como **personal**, quiero abrir una venta en la caja NFC de la tienda (T-E04), para que lo que pase por el lector se agregue solo.
  - CA: `abrirVenta(tienda, cajaId)`; una sola venta abierta por caja y por equipo; la venta muestra el equipo. · 1 h
- **APP-3.2** Como **personal**, quiero ver aparecer cada línea leída por NFC con su producto, precio y subtotal, para comprobar que el lector funcionó.
  - CA: escucha `ventas/{id}/lineas`; la línea `nfc` aparece ≤ 2 s después de pasar el producto; el total se recalcula. · 1 h + 0,5 h
- **APP-3.3** Como **personal**, quiero cerrar la venta, para registrar la compra y descontar el inventario.
  - CA: total = suma de las líneas (calculado en la app); al cerrar se crea un movimiento `VENTA` por línea; recibo en pantalla con la leyenda «no es documento fiscal» (no-objetivo). · 1,5 h
- **APP-3.4** (Debería) Como **personal**, quiero agregar un producto escaneando su QR (`CA-P1`…) o eligiéndolo de la lista, para vender sin NFC.
  - CA: `expo-camera` (incluido en Expo Go); línea con `fuente: qr` o `manual`; se puede quitar antes de cerrar. · 1,5 h
- **APP-3.5** (Debería) Como **personal**, quiero anular una venta abierta (y el admin una cerrada), para corregir errores. · 0,5 h

### APP-4 · Inventario (Debería)
- **APP-4.1** Como **personal**, quiero ver por escenario el stock de cada producto y las unidades en exhibición del estante, para saber cuándo reponer.
  - CA: `stock/{producto}` y `estantes/{id}.unidadesExhibidas`; aviso si está bajo el umbral o es inconsistente. · 1 h
- **APP-4.2** Como **personal**, quiero registrar una entrada de mercancía, para que el stock suba. · 0,5 h
- **APP-4.3** Como **personal**, quiero contar un producto escaneando su QR y digitando la cantidad, para cumplir la misión de conteo (G2).
  - CA: crea un movimiento `CONTEO` con `contado`; el borde lo convierte en `conteo.registrado` o `conteo.discrepancia`. · 1 h
- **APP-4.4** Como **admin**, quiero aprobar o rechazar los ajustes pendientes, para que el libro de movimientos siga siendo inmutable. · 1 h

### APP-5 · Alertas y dispositivos (Debería)
- **APP-5.1** Como **personal**, quiero recibir un aviso dentro de la app cuando un cliente pide asistencia o alguien manipula la vitrina, para llegar rápido.
  - CA: avisos en la app (sin push remoto, no-objetivo); se basan en las misiones nuevas de tipo asistencia o alerta, sin escuchar `eventos` desde el teléfono. · 1 h
- **APP-5.2** Como **personal**, quiero confirmar que atendí una alerta, para cumplir la misión de alerta.
  - CA: **decisión pendiente** (§5, punto 2). · 0,5 h
- **APP-5.3** (Podría) Como **admin**, quiero ver la batería y la última señal de cada equipo Zigbee, para cambiar pilas antes de la demo. · 0,5 h

### APP-6 · Publicación y calidad (Debe)
- **APP-6.1** Como **público**, quiero abrir la app web desde mi celular sin instalar nada, para jugar en la demo.
  - CA: `npx expo export -p web` + `npm run hosting` (pasos 11 de la guía de Firebase). · 0,5 h + 0,25 h
- **APP-6.2** Como **expositor**, quiero que una demo de 30 min con 20 celulares no agote la cuota de Firestore.
  - CA: los teléfonos escuchan solo `marcadores` y misiones activas; ninguna suscripción se rehace en cada render; ensayo medido en la consola de uso (NFR2). · 0,5 h + 0,5 h
- **APP-6.3** Como **expositor**, quiero medir la latencia sensor → pantalla, para sustentar NFR1 con datos.
  - CA: el tablero muestra `ahora − ts del evento` del último evento; 30 pruebas anotadas en el informe. · 0,5 h + 0,5 h

## 4. Lo que la app necesita fuera de ella (bloqueantes)
| Pieza | Para qué la necesita la app | Estado (2026-12-13) |
|---|---|---|
| **Servicio de borde** (`borde/`): MQTT → traductores (Zigbee, estante, caja NFC, baliza BLE, LoRa) → motor del juego E7 → `EscritorFirestore` + `Bandeja` | Crear y cumplir misiones, puntos, marcadores, líneas NFC, stock y estado de los equipos | **Hecho** `[Claude]`: 19 pruebas, incluida una de punta a punta con los dos simuladores. En vivo con Firebase desde el 14 dic |
| El borde **escucha Firestore** (reglas, modo, productos, estantes, ventas abiertas por caja, movimientos) | Saber a qué venta agregar la línea NFC y recalcular el stock | **Hecho**, sin `conteo.registrado` (APP-4 quedó fuera) |
| **Simulador** de estante, caja NFC, baliza y LoRa (el de Zigbee ya existía) | Demo sin hardware y pruebas de la app | **Hecho**: `npm run simulador` en `borde/` |
| `firebase/` desplegado (pasos 0–8 de la guía) | Que exista la base, las cuentas y la semilla | **Hecho** el 14 dic: 5 cuentas, semilla y 26/26 pruebas en vivo |

## 5. Hallazgos y decisiones pendientes
1. **Reglas de `ventas` sin filtro de equipo** (`firestore.rules`): cualquier cuenta `personal` puede cerrar o anular la venta abierta de otro equipo, poner cualquier `total` y agregar o quitar líneas en ella. Propuesta `[Claude]`: exigir `resource.data.equipoId == miEquipo()` en `update` y en las líneas, y que el borde recalcule el total al cerrar (el «venta registrada» ya lo paga el borde).
2. **Confirmar una alerta no tiene camino de escritura.** El diseño pide que `alerta.atendida` sea «confirmación en la app **y** doble pulsación ≤ 60 s», pero las reglas no dejan a la app escribir eventos. Implementado `[Claude]`: la confirmación en la app **es** reclamar la misión de alerta, y la prueba física es pasar una **tarjeta de personal** por la caja NFC de la misma tienda (`borde/nfc.json`, lista `personal`). La doble pulsación ya cumple la asistencia del almacén y está en otra tienda. No cambia las reglas.
3. **Movimientos `VENTA` con `fuente: nfc` desde la app**: las reglas lo permiten, aunque las líneas NFC son del borde. Bajo riesgo; se puede dejar.
4. **Ids de evento con la hora de proceso** (`traductor.ts`): al reiniciar el borde, los estados retenidos de Zigbee (ocupación, disponibilidad) se vuelven a emitir con otro `ts` y otro id. Son eventos informativos, no pagan puntos; aceptable para la demo.
5. **Para decidir con el usuario:** ¿el público juega desde la app web (Hosting) o solo con los 3 teléfonos de equipo? ¿Tres equipos con qué colores? ¿Precios y masas de P1–P3? (`comercio-10` §8).

## 6. Orden de trabajo (actualizado 2026-12-13)
| Cuándo | Claude | Usuario |
|---|---|---|
| Dom 13 | Hecho: borde, simuladores y app mínima (APP-0, APP-1, APP-2.1–2.5 y 2.8, APP-3.1–3.3, movilidad) con modo demostración | Pasos 0–8 de Firebase; `app/.env.local`; probar el borde en seco con el simulador y luego en vivo; ensayo con cronómetro |
| Dom 13 (noche) | Arreglos de lo que falle en vivo (leer `borde/logs` y `firebase/logs`) | Segundo ensayo, uno solo con el simulador |
| Lun 14 | — | Exposición |

**Fuera de la exposición:** APP-4 (inventario y conteo por QR), APP-5 (aprobación de ajustes), APP-3.4/3.5 y LoRa real si no llega el hardware (el simulador cubre la plaza).

## 7. Estado verificado (2026-12-13, en el repositorio)
- `firebase/`: `tsc` sin errores; 19/19 pruebas.
- `zigbee/borde-zigbee/`: `tsc` sin errores; 18/18 pruebas.
- `borde/`: `tsc` sin errores; 19/19 pruebas (traductores, motor y de punta a punta con broker en memoria y los dos simuladores).
- `app/`: `tsc` y `expo lint` sin errores. Probada en web en modo demostración: entrar, misiones (reclamar), caja (venta con líneas NFC y cobro), movilidad, tablero a 1366×768 y control. **Sin probar todavía:** contra Firebase real y en Android con Expo Go.

### En vivo, 2026-12-14 (día de la exposición)
Según `firebase/logs`, `borde/logs` y lo que reportó el usuario:
- **Firebase:** 26/26 pruebas en vivo; latencia borde → cliente p95 de 157 ms (10 muestras). No se midió sensor → pantalla (NFR1, APP-6.3).
- **Estante real (T-E01):** de peso a unidades y misiones; dos misiones de reposición cumplidas.
- **Zigbee real:** movimiento (A-E05, SNZB-03) y puerta (A-E06) generan eventos. Zigbee2MQTT corrió desde la carpeta del curso, sin usuario en Mosquitto.
- **Caja NFC real (T-E04):** el borde recibió las lecturas, pero como `nfc.desconocida`, porque no se reinició después de agregar los UID a `nfc.json`. Además se desconectó varias veces entre las 16:15 y las 16:20.
- **App:** en web con cuentas reales y en Android con Expo Go.

**Pendiente si se retoma la maqueta:**
1. Probar una venta con las etiquetas reales y revisar por qué se desconectaba la caja.
2. Cerrar Mosquitto con usuarios (`configurar_mosquitto.ps1`). El script busca `C:\Program Files\mosquitto` y ese día no lo encontró ahí.
3. El simulador de Zigbee no marca sus eventos como simulados.
4. El borde descarta batería, voltaje y LQI; deberían ir a SQLite (NFR3).
5. Reglas de `ventas` por equipo (§5, punto 1).
6. Nombre de P1: en Firestore es «Té en caja»; la etiqueta real quedó en otro producto.
