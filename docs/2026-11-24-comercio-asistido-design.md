# Documento de diseño — Comercio asistido por tecnología con monitoreo gamificado

- **Curso:** Análisis de Tecnologías Emergentes en el Diseño de Redes Inalámbricas (ENFA 4 MIRAMÁ), Universidad del Cauca
- **Autor del proyecto:** Johan Triana · **Redacción:** Claude, a partir de la conversación del 2026-11-23/24
- **Fecha:** 2026-11-24 · **Entrega / exposición:** 2026-12-14 (20 días)
- **Estado:** borrador para aprobación — corresponde a la **Propuesta A (IoT real)**. El plan de contingencia (Propuesta B, simulación) está en `comercio-02-propuesta-b-simulacion.md`; el índice, en `comercio-00-contexto-vivo.md`.

**Convenciones de origen** (regla del proyecto: todo parámetro lleva su fuente):
`[usuario]` lo decidió Johan · `[Claude]` decisión de diseño propuesta por Claude, corregible ·
`[curso]` material del profesor · `[kit]` equipos y bitácoras del usuario · `[industria]` estándar o práctica que **no** viene del curso.

---

## 1. Intención y por qué

El curso pide diseñar e implementar un sistema que use tecnologías inalámbricas para potenciar el comercio: inventario de productos, monitoreo de movilidad, registro de compras, entre otros `[usuario]`.

La respuesta es una **maqueta funcional de baja fidelidad, incremental**, en la que una tienda física en miniatura (un estante, una caja y un punto de asistencia) está instrumentada con varias radios. Una **aplicación web y móvil con una base de datos común** muestra el estado de la tienda en tiempo real `[usuario]`.

El monitoreo está **gamificado**: las tareas operativas se convierten en misiones con puntos, y esos puntos los confirman los sensores, no las personas `[usuario]`. Esa verificación por IoT es la tesis técnica del proyecto: la radio no solo informa, también **certifica** lo que pasó en el mundo físico.

**Para quién juega, en orden de prioridad** `[usuario]`:
1. **El personal** de la tienda (tendero, empleados).
2. **Los clientes.**
3. **El público de la demo.**

El público no tiene un juego propio: juega el juego del personal en un **modo demo** `[usuario aprobó la propuesta de Claude]`.

**Éxito:** el 14 de diciembre, frente al profesor y la clase, la maqueta funciona de punta a punta con hardware real:
- sensor → borde → nube → app en menos de 2 s;
- los asistentes, divididos en equipos, cumplen misiones reales;
- la tabla de clasificación se actualiza en vivo;
- se puede justificar técnicamente por qué cada función usa la radio que usa.

## 2. Objetivos, no-objetivos y anti-objetivos

### Objetivos (alcance aprobado `[usuario]`)
| ID | Objetivo |
|---|---|
| G1 | Inventario y ventas sobre una base común: productos, ventas e inventario como **libro de movimientos**. App Expo para Android y web. |
| G2 | Inventario por **código de barras/QR** con la cámara del celular. |
| G3 | **Estante con peso** (celda de carga + HX711 + ESP32): detecta cuántas unidades hay. |
| G4 | **Lector NFC en caja** (RC522 + ESP32): pasar un producto con calcomanía NTAG lo agrega a la venta abierta. |
| G5 | **Zigbee** (Ruta B, con coordinador abierto): botón SNZB-01P = "llamar al vendedor"; sensor de vibración = alerta de manipulación. |
| G6 | **Computación en el borde**: broker MQTT + servicio de eventos en un PC de la tienda, que convierte telemetría en eventos y calcula los puntos. |
| G7 | **Juego del personal**: misiones, puntos, tabla de clasificación por equipos en tiempo real. |
| G8 | **Modo demo**: reglas rápidas, equipos temporales y tablero proyectado. |
| G9 | **Simulador de dispositivos** que publica las mismas lecturas MQTT que el hardware real. |

### Opcionales (solo si hay tiempo, en este orden) `[usuario aprobó]`
| ID | Opcional |
|---|---|
| S1 | Juego de clientes mínimo: una tarjeta NFC por cliente acumula puntos y el cliente los consulta. Sin recompensas reales; consentimiento simulado. |
| S2 | Afluencia BLE (ESP32 existente) como multiplicador "hora pico". |

### No-objetivos (fuera de esta entrega) `[usuario aprobó]`
- LoRa / LoRaWAN, aunque el kit existe.
- Cola sin conexión en el celular (`expo-sqlite`). La app web sí obtiene la caché de Firestore.
- Documento equivalente electrónico POS o facturación DIAN. **El recibo de la maqueta no es un documento fiscal.**
- Cobro o pagos reales.
- Notificaciones push remotas. Se usan avisos dentro de la app.
- iOS.
- Varias tiendas reales. El modelo lleva `tiendaId`, pero se opera una sola.
- El resto de las 20 propuestas del brainstorming.

### Anti-objetivos (cosas que harían fracasar el proyecto aunque "funcione")
- **Puntos autoasignables.** Ningún cliente (app web o móvil) puede escribir puntos, misiones cumplidas ni marcadores.
- **Juego que premia el problema.** Por ejemplo, dejar vaciar un estante para "rescatarlo". Las reglas premian también la ausencia de quiebres, no solo la reacción.
- **Clasificación individual punitiva.** La tabla es por equipos y sin sanciones `[Claude]`.
- **Demo que depende al 100 % del hardware.** El simulador debe poder sostener la demo completa.
- **Datos personales reales de clientes.** En S1 se usan perfiles ficticios, por la Ley 1581 de 2012 `[industria]`.

## 3. Restricciones

| Restricción | Fuente |
|---|---|
| Stack: **Expo (con Expo Go), GitHub, Firebase (Firestore)** | `[usuario]` |
| Teléfono de pruebas **Android**, **sin poder probar NFC** en él → NFC resuelto con un lector externo | `[usuario]` |
| Expo Go no incluye módulos nativos de terceros (NFC, BLE, `@react-native-firebase`) → la app solo usa SDK JS de Firebase y cámara | `[industria, skill expo-dev-client]` |
| Firestore plan gratuito: 50.000 lecturas, 20.000 escrituras y 1 GiB por día; reinicio a medianoche, hora del Pacífico | `[industria, docs Firestore Quotas]` |
| Un documento de Firestore aguanta del orden de 1 escritura por segundo sostenida | `[industria]` |
| Cloud Functions requiere el plan Blaze → **no se usa**; la lógica de confianza vive en el borde | `[industria]` + decisión `[usuario: arquitectura C]` |
| ESP32 actual ya opera Wi-Fi STA+AP con NAT y escaneo BLE en una sola radio, con partición "Huge APP" → **no se le cargan más funciones**; hay un ESP32 dedicado por función | `[kit, esp32_gateway_wifi_ble.ino]` |
| Zigbee: el gateway Tuya no integra el SNZB-01P a nivel de aplicación → se necesita un coordinador abierto (Ruta B) | `[kit, zigbee-00-contexto-vivo]` |
| SNZB-01P duerme e ignora comandos hasta que se pulsa; expone `action` single/double/long | `[industria, Zigbee2MQTT]` |
| Coexistencia 2,4 GHz: Wi-Fi en 1/6/11 → Zigbee en canal 15, 20 o 25 | `[industria]` |
| Fecha fija: **2026-12-14**. El hardware se compra en Colombia, con días de envío | `[usuario]` |

## 4. Enfoques considerados

| Enfoque | Descripción | A favor | En contra |
|---|---|---|---|
| A. Solo Firestore | Cada ESP32 decide y escribe en Firestore | Menos piezas | Lógica repartida en firmware; antitrampa requiere Cloud Functions (Blaze); sin internet los sensores quedan ciegos; la telemetría cruda rompe la cuota (1 sensor a 1 Hz = 86.400 escrituras/día, 4,3× la cuota) |
| B. Todo local | Mosquitto + PostgreSQL/SQLite + API propia con WebSocket | Sin cuotas, sin dependencia de internet | Hay que construir autenticación, tiempo real, respaldos y acceso remoto; se pierde el sentido de usar Firebase |
| **C. Híbrido borde + nube (elegido)** | El borde recibe la telemetría cruda, produce eventos y puntos, y guarda la historia cruda; Firestore guarda solo estado de negocio y eventos | Respeta cuotas; el borde es la "autoridad de confianza" sin pagar Blaze; tolera caídas de internet; ejemplifica *Edge Computing* | Una pieza más que operar (el PC del borde) |

**Elegido: C** `[usuario]`.

Nota de trazabilidad: *Edge Computing* figura en el rol definido para el proyecto en Claude, no en material del profesor cargado. Debe presentarse como contexto de industria.

## 5. Arquitectura

```
 PLANO FÍSICO (maqueta de tienda)                  BORDE (PC de la tienda)                    NUBE                 CLIENTES
 ┌───────────────────────────────┐              ┌──────────────────────────────┐        ┌──────────────┐    ┌───────────────────┐
 │ ESP32-ESTANTE  (celda+HX711)  │──Wi-Fi/MQTT─▶│ Mosquitto (broker MQTT)      │        │              │    │ App Expo Android  │
 │ ESP32-CAJA     (RC522 NFC)    │──Wi-Fi/MQTT─▶│        │                     │        │  Firestore   │◀──▶│ (Expo Go)         │
 │ Botón SNZB-01P ─┐             │              │        ▼                     │        │  (estado de  │    │                   │
 │ Vibración Tuya ─┴─Zigbee─▶ dongle ─USB─▶ Zigbee2MQTT ─▶ │                    │──Admin─▶│  negocio +   │◀──▶│ App web           │
 │ [S2] ESP32-BLE (existente) ───HTTP/MQTT─▶   │                              │  SDK   │  eventos +   │    │ (Expo web)        │
 └───────────────────────────────┘              │  Servicio de borde (Node/TS) │        │  juego)      │    │                   │
                                                │  - normaliza telemetría      │        │              │    │ Tablero demo      │
   SIMULADOR (mismos tópicos MQTT) ────────────▶│  - genera eventos de negocio │        │  Auth        │    │ (web, proyector)  │
                                                │  - motor de reglas → puntos  │        │              │    └───────────────────┘
                                                │  - SQLite: telemetría cruda  │        └──────────────┘
                                                └──────────────────────────────┘
```

**Principio rector** `[Claude]`: los dispositivos **reportan hechos**, el borde **interpreta** y la app **muestra y pide**. Ningún firmware conoce reglas de negocio ni de juego.

### 5.1 Decisiones del "cómo" ya tomadas
| Decisión | Valor | Origen |
|---|---|---|
| Arquitectura | Híbrida borde + Firestore (C) | `[usuario]` |
| Base de datos común web/móvil | Firestore | `[usuario]` |
| App | Expo, una sola base de código para Android y web; ejecución en Expo Go | `[usuario]` (web vía Expo web: `[Claude]`) |
| Repositorio | GitHub | `[usuario]` |
| NFC | Lector RC522 externo en ESP32, no el celular | `[usuario]` (módulo: `[Claude]`) |
| Transporte dispositivo → borde | MQTT sobre Wi-Fi para los ESP32; Zigbee2MQTT para Zigbee | `[Claude]` (resuelve la pregunta abierta "cómo escribe el ESP32 en Firebase") |
| Borde → nube | Firebase Admin SDK con cuenta de servicio, solo en el PC del borde | `[Claude]` |
| Lenguaje del servicio de borde y simulador | Node.js + TypeScript: comparte tipos con la app | `[Claude]` |
| Anfitrión del borde | El PC del usuario (Windows). Raspberry Pi solo como opcional | `[Claude]` |
| Autenticación | Firebase Auth con correo y contraseña; rol y equipo en `usuarios/{uid}` | `[Claude]` |
| Hosting web | Firebase Hosting | `[Claude]` |
| Escenario de la maqueta | **[TIENDA DE BARRIO]** / minimercado: un estante instrumentado, una caja, un punto de asistencia | `[Claude]` |

## 6. Dominio y modelo de datos

### 6.1 Actores y roles
| Rol | Puede |
|---|---|
| `admin` (tendero) | CRUD de productos, estantes, dispositivos, reglas y equipos; ver todo |
| `personal` | Registrar ventas, hacer conteos, reclamar misiones, ver tablero |
| `cliente` (S1) | Ver sus puntos |
| `servicio-borde` | Único escritor de eventos, stock derivado, misiones (cambios de estado no manuales), puntos y marcadores (cuenta de servicio, salta reglas) |
| `demo` (S1/G8) | Jugador temporal de una sesión demo, asignado a un equipo |

### 6.2 Colecciones de Firestore (todas bajo `tiendas/{tiendaId}/…`) `[Claude]`
| Colección | Campos clave | Quién escribe |
|---|---|---|
| `productos` | sku, nombre, unidad (`und`), precio, codigoBarras, nfcUid, pesoUnitario_g, estanteId, umbralMin | admin |
| `estantes` | nombre, dispositivoId, productoId, tara_g, capacidad_und | admin |
| `dispositivos` | tipo (`estante`/`caja`/`boton`/`vibracion`/`ble`), ubicacion, estado (`en_linea`/`caido`), ultimaVez | admin crea; borde actualiza estado |
| `movimientos` | tipo (`ENTRADA`/`VENTA`/`AJUSTE`/`CONTEO`), productoId, cantidad (con signo), fuente (`app`/`nfc`/`estante`), ventaId?, eventoId?, actorUid, ts | app (solo crear) y borde |
| `stock/{productoId}` | unidades, actualizadoEn — **derivado**: suma de movimientos | **solo borde** |
| `ventas` | cajaId, estado (`abierta`/`cerrada`/`anulada`), total, actorUid, abiertaEn, cerradaEn | app |
| `ventas/{id}/lineas` | productoId, cantidad, precioUnit, fuente (`nfc`/`manual`/`qr`) | app y borde (líneas NFC) |
| `eventos` | tipo (catálogo 6.3), payload, dispositivoId, ts — **inmutables** | **solo borde** |
| `reglas` | id, evento disparador, condición, puntos, ventana_s, activa, modo (`normal`/`demo`) | admin |
| `misiones` | reglaId, tipo, estado (`abierta`/`reclamada`/`cumplida`/`vencida`), objetivo, reclamadaPor (equipoId, uid), creadaEn, venceEn, cumplidaEn, eventoCumplimiento | borde crea y cierra; app solo cambia `abierta → reclamada` |
| `puntos` | equipoId, uid?, puntos, motivo, misionId?, eventoId — **libro inmutable** | **solo borde** |
| `marcadores/{equipoId}` | total, actualizadoEn — derivado, escrito ≤ 1 vez cada 2 s por equipo | **solo borde** |
| `equipos` | nombre, color, sesionDemoId? | admin |
| `usuarios/{uid}` | nombre, rol, equipoId | admin |
| `sesionesDemo` | estado, inicio, fin, reglasModo=`demo` | admin |

**Fuente de verdad del inventario** `[Claude, tras revisión]`:
- El **stock** de un producto es solo la suma de `movimientos`.
- El estante mide algo distinto: las **unidades en exhibición**, que se guardan en `estantes/{id}.unidadesExhibidas`, escritas por el borde. **El peso nunca genera movimientos.**
- Reponer es pasar unidades de bodega a exhibición: no cambia el stock.
- El movimiento `VENTA` se escribe **al cerrar** la venta, una entrada por línea. Anular una venta cerrada genera movimientos `AJUSTE` inversos.
- Si `unidadesExhibidas` > stock, el borde emite `inventario.inconsistente`. Es un aviso para el admin y no da puntos.
- Las discrepancias de conteo van a una colección aparte, `ajustesPendientes`. Solo al aprobarlos el admin, el borde escribe el `AJUSTE` en `movimientos`, que así sigue siendo inmutable.

**Reglas de seguridad (obligatorias):**
- Los clientes **no** pueden escribir `eventos`, `stock`, `puntos` ni `marcadores`.
- En `misiones`, solo pueden pasar `abierta → reclamada`, con `reclamadaPor` igual a su propio uid y equipo.
- `movimientos` y `eventos` no admiten actualización ni borrado.

### 6.3 Catálogo de eventos (el borde los produce)
| Evento | Origen | Se produce cuando |
|---|---|---|
| `estante.unidades_cambiaron` {antes, despues} | ESP32-ESTANTE | el peso estable (variación < X g durante Y s, a calibrar) cambia ≥ 1 unidad |
| `estante.bajo_umbral` | borde | unidades < `umbralMin` |
| `estante.repuesto` | borde | tras `bajo_umbral`, las unidades vuelven a ≥ `umbralMin` |
| `nfc.leida` {uid, lectorId} | ESP32-CAJA | tarjeta o etiqueta presente (antirrebote 1,5 s por uid) `[Claude]` |
| `venta.linea_agregada` | borde | `nfc.leida` con uid de producto y venta abierta en esa caja |
| `nfc.desconocida` | borde | uid sin producto asociado → la app ofrece asociarlo (flujo admin) |
| `asistencia.solicitada` | Zigbee `action=single` | pulsación simple del SNZB-01P |
| `asistencia.atendida` | Zigbee `action=double` | **pulsación doble del mismo botón** = el empleado llegó físicamente `[Claude]` |
| `alerta.manipulacion` | Zigbee vibración | `vibration=true` (sensibilidad y `vibration_timeout` según Z2M) |
| `alerta.atendida` | app + Zigbee | el empleado confirma en la app **y** la doble pulsación del botón llega ≤ 60 s después `[Claude]` |
| `dispositivo.caido` / `dispositivo.en_linea` | borde | sin mensaje por N s / mensaje LWT de MQTT |
| `conteo.registrado` {productoId, contado} | app (vía Firestore) | el empleado escanea el QR y digita la cantidad |
| `conteo.discrepancia` | borde | `contado` ≠ stock derivado → se crea un movimiento `AJUSTE` pendiente de aprobación del admin |
| [S2] `afluencia.muestra` {n} | ESP32-BLE | cada 30 s |

### 6.4 Tópicos MQTT (contrato hardware ↔ borde ↔ simulador) `[Claude]`
```
tienda/{tiendaId}/estante/{dispositivoId}/peso      {"g": 1234.5, "ts": ...}      QoS 0, cada 500 ms
tienda/{tiendaId}/caja/{dispositivoId}/nfc          {"uid": "04A2...", "ts": ...} QoS 1
tienda/{tiendaId}/dispositivo/{dispositivoId}/estado "en_linea"|"caido"        retained + LWT
zigbee2mqtt/{friendly_name}                          (formato nativo de Z2M)
tienda/{tiendaId}/ble/{dispositivoId}/afluencia      {"n": 7, "ts": ...}         [S2]
```
El simulador publica **exactamente** estos tópicos y estos formatos.

### 6.5 Juego
**Mecánica:** las reglas del borde crean misiones a partir de eventos. Un equipo las **reclama** en la app y se **cumplen** solo cuando llega el evento físico que las verifica. Los puntos son entradas del libro `puntos`; el marcador es su suma.

**Reglas iniciales** (valores en `reglas`, ajustables sin publicar la app; los números son punto de partida `[Claude]`):
| Misión | Se crea con | Se cumple con | Puntos | Ventana | Modo demo |
|---|---|---|---|---|---|
| Reposición | `estante.bajo_umbral` | `estante.repuesto` | 50 (+25 si < 50 % de la ventana) | 10 min | 90 s |
| Asistencia | `asistencia.solicitada` | `asistencia.atendida` | 30 | 3 min | 30 s |
| Alerta de manipulación | `alerta.manipulacion` | `alerta.atendida` | 40 | 2 min | 30 s |
| Venta registrada | — (sin misión) | cada `venta.linea_agregada` por NFC | 2 por línea | — | igual |
| Conteo del día | Programada (admin) | `conteo.registrado` de los N productos asignados | 20 | día | 3 min |
| **Turno sin quiebres** (antiperverso) | — | ningún estante bajo umbral durante la ventana | 100 al equipo del turno | 1 h | 5 min |

- **Atribución de puntos** `[Claude, tras revisión]`:
  - Una misión solo da puntos si un equipo la **reclamó** antes de cumplirse. Si se cumple sin reclamar, queda `cumplida` sin puntos.
  - "Venta registrada" suma al equipo del `actorUid` que abrió la venta.
  - "Sin quiebres": no hay turnos reales. La tienda tiene un campo `equipoEnTurno` que el admin cambia a mano, y en modo demo la bonificación va a todos los equipos de la sesión. No se crea una entidad de turnos.
- **Una prueba física cierra una sola misión:** cuando una prueba de presencia podría cerrar varias misiones del mismo punto, cierra la más antigua reclamada por el equipo de quien la produjo.
- **Antitrampa:** una misión vencida no da puntos. Una misión solo la cumple el evento físico. Si el mismo evento podría cumplir dos misiones, cumple la más antigua (idempotencia por `eventoId`).
- **Modo demo:** una `sesionesDemo` activa cambia el `modo` de las reglas, crea equipos temporales y abre el tablero en pantalla completa. El simulador puede "inyectar" eventos (bajar el estante virtual, pulsar el botón) cuando el hardware no alcanza a generar ritmo.

## 7. Requisitos no funcionales (medibles)
| ID | Requisito | Cómo se verifica |
|---|---|---|
| NFR1 | Latencia hecho físico → pantalla ≤ 2 s (p95) | Marca de tiempo del dispositivo vs. la de pantalla, en 30 pruebas |
| NFR2 | Presupuesto Firestore en día de demo: ≤ 10.000 escrituras y ≤ 30.000 lecturas (50 % de la cuota gratuita) | Consola de uso de Firebase tras un ensayo de 1 h extrapolado |
| NFR3 | Telemetría cruda **nunca** va a Firestore; queda en SQLite del borde con retención de 7 días | Revisión de código + inspección de colecciones |
| NFR4 | Tolerancia a caída de internet: el borde sigue registrando y sincroniza al volver, sin duplicar (idempotencia por `eventoId`) | Prueba desconectando la WAN 5 min |
| NFR5 | Exactitud del estante: ±1 unidad para productos ≥ 50 g | 20 cargas/descargas tras calibrar |
| NFR6 | Detección de dispositivo caído ≤ 30 s | Apagar cada dispositivo |
| NFR7 | Seguridad mínima: broker MQTT con usuario y contraseña; sin credenciales de fábrica; cuenta de servicio fuera del repositorio | Lista de chequeo |

## 8. Hardware (lista de compra — pedir el 2026-11-24)
| Componente | Cant. | Uso | Estado |
|---|---|---|---|
| Celda de carga (1–5 kg) + módulo HX711 | 1 (+1 repuesto) | Estante | **comprar** |
| Módulo RC522 (MFRC522) | 1 (+1 repuesto) | Lector NFC de caja | **comprar** |
| Calcomanías NTAG213/215 + tarjetas MIFARE/NTAG | 1 paquete c/u | Productos y empleados/clientes | **comprar** |
| ESP32 DevKit | 2 | ESP32-ESTANTE, ESP32-CAJA | **comprar** |
| Dongle Zigbee 3.0 compatible con Zigbee2MQTT (p. ej. Sonoff ZBDongle-E/P) + extensión USB | 1 | Coordinador Ruta B | **comprar** (verificar en la lista de adaptadores de Z2M) |
| Protoboard, cables dupont, base para el estante | — | Montaje | **comprar** |
| Botón SNZB-01P, sensor de vibración Tuya | 1 c/u | Asistencia, alerta | ya tiene `[kit]` |
| ESP32 con firmware de gateway Wi-Fi/BLE | 1 | [S2] afluencia | ya tiene `[kit]` |
| PC con Windows | 1 | Borde | ya tiene |

Precios y disponibilidad en Colombia: por verificar al comprar.

## 9. Plan por semanas (aprobado por el usuario)
| Semana | Fechas | Entregable | Épicas |
|---|---|---|---|
| 0 | 24 nov | Compra de hardware | — |
| 1 | 24–30 nov | Proyecto Firebase + modelo + reglas de seguridad. App (Android + web) con productos, ventas manuales e inventario por QR. Borde: Mosquitto, servicio de eventos, simulador. Primer bucle: misión de conteo | E1, E2, E6, E9, E7 (parcial) |
| 2 | 1–7 dic | Estante → misiones de reposición. Caja NFC → líneas de venta y puntos por venta. Zigbee Ruta B → asistencia y alertas (si llegó el dongle) | E3, E4, E5, E7 |
| 3 | 8–13 dic | Tablero en vivo + marcadores por equipo. Modo demo. Ensayo con hardware y con simulador. Margen para informe y presentación | E7, E8 |
| — | 14 dic | Exposición | — |

**Corte si el tiempo no alcanza:** se recorta primero S1, después S2 y después E5 (Zigbee). E1–E4 y E6–E9 son el mínimo para la exposición.

### Épicas
- **E1** Catálogo e inventario.
- **E2** Ventas y caja.
- **E3** Estante inteligente.
- **E4** Caja NFC.
- **E5** Asistencia y alertas Zigbee.
- **E6** Plataforma de borde.
- **E7** Motor de juego (reglas, misiones, puntos, marcadores).
- **E8** Tablero en vivo y modo demo.
- **E9** Simulador y pruebas.
- **S1** Juego de clientes.
- **S2** Afluencia BLE.

## 10. Trazabilidad técnica para el informe
| Función | Radio / protocolo | Justificación de la elección | Fuente |
|---|---|---|---|
| Estante, caja → borde | Wi-Fi IEEE 802.11 (2,4 GHz) | Alimentación de red disponible, tasa sobrada, infraestructura existente | `[curso, Cap. 3 Redes WLAN]` |
| Asistencia, alerta | Zigbee 3.0 / IEEE 802.15.4 | Dispositivos a batería que duran meses (standby ≤ 10 µA del sensor), eventos esporádicos | `[kit]` + `[industria]` |
| Lectura de productos | NFC ISO/IEC 14443A (13,56 MHz) | Alcance de cm = intención explícita (no hay lecturas accidentales) | `[industria]` |
| Mensajería | MQTT (OASIS) | Publicación/suscripción ligera, QoS y LWT para estado de dispositivos | `[industria]` |
| Procesamiento | Edge computing | Cuotas de nube, latencia, autoridad de confianza para el juego | `[industria]` (rol del proyecto, no material del profesor) |
| [S2] Afluencia | BLE (anuncios pasivos) | Ya existe en el kit; estima, no identifica (direcciones aleatorias) | `[kit]` + `[industria]` |

No hay material del profesor sobre comercio ni gamificación, así que **no se marcan predicciones de examen**.

## 11. Riesgos
| Riesgo | Mitigación |
|---|---|
| El hardware llega tarde | Simulador desde la semana 1; todas las historias de sensor son probables con él |
| El dongle Zigbee no llega o no funciona con Z2M | E5 es la primera épica obligatoria que se recorta; el botón queda simulado |
| Deriva y ruido de la celda de carga | Tara al inicio, ventana de estabilidad, productos ≥ 50 g |
| Coexistencia 2,4 GHz (Wi-Fi, Zigbee, BLE) | Zigbee en canal 15/20/25 con Wi-Fi en 1/6/11 |
| Red Wi-Fi del salón de la exposición | El borde trae su propia red (AP del PC o del ESP32 gateway), con internet por el celular como respaldo |
| Excederse de la cuota de Firestore el día de la demo | NFR2 + marcadores con límite de frecuencia + telemetría solo en el borde |

## 12. Lo que queda a criterio del constructor
- Librerías concretas (cliente MQTT para Node y ESP32, HX711, MFRC522), estructura interna del repositorio y herramientas de pruebas.
- Diseño visual de la app y del tablero.
- Valores finos de las reglas de juego (los de 6.5 son punto de partida).
- Procedimiento de calibración del estante (X g, Y s de 6.3).
- Configuración detallada de Zigbee2MQTT y de Mosquitto.
- Formato del informe IEEE y de la presentación (no son parte de este diseño).
