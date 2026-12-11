# Firebase del comercio asistido — guía de principio a fin (v1, 2026-12-10)

Base de datos común de la app (Android en Expo Go y web) y del borde: **Firestore** (plan gratuito Spark), **Authentication** con correo y contraseña y, al final, **Hosting** para la app web. Por qué existe cada pieza y el presupuesto de cuota: `claude/comercio-10-firebase.md` (proyecto Claude).

**Reparto** (regla del proyecto): tú haces la consola, las cuentas y los comandos; Claude escribió todo lo que es archivo. **Las claves nunca se pegan en el chat ni van a Git**: viven en `C:\dev\secretos`.

**Tiempo total la primera vez: ≈ 55 min** (pasos 0–8). Los pasos 9–12 se hacen cuando existan la app y el borde.

## Qué hay aquí
```
firebase\
  LEEME.md                 esta guía
  firebase.json            qué despliega el CLI: reglas, índices y (después) la app web
  firestore.rules          reglas de seguridad (quién puede leer y escribir qué)
  firestore.indexes.json   índices compuestos de las consultas de la app y el tablero
  modelo\                  tipos y rutas de Firestore (los comparten el borde y la app)
  borde\escritor.ts        el borde escribe en Firestore: idempotente y atómico (Admin SDK)
  borde\bandeja.ts         bandeja de salida en SQLite: si se cae internet, nada se pierde (NFR4)
  semilla\datos.ts         tiendas, productos P1–P3, estante, equipos, cuentas y reglas de partida
  scripts\                 configurar, usuarios, sembrar, estado, probar_vivo, reiniciar_juego
  test\                    19 pruebas sin internet
  app-plantilla\           archivos para conectar la app Expo (paso 9)
  logs\                    salidas de los scripts (sin claves): Claude las lee desde aquí
```

## Orden de trabajo

### 0. Repositorio en `C:\dev` (10 min) — una sola vez
El código sale de OneDrive: `npm install` crea miles de archivos en `node_modules` y OneDrive se atasca sincronizándolos. Además, era el paso 2 pendiente del plan.

En PowerShell (no hace falta administrador):
```powershell
New-Item -ItemType Directory -Force C:\dev\comercio-asistido | Out-Null
robocopy "C:\Users\Johan Triana\OneDrive\Documentos\ENFA_4_MIRAMA\07_Comercio_Asistido\codigo" "C:\dev\comercio-asistido" /E /XD node_modules
cd C:\dev\comercio-asistido
git init -b main
git add .
git commit -m "Paquetes iniciales: zigbee y firebase"
```
- `robocopy` termina con código 1 cuando copió archivos: es normal.
- Si `git commit` pide tu nombre: `git config --global user.name "Johan Triana"` y `git config --global user.email "<tu correo de GitHub>"`, y repite el commit.
- En github.com → **New repository** → nombre `comercio-asistido`, **Private**, sin README. Luego:
  ```powershell
  git remote add origin https://github.com/<tu-usuario>/comercio-asistido.git
  git push -u origin main
  ```
- **Bien si:** `git status` dice «nothing to commit» y el repositorio aparece en GitHub sin carpetas `node_modules`.
- **Después dile a Claude «conecta el repositorio»**: así Claude escribe directo en `C:\dev\comercio-asistido` y lee los `logs\`.

Desde aquí, todo se corre en `C:\dev\comercio-asistido\firebase`.

### 1. Crear el proyecto de Firebase (5 min)
1. Entra a https://console.firebase.google.com con tu **cuenta personal de Gmail**. Con la cuenta de Unicauca, las políticas de la organización pueden prohibir crear proyectos o descargar la clave del paso 4.
2. **Crear un proyecto** → nombre `comercio-asistido`. Firebase le agrega un sufijo al id (por ejemplo `comercio-asistido-1a2b3`); está bien.
3. **Google Analytics: desactivado** (decisión del plan). La asistencia de IA es opcional: no la necesitamos.
4. Plan: se queda en **Spark (gratis)**. No agregues tarjeta. Todo lo de esta guía funciona en Spark.

### 2. Authentication: correo y contraseña (2 min)
Menú izquierdo → **Authentication** (está en «Compilación» o en «Seguridad», según la versión de la consola) → **Comenzar** → pestaña **Método de acceso** → **Correo electrónico/contraseña** → activa solo el primer interruptor (no el de «vínculo por correo») → **Guardar**.
- No aceptes la actualización a «Identity Platform»: no la necesitamos.

### 3. Firestore (3 min) — ojo: la ubicación no se puede cambiar después
Menú izquierdo → **Firestore Database** (en «Compilación» o en «Bases de datos y almacenamiento») → **Crear base de datos**:
1. Si pregunta la edición: **Standard**. Es la que tiene la cuota gratuita de 50.000 lecturas y 20.000 escrituras al día.
2. Id de la base de datos: deja **`(default)`**. La app y el borde usan esa.
3. Ubicación: **`us-east1` (Carolina del Sur)**. Es la más cercana a Colombia por la ruta habitual de internet (Miami). El paso 8 mide la latencia real. Si la consola no deja elegir, ya quedó fijada; sigue con la que haya.
4. Reglas iniciales: **modo de producción**. Cierra todo a la app; el paso 6 sube nuestras reglas.

### 4. App web y clave del borde (5 min)
**a) App web** (la usan la app Expo, Android y web, y la prueba del paso 8):
1. ⚙ (junto a «Descripción general») → **Configuración del proyecto** → **General** → «Tus apps» → icono **`</>`** (Web).
2. Apodo `comercio-web`. **No** marques Firebase Hosting (se configura en el paso 11). → **Registrar app**.
3. Deja abierta la página con el bloque `const firebaseConfig = { … };`. Lo vas a copiar en el paso 5.
- **No registres una app Android:** la app nativa de Firebase no funciona en Expo Go. La app web sirve para las dos.

**b) Clave de la cuenta de servicio** (solo para el PC del borde):
1. **Configuración del proyecto** → pestaña **Cuentas de servicio** → «SDK de Firebase Admin» → **Generar nueva clave privada** → **Generar clave**.
2. Se descarga un `.json` con un nombre como `comercio-asistido-…-firebase-adminsdk-….json` en **Descargas**. **No lo abras ni lo muevas:** el paso 5 lo pone en `C:\dev\secretos`.
- Esta clave salta todas las reglas: con ella el borde es la «autoridad de confianza» del juego. Si se filtra, se borra en esa misma pestaña (Google Cloud → Cuentas de servicio → Claves) y se genera otra.

### 5. Instalar y guardar los secretos (10 min)
En `C:\dev\comercio-asistido\firebase`:
```powershell
npm install
npm test
```
- **Bien si:** `# pass 19` y `# fail 0`.

```powershell
npm run configurar
```
1. Mueve el `.json` de Descargas a `C:\dev\secretos\firebase-borde.json`. Si la carpeta no existía, la crea solo para tu usuario, SYSTEM y Administradores, igual que el script de Mosquitto.
2. Pide el bloque web: vuelve a la página del paso 4a, copia desde `const firebaseConfig = {` hasta `};`, pégalo en la terminal y pulsa **Enter**.
3. Escribe `C:\dev\secretos\firebase.env` y `.firebaserc`, que fija el proyecto para el CLI.
- **Bien si:** «Resultado: 3 de 3 pasos».
- Si el `.json` quedó en otra carpeta: `npm run configurar -- --clave "C:\ruta\al\archivo.json"`.

### 6. CLI de Firebase: iniciar sesión y desplegar reglas e índices (5 min)
```powershell
npm run login
```
- Se abre el navegador: entra con la **misma cuenta de Gmail** del paso 1. Si pregunta por enviar estadísticas de uso o por Gemini, puedes responder `n`.
```powershell
npm run desplegar
```
- **Bien si:**
  - sale `rules file firestore.rules compiled successfully`;
  - sale `deployed indexes in firestore.indexes.json successfully`;
  - termina con `Deploy complete!`.
- Los índices tardan unos minutos en construirse: en la consola, Firestore → **Índices**, pasan de «Compilando» a «Habilitado». El paso 7 no los necesita.
- **Si las reglas no compilan,** el error trae número de línea. Pásale a Claude el texto (no contiene claves). Las reglas no se pudieron compilar en el espacio de Claude: su red bloquea el emulador de Firestore.

### 7. Cuentas y datos de partida (3 min)
```powershell
npm run usuarios
npm run sembrar
npm run estado
```
- **`usuarios`** crea 5 cuentas con correos `.test` inventados (sin datos personales reales):
  - `admin@comercio.test`: el tendero;
  - `azul@…`, `verde@…`, `naranja@…`: una cuenta por equipo (`…@equipos.comercio.test`);
  - `tablero@comercio.test`: solo lectura, para el proyector.
  - Las contraseñas las genera tu PC y quedan en `C:\dev\secretos\cuentas-firebase.txt`. No salen en pantalla, ni en `logs\`, ni en el chat.
  - **Bien si:** «Resultado: 5 de 5 cuentas».
- **`sembrar`** carga las 3 tiendas, los productos P1–P3 con stock inicial de 10, el estante EST-1, los 11 dispositivos, los 3 equipos con su marcador en 0, las 6 reglas del juego y el modo normal. Los dispositivos Zigbee salen de `..\zigbee\dispositivos.json`. Se puede repetir sin duplicar nada.
  - **Bien si:** «Resultado: 6 de 6 grupos».
- **`estado`** resume lo que hay. **Bien si:** `tiendas/barrio` tiene 3 productos, 1 estante, 3 en stock y 3 movimientos, y hay 3 marcadores en 0.

### 8. Prueba de punta a punta (2 min)
```powershell
npm run probar:vivo
```
Crea una cuenta de equipo temporal y prueba contra tu proyecto real. Al final borra todo lo que creó.
- **A. Reglas:** la app no puede escribir puntos, marcadores, eventos, stock ni misiones, ni reclamar para otro equipo, ni editar el libro de movimientos. Sí puede reclamar su misión, abrir y cerrar una venta y registrar una entrada.
- **B. Borde:** un evento repetido no se duplica; una misión reclamada paga 30 + 15 de bono una sola vez; una misión sin reclamar no paga.
- **C. Latencia:** 10 escrituras del borde y el tiempo hasta que la «app» las ve.
- **Bien si:**
  - «Resultado: 26 de 26 pruebas»;
  - latencia «Hasta el cliente» p95 ≤ 1,5 s (deja medio segundo para sensor → borde: NFR1 ≤ 2 s).
- Dile a Claude **«lee los logs de firebase»**.

> Con el paso 8 en verde, Firebase queda listo. Lo que sigue conecta las otras piezas a medida que existan.

### 9. Conectar la app Expo (cuando exista la app, 10 min)
En la carpeta de la app (`C:\dev\comercio-asistido\app`):
```powershell
npx expo install firebase @react-native-async-storage/async-storage
```
1. Copia `firebase\app-plantilla\src\servicios\` a `app\src\servicios\` y `firebase\modelo\` a `app\src\modelo\`.
2. Crea `app\.env.local` con las 6 líneas `EXPO_PUBLIC_FIREBASE_…` de `C:\dev\secretos\firebase.env`. Ya está en el `.gitignore` de una app nueva de Expo; compruébalo.
3. `npx expo start -c` (la `-c` limpia la caché para que lea las variables nuevas).
- `firebase.ts` es para web y `firebase.native.ts` para Android: Metro elige solo. La sesión queda guardada en el teléfono con AsyncStorage.
- `juego.ts` ya trae entrar, salir, sesión con rol y equipo, marcadores y misiones en vivo, reclamar misión y abrir venta.
- **Bien si:** entras con una cuenta de equipo y ves los 3 marcadores en 0.

### 10. Conectar el borde (lo hace Claude en el chat de Software)
El servicio de borde nunca escribe directo en Firestore: encola en la bandeja y la bandeja envía.
```ts
import { getFirestore } from "firebase-admin/firestore";
import { appAdmin } from "../firebase/scripts/comun.js";
import { EscritorFirestore, esTransitorio } from "../firebase/borde/escritor.js";
import { Bandeja, despachadorDe } from "../firebase/borde/bandeja.js";

const escritor = new EscritorFirestore(getFirestore(appAdmin()));
const bandeja = new Bandeja("C:\\dev\\comercio-asistido\\borde\\datos\\borde.sqlite");
bandeja.iniciar(despachadorDe(escritor), { esTransitorio, alInformar: (i) => console.log("bandeja", i) });

// Ejemplo con el traductor Zigbee:
for (const ev of resultado.eventos) bandeja.encolar({ op: "evento", datos: ev });
```

### 11. Publicar la app web (cuando exista, 5 min)
En `app\`: `npx expo export -p web` (genera `app\dist`). En `firebase\`: `npm run hosting`.
- **Bien si:** `Hosting URL: https://<proyecto>.web.app`. Esa dirección la abre el público en el celular durante la demo, sin instalar nada.

### 12. Ensayos y exposición
- **Antes de cada ensayo:** `npm run reiniciar-juego -- --si --demo` borra misiones y puntos, pone los marcadores en 0 y activa el modo demo (ventanas cortas). No toca productos, ventas ni cuentas. Sin `--si` solo muestra lo que borraría.
- **Cuota:** se reinicia a medianoche del Pacífico, es decir, a las **3:00 a. m. en Colombia**. Lo que gasten los ensayos del domingo no le quita cuota al lunes.
  - Para ver el gasto: consola → Firestore → pestaña **Uso**.
  - Meta (NFR2): ≤ 10.000 escrituras y ≤ 30.000 lecturas el día de la demo.
- **Cuentas para el público:** imprime en tarjetas la cuenta de cada equipo, desde `cuentas-firebase.txt`. Después de la exposición, cambia las contraseñas con `npm run usuarios -- --reiniciar todas`.

## Si algo falla
| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `No existe C:\dev\secretos\firebase.env` | Falta el paso 5 | `npm run configurar` |
| `No encontré el .json de la cuenta de servicio` | La clave quedó en otra carpeta | `npm run configurar -- --clave "<ruta>"` |
| `La clave es del proyecto «A», pero…` | Clave o app web de otro proyecto | Genera la clave en el proyecto correcto, o `npm run configurar -- --web-nueva` |
| `npm run desplegar` dice que no hay proyecto activo | Falta `.firebaserc` | Repite el paso 5 |
| `Failed to authenticate` al desplegar | No iniciaste sesión en el CLI | `npm run login` |
| `auth/operation-not-allowed` o `CONFIGURATION_NOT_FOUND` | Correo/contraseña sin activar | Paso 2 |
| `5 NOT_FOUND` o «database (default) does not exist» | Falta crear la base de datos | Paso 3 |
| Una prueba «SE PERMITIÓ y debía negarse» | Reglas viejas o sin desplegar | `npm run desplegar` y repite el paso 8 |
| `The query requires an index` en la app | El índice aún se está construyendo, o falta uno | Espera a «Habilitado»; si falta, el error trae un enlace que lo crea (avísale a Claude para agregarlo a `firestore.indexes.json`) |
| `8 RESOURCE_EXHAUSTED` | Se acabó la cuota del día | El borde encola y reintenta solo. El simulador sostiene la demo. La cuota vuelve a las 3:00 a. m. |
| Una cuenta no ve su rol nuevo | El token viejo sigue en caché | Cerrar sesión y volver a entrar |
| `npm` no corre en PowerShell («scripts disabled») | Política de ejecución | Usa `npm.cmd` en vez de `npm` |

## Límites (para no prometer de más en la sustentación)
- **Las reglas no se compilaron en el espacio de Claude:** la descarga del emulador está bloqueada allí. Las valida `npm run desplegar`, que compila en los servidores de Firebase, y las prueba el paso 8 contra el proyecto real.
- **El cliente del paso 8 corre en el mismo PC.** La latencia medida es borde → nube → cliente. La del teléfono por Wi-Fi se mide con la app (NFR1, 30 pruebas).
- **Spark no tiene Cloud Functions** (exige el plan Blaze). Por eso la lógica de confianza vive en el borde, como decía el diseño desde el principio.
