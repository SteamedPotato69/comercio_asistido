# CLAUDE.md — comercio_asistido

Proyecto final del énfasis IV (redes inalámbricas): maqueta de comercio asistido con tres escenarios (tienda de barrio 1:20, almacén pequeño 1:50, plaza de mercado 1:100), un borde en el PC y Firestore. **Exposición: 2026-12-14.** Todo el proyecto (código, comentarios, docs, commits) va en **español**.

## Leer primero
- `docs/comercio-00-contexto-vivo.md`: fuente de verdad de decisiones, plan, catálogo de piezas y pendientes. Si una decisión nueva del usuario cambia algo, se actualiza ahí.
- `docs/comercio-11-app-plan.md`: épicas e historias de la app (APP-0 a APP-6) y orden de trabajo hasta el 14 dic.
- `docs/2026-11-24-comercio-asistido-design.md`: diseño (requisitos NFR, modelo §6.2, catálogo de eventos §6.3).
- Los docs citan `claude/comercio-0X-*.md` (copia en el proyecto de Claude). Las de 01, 02 y 06–11 están en `docs/`; **03, 04 y 05 no están en el repo**.

## Estructura
- `firebase/`: reglas, índices, `modelo/` (tipos y rutas compartidos por borde y app), `borde/` (escritor + bandeja SQLite), `scripts/`, `semilla/`, `app-plantilla/`. Guía: `firebase/LEEME.md`.
- `zigbee/`: `borde-zigbee/` (traductor puro, monitor, simulador, herramientas), config de Mosquitto y Zigbee2MQTT, firmware `.ino` de la XIAO. Guía: `zigbee/LEEME.md`.
- `app/`: Expo SDK 58 + Expo Router. Rutas en `src/app/` (entrar, `(personal)/` misiones·caja·movilidad, tablero, control); datos en `src/datos/` con dos fuentes (`fuente-firebase.ts` y `fuente-demo.ts`, modo demostración sin Firebase); `src/modelo/` es copia de `firebase/modelo/`. Sigue `app/AGENTS.md`: `npx expo install`, nada de editar `ios/`/`android/`.
- `borde/`: servicio de borde (traductores de estante, caja NFC, baliza BLE y LoRa; motor del juego E7; servicio MQTT → bandeja → Firestore; simulador) y `firmware/` de los ESP32 (estante y caja NFC). Importa por ruta relativa `firebase/borde`, `firebase/modelo` y `zigbee/borde-zigbee/src`. Guía: `borde/LEEME.md`.
- `fabricacion/`: `calibracion/` (CAL-0/1/2/3D), `laser/` y `3d/` (cada uno con `gen/` en Python y `out/` generado), `generadores/` (base común), `_referencia/` (plantilla `.xcs`), `fotos/`. Versiones viejas en `_anterior/`.

## Comandos
Paquetes Node (Node ≥ 22.13; `node:sqlite` sin dependencias nativas). En `firebase/`, `zigbee/borde-zigbee/` y `borde/` (este necesita los otros dos instalados):
```
npm ci
npm run check   # tsc --noEmit
npm test        # node --test, sin internet ni hardware
```
`firebase/`: `npm run sembrar | usuarios | estado | probar:vivo | desplegar` necesitan los secretos y la red; los corre el usuario.
`zigbee/borde-zigbee/`: `npm run simulador` (plan B de la demo sin hardware), `npm run monitor`.
`borde/`: `npm run iniciar` (en vivo) o `npm run iniciar -- --seco` (sin Firebase), `npm run simulador` (estante, caja NFC, baliza, LoRa).
`app/`: `npx expo start`, `npx expo lint`, `npx tsc --noEmit`. Al cambiar `firebase/modelo/`, copiarlo a `app/src/modelo/`.
Fabricación: `python generar.py` dentro de `fabricacion/laser/gen/` (shapely, rectpack, svgelements, matplotlib) o `fabricacion/3d/gen/` (build123d 0.14). Regeneran `out/` y su `registro_vN.json`.

## Reglas del proyecto
- **El repo es público.** Nada de claves, series de equipos ni datos personales en archivos, fotos, commits o PR. Las credenciales de los ESP32 van en `credenciales.h` (ignorado por git).
- **Secretos nunca en el repo ni en el chat.** Viven en `C:\dev\secretos`; runtime de Zigbee2MQTT y Mosquitto en `C:\dev\zigbee2mqtt` y `C:\dev\mosquitto`.
- **Reparto:** el usuario pone manos, cuentas, máquinas y aprueba diseños; Claude hace todo lo que es archivo. Las salidas de comandos del usuario llegan a `firebase/logs/` y `zigbee/logs/` (ignorados por git) para que Claude las lea.
- **Arquitectura:** los dispositivos reportan hechos, el borde interpreta. Solo el borde (Admin SDK) escribe eventos, stock, misiones, puntos y marcadores; `firestore.rules` niega esas escrituras a los clientes. Cada escritura del borde usa id determinista + `create()` (idempotente) y pasa por la bandeja FIFO.
- **Unidades en mm** (g, min y alturas reales en m son la excepción). MDF real 3,06 mm. Kerf: se dibuja sobre la línea central, sin compensar (convención de CAL-2).
- **Códigos de pieza** `<zona>-<material><n>` (p. ej. `T-L17-3`) del catálogo §4d del contexto vivo: no se renumeran.
- **Etiquetas de origen** en los docs: `[usuario]`, `[Claude]`, `[curso]`, `[kit]`, `[industria]`. Una decisión del usuario prevalece sobre una suposición de Claude. No comprar hardware ni aprobar diseños sin confirmación.
- Al cambiar un generador, subir la versión de la salida (`_v0` → `_v1`) y mover la anterior a `_anterior/` en vez de sobrescribir lo que ya se cortó o imprimió.
- Los `.zip` de `_paquetes/` no se versionan: se regeneran desde `out/`.
