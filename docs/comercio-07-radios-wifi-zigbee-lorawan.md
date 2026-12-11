# Comercio asistido — Wi-Fi, Zigbee y LoRaWAN: similitudes, diferencias y por qué la maqueta usa las tres
Creado: 2026-12-10 ~15:40 Bogotá, a pedido del usuario («Documenta eso», chat de nodos y radios). Material de estudio y de sustentación: **no cambia decisiones de diseño**. Se enlaza desde `comercio-00-contexto-vivo.md`.

## Origen de cada parte
- `[curso]` Wi-Fi: Cap. 3 (planeación con FSL y canales 1/6/11). LoRa: práctica con el LG01-P.
- `[industria]` Todo Zigbee (no hay material del profesor) y los datos de estándares que no salen de las diapositivas: IEEE 802.11, IEEE 802.15.4, LoRaWAN (LoRa Alliance), Shannon. **No es material del curso oficial**: si el profesor sube algo sobre esto, manda su versión.
- `[kit]` / `[foto]` Datos de los equipos del usuario (`comercio-03`, `zigbee-00`, `dragino-06`).
- `[Claude]` Asignación de cada radio a un escenario: propuesta de Claude, aprobada por el usuario en el plan del 30 nov y en el recorte del 9 dic (`comercio-00`, §4).

## 1. En qué se parecen
1. **Banda libre (ISM).** Ninguna paga licencia, pero todas comparten el espectro con otros equipos `[industria]`.
2. **Separan la radio de la red.** Cada una tiene una capa física y un MAC estándar, con una red propia encima `[industria]`:

   | Tecnología | Física + MAC | Red y aplicación | Quién la define |
   |---|---|---|---|
   | Wi-Fi | IEEE 802.11 | IP directamente (TCP/UDP; MQTT encima) | IEEE + Wi-Fi Alliance |
   | Zigbee | IEEE 802.15.4 | Red Zigbee (malla) + Zigbee Cluster Library | IEEE + Connectivity Standards Alliance |
   | LoRaWAN | LoRa (CSS, Semtech) | MAC LoRaWAN + servidor de red | Semtech + LoRa Alliance |

3. **Necesitan un puente hacia IP.** En la maqueta:
   - Wi-Fi: el router Archer C50 (`A-E03`).
   - Zigbee: un coordinador, el dongle (`A-E04`) con Zigbee2MQTT en el PC del borde.
   - LoRaWAN: un gateway y un servidor de red. En la maqueta, el LG01-P (`M-E02`) reenvía por MQTT al borde `[curso: práctica LoRa con LG01-P; kit: dragino-08]`.
4. **Cifran el enlace con AES-128** `[industria]`: Wi-Fi con WPA2/WPA3 (CCMP); Zigbee con la clave de red (CCM*); LoRaWAN con las claves de sesión (NwkSKey/AppSKey).
5. **En la maqueta, las tres terminan en el mismo lugar:** MQTT → borde (PC) → Firestore, con `tiendaId` distinto por escenario `[Claude, aprobado]`.

## 2. En qué se diferencian
| | Wi-Fi (Archer C50) | Zigbee | LoRaWAN |
|---|---|---|---|
| Estándar | IEEE 802.11n/ac (Wi-Fi 4/5) | IEEE 802.15.4 + Zigbee 3.0 | LoRa + LoRaWAN |
| Banda | 2,4 y 5 GHz | 2,4 GHz: canales 11–26, de 2 MHz, separados 5 MHz | 915 MHz (AU915) `[kit]` |
| Modulación | OFDM (hasta 256-QAM en 802.11ac) | O-QPSK con DSSS | CSS (chirp), SF7–SF12 |
| Tasa | 300 Mbps (2,4 GHz) + 867 Mbps (5 GHz), nominales (AC1200) `[foto]` | 250 kbps | ≈ 0,3–5,5 kbps en canales de 125 kHz |
| Trama máxima | ≈ 2300 bytes de datos | 127 bytes en la capa física | de decenas a ≈ 240 bytes, según región y SF |
| Alcance | decenas de m en interior | 10–30 m por salto en interior `[foto, sensor Tuya]`; la malla lo extiende | kilómetros |
| Topología | estrella (AP ↔ estaciones) | malla: coordinador, routers y dispositivos finales | estrella de estrellas: nodos → gateways → servidor de red |
| Consumo | alto: cientos de mA al transmitir (ESP32) | muy bajo: ≤ 10 µA en reposo `[foto, sensor Tuya]` | muy bajo: años con pilas |
| ¿Habla IP? | sí, de forma nativa | no: Zigbee2MQTT traduce a MQTT | no: lo traduce el servidor de red |
| Bajada (hacia el equipo) | completa e inmediata | sí, pero los equipos con pilas duermen y solo escuchan al despertar | clase A: solo en dos ventanas cortas justo después de cada subida. **El LG01-P monocanal no tiene bajada** `[kit, dragino-06]` |

**Matiz útil** `[industria]`: Thread usa la misma radio IEEE 802.15.4 que Zigbee, pero encima sí habla IPv6 (6LoWPAN). La XIAO ESP32-C6 sirve para las dos; en la maqueta se usa como Zigbee.

## 3. Por qué son importantes: ninguna gana en todo
No hay una radio que gane a la vez en **alcance, tasa y consumo**. La razón es el límite de Shannon `[industria]`:

C = B · log₂(1 + SNR)

### 3.1 Wi-Fi: mucha tasa, poco alcance
Usa canales anchos (B = 20–80 MHz) y modulaciones densas (hasta 256-QAM). Eso da cientos de Mbps, pero las modulaciones densas exigen una SNR alta: alcance corto y mucho consumo.

### 3.2 LoRa: poca tasa, mucho alcance
Reparte cada bit en un chirp largo. La tasa es:

Rb = SF · (BW / 2^SF) · CR

| SF | Cálculo (BW = 125 kHz, CR = 4/5) | Rb |
|---|---|---|
| 7 | 7 · 125 000 / 128 · 0,8 | ≈ 5,5 kbps |
| 12 | 12 · 125 000 / 4096 · 0,8 | ≈ 0,29 kbps |

Con SF12, la tasa es unas **19 veces** menor que con SF7. A cambio, cada paso de SF duplica el tiempo de símbolo y gana unos 2,5–3 dB de sensibilidad: esos decibeles son los kilómetros `[industria]`.

### 3.3 Zigbee: en el medio, con malla
- Tasa: 62,5 ksímbolos/s × 4 bits por símbolo = **250 kbps** (cada símbolo viaja como 32 chips a 2 Mchip/s) `[industria]`.
- Alcance por salto corto, pero los routers con enchufe retransmiten y forman una malla. Los dispositivos con pilas son dispositivos finales: **no retransmiten** (`zigbee-00`).
- La radio pasa casi todo el tiempo dormida: por eso un sensor dura años con dos pilas AAA.

### 3.4 Resumen
| Gana en | Radio | Paga con |
|---|---|---|
| Tasa y latencia | Wi-Fi | consumo y alcance |
| Alcance | LoRaWAN | tasa, latencia y casi sin bajada |
| Consumo y cobertura por malla | Zigbee | tasa y necesidad de un traductor a IP |

## 4. Cada radio en su escenario `[Claude; aprobado por el usuario el 30 nov y el 9 dic]`
| Escenario | Radio | Equipos (código del catálogo, `comercio-00` §4d) | Por qué esta radio |
|---|---|---|---|
| Tienda de barrio | Wi-Fi | `T-E01` ESP32 del estante (+ `T-E02` HX711 + `T-E03` celda); `T-E04` ESP32 de la caja NFC (+ `T-E05` RC522) | Tienen enchufe; el ESP32 trae Wi-Fi; pesaje y NFC piden baja latencia |
| Tienda de barrio | Zigbee | `T-E06` sensor de vibración Tuya | Con pilas, en la vitrina |
| Almacén pequeño | Zigbee | `A-E01` SNZB-01P; candidatos: `A-E05` SNZB-03, `A-E06` sensor de puerta, `A-E07` XIAO ESP32-C6 como router; coordinador `A-E04` | Sensores con pilas regados por el local; la XIAO muestra la malla |
| Almacén pequeño | Wi-Fi | `A-E03` router Archer C50 (red de toda la maqueta); `A-E02` ESP32 gateway BLE | El router es la red IP común |
| Plaza de mercado (opcional) | LoRaWAN | `M-E01` LT-22222-L; `M-E02` LG01-P | Área grande, dato lento (temperatura cada pocos minutos). Riesgo: monocanal y sin bajada; si falla, datos simulados y rotulados |

**Nota:** el BLE (baliza `G-E01` + escáner `A-E02`) es una cuarta radio, también en 2,4 GHz. Queda fuera de esta comparación.

## 5. Coexistencia en 2,4 GHz (cálculo que usa la configuración de Zigbee2MQTT)
Zigbee y Wi-Fi comparten la banda de 2,4 GHz `[industria]`.

- Canal k de Zigbee: centro en **f = 2405 + 5 · (k − 11) MHz**, ancho de 2 MHz.
- Canal n de Wi-Fi: centro en **f = 2407 + 5 · n MHz**, ancho ≈ 22 MHz.

| Wi-Fi | Centro (MHz) | Ocupa (MHz) |
|---|---|---|
| 1 | 2412 | 2401–2423 |
| 6 | 2437 | 2426–2448 |
| 11 | 2462 | 2451–2473 |

| Zigbee | Centro (MHz) | Ocupa (MHz) | Dónde cae |
|---|---|---|---|
| 15 | 2425 | 2424–2426 | hueco entre Wi-Fi 1 y 6 |
| 20 | 2450 | 2449–2451 | hueco entre Wi-Fi 6 y 11 |
| 25 | 2475 | 2474–2476 | por encima de Wi-Fi 11 |

- **Límite:** los huecos son estrechos (1–3 MHz) y el espectro real de Wi-Fi tiene lóbulos laterales. Elegir bien el canal **reduce** la interferencia, no la elimina; Zigbee además escucha antes de transmitir (CSMA-CA) y reintenta `[industria]`.
- **Regla para el código** `[Claude, propuesta; por confirmar con el usuario]`: elegir el canal Zigbee más lejano del canal Wi-Fi en uso.
  - Wi-Fi en 1 o 6 → Zigbee **25**.
  - Wi-Fi en 11 → Zigbee **15**.
  - Propuesta para la exposición: router en 2,4 GHz canal 1 y Zigbee en 25. Verificar en el sitio con un escáner Wi-Fi, porque en la universidad hay otras redes.
- **Fijar el canal antes de emparejar** `[industria]`: cambiarlo después obliga a volver a emparejar los equipos.

## 6. Para la sustentación
**[ALTA PROBABILIDAD EN LA SUSTENTACIÓN]** «¿Por qué tres radios y no una?». No es una predicción de examen (no hay material del profesor sobre esto). La razón: el encargo pide «tecnologías inalámbricas» y la maqueta usa tres, así que es la pregunta obvia.

**Respuesta en 30 s:** «Porque ninguna gana en alcance, tasa y consumo a la vez. Wi-Fi da megabits a equipos con enchufe; Zigbee da años de pila y una malla para sensores regados; LoRaWAN da kilómetros a cambio de pocos bits por segundo. Cada escenario usa la que su problema necesita, y las tres llegan al mismo borde por MQTT.»

Preguntas de seguimiento probables y dónde está la respuesta:
| Pregunta | Respuesta |
|---|---|
| ¿Zigbee y Wi-Fi no se interfieren? | §5: canales 15/20/25 frente a 1/6/11 |
| ¿Para qué el dongle, si el PC ya tiene Wi-Fi? | Zigbee es otra radio (802.15.4) y otra red sin IP (§1 y §2) |
| ¿Por qué el LoRa no puede apagar la nevera? | Clase A + gateway monocanal sin bajada (§2) |
| ¿Por qué no todo por Wi-Fi? | Consumo: un sensor con pilas no aguanta Wi-Fi (§3.1 y §3.4) |
| ¿Zigbee o Thread? | Misma radio; Thread habla IPv6 (§2, matiz) |

## Fuentes
- Proyecto: `comercio-00-contexto-vivo.md` (§4, §4d), `comercio-03-inventario-fotos.md`, `zigbee-00-contexto-vivo.md` (§2, §3), `dragino-06-analisis-equipo-188c6c.md`, `dragino-08-plan-laboratorio-monocanal.md`.
- Curso: Cap. 3 (planeación Wi-Fi), práctica LoRa con LG01-P.
- Industria (no del curso): IEEE 802.11, IEEE 802.15.4, especificación LoRaWAN y parámetros regionales (LoRa Alliance), teorema de Shannon-Hartley.
