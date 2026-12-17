/*
  estante_nodo.ino  —  Nodo del estante con peso (T-E01), tienda de barrio
  ESP32 DevKit + HX711 + celda de 3 kg  →  Wi-Fi  →  Mosquitto del PC (borde)

  Usa el factor que guardó estante_calibracion.ino (memoria "balanza", clave "factor").
  Contrato del borde (borde/LEEME.md, 14 dic 2026):
  Publica en  tienda/barrio/estante/T-E01/peso   {"g":261.4}  cada ~0,5 s
    - el BORDE decide estabilidad y unidades con el peso unitario y la tara de Firestore
      (colección estantes); el ESP32 solo reporta el hecho: los gramos.
  Estado:     tienda/barrio/dispositivo/T-E01/estado  "en_linea" (retenido) / "caido" (LWT)

  Librerías: Adafruit HX711, PubSubClient (Nick O'Leary).
  Monitor Serie 115200 "Nueva línea":  t = tara   |   p = ver estado
*/
#include <WiFi.h>
#include <PubSubClient.h>
#include <Preferences.h>
#include <Adafruit_HX711.h>

// ===================== CONFIGURA ESTO =====================
#include "credenciales.h"   // Wi-Fi y MQTT: copia credenciales.ejemplo.h (git ignora credenciales.h)

const float    PESO_UNITARIO_G = 130.0;            // producto del estante (P2). Pésalo y ajusta.
// ==========================================================

const char* TIENDA_ID      = "barrio";
const char* DISPOSITIVO_ID = "T-E01";
const uint8_t DATA_PIN  = 36;   // DT del HX711
const uint8_t CLOCK_PIN = 33;   // SCK del HX711

Adafruit_HX711 hx711(DATA_PIN, CLOCK_PIN);
Preferences prefs;
WiFiClient wifiCliente;
PubSubClient mqtt(wifiCliente);

String temaPeso, temaEstado;
int32_t offsetCuentas = 0;
float cuentasPorGramo = 0;

float historial[4] = {0, 0, 0, 0};
uint8_t iHist = 0;
int unidadesPublicadas = -1;
unsigned long ultimoLatido = 0, ultimoIntentoMqtt = 0;

int32_t leerMediana(uint8_t n) {
  int32_t buf[15];
  if (n > 15) n = 15;
  for (uint8_t i = 0; i < n; i++) {
    int32_t v = hx711.readChannelBlocking(CHAN_A_GAIN_128);
    int8_t j = i - 1;
    while (j >= 0 && buf[j] > v) { buf[j + 1] = buf[j]; j--; }
    buf[j + 1] = v;
  }
  return buf[n / 2];
}

void tarar() {
  Serial.println(F("Tara (no toques el estante)..."));
  offsetCuentas = leerMediana(15);
  Serial.printf("Offset = %ld\n", (long)offsetCuentas);
}

void conectarWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_CLAVE);
  Serial.print(F("Wi-Fi"));
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 15000) { delay(300); Serial.print('.'); }
  if (WiFi.status() == WL_CONNECTED) { Serial.print(F(" OK, IP ")); Serial.println(WiFi.localIP()); }
  else Serial.println(F(" sin conexion (reintenta solo)"));
}

void mantenerMqtt() {
  if (WiFi.status() != WL_CONNECTED) return;
  if (mqtt.connected()) { mqtt.loop(); return; }
  if (millis() - ultimoIntentoMqtt < 5000) return;
  ultimoIntentoMqtt = millis();
  String id = String("estante-") + DISPOSITIVO_ID;
  if (mqtt.connect(id.c_str(), MQTT_USUARIO, MQTT_CLAVE, temaEstado.c_str(), 1, true, "caido")) {
    mqtt.publish(temaEstado.c_str(), "en_linea", true);
    Serial.println(F("MQTT conectado"));
    unidadesPublicadas = -1;               // republica el estado actual tras reconectar
  } else {
    Serial.printf("MQTT fallo (estado %d): revisa IP, usuario, clave y el firewall del PC\n", mqtt.state());
  }
}

bool publicar(float gramos) {
  char json[32];
  snprintf(json, sizeof(json), "{\"g\":%.1f}", gramos);
  return mqtt.connected() && mqtt.publish(temaPeso.c_str(), json);
}

void setup() {
  Serial.begin(115200);
  Serial.setTimeout(50);
  delay(300);
  Serial.println(F("\n=== Nodo del estante T-E01 ==="));

  hx711.begin();
  hx711.tareA(0);                                   // el offset lo maneja este sketch
  for (uint8_t i = 0; i < 5; i++) (void)hx711.readChannelBlocking(CHAN_A_GAIN_128);

  prefs.begin("balanza", true);
  cuentasPorGramo = prefs.getFloat("factor", 0.0f);
  prefs.end();
  if (cuentasPorGramo == 0.0f) Serial.println(F("SIN FACTOR: carga antes estante_calibracion.ino y guarda con g"));
  else Serial.printf("Factor: %.3f cuentas/g\n", cuentasPorGramo);
  tarar();

  temaPeso   = String("tienda/") + TIENDA_ID + "/estante/" + DISPOSITIVO_ID + "/peso";
  temaEstado = String("tienda/") + TIENDA_ID + "/dispositivo/" + DISPOSITIVO_ID + "/estado";
  mqtt.setServer(MQTT_HOST, MQTT_PUERTO);
  mqtt.setBufferSize(512);
  conectarWifi();
}

void loop() {
  mantenerMqtt();

  if (Serial.available()) {
    String c = Serial.readStringUntil('\n'); c.trim();
    if (c == "t") { tarar(); unidadesPublicadas = -1; }
    else if (c == "p") Serial.printf("WiFi %d  MQTT %d  unidades %d\n", WiFi.status() == WL_CONNECTED, mqtt.connected(), unidadesPublicadas);
  }
  if (cuentasPorGramo == 0.0f) { delay(1000); return; }

  float gramos = (leerMediana(5) - offsetCuentas) / cuentasPorGramo;   // ~0,5 s a 10 SPS
  historial[iHist] = gramos; iHist = (iHist + 1) % 4;

  // Estable: las últimas 4 lecturas (~2 s) dentro de ±3 g
  float mn = historial[0], mx = historial[0];
  for (uint8_t i = 1; i < 4; i++) { mn = min(mn, historial[i]); mx = max(mx, historial[i]); }
  bool estable = (mx - mn) <= 6.0;

  int unidades = (int)lroundf(gramos / PESO_UNITARIO_G);
  if (unidades < 0) unidades = 0;

  // Cada lectura (~0,5 s) va al borde: su traductor necesita la serie para ver la estabilidad.
  bool ok = publicar(gramos);
  // En el Monitor Serie solo se avisa cuando cambian las unidades estimadas (guía local),
  // y un latido cada 15 s para saber que sigue vivo.
  if (estable && unidades != unidadesPublicadas) {
    Serial.printf("%s  %.1f g  ~%d und\n", ok ? "PUBLICADO" : "(sin MQTT)", gramos, unidades);
    unidadesPublicadas = unidades;
    ultimoLatido = millis();
  } else if (millis() - ultimoLatido > 15000) {
    Serial.printf("%s  %.1f g (latido)\n", ok ? "PUBLICADO" : "(sin MQTT)", gramos);
    ultimoLatido = millis();
  }
}
