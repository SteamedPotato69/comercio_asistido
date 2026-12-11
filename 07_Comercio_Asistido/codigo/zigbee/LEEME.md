# Zigbee de la maqueta — paquete de código (v1, 2026-12-10)

Red Zigbee del proyecto de comercio asistido: coordinador ZBDongle-E con Zigbee2MQTT, broker Mosquitto, traductor a eventos del borde, monitor, simulador y firmware del router XIAO ESP32-C6. Por qué existe cada pieza: `claude/comercio-09-zigbee-codigo.md` (proyecto Claude). Comparación Wi-Fi / Zigbee / LoRaWAN: `comercio-07`.

## Qué hay aquí
```
zigbee\
  LEEME.md                  esta guía
  dispositivos.json         catálogo único: código de pieza = nombre en Zigbee2MQTT
  mosquitto\                mosquitto.conf, configurar_mosquitto.ps1 (admin), probar_mosquitto.ps1
  z2m\                      configuration.yaml (plantilla), instalar_z2m.ps1, iniciar_z2m.ps1
  borde-zigbee\             Node + TypeScript: traductor (lo importa el borde), monitor, simulador, herramientas, pruebas
  firmware\xiao_c6_router\  sketch de Arduino del router A-E07
  logs\                     salidas de los scripts y del monitor (sin claves): Claude las lee desde aquí
```

## Dónde vive cada cosa
| Qué | Dónde | Por qué |
|---|---|---|
| Este paquete (código y plantillas) | `07_Comercio_Asistido\codigo\zigbee\`, luego al repositorio `C:\dev\comercio-asistido` | Es código: va versionado |
| Zigbee2MQTT instalado y su `data\` | `C:\dev\zigbee2mqtt` | `data\` guarda la clave de red y la base de equipos: ni a OneDrive ni al repositorio |
| Mosquitto: claves y datos | `C:\dev\mosquitto` | El servicio de Windows los lee de ahí |
| Secretos (usuarios MQTT) | `C:\dev\secretos` (solo tu usuario, SYSTEM y Administradores) | Regla del proyecto: las credenciales nunca van al chat ni al repositorio |

**Cómo correr los `.ps1`:** clic derecho en la carpeta → «Abrir en Terminal», y `powershell -ExecutionPolicy Bypass -File .\nombre.ps1`. Solo `configurar_mosquitto.ps1` pide «Ejecutar como administrador».

## Orden de trabajo (≈ 1 h 15 min la primera vez)

### 0. Antes de empezar (5 min)
- Ya tienes Node 24.10 y Git 2.50 (paso 1 del plan, 30 nov).
- Dongle **con la extensión USB**: lejos del PC y de los puertos USB 3.0, que meten ruido en 2,4 GHz.
- Quita de Smart Life el **sensor de vibración** y el **SNZB-01P** (Ruta A) y hazles reset de fábrica: un equipo Zigbee pertenece a una sola red (`zigbee-00`, §3).

### 1. Mosquitto (10 min)
1. Descarga el instalador Windows x64 desde https://mosquitto.org/download/ e instálalo **con la casilla «Service»**.
2. PowerShell **como administrador** en `mosquitto\`: `powershell -ExecutionPolicy Bypass -File .\configurar_mosquitto.ps1`
   - Te pide una clave para cada usuario: **borde** (servicio de borde, monitor), **z2m** (Zigbee2MQTT) y **nodos** (ESP32). Mínimo 10 caracteres: letras, números y `. _ -`.
   - Deja Mosquitto sin anónimos, en el puerto 1883, con regla de firewall para redes **privadas**.
3. Sin administrador: `powershell -ExecutionPolicy Bypass -File .\probar_mosquitto.ps1`
   - **Bien si:** «Resultado: 2 de 2 pruebas». También muestra la IP que van a usar los ESP32.

### 2. Zigbee2MQTT (15–20 min; la mayor parte es descarga)
1. Conecta el dongle. En el Administrador de dispositivos → Puertos (COM y LPT) debe aparecer algo como «USB-Enhanced-SERIAL CH9102 (COM5)».
   - Si no aparece: instala el controlador **CH343SER** de WCH. El `CH341SER` de la carpeta del curso es para el CH340: no sirve para el CH9102.
2. En `z2m\`: `powershell -ExecutionPolicy Bypass -File .\instalar_z2m.ps1`
   - Clona Zigbee2MQTT en `C:\dev\zigbee2mqtt`, lo compila, detecta el COM y copia la configuración: `adapter: ember`, canal 25, disponibilidad activa, interfaz web solo local.
   - **Bien si:** «Zigbee2MQTT 2.x compilado» y «Copiado con port: COMx».

### 3. Primer arranque (5 min)
`powershell -ExecutionPolicy Bypass -File .\iniciar_z2m.ps1`
- **Bien si:** el registro dice que arrancó y http://localhost:8080 abre la interfaz.
- En el primer arranque se generan la clave de red, el PAN ID y el ID extendido, y quedan escritos en `C:\dev\zigbee2mqtt\data\configuration.yaml`.

### 4. Si el firmware del dongle es viejo (solo si el registro lo pide, 5 min) — autorizado por ti
Síntoma: `NCP EZSP protocol version of … does not match Host version 13`. El controlador `ember` exige EmberZNet **7.4.x o más nuevo**, y algunos ZBDongle-E salen de fábrica con 6.10.3.
1. Detén Zigbee2MQTT con Ctrl+C. **Nada más puede estar usando el COM.**
2. En Chrome: https://dongle.sonoff.tech/sonoff-dongle-flasher/ → Connect → elige el COM del dongle → **ZBDongle-E** → firmware **Zigbee (Coordinator / NCP)**, la versión más reciente → Flash.
3. Desconecta y vuelve a conectar el dongle. Repite el paso 3.
- **Bien si:** arranca sin el error de EZSP.
- Si la web no detecta el dongle, la alternativa es el flasheador de darkxst (https://darkxst.github.io/silabs-firmware-builder/): ZBDongle-E, sin control de flujo por hardware.

### 5. Paquete del borde (5 min, sin hardware)
En `borde-zigbee\`:
```
npm install
npm test
```
- **Bien si:** `# pass 18` y `# fail 0`. Las pruebas incluyen una de punta a punta con un broker que exige usuario y clave.

### 6. Emparejar los cinco equipos (20 min) — uno a la vez, en este orden
Para cada equipo:
1. Terminal 1: `npm run monitor` (déjalo abierto toda la sesión).
2. Terminal 2: `npm run emparejar`, que abre la red 120 s.
3. Pon el equipo en modo emparejamiento.
4. Cuando salga «entrevista OK», el script sugiere el comando para renombrarlo; por ejemplo `npm run renombrar -- 0x00124b… A-E01`.

| Orden | Código | Equipo | Modo emparejamiento | Fuente |
|---|---|---|---|---|
| 1 | A-E07 | XIAO ESP32-C6 (router) | Cargar `firmware\xiao_c6_router` (ver el encabezado del `.ino`). Une sola al encender; el LED parpadea rápido mientras busca | ejemplo oficial de Espressif |
| 2 | A-E01 | Botón SNZB-01P | Quitar la tapa trasera, mantener reset 5 s | Zigbee2MQTT, `zigbee-00` §3 |
| 3 | T-E06 | Sensor de vibración Tuya | Mantener el botón de reset ≈ 5 s hasta que el LED parpadee | práctica común Tuya **[por confirmar con su manual]** |
| 4 | A-E05 | SNZB-03 | Mantener el reset (agujero) ≈ 5 s hasta que el LED parpadee | práctica Sonoff **[por confirmar con su manual]** |
| 5 | A-E06 | Sensor de puerta | Mantener el reset ≈ 5 s hasta que el LED parpadee | práctica común Tuya **[por confirmar con su manual]** |

- El router va primero: así los demás pueden unirse a través de él y se ve la malla.
- Al final, `npm run dispositivos` → **bien si:** «Todos los equipos del catálogo están en la red».

### 7. Ajustes del sensor de vibración (2 min)
- `npm run opcion -- T-E06 vibration_timeout=20`: la alerta se rearma a los 20 s y no a los 90 s por defecto (mejor ritmo para la demo).
- La **sensibilidad** se ajusta en la interfaz web (equipo T-E06 → pestaña «Exposes»). Ahí salen los valores permitidos para tu modelo exacto.
- Los equipos con pila solo reciben ajustes al despertar: golpea el sensor una vez después de cambiarlos.

### 8. Prueba de cada evento (10 min) — con el monitor abierto
| Haces | Debe salir |
|---|---|
| Pulsas una vez el SNZB-01P | `asistencia.solicitada` A-E01 |
| Doble pulsación | `asistencia.atendida` A-E01 |
| Pulsación larga | `asistencia.cancelada` A-E01 |
| Golpeas la vitrina (T-E06) | `alerta.manipulacion` T-E06 (una vez, aunque sigas golpeando, hasta que venza el timeout) |
| Pasas la mano frente al SNZB-03 | `zona.ocupada` A-E05; minutos después, `zona.libre` |
| Separas el imán del sensor de puerta | `puerta.abierta` A-E06; al juntarlo, `puerta.cerrada` |
| Desconectas la XIAO | `dispositivo.caido` A-E07 en ≈ 1–2 min; al conectarla, `dispositivo.en_linea` |
| Detienes Zigbee2MQTT | `dispositivo.caido` A-E04 (de inmediato, por el LWT) |

- Todo queda en `logs\monitor_<fecha>.jsonl`; dile a Claude «lee el log del monitor».
- **Malla:** en la interfaz web → «Mapa de red», la XIAO sale como router. Prueba: aleja un sensor del dongle y déjalo cerca de la XIAO; luego desconecta la XIAO y mira cómo el sensor vuelve a buscar ruta.

### 9. Simulador (plan B de la demo)
- `npm run simulador`: teclas 1/2/3 (botón), v (vibración), m (movimiento), p (puerta), r (router), b (batería), q (salir). Publica los mismos tópicos y formatos que Zigbee2MQTT.
- Si Zigbee2MQTT real está en línea, se niega a correr para no mezclar datos; `--forzar` lo obliga (solo en la demo, si un equipo falla).
- `npm run simulador -- --guion`: secuencia fija; sirve para ensayar el tablero sin tocar nada.

## Límites (para no prometer de más en la sustentación)
- **NFR6 (caída ≤ 30 s) no se cumple con Zigbee:**
  - Los equipos con pila duermen. Zigbee2MQTT los marca caídos tras 25 h de silencio, y menos no tiene sentido porque gastaría pila.
  - La XIAO, que tiene enchufe, se detecta en ≈ 1–2 min, que es el mínimo de Zigbee2MQTT.
  - El coordinador sí se detecta de inmediato, por el LWT de MQTT.
- **El SNZB-03 no cuenta personas:** tiene un tiempo muerto después de cada detección. Sirve para «zona ocupada / libre».
- **Tras reiniciar el borde,** la primera lectura de movimiento o puerta se emite como estado inicial. Es normal.
- **Firmware del router:** está escrito sobre el ejemplo oficial para el núcleo 3.x que tienes, pero **no se compiló aquí**. El primer «Verificar» en el Arduino IDE lo confirma.

## Si algo falla
| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `No hay broker en mqtt://localhost:1883` | Mosquitto detenido | `Get-Service mosquitto`; como admin, `Start-Service mosquitto` |
| `Mosquitto rechazó el usuario` | Clave cambiada o archivo viejo | Volver a correr `configurar_mosquitto.ps1` |
| `USB adapter discovery error` | COM mal puesto | Revisar `serial: port` en `C:\dev\zigbee2mqtt\data\configuration.yaml` |
| `does not match Host version 13` | Firmware viejo | Paso 4 |
| Entrevista fallida | Equipo lejos o a medio emparejar | Acercarlo al dongle, quitarle la pila 10 s, emparejar de nuevo |
| «no está en el catálogo» en el monitor | Equipo sin renombrar | `npm run renombrar -- <ieee> <código>` |
| Los ESP32 no llegan al broker | Red marcada como pública | Configuración de Windows → Red → la red del router como **Privada** |
