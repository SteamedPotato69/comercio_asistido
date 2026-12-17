# comercio_asistido

Proyecto final del énfasis IV: *Análisis de tecnologías emergentes en el diseño de redes inalámbricas*.

Maqueta de comercio asistido por tecnología: tres escenarios (tienda de barrio, almacén pequeño y plaza de mercado) con nodos Wi-Fi, BLE, Zigbee y LoRaWAN, un **borde** en el PC (Mosquitto, Zigbee2MQTT y servicio de borde) y **Firestore** en la nube, con monitoreo gamificado en una app Expo. Exposición: **2026-12-14**.

## Estructura

| Carpeta | Qué es | Guía |
|---|---|---|
| `firebase/` | Reglas e índices de Firestore, cuentas, siembra, escritor del borde con bandeja de salida, prueba en vivo, plantilla para la app | `firebase/LEEME.md` |
| `zigbee/` | Mosquitto, Zigbee2MQTT, `borde-zigbee` (traductor Zigbee → eventos, monitor, simulador), firmware del router XIAO ESP32-C6 | `zigbee/LEEME.md` |
| `app/` | App Expo (Android en Expo Go + web): misiones y marcador, caja NFC, movilidad, tablero y control. Tiene modo demostración sin Firebase | `app/LEEME.md`; conexión: paso 9 de `firebase/LEEME.md` |
| `borde/` | Servicio de borde (MQTT → eventos → juego → Firestore), simulador de estante, caja NFC, baliza y LoRa, y firmware de los ESP32 | `borde/LEEME.md`, `borde/firmware/LEEME.md` |
| `docs/` | Diseño, contexto vivo y documentos por tema (`comercio-NN-*.md`) | empezar por `docs/comercio-00-contexto-vivo.md` |
| `fabricacion/` | Maqueta: calibración, láminas de corte láser, impresión 3D, generadores en Python y fotos de los equipos | `fabricacion/*/LEEME_*.md` |

## Qué se mostró el 14 de diciembre

| Parte | Cómo |
|---|---|
| Estante con peso (Wi-Fi) | Hardware real: crea y cumple misiones de reposición |
| Movimiento y puerta (Zigbee) | Hardware real, hasta Firestore |
| Caja NFC (Wi-Fi) | Hardware real: el borde recibe los UID. Falta comprobar una venta con etiquetas reales |
| Botón, vibración, baliza BLE y LoRa | Solo con simulador o sin mostrar |

Detalle y pendientes: §7 de `docs/comercio-11-app-plan.md`.

## Seguridad

**Este repositorio es público.** Los secretos nunca van aquí: viven en `C:\dev\secretos` (MQTT, Firebase, cuentas) y, para los ESP32, en `credenciales.h` (ignorado por git). Antes de subir fotos o capturas, revisa que no muestren claves, series ni nombres.
