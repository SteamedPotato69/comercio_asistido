/*
  estante_calibracion.ino  —  Calibración de celda de carga con ESP32 + HX711
  Librería: Adafruit_HX711 (Administrar bibliotecas > "Adafruit HX711")

  Monitor Serie: 115200 baudios y fin de línea "Nueva línea".

  Comandos:
    t        tara (sin peso sobre la celda)
    c 90     calibrar con una masa conocida de 90 g (pon la masa primero)
    g        guardar el factor en la memoria del ESP32 (sobrevive al reinicio)
    r        activar/desactivar la vista de lecturas crudas
    ?        ayuda

  Diagnóstico: cuenta cuántas lecturas cayeron en el tope de escala (±8 388 608)
  o en 0 exacto. En una celda bien conectada esos contadores quedan en 0.
*/

#include <Adafruit_HX711.h>
#include <Preferences.h>

// ---------- Pines (los de tu montaje) ----------
const uint8_t DATA_PIN  = 36;   // DT/DOUT del HX711 (GPIO36 es solo entrada: sirve)
const uint8_t CLOCK_PIN = 33;   // SCK/PD_SCK del HX711

// ---------- Muestras ----------
const uint8_t N_TARA    = 21;   // mediana de 21 lecturas (~2 s a 10 SPS)
const uint8_t N_LECTURA = 9;
const uint8_t N_CAL     = 31;
const int32_t TOPE      = 8388607;   // 2^23 - 1: el HX711 satura aquí

Adafruit_HX711 hx711(DATA_PIN, CLOCK_PIN);
Preferences prefs;

int32_t offsetCuentas = 0;     // lectura sin peso
float   cuentasPorGramo = 0;   // factor de calibración (0 = sin calibrar)
bool    verCrudo = false;

uint16_t lecturasEnTope = 0, lecturasEnCero = 0, lecturasTotales = 0;

// Una lectura del canal A con ganancia 128, contando las anomalías
int32_t leerUna() {
  int32_t v = hx711.readChannelBlocking(CHAN_A_GAIN_128);
  lecturasTotales++;
  if (v >= TOPE || v <= -TOPE) lecturasEnTope++;
  if (v == 0) lecturasEnCero++;
  return v;
}

// Mediana de n lecturas: descarta picos sueltos mejor que el promedio
int32_t leerMediana(uint8_t n) {
  int32_t buf[31];
  if (n > 31) n = 31;
  for (uint8_t i = 0; i < n; i++) {
    int32_t v = leerUna();
    int8_t j = i - 1;
    while (j >= 0 && buf[j] > v) { buf[j + 1] = buf[j]; j--; }
    buf[j + 1] = v;
  }
  return buf[n / 2];
}

void hacerTara() {
  Serial.println(F("Tara: no toques la celda..."));
  offsetCuentas = leerMediana(N_TARA);
  Serial.printf("Offset = %ld cuentas\n", (long)offsetCuentas);
}

void calibrar(float masaG) {
  if (masaG <= 0) {
    Serial.println(F("Escribe la masa en gramos, por ejemplo: c 90"));
    return;
  }
  Serial.printf("Calibrando con %.2f g: deja la masa quieta...\n", masaG);
  int32_t neto = leerMediana(N_CAL) - offsetCuentas;
  if (labs(neto) < 500) {
    Serial.println(F("La lectura casi no cambio con la masa: revisa cableado o montaje de la celda."));
    return;
  }
  cuentasPorGramo = (float)neto / masaG;
  Serial.printf("Factor = %.4f cuentas/g  (neto %ld cuentas)\n", cuentasPorGramo, (long)neto);
  Serial.println(F("Prueba con otra masa conocida. Si esta bien, escribe g para guardar."));
}

void ayuda() {
  Serial.println(F("Comandos: t = tara | c <gramos> = calibrar | g = guardar | r = crudo on/off | ? = ayuda"));
}

void procesarComando() {
  if (!Serial.available()) return;
  String linea = Serial.readStringUntil('\n');
  linea.trim();
  if (linea.length() == 0) return;

  char cmd = tolower(linea.charAt(0));
  switch (cmd) {
    case 't': hacerTara(); break;
    case 'c': calibrar(linea.substring(1).toFloat()); break;
    case 'g':
      prefs.putFloat("factor", cuentasPorGramo);
      Serial.printf("Guardado: factor = %.4f cuentas/g\n", cuentasPorGramo);
      break;
    case 'r': verCrudo = !verCrudo; Serial.printf("Vista cruda: %s\n", verCrudo ? "ON" : "OFF"); break;
    default: ayuda();
  }
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(50);
  delay(500);

  Serial.println(F("\n=== Calibracion HX711 (canal A, ganancia 128) ==="));
  hx711.begin();
  hx711.tareA(0);   // la tara la maneja este sketch; la libreria no debe restar nada

  // Tras el arranque el HX711 necesita asentarse: se descartan las primeras lecturas
  for (uint8_t i = 0; i < 5; i++) (void)leerUna();
  lecturasEnTope = lecturasEnCero = lecturasTotales = 0;

  prefs.begin("balanza", false);
  cuentasPorGramo = prefs.getFloat("factor", 0.0f);
  if (cuentasPorGramo != 0.0f) {
    Serial.printf("Factor guardado: %.4f cuentas/g\n", cuentasPorGramo);
  } else {
    Serial.println(F("Sin calibrar todavia."));
  }

  hacerTara();
  ayuda();
}

void loop() {
  procesarComando();

  int32_t crudo = leerMediana(N_LECTURA);
  int32_t neto  = crudo - offsetCuentas;

  if (verCrudo) Serial.printf("crudo %ld | ", (long)crudo);
  Serial.printf("neto %ld", (long)neto);
  if (cuentasPorGramo != 0.0f) {
    Serial.printf(" | %.1f g", neto / cuentasPorGramo);
  }

  // Diagnóstico de la ventana de lecturas desde el último reporte
  if (lecturasEnTope || lecturasEnCero) {
    Serial.printf("  [!] %u de %u en tope, %u en 0 exacto: revisa A+/A- y E+/E-",
                  lecturasEnTope, lecturasTotales, lecturasEnCero);
  }
  Serial.println();
  lecturasEnTope = lecturasEnCero = lecturasTotales = 0;
}
