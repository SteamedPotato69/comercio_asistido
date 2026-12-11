# Propuesta B — Simulador jugable de tienda conectada (plan de contingencia)
Creado: 2026-11-24 ~13:10. Estado: **contingencia, sin aprobar**. Origen `[usuario]`: "una versión paralela donde no se haga seguimiento real, sino virtual, tal como un videojuego, una simulación".

## Idea en una línea
Un **juego de administración de recursos** sobre una tienda de barrio simulada. Un motor genera clientes, consumo y sensores virtuales **con modelo de radio**. Los jugadores, por equipos, administran presupuesto, inventario y personal **y diseñan la red inalámbrica de la tienda**. Una mala red se paga dentro de la partida: datos tardíos o perdidos, ventas perdidas `[Claude]`.

## Por qué modelar las radios
Sin ellas, B sería un juego de tienda cualquiera y perdería relación con el curso (diseño de redes inalámbricas). Al modelarlas, cada partida es un experimento de diseño de red: qué radio para qué sensor, dónde va el gateway y cada cuánto reporta `[Claude]`.

## Qué cambia frente a A
| | A (IoT real) | B (simulación) |
|---|---|---|
| Tesis | El sensor certifica lo que pasó | Probar decisiones de operación y de red antes de comprar hardware |
| Fuente de eventos | Hardware real (+ simulador de respaldo) | Motor de simulación con reloj propio |
| Antitrampa | Eventos físicos | El motor es la única autoridad; la app solo envía decisiones |
| Hardware | Celda, RC522, ESP32, dongle Zigbee | Ninguno |
| Economía de juego | No hay (solo puntos) | Sí: presupuesto, costos, ingresos por ventas |
| Riesgo principal | Logística y fallas de hardware | Balancear el juego y validar los modelos de radio |

## Diapositivas (versión paralela)
`02_Presentaciones\Comercio_Asistido\Propuesta B - Comercio asistido simulado (Plantilla Institucional).pptx`

| # | Título | Mensaje |
|---|---|---|
| 1 | Decidir a ciegas, equipar a ciegas | La tienda opera sin datos; instrumentar es una apuesta; nadie practica antes. Oportunidad: simular antes de comprar |
| 2 | Propuesta: simular y jugar la tienda | Motor de simulación → eventos → Firestore → app Expo. Recursos del jugador y decisiones de red |
| 3 | Resultados esperados al 14 de diciembre | Partidas de 10 min; 3 radios modeladas; 0 hardware. Entregables y fuera de alcance |

## Diseño preliminar `[Claude, sin aprobar]`
**Bucle de juego**
- Una partida dura unos 10 min reales y representa un día de tienda.
- El motor avanza por pasos de tiempo: llegan clientes, compran y los estantes bajan.
- Los sensores virtuales reportan según su radio y su intervalo.
- Los jugadores reaccionan en la app: reponer, pedir mercancía, asignar personal y cambiar la configuración de la red.

**Recursos del jugador**
- Presupuesto.
- Inventario en bodega y en exhibición.
- Personal (tiempo y ubicación).
- Batería y tiempo de aire de cada sensor.

**Decisiones de red**
- Radio por sensor: Wi-Fi, Zigbee o NFC.
- Ubicación del gateway o coordinador.
- Intervalo de reporte.
- Si compra routers Zigbee adicionales para la malla.

**Modelos de radio a definir, cada parámetro con su fuente**

| Radio | Modelo |
|---|---|
| Wi-Fi | Cobertura y atenuación según el Cap. 3 Redes WLAN `[curso]`; consumo alto, por lo que exige alimentación de red `[industria]` |
| Zigbee | Bajo consumo (dato de partida: standby ≤ 10 µA del sensor Tuya `[kit]`), latencia por salto en malla `[industria]` |
| NFC | Alcance de centímetros, solo en la caja `[industria]` |

Cada reporte tiene una probabilidad de entrega y una latencia que dependen de la distancia, los obstáculos y la radio elegida. Cada reporte consume batería.

**Arquitectura (reutiliza A)**
- El motor corre en Node/TS, en el mismo lugar que el servicio de borde de A.
- Escribe el estado agregado de la partida en Firestore, como máximo cada 2 s.
- La app Expo (Android + web) lee en tiempo real y escribe solo **decisiones**, que el motor valida.

**Se reutiliza de A:**
- modelo de eventos, misiones, puntos y marcadores;
- motor de reglas;
- app y tablero;
- simulador de dispositivos (épica E9), que pasa a ser el núcleo del motor.

**Presupuesto de Firestore:** ≤ 5.000 escrituras por partida (por verificar al diseñar). El estado fino vive en el motor; a Firestore solo sube lo que la app necesita mostrar.

## Plan tentativo si se activa
| Semana | Contenido |
|---|---|
| 1 | Modelo de datos, motor con reloj, clientes y consumo, app base |
| 2 | Economía, decisiones de red, modelos de radio con sus fuentes |
| 3 | Tablero, balanceo, modo demo, informe comparando diseños de red jugados |

## Cuándo activar B (fecha límite sugerida: 3 dic.)
- El profesor rechaza el hardware real o pide el peso en el diseño de red.
- El hardware de A no ha llegado el 3 dic.
- En la semana 2 el estante o la caja NFC no funcionan de punta a punta.
- **Variante híbrida:** A con un "modo simulación" que use el motor de B para practicar el diseño de red. Es posible porque comparten núcleo.

## Riesgos
- **Credibilidad de los modelos de radio:** sin parámetros con fuente, el juego "inventa física". Cada parámetro necesita fuente.
- **Balanceo:** que gane siempre la misma estrategia.
- **Alcance:** una economía de juego crece sin control. Mantenerla con pocas variables.
- **Pierde la tesis de A** ("el sensor certifica"). Debe defenderse como herramienta de diseño, no como monitoreo.

## Pendiente
- El usuario decide si B se menciona el 25 nov. como contingencia.
- Pregunta al profesor: ¿acepta simulación en lugar de hardware real?
