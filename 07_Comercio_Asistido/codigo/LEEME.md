# comercio-asistido — código del proyecto final (ENFA 4 MIRAMÁ)

Maqueta de comercio asistido por tecnología: tres escenarios (tienda de barrio, almacén pequeño y plaza de mercado), un borde en el PC y Firestore en la nube, con monitoreo gamificado.
Contexto y decisiones: proyecto Claude «ENFA 4 MIRAMÁ», `claude/comercio-00-contexto-vivo.md`.

| Carpeta | Qué es | Guía |
|---|---|---|
| `zigbee\` | Mosquitto, Zigbee2MQTT, traductor Zigbee → eventos, monitor, simulador, firmware del router XIAO | `zigbee\LEEME.md` |
| `firebase\` | Reglas e índices de Firestore, cuentas, siembra, escritor del borde con bandeja de salida, prueba en vivo, plantilla para la app | `firebase\LEEME.md` |
| `app\` | App Expo (Android en Expo Go + web) | por crear |
| `borde\` | Servicio de borde (MQTT → eventos → juego → Firestore) | por crear |

**Secretos:** nunca en este repositorio. Viven en `C:\dev\secretos` (MQTT, Firebase, cuentas).
