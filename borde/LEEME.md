# Borde del comercio asistido

Servicio que corre en el PC junto a Mosquitto y Zigbee2MQTT. Los dispositivos reportan hechos y el borde los interpreta: los traduce a eventos, mueve el juego (misiones y puntos) y escribe en Firestore pasando por la bandeja SQLite, así que aguanta cortes de internet.

```
ESP32 estante ─┐                    ┌─ traductor del estante (peso → unidades, umbral)
ESP32 caja NFC ┤                    ├─ traductor de la caja (UID → línea de venta / tarjeta de personal)
Gateway BLE ───┼─ MQTT (Mosquitto) ─┼─ baliza (RSSI → cerca / lejos)
LT-22222-L ────┤                    ├─ LoRa (entradas a la plaza, cadena de frío)
Zigbee2MQTT ───┘                    └─ traductor Zigbee (zigbee/borde-zigbee)
                                         │
                                motor del juego (reglas de Firestore)
                                         │
                       bandeja FIFO (borde/datos/borde.sqlite) → Firestore
```

## Contrato MQTT

| Tópico | Mensaje | Quién lo publica |
|---|---|---|
| `tienda/{t}/estante/{d}/peso` | `{"g": 650.4}` cada 500 ms | ESP32 del estante (T-E01) |
| `tienda/{t}/caja/{d}/nfc` | `{"uid": "04A21B…"}` al leer | ESP32 de la caja (T-E04) |
| `tienda/{t}/ble/{d}/baliza` | `{"id": "G-E01", "rssi": -61}` cada 1–2 s | Gateway BLE (A-E02) |
| `tienda/{t}/lora/{d}/lectura` | `{"temperatura_c": 4.2, "entradas": 17}` | Puente LoRa (M-E01) |
| `tienda/{t}/dispositivo/{d}/estado` | `en_linea` / `caido` (retenido + LWT) | Cada ESP32 |

El firmware de los ESP32, con el cableado y la calibración, está en `firmware/LEEME.md`.

Si se agrega `"sim": true`, el evento queda rotulado como simulado. Detalle en `src/contrato.ts`.

## Uso

Instala una vez las dependencias de los tres paquetes: el borde usa el código de `firebase/` y de `zigbee/borde-zigbee/`.

```powershell
cd C:\enfa_4_dev\comercio_asistido\firebase; npm ci
cd ..\zigbee\borde-zigbee; npm ci
cd ..\..\borde; npm ci
```

| Comando | Qué hace |
|---|---|
| `npm run iniciar -- --seco` | Sin Firebase: procesa todo e imprime lo que escribiría. Abre una venta de prueba del equipo azul en la caja. |
| `npm run iniciar` | En vivo: necesita `C:\dev\secretos\firebase.env`, `firebase-borde.json` y `mqtt.env`. |
| `npm run simulador` | Estante, caja NFC, baliza y LoRa con el teclado (plan B de la demo). Con `-- --auto` hace una acción al azar cada 20–40 s. |
| `npm test` | Pruebas sin red ni hardware: traductores, motor y de punta a punta con los dos simuladores. |
| `npm run check` | Verificación de tipos. |

Registro de cada ejecución: `borde/logs/borde_<fecha>.log` (ignorado por git), para que Claude lo lea.

## Etiquetas NFC

`nfc.json` asocia cada UID a un producto y lista las tarjetas de personal. Para dar de alta una etiqueta real, pásala por la caja con el borde corriendo; el registro muestra `nfc.desconocida uid=…`. Copia ese UID en `nfc.json` y reinicia el borde. Si el producto en Firestore tiene `nfcUid`, ese valor también sirve.

## Reglas que aplica el motor

- **Reposición:** el estante baja del umbral y se crea la misión. Se cumple cuando el peso vuelve a pasar el umbral (`estante.repuesto`).
- **Asistencia:** una pulsación del botón Zigbee la crea, la doble pulsación la cumple y la pulsación larga la cancela.
- **Alerta de la vitrina:** la vibración la crea. Se cumple al pasar una **tarjeta de personal** por la caja de la misma tienda, como prueba física de que alguien fue.
- **Venta:** cada producto leído por NFC con una venta abierta en esa caja se convierte en una línea de la venta y da 2 puntos al equipo que la abrió.
- **Turno sin quiebres:** al cerrar cada ventana sin ningún estante bajo el umbral, da puntos al equipo en turno; en modo demo, a todos los equipos.
- **Equipos caídos:** un estante o un gateway BLE que deja de publicar durante 30 s pasa a caído (NFR6). Los demás equipos usan el LWT.

Solo se cobran puntos por misiones **reclamadas** desde la app antes de cumplirse. Una misión que nadie reclamó se cumple sin puntos.
