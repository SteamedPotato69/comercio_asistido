# Comercio asistido por tecnología — contexto vivo (LEER PRIMERO)
Creado: 2026-11-24 ~13:10 Bogotá. Última actualización: 2026-12-17. **Documento vivo: se actualiza con cada decisión o hallazgo del usuario.**

## 0. Cómo retomar (para cada chat nuevo)
- **Primer mensaje sugerido:** «Lee `claude/comercio-00-contexto-vivo.md` y el pizarrón; seguimos con <parte>».
- **Chats del proyecto** `[usuario aprobó la idea, 2026-12-09]`:
  1. **Maqueta y fabricación**, dividido el 10 dic a las 15:38 `[usuario]`:
     - **1a · Impresión 3D** (el chat de fabricación original): props, soporte de la celda, decorativos de PLA, nevera prop de la cadena de frío, cupón CAL-3D y bitácora de impresión.
     - **1b · Láser y armado:** CAL-0, CAL-1 y CAL-2, láminas v1 con las uniones de `comercio-06`, armado. Los resultados de CAL-0/1/2 van a ese chat; los de CAL-3D, al de impresión 3D. Documento vivo: `comercio-08-corte-laser.md`; archivos en `fabricacion\laser\` (leer `LEEME_laser.md`).
  2. **Software:** repositorio, Mosquitto, borde, simulador, Firestore, app y tablero.
  3. **Nodos y radios:** estante, caja NFC, Zigbee, BLE, LoRa.
  4. **Exposición:** diapositivas, informe, ensayos.
- **Pizarrón (plan y calendario):** https://claude.ai/artifact/C3Hpk1ma5pA6VBmizAVu2w
- **Artefacto de la maqueta (visor 3D 1 × 1 m + guía de medición con «Copiar medidas»):** https://claude.ai/artifact/PmD5H6HZEtXfdJ3WCWmEdE
  - Fuente del artefacto en el espacio de trabajo de Claude: `/home/claude/maqueta/`. Se pierde entre sesiones; si hace falta, se reconstruye desde el artefacto publicado (`read_file` con `paths`).
- **Carpetas en el PC:**
  - **Curso:** `C:\Users\Johan Triana\OneDrive\Documentos\ENFA_4_MIRAMA\07_Comercio_Asistido\`. Contiene `docs\`, `fabricacion\` (`calibracion\`, `generadores\`, `3d\`, `laser\`, `_referencia\`, `fotos\`) y `codigo\` (`zigbee\` y `firebase\`, hasta que exista el repositorio).
  - **Repositorio:** `C:\dev\comercio-asistido` (fuera de OneDrive). Se conecta al chat de Software. **Se crea con el paso 0 de `codigo\firebase\LEEME.md`**: copia `codigo\` con robocopy, `git init` y GitHub privado. Desde ahí, Claude escribe directo en el repositorio.
  - **Clave de Mosquitto:** `C:\dev\mosquitto\passwd`, fuera del repositorio.
  - **Secretos de Firebase:** `C:\dev\secretos\firebase-borde.json` (clave del borde), `firebase.env` y `cuentas-firebase.txt`, fuera del repositorio.
  - **Ojo:** si un chat queda vinculado a la carpeta antigua «ENFA 4 MIRAMÁ», no existe: pedir acceso a `07_Comercio_Asistido`.
- **Forma de trabajo** `[Claude, 2026-12-09]`:
  - **Usuario:** manos, cuentas y máquinas (mide, cablea, instala con permisos de administrador, crea las contraseñas, supervisa el láser y la impresora, aprueba los diseños).
  - **Claude:** todo lo que es archivo (código, láminas, 3D, guías, diapositivas, informe).
  - **Intercambio:** las salidas de los comandos van a `logs\` del repositorio para que Claude las lea; las medidas llegan por el botón «Copiar medidas» (registro en `claude/comercio-04-medidas-recibidas.md`); los resultados de calibración, con la plantilla del paso 9 de `LEEME_calibracion.md`.

## Reglas de trabajo
- **Carpeta del curso (única ruta válida):** `C:\Users\Johan Triana\OneDrive\Documentos\ENFA_4_MIRAMA` (sin tilde). "ENFA 4 MIRAMÁ" es el nombre del proyecto en Claude, no una carpeta.
- **Unidades** `[usuario, 2026-12-09]`: **todo en mm** (xTool Studio y Bambu Studio trabajan en mm). Excepciones: g, min y alturas reales del local en m.
- **Etiquetas de origen:**
  - `[usuario]` decisión o hallazgo de Johan;
  - `[Claude]` decisión de diseño propuesta por Claude, corregible;
  - `[curso]` material del profesor;
  - `[kit]` equipos y bitácoras del usuario;
  - `[industria]` estándar o práctica que NO viene del curso.
- **Prioridades:** un hallazgo o decisión del usuario prevalece sobre una suposición de Claude. No se compra hardware ni se aprueba el diseño sin confirmación del usuario.
- **Credenciales:** las crea y escribe el usuario; nunca se pegan en el chat ni van al repositorio.
- **Exámenes:** no hay material del profesor sobre comercio ni gamificación, así que no se hacen predicciones de examen.

## 1. Encargo
- **Enunciado** `[usuario]`: diseñar e implementar un sistema con tecnologías inalámbricas para inventario de productos, monitoreo de movilidad y registro de compras, entre otros, que potencie y agilice el comercio.
- **Validación previa** `[usuario, 2026-11-24]`: presentación de máximo 3 diapositivas; reunión por grupo el 25 nov.
- **Entrega final / exposición:** **2026-12-14** `[usuario]`.
- **Formato de la exposición** `[usuario, 2026-12-09]`:
  - quiere informe, pero en la exposición solo necesita diapositivas que acompañen la maqueta;
  - hay poco tiempo para montar;
  - hay enchufes e internet.

## 2. Propuesta vigente
- **Propuesta A (IoT real) aprobada por el profesor; Propuesta B (simulación) descartada** `[usuario, 2026-11-30]`.
- El **simulador de dispositivos (G9/E9) sigue**: es parte de A, para que la demo no dependa 100 % del hardware (anti-objetivo del diseño).
- Documentos de A: `comercio-01-propuesta-a-iot-real.md` y el documento de diseño en disco. `comercio-02` queda solo como histórico. Inventario por fotos: `comercio-03-inventario-fotos.md`. Medidas recibidas: `comercio-04-medidas-recibidas.md`. Caja NFC (banco): `comercio-05-caja-nfc-rc522.md`. **Uniones sin pegante: `comercio-06-uniones-sashimono.md`.** **Wi-Fi, Zigbee y LoRaWAN (similitudes, diferencias, por qué tres radios, coexistencia en 2,4 GHz): `comercio-07-radios-wifi-zigbee-lorawan.md`.** **Corte láser (láminas, kerf, bitácora de corte): `comercio-08-corte-laser.md`.** **Zigbee (código, por qué de cada componente, eventos nuevos): `comercio-09-zigbee-codigo.md`.** **Firebase (proyecto, modelo vigente, reglas, cuentas, escritor del borde, cuota): `comercio-10-firebase.md`.**

## 3. Decisiones del usuario (cronológico)
| Fecha | Decisión |
|---|---|
| 2026-11-23 | Maqueta simple, de baja fidelidad e incremental ("recursiva"), con app web y móvil; puede comprar componentes |
| 2026-11-24 | Stack: Expo (Expo Go), GitHub, Firebase (Firestore) |
| 2026-11-24 | Teléfono Android, sin poder probar NFC → NFC con lector externo (módulo IoT) |
| 2026-11-24 | Gamificar el monitoreo en tiempo real; prioridad: personal → clientes → público de la demo |
| 2026-11-24 | Arquitectura **C**: borde local (PC) + Firestore |
| 2026-11-24 | Alcance y plan de 3 semanas aprobados |
| 2026-11-30 | **A aprobada por el profesor; B descartada** |
| 2026-11-30 | Pidió la lista de compras para conseguirla; avisará qué no encuentra y se adapta el diseño. **Integrar al máximo los equipos IoT usados en el curso** |
| 2026-11-30 | El artefacto se proyectará, pero sobre todo debe servir para **visualizar la maqueta física final** y comprar materiales a tiempo. Materiales: **MDF o PLA**; tiene **cortadora láser e impresora 3D** |
| 2026-11-30 | **No hay nada construido** (ni repositorio, ni Firebase, ni app): quiere guía paso a paso desde cero |
| 2026-11-30 | **Tres escenarios base** en el artefacto: tienda de barrio; plaza de mercado (como la del Bolívar o La Esmeralda, Popayán); almacén pequeño (como el supermercado El Vecino, Popayán) |
| 2026-11-30 | Pidió el plan en un Whiteboard |
| 2026-11-30 | Paso 1 hecho: Node 24.10, npm 11.19, Git 2.50, VS Code 1.147 |
| 2026-12-08 | **No ha avanzado nada** desde el 30 nov (ni paso 2, ni repositorio, ni Firebase). Plan: 3 días de electrónica (9–11 dic) + fin de semana de fabricación; trasnocha para hacer de noche todo lo que no requiere hardware |
| 2026-12-08 | Equipos de fabricación: **xTool S1 40 W** (diodo) y **Bambu Lab X1E**. Las máquinas están en **otro laboratorio y deben usarse con supervisión** (regla del laboratorio) |
| 2026-12-08 | Antes de generar archivos quiere **medir todos los componentes**, y que la medición sea parte de la guía. Revisará los diseños de corte y 3D antes de fabricar |
| 2026-12-08 | Probar **las dos vías para el láser** (SVG importado y archivo nativo de xTool) y quedarse con la que funcione y se vea mejor |
| 2026-12-08 | La maqueta completa **no debe pasar de 1 × 1 m**; acepta apilar los proyectos |
| 2026-12-09 | Hay **dos laboratorios** con electrónica equivalente; uno de ellos tiene el láser y la impresora. Va **después de las 6 pm** y puede pedir permiso para quedarse tarde (también necesita comer) |
| 2026-12-09 | **El viernes 11 viaja** (revisar una tostadora de café): no contar con ese día. Si llega antes de las 4 pm, avisa |
| 2026-12-09 | La X1E **tiene AMS**. **Tiene calibrador** |
| 2026-12-09 | Imprimir con el **menor relleno posible**: economizar donde se pueda |
| 2026-12-09 | Abrir **un chat por parte** del proyecto (4 chats, ver sección 0) |
| 2026-12-09 | El laboratorio de máquinas **abre sábado y domingo 24 h** si pide permiso el día anterior, y **puede tener el láser y la impresora corriendo a la vez** |
| 2026-12-09 | **Todas las medidas en mm.** El artefacto ya muestra y recibe mm |
| 2026-12-09 | Fotos de 12 equipos (ver `comercio-03`). Aparecieron: sensor de puerta Zigbee, **Sonoff SNZB-03**, Sonoff BASICR4, **Dragino LC03 AU915** (caja y etiqueta dicen LC03), baliza BLE **FeasyBeacon FSC-BP104D**, **XIAO ESP32-C6**, ESP32 DevKit CH340C USB-C, router **TP-Link Archer C50** |
| 2026-12-09 | **Recorte confirmado:** núcleo = router + PC + ESP32 (nodos Wi-Fi y un ESP32 que escanea BLE). **Un solo coordinador Zigbee: el dongle con Zigbee2MQTT** (está por llegar). LoRa solo si la prueba del jueves sale bien. **Fuera de la maqueta:** gateway Tuya, BASICR4 y LC03 |
| 2026-12-09 | Compras propuestas (demosspro): **RC522 normal de 40 × 60 mm**, **celda de 1 kg**, HX711, calcomanías **NTAG215 Ø 25 mm**. Productos de prueba: latas vacías para la balanza |
| 2026-12-09 | **Fuentes y regleta fuera de la maqueta**, en la mesa: solo entran los cables |
| 2026-12-09 | **MDF real: 3,06 mm** de espesor (medido con calibrador) |
| 2026-12-09 | **Sin acetato** (gasto innecesario) |
| 2026-12-09 | **Los equipos se muestran, no se esconden.** Van a la vista, atornillados al MDF y rotulados con grabado láser. **Nada de carcasas de PLA**: el PLA queda para los productos de prueba y el soporte de la celda |
| 2026-12-09 | Productos de prueba: **cuerpo y tapa a presión** (no pausa de impresión) |
| 2026-12-09 | **3D (chat de fabricación):** aprovechar el MDF al máximo, con muebles encajables; en PLA solo lo pequeño con volumen. Propuso **productos de prueba impresos huecos y rellenos de arena** en vez de productos reales: sirven a la vez en la balanza y en la caja NFC, porque no son de metal (v0 hecha: P1 90 g, P2 130 g, P3 60 g; por confirmar) |
| 2026-12-10 | **La calibración no se hizo el miércoles:** CAL-0, CAL-1 y CAL-3D pasan al jueves 10 por la noche, junto con CAL-2 |
| 2026-12-10 | **Uniones sin pegante, inspiradas en el sashimono** (carpintería japonesa sin clavos), adaptadas a MDF láser: espiga pasante, cuña, media madera, dedos con pieza que los atrapa y pasador de palito. Pidió **CAL-2** para fijar las medidas. Detalle: `comercio-06-uniones-sashimono.md` |
| 2026-12-10 | **El chat de fabricación queda solo para la impresión 3D**; el láser (calibración, láminas v1, uniones) y el armado van en un chat aparte (§0) |
| 2026-12-10 | **La neverita de icopor de 5 L le parece demasiado grande** para la maqueta; evalúa una **nevera prop impresa** (M-I04, por decidir en el chat de 3D) |
| 2026-12-10 | **Chat de nodos y radios: arranca el código Zigbee.** Pidió documentar en el contexto global la comparación **Wi-Fi / Zigbee / LoRaWAN** (similitudes, diferencias y por qué la maqueta usa las tres): `comercio-07-radios-wifi-zigbee-lorawan.md` |
| 2026-12-10 | **Arranca el chat del láser (1b):** se queda con el láser después de CAL-2. **Láminas de MDF de 490 × 310 mm**; el S1 del laboratorio **tiene asistencia de aire**; calibra esta noche desde las 6 pm. Láminas v0 (doble fondo de las 3 bases + tarima) listas en `fabricacion\laser\`; detalle en `comercio-08` |
| 2026-12-10 | **Zigbee (chat 3):** fotos del dongle y del RC522 para medir (`comercio-04`). El dongle es **ZBDongle-E** (etiqueta; ≈ 76 mm medido) → Zigbee2MQTT con `adapter: ember`. Entran **los cinco equipos Zigbee**: SNZB-01P, vibración Tuya, SNZB-03, sensor de puerta y XIAO ESP32-C6 como router. Mosquitto va dentro del paquete Zigbee. **Autoriza actualizar el firmware del dongle** si Zigbee2MQTT lo pide. Paquete en `codigo\zigbee\` (leer `LEEME.md`); detalle en `comercio-09` |
| 2026-12-10 | **Chat de Software: arranca Firebase, «de principio a fin»** `[usuario]`. Paquete en `codigo\firebase\` (leer `LEEME.md`, pasos 0–12; ≈ 55 min hasta la prueba en vivo). Decisiones `[Claude]` en `comercio-10`: Gmail personal; Firestore Standard `(default)` en us-east1, plan Spark; **juego global en la raíz y negocio por tienda** (cambia el §6.2 del diseño); roles por custom claims; 5 cuentas `.test` (admin, azul, verde, naranja, tablero); borde con escritor idempotente y bandeja SQLite |
| 2026-12-14 | **Exposición hecha** `[usuario]`: «lo poquito que implementamos funcionó de maravilla». Con hardware real: estante, caja NFC (lectura), movimiento y puerta Zigbee. Estado y pendientes en `comercio-11` §7; firmware en `borde/firmware/` |
| 2026-12-16 | **El repositorio es público** `[usuario]`: se revisaron archivos, historial y fotos; nada de claves, series ni datos personales |

## 4. Plan (propuesta de Claude, **confirmado por el usuario el 2026-11-30 13:22**, recortado el 2026-12-09; trabaja solo)
- **Borde** `[usuario aprobó, 2026-11-30]`: un computador, no un ESP32. Arranca en el PC; Raspberry Pi opcional (mismo software). Los ESP32 son nodos Wi-Fi o gateways de radio; el gateway ESP32 existente queda para BLE y como AP de respaldo. Razones:
  - el ESP32 clásico no tiene radio 802.15.4 ni LoRa;
  - Zigbee2MQTT y Mosquitto necesitan sistema operativo;
  - la lógica antitrampa y la credencial quedan fuera del alcance del público;
  - la cuota de Firestore.
- **Regla del recorte** `[usuario, 2026-12-09]`: hay gateway solo donde la radio no la habla el router (Wi-Fi) ni el ESP32 (Wi-Fi + BLE): dongle para Zigbee y LG01-P para LoRa (opcional).
- **App móvil Expo en paralelo** desde el día 1, alimentada por el simulador.
- **Principio** `[Claude]`: cada equipo del curso va al escenario donde su radio se justifica mejor; los tres escenarios reportan al mismo borde y a Firestore con `tiendaId` distinto (el modelo 6.2 del diseño ya lo traía).
- **Tienda de barrio:** estante con peso (ESP32 + HX711 + celda **1 kg**, Wi-Fi), caja NFC (RC522 + ESP32 + **NTAG215**), sensor de vibración Tuya (Zigbee, ahora por el dongle) en la vitrina.
- **Almacén pequeño:** botón SNZB-01P (Zigbee) para asistencia; gateway ESP32 Wi-Fi/BLE `[kit]` que escanea la baliza FeasyBeacon (movilidad); router Archer C50 planeado con FSL y canales 1/6/11 `[curso, Cap. 3]`. **Confirmados** `[usuario, 10 dic]`: SNZB-03 (zona ocupada o vacía, no conteo), sensor de puerta Zigbee, XIAO ESP32-C6 como router Zigbee (malla). Eventos y por qué de cada uno: `comercio-09`.
- **Plaza de mercado (opcional):** LT-22222-L con LM35 en entrada 0–30 V (cadena de frío) y conteo en entrada digital; LG01-P monocanal → MQTT al borde `[curso: práctica LoRa con LG01-P; kit: dragino-08]`. Riesgo: monocanal y sin bajada; si falla, la plaza usa datos simulados y rotulados.
- **Coexistencia en 2,4 GHz** `[Claude, propuesta; por confirmar]`: el canal Zigbee se fija antes de emparejar, lejos del canal Wi-Fi del router: Wi-Fi 1 o 6 → Zigbee 25; Wi-Fi 11 → Zigbee 15. Cálculo en `comercio-07` §5. **La configuración de Zigbee2MQTT ya trae el canal 25** (router propuesto en el canal 1).
- **Orden de recorte:** retos → LoRa real → balizas BLE → Zigbee real. Núcleo: tienda (estante + caja) de punta a punta + simulador.

## 4b. Maqueta y fabricación `[Claude; medidas reales pendientes]`
- **xTool S1 40 W:** área 498 × 319 mm (extensión S1 de su xTool Studio). Es de diodo y no corta acrílico transparente. **Sin acetato** `[usuario, 9 dic]`: neveras, vitrinas y puertas van abiertas o con marcos de MDF; la cubierta de la plaza, con costillas de MDF; el RC522 queda a la vista (si hiciera falta taparlo, lee a través de 3 mm de MDF).
- **Equipos a la vista** `[usuario, 9 dic 23:52]`: cada equipo se fija al MDF con tornillos M2,5/M3 y separadores (o arandelas de MDF cortadas en láser), con un rótulo grabado al lado (tecnología, banda, qué mide). Bajo el piso solo pasan los cables, por agujeros pasacables. Medidas críticas: huella y agujeros de montaje, no la altura.
- **MDF real 3,06 mm** `[usuario]`: base de las ranuras y uniones, a ajustar con CAL-1 y CAL-2.
- **Uniones sin pegante** `[usuario, 10 dic; detalle Claude en comercio-06]`: catálogo U1 espiga pasante (*tōshi hozo*), U2 espiga con cuña (*kusabi*), U3 media madera en cruz (*ai-gaki*), U4 dedos con pieza que los atrapa (*kumi-te*), U5 pasador de palito de pincho (*komisen*).
  - **Alcance:** cero pegante en la estructura y en los muebles grandes; en lo diminuto (1:50 y 1:100), piezas atrapadas de canto, con cola blanca solo si bailan.
  - **Reglas:** lengüetas ≥ 6 mm (las de cuña, 13 mm); ≥ 4 mm de material detrás de todo corte; cuña de 30 mm con pendiente 1:8,6.
  - **Ventaja:** la estructura se desarma para el transporte.
  - **Medidas:** salen de **CAL-2**.
- **Formato `.xcs` verificado** (tutorial del S1 en `exts.zip` de xTool Studio; copia en `fabricacion\_referencia\`):
  - JSON con capas por color, de la paleta de xTool: #fe0002 rojo, #2366ff azul, #000000 negro, etc.
  - Objetos RECT y PATH. PATH: posición = offset + dPath × escala.
  - Proceso por objeto. Si `materialType` es distinto de `"official"`, se usan los parámetros `customize`.
  - `VECTOR_CUTTING` corta primero los contornos interiores.
  - La compensación de kerf de xTool dilata cada contorno cerrado (también los huecos). **Convención vigente** `[Claude, 10 dic; comercio-08 §3]`: se dibuja sobre la línea central, igual que CAL-2, sin compensar el kerf; la compensación de xTool va apagada y las láminas se cortan a la velocidad y con el aire de CAL-2.
- **Parámetros oficiales del S1 40 W para tilo de 3 mm** (en el tutorial): corte 100 % · 15 mm/s; marcado 50 % · 100 mm/s; relleno 20 % · 250 mm/s. El MDF real se calibra con CAL-0. La instalación de xTool Studio no guarda biblioteca de materiales local (revisado el 10 dic).
- **Bases de 480 × 400 mm.** En 1 × 1 m: tienda y almacén adelante (1000 × 400 mm); plaza atrás sobre una tarima de 150 mm; huella 1000 × 840 mm. El visor 3D ya muestra esta distribución. Base mínima ≈ 480 × 360 mm. Doble fondo de 30 mm, solo para cables.
- **3D:** build123d 0.14 (STEP + STL + 3MF), revisión automática (malla cerrada, una sola pieza, cabe en 256 mm, apoyada). Revisión del usuario con vistas y tablas. **v0 hecha el 9 dic** en `fabricacion\3d\` (ver `LEEME_3d.md`): props P1–P3, funcionales F1–F5, plates N (negro) y B (blanco), bitácora. Todo paramétrico en `gen\params.py`. **Tras la decisión de mostrar los equipos** `[usuario, 9 dic 23:52]`: se mantienen los props y el soporte y separador de la celda; la cuna del RC522, los puentes del ESP32 y el atril del SNZB-01P **salen** (pasan a tornillos y separadores sobre MDF).
- **Economía de PLA** `[usuario: relleno mínimo; Claude: cómo]`:
  - meta de ≤ 150 g de PLA en total, por economía; sin carcasas, el estimado baja a cupón 18 + props 45 + soporte de la celda ≈ 15 + decorativos ≤ 40;
  - lo que pueda ser MDF, va en MDF (muebles encajables: neveras, góndolas, mesones, cajas de la franja 1:1); toldos en cartulina; columnas de la plaza posiblemente en palitos;
  - relleno bajo o Lightning para lo decorativo; paredes y relleno normal solo en piezas con carga (soporte de la celda);
  - con AMS: un color por plate, porque cada cambio de color purga filamento.
- **Productos de prueba:** de 50 g o más y con pesos distintos (NFR5). Con la celda de 1 kg, la bandeja con todo encima debe quedar bien por debajo de 1 kg. Lo que pase por la caja NFC, no metálico: el NFC no lee sobre metal. **Vigente (9 dic):** props impresos huecos con arena seca, **cuerpo y tapa a presión** `[usuario]` (holgura del cupón CAL-3D), con la NTAG215 pegada. Las latas vacías con lastre `[usuario]` sirven solo en la balanza. **Sin lastre de arandelas:** se quitan las arandelas M8 de la lista.

## 4d. Catálogo de piezas y orden de montaje `[usuario pidió códigos, 2026-12-09 23:56; Claude: asignación]`
Medidas en mm, **provisionales** (salen del modelo del artefacto con MDF de 3 mm). La v1 las recalcula con MDF de 3,06 mm, CAL-1, CAL-2 y las medidas de los equipos; **los códigos no cambian**. Este catálogo manda sobre el visor 3D, que todavía muestra acetato y miniaturas de PLA.

### Cómo leer un código
`<zona>-<material><número>`.
- **Zona:** `G` general (las tres bases o la tarima) · `T` tienda de barrio (1:20) · `A` almacén pequeño (1:50) · `M` plaza de mercado (1:100).
- **Piezas de un mueble:** sufijo `-1`, `-2`… (ej. `T-L17-3` = fondo de la estantería del fondo de la tienda). Va grabado igual que el código.
- **Material:** `B` base de MDF de 9 mm (carpintería) · `L` MDF de 3,06 mm cortado en el xTool · `I` impreso en PLA · `E` equipo electrónico (no se fabrica, se coloca).
- **Reglas para que nada se pierda:**
  1. **Cada pieza láser lleva su código grabado** en la cara que queda oculta.
  2. **Donde va cada cosa queda grabado** sobre su pieza de destino: la huella (contorno de 0,2 mm) y el código. Para montar basta con hacer coincidir el código de la pieza con el código grabado.
  3. **Las uniones son las del catálogo U1–U5** (`comercio-06`), sin pegante, con las medidas de CAL-1 y CAL-2; cola blanca solo en piezas diminutas que bailen.
  4. Las piezas `I` llevan el código en una etiqueta de papel en el fondo.
- **Zonas de cada base (de atrás hacia adelante):** franja técnica (60 mm) · escenario (220 mm) · franja 1:1 (120 mm). «Izquierda» y «derecha» se miran desde el público.

### G · Estructura común (se repite en cada base: prefijo T, A o M)
Ejemplo: la base de la tienda es `T-B01`; la del almacén, `A-B01`.

| Código | Pieza | Medida | Cant. | Dónde va |
|---|---|---|---|---|
| ●-B01 | Base inferior | 480 × 400 × 9 | 1 | Abajo de todo; huellas de las costillas grabadas o marcadas a lápiz con plantilla |
| ●-L01 a L04 | Costilla del doble fondo | 394 × 30 | 4 | De pie sobre ●-B01, de atrás hacia adelante, cruzadas a media madera (U3) con L05/L06 |
| ●-L05, L06 | Costilla con muescas para cables | 474 × 30 | 2 | De pie, a lo ancho: L05 atrás, L06 adelante; las muescas dejan pasar los cables |
| ●-L07 | Tapa de la franja técnica | 480 × 60 | 1 | Encima de las costillas, atrás; agujeros pasacables |
| ●-L08 | Piso del escenario (grabado) | 480 × 220 | 1 | Encima, al centro; huellas grabadas de muros y muebles |
| ●-L09 | Tapa de la franja 1:1 | 480 × 120 | 1 | Encima, adelante; huellas, agujeros de tornillo de cada equipo, pasacables y **rótulos grabados** |
| ●-L10 | Placa con el nombre del escenario | **140 × 24** | 1 | Cuelga de ●-L09 con dos lengüetas, entre las costillas centrales (láser v1) |

| Código | Pieza | Medida | Cant. | Dónde va |
|---|---|---|---|---|
| G-L01, L02 | Tarima de la plaza: costado largo | 480 × 150 | 2 | Atrás de la mesa, bajo la base de la plaza |
| G-L03, L04 | Tarima: costado corto | 417 × 150 (393,9 de cuerpo + 2 espigas) | 2 | Cierra la tarima a los lados (espigas con cuña, U2) |
| G-L05, L06 | Tarima: travesaño interior | G-L05 417 × 144 (con espigas) · G-L06 394 × 144 | 2 | Dentro, en cruz a media madera (U3), para que no se hunda |
| G-L07 | Separadores para tornillos (arandela, agujero dibujado de 3,0) | **Ø 11** × 3,06 (Ø 8 dejaba un anillo de 2,5 mm, menos que los 4 mm de respaldo) | 40 | Dos por tornillo, entre la placa y el MDF; revisar contra los pines del ESP32 |
| G-I01 (P1) | Prop «cajita de té» | 45 × 30 × 60 | 1 | Bandeja del estante (T-L21); pasa por la caja NFC |
| G-I02 (P2) | Prop «frasco» | Ø 50 × 60 | 1 | Ídem |
| G-I03 (P3) | Prop «jabón» | 60 × 40 × 25 | 1 | Ídem |
| G-E01 | Baliza BLE FeasyBeacon | 86 × 65,7 × 17,2 | 1 | La lleva una persona (juego del personal) |

### T · Tienda de barrio (1:20)
| Código | Pieza | Medida | Cant. | Dónde va |
|---|---|---|---|---|
| T-L11 | Muro del fondo | 460 × 120 | 1 | Borde trasero de T-L08 |
| T-L12, L13 | Muro lateral izq. / der. | 217 × 120 | 2 | Bordes laterales de T-L08, encajan en T-L11 |
| T-L14, L15 | Fachada recortada izq. / der. | 244 × 42 | 2 | Frente del escenario, a cada lado de la entrada |
| T-L16 | Aviso del local | 133 × 22 | 1 | Pegado sobre la fachada (sin postes) |
| T-L17 | Estantería del fondo: -1, -2 laterales (90 × 20); -3 fondo grabado con productos (154 × 90); -4 a -8 entrepaños (154 × 17) | — | 8 | Contra T-L11, a la izquierda |
| T-L18 | Estantería lateral: -1, -2 laterales (90 × 20); -3 fondo grabado (124 × 90); -4 a -8 entrepaños (124 × 17) | — | 8 | Contra T-L13 (derecha) |
| T-L19 | Nevera de bebidas, abierta al frente: -1 fondo; -2, -3 laterales; -4 techo; -5 base; -6 a -8 repisas | ≈ 38 × 35 × 90 | 8 | Esquina trasera derecha |
| T-L20 | Mostrador: -1 frente (130 × 45); -2, -3 costados (45 × 27); -4 tapa (134 × 34) | — | 4 | Frente izquierdo del escenario |
| T-L21 | Bandeja del estante | 160 × 90 | 1 | Sobre T-I02, en la franja 1:1, izquierda |
| T-I01 (F1) | Soporte fijo de la celda | provisional | 1 | Atornillado a T-L09 con M3; sostiene un extremo de T-E03 |
| T-I02 (F2) | Separador de la bandeja | provisional | 1 | Sobre el extremo libre de T-E03; T-L21 apoya aquí |
| T-I03 | Caja registradora | 20 × 18 × 13 | 1 | Sobre T-L20 |
| T-I04 | Báscula del mostrador | 16 × 14 × 4 | 1 | Sobre T-L20 |
| T-E01 | ESP32 del estante | 51 × 28 | 1 | Franja 1:1, izquierda, detrás de la bandeja; 4 tornillos + G-L07 |
| T-E02 | HX711 | 34 × 20 | 1 | Junto a T-E01 |
| T-E03 | Celda de carga 1 kg | 80 × 12,7 × 12,7 | 1 | En voladizo: T-I01 → T-E03 → T-I02, con 4 M4 |
| T-E04 | ESP32 de la caja NFC | 51 × 28 | 1 | Franja 1:1, derecha |
| T-E05 | RC522 | 60 × 40; 4 agujeros Ø ≈ 3,3 **en trapecio** (≈ 26 y ≈ 35 entre centros; entre pares 38–41, **falta calibrador**; ver `comercio-04`, 10 dic) | 1 | Franja 1:1, derecha, delante de T-E04; huella grabada «Pase aquí el producto» |
| T-E06 | Sensor de vibración Tuya | por medir | 1 | Franja 1:1, centro, con doble faz |

### A · Almacén pequeño (1:50)
| Código | Pieza | Medida | Cant. | Dónde va |
|---|---|---|---|---|
| A-L11 | Muro del fondo | 460 × 70 | 1 | Borde trasero de A-L08 |
| A-L12, L13 | Muro lateral izq. / der. | 217 × 70 | 2 | Bordes laterales |
| A-L14, L15 | Fachada recortada izq. / der. | 150 × 24 | 2 | Frente, entrada abierta al centro (sin puertas de vidrio) |
| A-L16 | Aviso del local | 239 × 22 | 1 | Pegado sobre la fachada |
| A-L17 | Estantería de pared: -1, -2 laterales (40 × 10); -3 fondo grabado (190 × 40); -4 a -8 entrepaños (190 × 7) | — | 8 | Contra A-L11 |
| A-L18, A-L19 | Nevera mural, módulo 1 y 2 (cada uno): -1 fondo grabado (125 × 40); -2, -3 laterales (18 × 40); -4 techo y -5 zócalo (125 × 18); -6 a -8 repisas (119 × 14) | — | 16 | Contra A-L12 (izquierda) |
| A-L20 a A-L23 | Góndola 1 a 4 (cada una): -1 base (120 × 20); -2 panel central grabado con productos (120 × 29); -3 a -8 repisas (120 × 9); -9, -10 cabeceras (20 × 32) | — | 40 | Centro del escenario, en paralelo, de izquierda a derecha |
| A-I01, I02 | Caja registradora (mueble + banda + pantalla en una pieza) | ≈ 16 × 44 × 18 | 2 | Junto a la entrada |
| A-I03 a I05 | Carrito | 11 × 18 × 9 | 3 | Pasillos |
| A-E01 | Botón SNZB-01P | 45 × 45 × 17,7 | 1 | Franja 1:1, izquierda, doble faz |
| A-E02 | ESP32 gateway BLE | 51 × 28 | 1 | Franja 1:1, centro; tornillos + G-L07 |
| A-E03 | Router Archer C50 | 115 × 115 × 25 (antenas 155) | 1 | Franja técnica, derecha, antenas arriba |
| A-E04 | Dongle Zigbee ZBDongle-E + extensión | ≈ 76 × 25,5 × 13,5 (antena ≈ 110) | 1 | Franja técnica, izquierda; extensión al PC |
| A-E05 | SNZB-03 | 37 × 37 × 25 | 1 | Franja 1:1, derecha |
| A-E06 | Sensor de puerta + imán | 54 × 27 / 31 × 13 | 1 | Entrada del almacén, sobre A-L14/L15 |
| A-E07 | XIAO ESP32-C6 (router Zigbee) | 21 × 17,8 | 1 | Franja técnica, centro |

### M · Plaza de mercado (1:100, sobre la tarima G-L01 a L06)
| Código | Pieza | Medida | Cant. | Dónde va |
|---|---|---|---|---|
| M-L11, L12 | Viga de la cubierta | 440 × 6 | 2 | Sobre las columnas (palitos de pincho como pasadores U5, 0 g de PLA, ×6) |
| M-L13 | Cumbrera | 440 × 6 | 1 | Arriba, al centro, entre las vigas |
| M-L14 a L16 | Pendolón | 3 × 12 | 3 | Entre la cumbrera y las vigas (cubierta abierta, sin acetato) |
| M-L17 a M-L22 | Puesto 1 a 6 (cada uno): -1 frente (50 × 9); -2, -3 laterales (27 × 9); -4 tapa (50 × 27) | — | 24 | Dos filas de tres bajo la cubierta; toldos de cartulina con varillas de palito |
| M-L23, M-L24 | Fogón (≈ 20 × 10 × 9) y mesa del comedor (≈ 14 × 9 × 8), cajitas de 5 piezas: -1 a -5 | — | 10 | Puesto 6 (comedor) |
| M-L25 | Aviso del local | 192 × 22 | 1 | Frente de la plaza |
| M-I01 | Nevera del puesto de carnes | 9 × 8 × 18 | 1 | Puesto 1 (carnes) |
| M-I02 | Ollas | — | 3 | Sobre el fogón |
| M-I03 | Montoncitos de productos (pocos) | — | ≤ 12 | Sobre los puestos |
| M-E01 | LT-22222-L | 145 × 80 × 50 | 1 | Franja 1:1, izquierda |
| M-E02 | LG01-P | por medir | 1 | Franja técnica, derecha |
| M-E03 | Sensores de la cadena de frío: LM35 (entrada 0–30 V del LT) + reed e imán (entrada digital) | — | 1 | Dentro y en la tapa de M-I04, cableados a M-E01 |
| M-I04 | Nevera prop 1:1 (reemplaza la neverita de icopor de 5 L, por decidir) | ≈ 90 × 75 × 85 | 1 | Franja 1:1, derecha |

### Orden de montaje
**Fase 0 · Fabricación** (fin de semana): láminas por zona (G → T → A → M) y plates de PLA (props blanco → funcionales negro → decorativos). Antes de cortar las láminas se confirman CAL-1 y CAL-2.
**Fase 1 · Estructura**, igual en las tres bases:
1. ●-B01 en la mesa.
2. ●-L05 y ●-L06 de pie, a lo ancho.
3. ●-L01 a L04 cruzadas a media madera con L05/L06 (U3).
4. Se prueban los cables por las muescas, sin conectar.
5. ●-L07, ●-L08 y ●-L09 encima, sin pegar: las costillas entran en las tapas con espigas (U1), para poder abrir.
6. ●-L10 en el canto frontal.
**Fase 2 · Tarima de la plaza:** G-L03/L04 + G-L01/L02 con espigas y cuñas (U2), y los travesaños G-L05/L06 en cruz adentro (U3). La base de la plaza va encima, al fondo de la mesa.
**Fase 3 · Escenarios** (en cada base, de atrás hacia adelante):
1. Muro del fondo (●-L11), con espigas y cuñas (U2).
2. Muros laterales (●-L12, L13), ídem.
3. Muebles del fondo: estanterías, nevera (dedos con pieza que los atrapa, U4).
4. Muebles del centro: góndolas, puestos, mostrador.
5. Fachadas (●-L14, L15) y aviso.
6. Decorativos `I`.
7. Plaza: columnas → vigas → cumbrera → pendolones → toldos (columnas como pasadores, U5).
**Fase 4 · Franja 1:1 y técnica:**
1. Separadores G-L07.
2. Equipos con tornillo (ESP32, HX711, RC522).
3. Soporte de la celda: T-I01 → T-E03 → T-I02 → T-L21.
4. Equipos con doble faz.
5. Cables por los pasacables y las muescas, marcados con el código del equipo.
**Fase 5 · Pruebas y transporte:** encender en este orden: router → PC del borde → dongle → ESP32 → Zigbee → LoRa. Probar cada código de equipo y fotografiar. Para llevar al lugar, las tres bases van separadas, con los equipos puestos; las cuñas permiten desarmar muros y tarima.

## 4c. Calendario vigente (2026-12-10) `[ajustado por Claude: la calibración no se hizo el miércoles]`
| Día | Plan |
|---|---|
| Mié 9 | Hecho: MDF medido (3,06 mm), decisiones de fabricación, 3D v0. **No hubo calibración** |
| Jue 10 | **Día:** caja NFC (RC522 + ESP32 funcionando); Claude generó CAL-2 y corrigió CAL-1. **Desde las 6 pm, laboratorio:** calibración completa según `LEEME_calibracion.md` (CAL-3D → CAL-0 → CAL-1 SVG y `.xcs` → CAL-2), ≈ 1 h 20 min; **pedir permiso para el sábado** (y el domingo). **Noche:** resultados con la plantilla del paso 9 → Claude genera las láminas v1 con las uniones; pruebas de LoRa y Zigbee si alcanza |
| Vie 11 | Viaje: sin hardware. Revisión de las láminas v1 desde el teléfono; Claude: v2, diapositivas, informe y simulador. Decisión de LoRa y Zigbee con lo probado el jueves |
| Sáb 12 – Dom 13 | **Laboratorio 24 h** (permiso pedido el día anterior). Todas las láminas e impresiones, Zigbee y BLE, armar, pintar, cablear; dos ensayos con cronómetro (incluido el montaje) |
| Lun 14 | Exposición: maqueta armada de antemano, una regleta, cables marcados, red propia del router |

## 5. Archivos
| Archivo | Ubicación |
|---|---|
| Documento de diseño de A | `ENFA_4_MIRAMA\07_Comercio_Asistido\docs\2026-11-24-comercio-asistido-design.md` |
| Este índice y las propuestas | `ENFA_4_MIRAMA\07_Comercio_Asistido\docs\` y proyecto Claude `claude/comercio-0X-*.md` (la copia del proyecto es la que vale) |
| Kit de calibración (jueves 10) | `ENFA_4_MIRAMA\07_Comercio_Asistido\fabricacion\calibracion\`: `LEEME_calibracion.md`, CAL-0, CAL-1 (corregida el 10 dic; la vieja en `_anterior\`), **CAL-2 uniones**, CAL-3D |
| Generadores (Python) | `fabricacion\generadores\` (`laser.py` para SVG y `.xcs`, `calibracion.py`, `cal2_uniones.py`, `cupon3d.py`) |
| Uniones sin pegante (sashimono adaptado) | `claude/comercio-06-uniones-sashimono.md` (copia en `docs\`) |
| Corte láser: láminas v0, generador, bitácora de corte | `fabricacion\laser\` (leer `LEEME_laser.md`); doc `claude/comercio-08-corte-laser.md` (copia en `docs\`); fotos en `fabricacion\fotos\laser\` |
| Wi-Fi, Zigbee y LoRaWAN (comparación, coexistencia, sustentación) | `claude/comercio-07-radios-wifi-zigbee-lorawan.md` (copia en `docs\`) |
| Firebase: reglas, índices, cuentas, siembra, escritor del borde con bandeja, prueba en vivo, plantilla de la app | `07_Comercio_Asistido\codigo\firebase\` (leer `LEEME.md`), luego `C:\dev\comercio-asistido\firebase`; doc `claude/comercio-10-firebase.md` (copia en `docs\`). Secretos en `C:\dev\secretos` |
| Código Zigbee: Mosquitto, Zigbee2MQTT, `borde-zigbee` (traductor, monitor, simulador, herramientas), firmware de la XIAO | `07_Comercio_Asistido\codigo\zigbee\` (leer `LEEME.md`; salidas en `logs\`); doc `claude/comercio-09-zigbee-codigo.md` (copia en `docs\`). Runtime en `C:\dev\zigbee2mqtt` y `C:\dev\mosquitto`; secretos en `C:\dev\secretos` |
| Impresión 3D v0 (generadores, STEP/STL/3MF, plates, revisión, bitácora) | `fabricacion\3d\` (leer `LEEME_3d.md`); fotos de impresión en `fabricacion\fotos\impresion\` |
| Plan de la app: épicas APP-0 a APP-6 e historias de usuario, bloqueantes y hallazgos (2026-12-10, por aprobar) | `docs\comercio-11-app-plan.md` |
| Plantilla `.xcs` y tutoriales de xTool | `fabricacion\_referencia\` |
| Fotos de equipos (9 dic) | `fabricacion\fotos\2026-12-09\` (01–12 + `LEEME_fotos.md`); resumen en `claude/comercio-03-inventario-fotos.md` |
| Fotos de la calibración | `fabricacion\fotos\calibracion\` |
| Fotos del 10 dic (dongle Zigbee, RC522) | `fabricacion\fotos\2026-12-10\` (01–03 + `LEEME_fotos.md`); medidas en `claude/comercio-04-medidas-recibidas.md` |
| Medidas recibidas | `claude/comercio-04-medidas-recibidas.md` |
| Caja NFC (hallazgos de banco) | `claude/comercio-05-caja-nfc-rc522.md` |
| Diapositivas A y B | `ENFA_4_MIRAMA\02_Presentaciones\Comercio_Asistido\` |
| Contexto relacionado | Zigbee: `claude/zigbee-00-contexto-vivo.md`. Gateway ESP32: `06_Gateway_ESP32_WiFi_BLE`. LoRa: `claude/dragino-00-indice-estado.md` y `dragino-08` |
| Artefactos de referencia | Bastón lector Popayán (RFID), Fase 4 embebidos, Laboratorio de embebidos |

## 6. Pendientes
1. **Usuario:** pasos 0–8 de `codigo\firebase\LEEME.md`, ≈ 55 min: repositorio en `C:\dev\comercio-asistido` + GitHub privado; proyecto de Firebase sin Analytics; reglas, cuentas, siembra y `npm run probar:vivo`. Luego decirle a Claude «conecta el repositorio» y «lee los logs de firebase». Mosquitto: paso 1 de `codigo\zigbee\LEEME.md`.
2. **Usuario (9 dic):** qué llegó de la lista; comprar RC522, celda de 1 kg, HX711 y NTAG215; ~~avisar el modelo del dongle~~ (hecho: ZBDongle-E, 10 dic).
   **Jueves 10, en el laboratorio:** pedir permiso para el sábado y, si se puede, también para el domingo.
   **Láminas de MDF:** confirmar cuántas de 490 × 310 hay (la v0 usa 6; el proyecto completo, ≈ 15–16).
3. **Usuario:** medir con la guía, sobre todo los **agujeros de montaje** (ESP32, RC522, celda, HX711), y enviar «Copiar medidas». **RC522: con calibrador, la distancia entre los dos pares de agujeros** (las fotos dan 38–41 mm). Confirmar si el ESP32 de la foto 12 es el del gateway BLE.
3b. **Usuario (Zigbee):** pasos 1–8 de `codigo\zigbee\LEEME.md`: Mosquitto (cubre la parte de Mosquitto del paso 2), Zigbee2MQTT, firmware si lo pide, emparejar los 5 equipos y probar cada evento. Luego, «lee los logs de zigbee».
4. **Usuario (jue 10, 6 pm):** calibración completa según `LEEME_calibracion.md`, en el orden CAL-3D → CAL-0 → CAL-1 SVG → CAL-1 `.xcs` → CAL-2. Enviar la plantilla del paso 9 con fotos. Llevar retazos de MDF (uno de 21 × 11 cm para CAL-2) y 2–3 palitos de pincho. Confirmar los props con arena (formas y masas).
5. **Claude:**
   - **chat de láser:** v0 lista (doble fondo de las 3 bases + tarima: 6 láminas, ≈ 70 min). Con CAL-0/1/2 → v1 de LAM-T1 como lámina piloto esta noche; viernes: L08–L10, muros y muebles con U1–U5. Convención de CAL-2 (sin compensar kerf). Ver `comercio-08`.
   - **chat de impresión 3D:** plates v1 con CAL-3D y las medidas, y la nevera prop M-I04. **3D v0 ya está:** la v1 consiste en cambiar `fabricacion\3d\gen\params.py` con CAL-3D y las medidas, quitar F3–F5 (cuna del RC522, puentes del ESP32, atril), generar los decorativos en PLA y pasar a las láminas los muebles de MDF encajables, los agujeros de montaje y los rótulos grabados;
   - actualizar el visor 3D del artefacto (sin acetato, equipos a la vista);
   - repositorio: el paso 0 de Firebase copia `codigo\` (zigbee + firebase) a `C:\dev\comercio-asistido`; Claude escribe ahí cuando esté conectado (el borde importa `borde-zigbee/src/traductor.ts` y `firebase/borde/`);
   - **chat de Software:** ~~agregar al catálogo 6.3 los eventos Zigbee nuevos~~ (hecho en `firebase\modelo\tipos.ts`, `comercio-10` §4). Siguiente: servicio de borde (motor de reglas E7 sobre `EscritorFirestore` + bandeja), app Expo (paso 9 de la guía de Firebase) y tablero;
   - diapositivas e informe (viernes).
