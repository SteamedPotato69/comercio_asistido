# Comercio asistido — Zigbee: código, componentes y por qué de cada función
Creado: 2026-12-10 ~16:15 Bogotá (chat 3, nodos y radios). **Documento vivo de la parte Zigbee del proyecto final.** El de la Ruta A/B del curso, `zigbee-00`, queda como histórico.
Etiquetas: `[usuario]` decisión de Johan · `[Claude]` diseño propuesto, corregible · `[Z2M]` documentación o código de Zigbee2MQTT · `[fabricante]` · `[industria]` (no es material del curso: **no hay material del profesor sobre Zigbee**, así que no se hacen predicciones de examen).

## 1. Decisiones (2026-12-10)
| Hora | Decisión |
|---|---|
| 15:33 | `[usuario]` Fotos del dongle y del RC522 para medir (`comercio-04`, sección 10 dic). |
| 15:55 | `[usuario]` El dongle es **ZBDongle-E** (etiqueta). Coincide con la medida: ≈ 76 mm, contra 75 mm publicados para el E y 87 mm para el P. |
| 15:55 | `[usuario]` Entran **los cinco equipos Zigbee**: SNZB-01P, vibración Tuya, SNZB-03, sensor de puerta y XIAO ESP32-C6 como router. Pidió entender por qué importa cada función (§3). |
| 15:55 | `[usuario]` Mosquitto **no estaba instalado**: va incluido en el paquete. |
| 15:55 | `[usuario]` **Autoriza actualizar el firmware del dongle** si Zigbee2MQTT lo pide (herramienta web oficial de Sonoff). |
| 16:15 | `[Claude]` Nombres en Zigbee2MQTT = **códigos de pieza** (`A-E01`…): lo que se ve en la maqueta, en el monitor y en Firestore es lo mismo. |
| 16:15 | `[Claude]` Canal Zigbee **25**, fijado antes de emparejar (`comercio-07`, §5). Router Wi-Fi propuesto en el canal 1 (por confirmar en el sitio). |
| 16:15 | `[Claude]` `tiendaId`: `barrio` (T), `almacen` (A), `plaza` (M). El chat de Software puede renombrarlos en `dispositivos.json`. |

## 2. Paquete entregado
`07_Comercio_Asistido\codigo\zigbee\` (luego al repositorio `C:\dev\comercio-asistido`). Guía paso a paso en su `LEEME.md`.
- `dispositivos.json`: catálogo único (código, rol, modelo, `tiendaId`).
- `mosquitto\`: `mosquitto.conf` (sin anónimos, 1883), `configurar_mosquitto.ps1` (admin; usuarios borde, z2m y nodos; secretos en `C:\dev\secretos`), `probar_mosquitto.ps1` (NFR7).
- `z2m\`: `configuration.yaml` (versión 5, `adapter: ember`, `rtscts: false`, canal 25, disponibilidad, interfaz solo local), `instalar_z2m.ps1`, `iniciar_z2m.ps1`. Runtime en `C:\dev\zigbee2mqtt`.
- `borde-zigbee\` (Node 24 + TypeScript; mqtt 5.17):
  - `traductor.ts`: módulo puro que importa el borde;
  - `monitor`, `simulador`, herramientas (`emparejar`, `renombrar`, `opcion`, `set`, `dispositivos`);
  - 18 pruebas (unitarias + de punta a punta con broker autenticado).
- `firmware\xiao_c6_router\xiao_c6_router.ino`: router A-E07, basado en el ejemplo oficial Zigbee_Range_Extender, con guarda para núcleo 3.x/4.0.

**Verificado:**
- 18/18 pruebas y `tsc` sin errores.
- La plantilla `configuration.yaml` valida contra `settings.schema.json` de Zigbee2MQTT 2.14.4, y `CURRENT_VERSION = 5`.
- Herramientas, monitor y simulador probados contra un Zigbee2MQTT falso.

**Sin verificar:**
- Compilación del `.ino`. La confirma el primer «Verificar» del Arduino IDE.
- Sintaxis de los `.ps1` con PowerShell real: una verificación automática bloqueó la descarga de PowerShell en el espacio de Claude. Los scripts se revisaron a mano.

## 3. Componentes y por qué importa cada función
### 3.1 Coordinador: dongle Sonoff ZBDongle-E (`A-E04`)
| Función | Por qué importa |
|---|---|
| **Forma la red**: elige canal, PAN ID e ID extendido `[industria]` | Sin coordinador no existe red Zigbee: hay exactamente uno por red. El canal 25 la aleja del Wi-Fi (`comercio-07`, §5) |
| **Centro de confianza (Trust Center)**: decide quién entra y reparte la clave de red AES-128 `[industria]` | Es la seguridad de la red. `permit_join` abre la puerta solo 120 s; con la red cerrada, nadie entra |
| **Puente radio ↔ PC**: habla IEEE 802.15.4 por la antena y EZSP por USB serie con el controlador `ember` `[Z2M]` | Por eso importa saber que es la variante E (Silicon Labs) y no la P (TI, `zstack`). También explica el posible cambio de firmware a EmberZNet ≥ 7.4 |
| **Antena externa** y +20 dBm `[fabricante]` | Más alcance que un chip con antena impresa. Con la extensión USB se aleja del ruido del PC |

### 3.2 Zigbee2MQTT
| Función | Por qué importa |
|---|---|
| **Entrevista** a cada equipo al unirse: modelo y clusters ZCL `[Z2M]` | Así reconoce qué es cada equipo y qué expone (`action`, `vibration`, `occupancy`, `contact`) |
| **Traduce ZCL → JSON sobre MQTT** (`zigbee2mqtt/<código>`) | Convierte una red sin IP en mensajes que cualquier programa entiende. Es la diferencia con la Ruta A: Smart Life aceptó el SNZB-01P en la red pero no lo integró (`zigbee-00`, §3.1). Aquí el botón funciona, y además sin nube |
| **Disponibilidad**: hace ping a los routers y vigila el silencio de los equipos con pila `[Z2M]` | Alimenta `dispositivo.en_linea` / `dispositivo.caido`. Límite honesto: con pila, 25 h; router, ≈ 1–2 min (NFR6 no se alcanza con Zigbee) |
| **Mapa de red** en la interfaz web | Muestra la malla en vivo: es la mejor diapositiva de la exposición |

### 3.3 Mosquitto (broker MQTT)
| Función | Por qué importa |
|---|---|
| **Publicar/suscribir**: desacopla a quien produce de quien consume | El borde, el monitor, el simulador y la app escuchan los mismos tópicos sin conocerse. El simulador se puede cambiar por el hardware sin tocar el borde |
| **Usuarios y claves, sin anónimos** | NFR7. En la exposición, la red es compartida |
| **Mensajes retenidos y LWT** | Quien se conecta tarde conoce el estado actual. El LWT de Zigbee2MQTT avisa de inmediato si se cae |

### 3.4 Traductor del borde (`traductor.ts`)
| Función | Por qué importa |
|---|---|
| **Hechos → eventos de negocio** (§5 del diseño: el equipo reporta, el borde interpreta) | Ningún firmware conoce las reglas del juego; cambiarlas no exige reprogramar equipos |
| **Detección de flancos** | Zigbee2MQTT guarda en caché `vibration`, `occupancy` y `contact` (no `action`), verificado en `lib/state.ts`. Sin flancos, cada reporte de batería repetiría la alarma |
| **`eventoId` determinista** | Idempotencia al sincronizar con Firestore tras una caída de internet (NFR4) |
| **Lecturas aparte** (LQI, batería, voltaje) | La telemetría cruda va a SQLite, no a Firestore (NFR3 y cuota) |
| **Batería baja con histéresis** | Avisa una vez y no oscila alrededor del umbral |

### 3.5 Equipos
| Equipo | Función → evento | Por qué importa en el comercio |
|---|---|---|
| **Botón SNZB-01P** `A-E01` | single → `asistencia.solicitada`; double → `asistencia.atendida`; long → `asistencia.cancelada` `[Claude: long]` | El cliente pide ayuda sin buscar a nadie. La **doble pulsación es la prueba física** de que el empleado llegó: la misión del juego solo se cumple con un hecho físico (antitrampa, §6.5) |
| **Vibración Tuya** `T-E06` | flanco de `vibration` → `alerta.manipulacion` | Seguridad de la vitrina: avisa si alguien la fuerza o la golpea. `vibration_timeout` y la sensibilidad equilibran las falsas alarmas contra la detección |
| **SNZB-03 (PIR)** `A-E05` | `occupancy` → `zona.ocupada` / `zona.libre` `[Claude: eventos nuevos]` | Dice si hay gente en las góndolas: zona atendida o desatendida, y afluencia por franjas. **No cuenta personas** (tiempo muerto) |
| **Sensor de puerta (reed + imán)** `A-E06` | `contact` → `puerta.cerrada` (true) / `puerta.abierta` (false) `[Z2M]` `[Claude: eventos nuevos]` | Cuenta aperturas de la entrada (afluencia aproximada) y vigila la puerta fuera de horario |
| **XIAO ESP32-C6 router** `A-E07` | solo disponibilidad y LQI | Los equipos con pila **no retransmiten**; un router con enchufe sí. Con él la estrella pasa a **malla**. Demostración: desconectarlo y ver cómo los sensores buscan otra ruta |
| Batería (todos los de pila) | `dispositivo.bateria_baja` `[Claude]` | Mantenimiento: cambiar la pila antes de que el equipo desaparezca |

### 3.6 Monitor, simulador y herramientas
- **Monitor:** muestra los mismos eventos que producirá el borde, mientras no exista. También deja el registro `logs\monitor_<fecha>.jsonl` para revisar pruebas.
- **Simulador:** cumple el anti-objetivo del diseño, porque la demo no depende al 100 % del hardware. Publica los tópicos nativos exactos (§6.4).
- **Herramientas** (`emparejar`, `renombrar`, `opcion`, `set`, `dispositivos`): evitan escribir JSON a mano en PowerShell y comprueban que la red coincida con el catálogo.

## 4. Eventos nuevos frente al catálogo 6.3 del diseño
`asistencia.cancelada`, `zona.ocupada`, `zona.libre`, `puerta.abierta`, `puerta.cerrada` y `dispositivo.bateria_baja`. **El chat de Software los debe agregar al catálogo 6.3**, con sus reglas de juego si las tienen.

## 5. Pendientes
1. **Usuario:** pasos 1–8 del `LEEME.md` (Mosquitto → Zigbee2MQTT → firmware si hace falta → emparejar → probar). Después, decirle a Claude «lee los logs de zigbee».
2. **Usuario:** confirmar los modelos que reporte la entrevista (TS0210 y sensor de puerta) y los modos de emparejamiento marcados [por confirmar].
3. **Usuario:** fijar el canal Wi-Fi del Archer C50 (propuesta: 1) y comprobar en el sitio con un escáner.
4. **Claude:** mover el paquete al repositorio cuando exista. El borde importa `borde-zigbee/src/traductor.ts`.
