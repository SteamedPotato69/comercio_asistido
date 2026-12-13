# App del comercio asistido

App Expo (SDK 58, Expo Router) para Android en Expo Go y para web. El borde y Firestore deciden; la app muestra y pide.

| Cuenta | Pantallas |
|---|---|
| Equipo (azul, verde, naranja) | **Misiones** (reclamar, cuenta regresiva, marcador), **Caja** (abrir venta, líneas NFC en vivo, cobrar o anular; estante instrumentado), **Movilidad** (baliza BLE, zona y puerta del almacén, entradas y cadena de frío de la plaza) |
| Tablero | Pantalla grande para el proyector: marcador, misiones en curso, plano vivo de las tres tiendas y registro del borde |
| Administrador | Control: modo normal o demo, estado de todos los equipos y accesos a las demás pantallas |

## Modo demostración

Si `app/.env.local` no existe, la app entra en **modo demostración**: un mundo simulado en memoria (`src/datos/fuente-demo.ts`) con misiones que aparecen solas, equipos rivales que reclaman, ventas por NFC y eventos de movilidad. Se elige el rol con un botón, sin contraseña. Sirve para ensayar y como respaldo si falla internet; en el tablero todo queda rotulado como simulado.

Con `.env.local`, la pantalla de entrada pide correo y contraseña (las cuentas `.test` que crea `npm run usuarios` en `firebase/`) y también ofrece el modo demostración.

## Uso

```powershell
cd C:\enfa_4_dev\comercio_asistido\app
npm ci
npx expo start
```

- **Web:** tecla `w`, o abre http://localhost:8081. El tablero va en http://localhost:8081/tablero.
- **Android:** escanea el QR con Expo Go (el teléfono y el PC en la misma red).
- **Conectar Firebase:** copia `C:\dev\secretos\firebase.env` a `app\.env.local` con los nombres `EXPO_PUBLIC_FIREBASE_*` (paso 9 de `firebase/LEEME.md`) y reinicia con `npx expo start -c`.

Antes de dar algo por terminado: `npx expo lint` y `npx tsc --noEmit`.

## Estructura

| Ruta | Qué es |
|---|---|
| `src/app/` | Pantallas (Expo Router): `entrar`, `(personal)/misiones`, `(personal)/caja`, `(personal)/movilidad`, `tablero`, `control` |
| `src/datos/` | Contrato de datos (`tipos.ts`), fuente Firebase, fuente demo, sesión y textos |
| `src/modelo/` | Copia de `firebase/modelo/` (Metro no importa fuera de `app/`). Si cambia el original, se vuelve a copiar |
| `src/ui/kit.tsx` | Piezas visuales comunes |

La caja usa la caja `T-E04` de la tienda de barrio. Al cobrar, la app cierra la venta y escribe un movimiento `VENTA` por producto en un solo lote. El borde recalcula el stock a partir de los movimientos.
