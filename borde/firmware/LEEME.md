# Firmware de los ESP32 (estante y caja NFC)

Placa: **ESP32 Dev Module** (paquete `esp32` de Espressif). Monitor Serie a 115200, fin de línea «Nueva línea».

| Carpeta | Equipo | Librerías | Qué publica |
|---|---|---|---|
| `estante_calibracion/` | T-E01 | Adafruit HX711 | Nada: guarda el factor de calibración en la memoria del ESP32 |
| `estante_nodo/` | T-E01 | Adafruit HX711, PubSubClient | `tienda/barrio/estante/T-E01/peso` `{"g": 261.4}` cada ~0,5 s |
| `caja_nfc/` | T-E04 | MFRC522, PubSubClient | `tienda/barrio/caja/T-E04/nfc` `{"uid": "36F0C705", …}` al leer |

Los dos nodos publican además `tienda/barrio/dispositivo/<código>/estado` (`en_linea` / `caido`). El contrato completo está en `borde/LEEME.md`.

## Credenciales
En `estante_nodo/` y en `caja_nfc/`, copia `credenciales.ejemplo.h` como **`credenciales.h`** y llena los datos. Git ignora `credenciales.h`: **no escribas claves en los `.ino` ni en la plantilla.**

- La red debe ser de **2,4 GHz**.
- `MQTT_HOST` es la IP del PC del borde (`ipconfig`). La asigna el router y puede cambiar.
- El PC debe aceptar conexiones entrantes al puerto 1883 (regla de firewall).

## Cableado
| HX711 | ESP32 | | RC522 | ESP32 |
|---|---|---|---|---|
| VCC | 3V3 (no 5 V) | | 3.3V | 3V3 (no 5 V) |
| GND | GND | | GND | GND |
| DT | **GPIO 36** | | SDA | GPIO 5 |
| SCK | **GPIO 33** | | SCK · MOSI · MISO | GPIO 18 · 23 · 19 |
| | | | RST | GPIO 22 |

Celda → HX711: rojo E+, negro E−, verde A+, blanco A−. Los pines 16 y 4 de la guía anterior no son los del montaje final.

## Estante: calibrar y subir
1. Sube `estante_calibracion` y, con la bandeja vacía, escribe `t`.
2. Pon una masa conocida y escribe `c <gramos>`; comprueba con otra masa y guarda con `g`.
3. Sube `estante_nodo` **con la bandeja vacía**: tara al arrancar. `t` vuelve a tarar.

El ESP32 solo reporta gramos. El borde decide la estabilidad y las unidades con el peso unitario y la tara de Firestore.

## Caja: dar de alta etiquetas
El registro interno de la caja (`r`, `l`, `b`) solo sirve para leerla en local. Para el borde manda `borde/nfc.json`: agrega ahí el UID y **reinicia el borde**.
