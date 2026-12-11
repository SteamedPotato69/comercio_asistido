# Propuesta A — Tienda instrumentada con IoT real y monitoreo gamificado
Creado: 2026-11-24. Estado: **principal**. Documento de diseño completo: `07_Comercio_Asistido\docs\2026-11-24-comercio-asistido-design.md`.

## Idea en una línea
Una maqueta de tienda de barrio instrumentada con Wi-Fi, NFC y Zigbee. Un servidor en el borde convierte la telemetría en eventos y puntos, y una app Expo (Android + web) sobre Firestore gamifica la operación. **Las misiones solo se cumplen con un evento físico verificado por un sensor** `[usuario + Claude]`.

## Diapositivas (25 nov.)
`02_Presentaciones\Comercio_Asistido\Propuesta A - Comercio asistido IoT real (Plantilla Institucional).pptx`

| # | Título | Mensaje |
|---|---|---|
| 1 | La tienda de barrio opera a ciegas | Quiebres invisibles, clientes sin atender, ventas a mano. Raíz: no hay incentivo ni forma de demostrar el trabajo bien hecho |
| 2 | Propuesta: una tienda que certifica | Maqueta → borde → Firestore → app. Cada función con su radio. Monitoreo gamificado con antitrampa |
| 3 | Resultados esperados al 14 de diciembre | ≤ 2 s del hecho a la pantalla; 3 radios; ≤ 50 % de la cuota de Firestore. Entregables y fuera de alcance |

## Decisiones clave
| Tema | Decisión | Origen |
|---|---|---|
| Escenario | Tienda de barrio / minimercado: un estante, una caja, un punto de asistencia | `[Claude]` |
| Arquitectura | Borde local (PC: Mosquitto + servicio Node/TS + SQLite) + Firestore | `[usuario]` (detalle `[Claude]`) |
| Radios | Wi-Fi 802.11: estante y caja. Zigbee 3.0: botón SNZB-01P y sensor de vibración (Ruta B con dongle). NFC ISO 14443A: lector RC522 en ESP32 | `[curso, Cap. 3]` / `[kit]` / `[industria]` |
| App | Expo en Expo Go, una base de código para Android y web | `[usuario]` |
| Juego | Misiones (reposición, asistencia, alerta, conteo), puntos en un libro inmutable, marcadores por equipo, modo demo | `[usuario]` (reglas `[Claude]`) |
| Inventario | Stock = suma de movimientos; el estante mide unidades en exhibición y no genera movimientos | `[Claude, tras revisión]` |
| Antitrampa | Solo el borde escribe eventos, puntos y marcadores; solo cuentan las misiones reclamadas antes de cumplirse | `[Claude]` |

## Plan (aprobado)
| Semana | Fechas | Contenido |
|---|---|---|
| 1 | 24–30 nov. | Modelo de datos, app con QR, borde, simulador, misión de conteo |
| 2 | 1–7 dic. | Estante, caja NFC, Zigbee |
| 3 | 8–13 dic. | Tablero, modo demo, ensayo |

**Corte si no alcanza el tiempo:** S1 (clientes) → S2 (BLE) → E5 (Zigbee).

## Hardware por comprar (después de la reunión)
- Celda de carga + HX711
- RC522 + calcomanías y tarjetas NTAG
- 2 ESP32
- Dongle Zigbee 3.0 compatible con Z2M + extensión
- Protoboard y cables
- Si se elige el segundo lector de asistencia: +1 ESP32 y +1 RC522

## Riesgos principales
- Que el hardware llegue tarde (mitigación: simulador desde la semana 1).
- Que el dongle Zigbee falle.
- Deriva de la celda de carga.
- La red del salón el día de la exposición.

## Relación con B
El simulador de A (épica E9) es el núcleo del motor de B. Si se construye A dejando primero el simulador, **pasar a B cuesta poco**: se reutilizan el modelo de datos, el motor de reglas, la app y el tablero.

## Pendiente
- Retroalimentación del profesor.
- Las dos preguntas de revisión (prueba de presencia; acceso del público).
- Aprobación del documento de diseño.
