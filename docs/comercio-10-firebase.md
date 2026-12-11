# Comercio asistido — Firebase: proyecto, reglas, cuentas, escritor del borde y cuota
Creado: 2026-12-10 ~21:45 Bogotá (chat 2, Software). **Documento vivo de la parte Firebase del proyecto final.**
Paquete: `07_Comercio_Asistido\codigo\firebase\` → luego `C:\dev\comercio-asistido\firebase` (leer `LEEME.md`, pasos 0–12).
Etiquetas: `[usuario]` decisión de Johan · `[Claude]` diseño propuesto, corregible · `[diseño]` documento de diseño aprobado (`docs\2026-11-24-comercio-asistido-design.md`) · `[Firebase]` documentación oficial de Firebase/Google Cloud · `[Expo]` documentación de Expo · `[industria]`. **No hay material del profesor sobre bases de datos en la nube**: no se hacen predicciones de examen.

## 1. Decisiones (2026-12-10)
| Tema | Decisión | Origen y por qué |
|---|---|---|
| Arranque | «Vamos con Firebase, de principio a fin» | `[usuario]` |
| Producto | Firestore + Authentication (correo/contraseña) + Hosting, en el plan **Spark** (gratis) | `[usuario: stack 24 nov]` + `[diseño §3]`: Cloud Functions exige Blaze, así que la confianza vive en el borde |
| Cuenta de Google | **Gmail personal**, no la de Unicauca | `[Claude]`: una organización de Workspace puede prohibir crear proyectos o descargar claves de cuentas de servicio |
| Base de datos | Edición **Standard**, id **`(default)`**, modo producción | `[Firebase]`: la cuota gratuita (50.000 lecturas, 20.000 escrituras y 20.000 borrados al día; 1 GiB) aplica a una sola base por proyecto; los SDK usan `(default)` sin configurar nada |
| Ubicación | **`us-east1`** (permanente) | `[Claude, estimación]`: la ruta habitual Colombia → Miami → Carolina del Sur es más corta que la que va a São Paulo. `probar:vivo` mide la latencia real |
| App en Firebase | **Solo una app web**, que usan tanto Android (Expo Go) como la web | `[Expo]`: Expo Go solo admite el SDK JS (`firebase` ≥ 12); la app Android nativa de Firebase (`@react-native-firebase`) no corre en Expo Go `[diseño §3]` |
| Modelo | **Juego global en la raíz** (`equipos`, `misiones`, `puntos`, `marcadores`, `reglas`, `config/juego`); **negocio por escenario** (`tiendas/{barrio\|almacen\|plaza}/…`) | `[Claude]`: cambia el §6.2 del diseño, que lo ponía todo bajo `tiendas/{tiendaId}`. Los equipos juegan sobre las tres tiendas; el tablero escucha 1 colección y no 3 (menos lecturas). Las misiones llevan `tiendaId` |
| Roles | **Custom claims** del token (`rol`, `equipoId`), puestos por el Admin SDK; `usuarios/{uid}` solo para mostrar nombres | `[Claude]` + `[Firebase]`: las lecturas que hacen las reglas se cobran; los claims no cuestan nada y nadie puede ascenderse editando su documento |
| Cuentas | 5 cuentas con correos `.test` inventados: admin, una **por equipo** (azul, verde, naranja) y tablero. Contraseñas generadas en el PC → `C:\dev\secretos\cuentas-firebase.txt` | `[Claude]`: sin datos personales reales (anti-objetivo del diseño, Ley 1581 de 2012). Las cuentas compartidas por equipo sirven para el modo demo: el público entra con la tarjeta de su equipo |
| Escritura del borde | `EscritorFirestore`: **ids deterministas + `create()`** (idempotencia, NFR4); **una transacción** para cumplir la misión, anotar los puntos y sumar al marcador | `[Claude]`, sobre `[diseño §6.5]` (antitrampa, una prueba física cierra una sola misión) |
| Caídas de internet | **Bandeja de salida** en SQLite (`node:sqlite` de Node 24, sin compilar nada), FIFO estricto, reintento con espera creciente; los errores permanentes van a `bandeja_fallidas` | `[Claude]`, cumple NFR4 `[diseño §7]` |
| Verificación | `npm run probar:vivo` contra el proyecto real: 26 pruebas (reglas, idempotencia y latencia) | `[Claude]`. El emulador de Firestore no se pudo descargar en el espacio de Claude (red bloqueada) |

## 2. Modelo de datos vigente (reemplaza el §6.2 del diseño donde difieren)
Tipos completos: `firebase\modelo\tipos.ts`; rutas: `firebase\modelo\rutas.ts` (los comparten el borde y la app).

| Ruta | Quién escribe | Cambio frente al diseño |
|---|---|---|
| `config/juego` {modo, sesionDemoId} | admin | Nuevo: el modo demo cambia la ventana de cada regla (`ventana_s.normal` / `ventana_s.demo`) sin reescribir las reglas |
| `equipos/{id}`, `reglas/{id}`, `sesionesDemo/{id}`, `usuarios/{uid}` | admin | Se subieron a la raíz |
| `misiones/{reglaId__eventoOrigenId}` | borde; la app solo `abierta → reclamada` para su equipo y antes de `venceEn` | A la raíz, con `tiendaId`; estado nuevo `cancelada` (pulsación larga del SNZB-01P) |
| `puntos/{origen__equipo}`, `marcadores/{equipoId}` | solo borde | A la raíz |
| `tiendas/{t}` {nombre, escala, equipoEnTurno} | admin | — |
| `tiendas/{t}/productos`, `estantes`, `dispositivos` | admin; el borde actualiza `estado` y `unidadesExhibidas` | Los ids de los dispositivos son los **códigos de pieza** (T-E01, A-E04…) |
| `tiendas/{t}/stock`, `eventos/{eventoId}` | solo borde | — |
| `tiendas/{t}/movimientos` | app crea ENTRADA, VENTA y CONTEO (con `ts` = hora del servidor, nunca edita ni borra); borde, AJUSTE | CONTEO lleva `cantidad 0` y `contado` |
| `tiendas/{t}/ajustesPendientes` | borde crea; admin aprueba o rechaza | — |
| `tiendas/{t}/ventas` (+ `lineas`) | app abre, cierra y anula (anular una cerrada: solo admin); líneas `manual`/`qr` desde la app, `nfc` solo el borde | La venta guarda `equipoId` para atribuir «venta registrada» |

## 3. Matriz de reglas (resumen de `firestore.rules`)
| | admin | personal (cuenta de equipo) | tablero | sin sesión |
|---|---|---|---|---|
| Leer todo | ✔ | ✔ (los ajustes pendientes también) | ✔ (menos ajustes pendientes) | ✘ |
| Catálogos, equipos, reglas, config | ✔ escribe | ✘ | ✘ | ✘ |
| Reclamar misión | ✘ (no tiene equipo) | ✔ solo para su equipo, abierta y vigente | ✘ | ✘ |
| Eventos, stock, puntos, marcadores, crear/cerrar misiones | ✘ (solo el borde) | ✘ | ✘ | ✘ |
| Movimientos | crear ENTRADA/VENTA/CONTEO | ídem | ✘ | ✘ |
| Ventas | abrir, cerrar, anular | abrir, cerrar, anular si sigue abierta | ✘ | ✘ |

El único `get()` de las reglas (cuesta 1 lectura) es el de las líneas manuales, que revisa que la venta siga abierta.

## 4. Catálogo de eventos (actualiza el §6.3 del diseño)
En `modelo\tipos.ts` (`TIPOS_EVENTO`) quedan los del diseño más los nuevos de Zigbee (`comercio-09` §4): `asistencia.cancelada`, `zona.ocupada`, `zona.libre`, `puerta.abierta`, `puerta.cerrada`, `dispositivo.bateria_baja`, y además `inventario.inconsistente` (diseño §6.2) y `cadena_frio.temperatura_alta` (plaza, opcional).
**Reglas de juego de los nuevos** `[Claude]`:
- `asistencia.cancelada` cancela la misión de asistencia sin puntos (`reglas/asistencia.cancelacion`).
- Los de zona, puerta y batería son **informativos**: salen en el tablero y no dan puntos. Premiarlos invitaría a provocarlos (anti-objetivo «juego que premia el problema»).

## 5. Reglas de juego sembradas (diseño §6.5, valores de partida)
| Regla | Se crea con → se cumple con | Puntos | Ventana normal / demo |
|---|---|---|---|
| reposicion | estante.bajo_umbral → estante.repuesto | 50 (+25 si < 50 % de la ventana) | 600 / 90 s |
| asistencia | asistencia.solicitada → asistencia.atendida (cancela: asistencia.cancelada) | 30 | 180 / 30 s |
| alerta | alerta.manipulacion → alerta.atendida | 40 | 120 / 30 s |
| venta | cada venta.linea_agregada (sin misión) | 2 | — |
| conteo | programada → conteo.registrado | 20 | 1 día / 180 s |
| sin_quiebres | ningún estante bajo el umbral en la ventana | 100 | 1 h / 300 s |

Productos de prueba sembrados = props P1 (té, 90 g), P2 (café en frasco, 130 g) y P3 (jabón, 60 g), con stock inicial de 10. El estante EST-1 lleva P2: el más pesado da la mejor resolución en la celda de 1 kg; 5 × 130 g = 650 g, más la bandeja, queda por debajo de 1 kg. Masas y precios: `[Claude]`, por confirmar con la v1 de 3D.

## 6. Presupuesto de cuota (NFR2: ≤ 10.000 escrituras y ≤ 30.000 lecturas el día de la demo) `[Claude, estimación]`
**Escrituras por hora de juego activo:**
| Fuente | Supuesto | Escrituras/h |
|---|---|---|
| Eventos | 1 cada 10 s | 360 |
| Misiones | 30/h × (crear + reclamar + cumplir: misión, puntos, marcador) | 150 |
| Ventas NFC | 15/h × (abrir, 3 líneas, 3 × puntos y marcador, cerrar, 3 movimientos, 3 stock) | 255 |
| Estantes, dispositivos, stock | cambios | ≈ 100 |
| **Total** | | **≈ 900/h** → la meta alcanza para ≈ 11 h |

**Lecturas:** cada cliente que escucha paga 1 lectura por documento que cambia, más la carga inicial de cada escucha.
| Escenario | Lecturas/h | La meta de 30.000 alcanza para |
|---|---|---|
| Tablero + 6 teléfonos de equipo | ≈ 4.100 | ≈ 7 h |
| Tablero + 20 teléfonos del público | ≈ 10.500 | < 3 h (una demo de 20–30 min sobra) |

**Reglas para la app** (para no romper la cuota):
- Los teléfonos escuchan solo `marcadores` y `misiones` activas, con `limit(20)`. Los `eventos` los escucha solo el tablero.
- No volver a suscribirse en cada render.
- La cuota se reinicia a medianoche del Pacífico (**3:00 a. m. en Colombia**): los ensayos del domingo no le quitan cuota al lunes.
- Si se agota (`RESOURCE_EXHAUSTED`), el borde encola y reintenta, y el simulador sostiene la demo.

## 7. Estado de verificación
**Hecho en el espacio de Claude:**
- 19/19 pruebas sin internet: la bandeja (FIFO, caída de red, error permanente, persistencia tras reiniciar, vaciado automático), la decisión de cumplir una misión (pago, bono, sin reclamo, vencida, idempotencia), la clasificación de errores, los ids y la lectura del bloque `firebaseConfig`.
- `tsc` sin errores.
- `configurar` probado con datos falsos (pegado y archivo, proyecto que no coincide).
- Plantilla de la app tipada con el `tsconfig` de Expo SDK 58 (`firebase` 13.5, AsyncStorage 2.2.0, la versión que fija Expo 58).

**Pendiente, en el PC del usuario:**
- Compilar las reglas (`npm run desplegar`).
- `npm run probar:vivo` (26 pruebas + latencia).
- Probar la plantilla en Expo Go.

**Versiones fijadas** (npm, 10 dic): `firebase` 13.5.0, `firebase-admin` 14.6.0, `firebase-tools` 15.39.0, TypeScript 7.0, Node ≥ 22.13 (el usuario tiene 24.10).

## 8. Pendientes
1. **Usuario:** pasos 0–8 de `codigo\firebase\LEEME.md` (≈ 55 min). Luego «conecta el repositorio» y «lee los logs de firebase».
2. **Claude (chat de Software):**
   - servicio de borde: MQTT → traductor (Zigbee ya existe; estante y NFC por hacer) → motor de reglas E7 sobre `EscritorFirestore` + `Bandeja`;
   - app Expo (paso 9 de la guía) y tablero;
   - simulador para estante y NFC.
3. **Usuario:** confirmar masas y precios de P1–P3, los equipos (3 y sus colores) y si el público usará la app web en el celular (Hosting, paso 11).
