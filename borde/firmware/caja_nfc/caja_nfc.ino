/*
  caja_nfc.ino  —  Caja NFC de la tienda de barrio (equipo T-E04)
  ESP32 DevKit + RC522 (MFRC522) + etiquetas NTAG215 / MIFARE

  Qué hace:
   - LECTURA: identifica cada etiqueta y dice a qué producto (SKU) corresponde.
   - REGISTRO: asocia etiquetas con productos (P1, P2, P3 u otro código) y lo
     guarda en la memoria del ESP32 (sobrevive a reinicios y apagones).
   - Opcional (USAR_MQTT = 1): publica cada lectura al Mosquitto del borde como
     evento nfc.leida o nfc.desconocida (catálogo de eventos del proyecto).

  Librerías:
   - "MFRC522" (GithubCommunity / miguelbalboa)          [siempre]
   - "PubSubClient" (Nick O'Leary)                        [solo con USAR_MQTT = 1]

  Placa: ESP32 Dev Module. Monitor Serie: 115200 baudios, fin de línea "Nueva línea".

  Cableado (VSPI, validado el 2026-12-10, ver comercio-05):
   RC522 SDA→GPIO5 · SCK→GPIO18 · MOSI→GPIO23 · MISO→GPIO19 · RST→GPIO22
   3.3V→3V3 (nunca 5 V) · GND→GND · IRQ sin conectar. Cables cortos (≤ 10 cm).

  Comandos (escríbelos en el Monitor Serie):
   r P2 Cafe en frasco   registrar UNA etiqueta como P2 (acércala en los próximos 15 s)
   m P2 Cafe en frasco   registro continuo: cada etiqueta que acerques queda como P2
   s                     salir del modo de registro / borrado
   b                     borrar la próxima etiqueta que acerques
   b 04A1B2C3D4E5F6      borrar por UID
   l                     listar las etiquetas registradas
   x BORRAR              borrar TODO el registro (pide la palabra BORRAR)
   ?                     ayuda
*/

#include <SPI.h>
#include <MFRC522.h>
#include <Preferences.h>

// ======================= Configuración =======================
#define USAR_MQTT 1          // 1 = publicar al borde por Wi-Fi/MQTT (0 = solo local)

const uint8_t SS_PIN  = 5;
const uint8_t RST_PIN = 22;
const uint8_t LED_PIN = 2;   // LED integrado del DevKit

const char* TIENDA_ID      = "barrio";
const char* DISPOSITIVO_ID = "T-E04";

#if USAR_MQTT
  #include <WiFi.h>
  #include <PubSubClient.h>
#include "credenciales.h"   // Wi-Fi y MQTT: copia credenciales.ejemplo.h (git ignora credenciales.h)
#endif

const uint8_t       MAX_ITEMS         = 60;      // cabe de sobra en la memoria NVS
const unsigned long ANTIRREBOTE_MS    = 1500;    // ignora la misma etiqueta durante 1,5 s
const unsigned long VENTANA_REGISTRO  = 15000;   // tiempo para acercar la etiqueta con "r"
// =============================================================

MFRC522 rfid(SS_PIN, RST_PIN);
Preferences prefs;

struct Item {
  String uid;     // hexadecimal sin espacios, p. ej. 04A1B2C3D4E5F6 (NTAG = 7 bytes)
  String sku;     // P1, P2, P3…
  String nombre;
};
Item items[MAX_ITEMS];
uint8_t nItems = 0;

enum Modo { LECTURA, REGISTRO_UNO, REGISTRO_CONTINUO, BORRAR_UNO };
Modo modo = LECTURA;
String skuPendiente, nombrePendiente;
unsigned long limiteModo = 0;

String ultimoUid;
unsigned long ultimoMs = 0;

#if USAR_MQTT
WiFiClient wifiCliente;
PubSubClient mqtt(wifiCliente);
String temaNfc, temaEstado;
unsigned long ultimoIntentoMqtt = 0;
#endif

// ----------------------------------------------------------------
//  Utilidades
// ----------------------------------------------------------------
String uidATexto(const MFRC522::Uid& uid) {
  String s;
  for (byte i = 0; i < uid.size; i++) {
    if (uid.uidByte[i] < 0x10) s += "0";
    s += String(uid.uidByte[i], HEX);
  }
  s.toUpperCase();
  return s;
}

String limpiar(String t) {       // quita los separadores del archivo y las comillas del JSON
  t.replace("|", "/");
  t.replace("\n", " ");
  t.replace("\"", "'");
  t.trim();
  return t;
}

void parpadeo(uint8_t veces, uint16_t encendido, uint16_t apagado) {
  for (uint8_t i = 0; i < veces; i++) {
    digitalWrite(LED_PIN, HIGH); delay(encendido);
    digitalWrite(LED_PIN, LOW);  if (i + 1 < veces) delay(apagado);
  }
}

// ----------------------------------------------------------------
//  Registro persistente (NVS). Formato: "UID|SKU|Nombre\n" por línea
// ----------------------------------------------------------------
void guardarRegistro() {
  String s;
  for (uint8_t i = 0; i < nItems; i++) {
    s += items[i].uid + "|" + items[i].sku + "|" + items[i].nombre + "\n";
  }
  prefs.putString("items", s);
}

void cargarRegistro() {
  String s = prefs.getString("items", "");
  nItems = 0;
  int inicio = 0;
  while (inicio < (int)s.length() && nItems < MAX_ITEMS) {
    int fin = s.indexOf('\n', inicio);
    if (fin < 0) fin = s.length();
    String linea = s.substring(inicio, fin);
    int a = linea.indexOf('|');
    int b = linea.indexOf('|', a + 1);
    if (a > 0 && b > a) {
      items[nItems].uid    = linea.substring(0, a);
      items[nItems].sku    = linea.substring(a + 1, b);
      items[nItems].nombre = linea.substring(b + 1);
      nItems++;
    }
    inicio = fin + 1;
  }
}

int buscar(const String& uid) {
  for (uint8_t i = 0; i < nItems; i++) if (items[i].uid == uid) return i;
  return -1;
}

void registrar(const String& uid, const String& sku, const String& nombre) {
  int i = buscar(uid);
  if (i >= 0) {
    Serial.printf("La etiqueta %s ya era %s (%s): se actualiza.\n",
                  uid.c_str(), items[i].sku.c_str(), items[i].nombre.c_str());
  } else {
    if (nItems >= MAX_ITEMS) {
      Serial.println(F("Registro lleno: borra alguna etiqueta (comando b)."));
      parpadeo(3, 100, 100);
      return;
    }
    i = nItems++;
    items[i].uid = uid;
  }
  items[i].sku = sku;
  items[i].nombre = nombre;
  guardarRegistro();
  Serial.printf("REGISTRADA  %s  ->  %s (%s)   [%u etiquetas]\n",
                uid.c_str(), sku.c_str(), nombre.c_str(), nItems);
  parpadeo(1, 600, 0);
}

bool borrar(const String& uid) {
  int i = buscar(uid);
  if (i < 0) return false;
  Serial.printf("BORRADA  %s  (%s, %s)\n", uid.c_str(), items[i].sku.c_str(), items[i].nombre.c_str());
  for (uint8_t j = i; j + 1 < nItems; j++) items[j] = items[j + 1];
  nItems--;
  guardarRegistro();
  return true;
}

void listar() {
  Serial.printf("--- %u etiquetas registradas ---\n", nItems);
  for (uint8_t i = 0; i < nItems; i++) {
    Serial.printf("%2u. %-16s %-6s %s\n", i + 1, items[i].uid.c_str(),
                  items[i].sku.c_str(), items[i].nombre.c_str());
  }
}

// ----------------------------------------------------------------
//  MQTT (opcional)
// ----------------------------------------------------------------
#if USAR_MQTT
void conectarWifi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_CLAVE);
  Serial.print(F("Wi-Fi"));
  unsigned long t0 = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - t0 < 15000) { delay(300); Serial.print('.'); }
  if (WiFi.status() == WL_CONNECTED) {
    Serial.print(F(" conectado, IP ")); Serial.println(WiFi.localIP());
  } else {
    Serial.println(F(" sin conexion (se reintenta solo). La caja sigue leyendo en local."));
  }
}

void mantenerMqtt() {
  if (WiFi.status() != WL_CONNECTED) return;          // el ESP32 reconecta el Wi-Fi solo
  if (mqtt.connected()) { mqtt.loop(); return; }
  if (millis() - ultimoIntentoMqtt < 5000) return;     // no bloquear: un intento cada 5 s
  ultimoIntentoMqtt = millis();
  String idCliente = String("caja-") + DISPOSITIVO_ID;
  // Testamento (LWT): si la caja se cae, el broker publica "caido" en su tema de estado
  if (mqtt.connect(idCliente.c_str(), MQTT_USUARIO, MQTT_CLAVE,
                   temaEstado.c_str(), 1, true, "caido")) {
    mqtt.publish(temaEstado.c_str(), "en_linea", true);
    Serial.println(F("MQTT conectado."));
  } else {
    Serial.printf("MQTT fallo (estado %d). Revisa IP, usuario y clave.\n", mqtt.state());
  }
}

void publicarLectura(const String& uid, int idx) {
  if (!mqtt.connected()) return;
  String json = "{\"tipo\":\"";
  json += (idx >= 0) ? "nfc.leida" : "nfc.desconocida";
  json += "\",\"tiendaId\":\"";       json += TIENDA_ID;
  json += "\",\"dispositivoId\":\"";  json += DISPOSITIVO_ID;
  json += "\",\"uid\":\"";            json += uid;
  json += "\",\"sku\":";
  if (idx >= 0) { json += "\""; json += items[idx].sku; json += "\""; } else json += "null";
  json += ",\"nombre\":";
  if (idx >= 0) { json += "\""; json += items[idx].nombre; json += "\""; } else json += "null";
  json += ",\"ms\":";                 json += millis();
  json += "}";
  mqtt.publish(temaNfc.c_str(), json.c_str());
}
#endif

// ----------------------------------------------------------------
//  Comandos del Monitor Serie
// ----------------------------------------------------------------
void ayuda() {
  Serial.println(F("Comandos:"));
  Serial.println(F("  r <SKU> [nombre]  registrar UNA etiqueta (15 s para acercarla)"));
  Serial.println(F("  m <SKU> [nombre]  registro continuo (s para salir)"));
  Serial.println(F("  b                 borrar la proxima etiqueta que acerques"));
  Serial.println(F("  b <UID>           borrar por UID"));
  Serial.println(F("  l                 listar   |  x BORRAR  vaciar todo  |  s  salir  |  ?  ayuda"));
}

void leerSkuYNombre(const String& resto) {
  String r = resto; r.trim();
  int esp = r.indexOf(' ');
  if (esp < 0) { skuPendiente = r; nombrePendiente = r; }
  else { skuPendiente = r.substring(0, esp); nombrePendiente = r.substring(esp + 1); }
  skuPendiente.toUpperCase();
  skuPendiente = limpiar(skuPendiente);
  nombrePendiente = limpiar(nombrePendiente);
  if (nombrePendiente.length() == 0) nombrePendiente = skuPendiente;
}

void procesarComando() {
  if (!Serial.available()) return;
  String linea = Serial.readStringUntil('\n');
  linea.trim();
  if (linea.length() == 0) return;

  char cmd = tolower(linea.charAt(0));
  String resto = linea.substring(1); resto.trim();

  switch (cmd) {
    case 'r':
    case 'm':
      if (resto.length() == 0) { Serial.println(F("Falta el SKU. Ejemplo: r P2 Cafe en frasco")); return; }
      leerSkuYNombre(resto);
      if (cmd == 'r') {
        modo = REGISTRO_UNO; limiteModo = millis() + VENTANA_REGISTRO;
        Serial.printf("Acerca la etiqueta para registrarla como %s (%s)...\n",
                      skuPendiente.c_str(), nombrePendiente.c_str());
      } else {
        modo = REGISTRO_CONTINUO;
        Serial.printf("REGISTRO CONTINUO como %s (%s). Escribe s para salir.\n",
                      skuPendiente.c_str(), nombrePendiente.c_str());
      }
      break;

    case 'b':
      if (resto.length() == 0) {
        modo = BORRAR_UNO; limiteModo = millis() + VENTANA_REGISTRO;
        Serial.println(F("Acerca la etiqueta que quieres borrar..."));
      } else {
        resto.toUpperCase(); resto.replace(" ", "");
        if (!borrar(resto)) Serial.println(F("Ese UID no esta registrado."));
      }
      break;

    case 'l': listar(); break;

    case 'x':
      if (resto == "BORRAR") { nItems = 0; guardarRegistro(); Serial.println(F("Registro vaciado.")); }
      else Serial.println(F("Para vaciar todo escribe exactamente: x BORRAR"));
      break;

    case 's': modo = LECTURA; Serial.println(F("Modo LECTURA.")); break;

    default: ayuda();
  }
}

// ----------------------------------------------------------------
//  Lectura de etiquetas
// ----------------------------------------------------------------
void atenderEtiqueta(const String& uid) {
  switch (modo) {
    case REGISTRO_UNO:
      registrar(uid, skuPendiente, nombrePendiente);
      modo = LECTURA;
      Serial.println(F("Modo LECTURA."));
      break;

    case REGISTRO_CONTINUO:
      registrar(uid, skuPendiente, nombrePendiente);
      break;

    case BORRAR_UNO:
      if (!borrar(uid)) Serial.printf("%s no estaba registrada.\n", uid.c_str());
      modo = LECTURA;
      Serial.println(F("Modo LECTURA."));
      break;

    case LECTURA: {
      int idx = buscar(uid);
      if (idx >= 0) {
        Serial.printf("LEIDA  %s  ->  %s (%s)\n", uid.c_str(),
                      items[idx].sku.c_str(), items[idx].nombre.c_str());
        parpadeo(1, 300, 0);
      } else {
        Serial.printf("DESCONOCIDA  %s   (registrala con: r <SKU> <nombre>)\n", uid.c_str());
        parpadeo(3, 80, 80);
      }
#if USAR_MQTT
      publicarLectura(uid, idx);
#endif
      break;
    }
  }
}

// ----------------------------------------------------------------
void setup() {
  Serial.begin(115200);
  Serial.setTimeout(50);
  delay(300);
  pinMode(LED_PIN, OUTPUT);

  Serial.println(F("\n=== Caja NFC (T-E04) ==="));
  SPI.begin();               // VSPI: SCK 18, MISO 19, MOSI 23
  rfid.PCD_Init();
  delay(4);
  byte v = rfid.PCD_ReadRegister(MFRC522::VersionReg);
  Serial.printf("RC522 version 0x%02X", v);
  if (v == 0x00 || v == 0xFF) Serial.println(F("  <- ERROR: revisa cableado y 3,3 V"));
  else Serial.println(F("  OK"));

  prefs.begin("cajanfc", false);
  cargarRegistro();
  Serial.printf("Etiquetas registradas: %u\n", nItems);

#if USAR_MQTT
  // Contrato del borde (borde/LEEME.md): tienda/{t}/caja/{d}/nfc y tienda/{t}/dispositivo/{d}/estado
  temaNfc    = String("tienda/") + TIENDA_ID + "/caja/" + DISPOSITIVO_ID + "/nfc";
  temaEstado = String("tienda/") + TIENDA_ID + "/dispositivo/" + DISPOSITIVO_ID + "/estado";
  mqtt.setServer(MQTT_HOST, MQTT_PUERTO);
  mqtt.setBufferSize(512);
  conectarWifi();
#endif

  ayuda();
  Serial.println(F("Modo LECTURA: acerca una etiqueta."));
}

void loop() {
  procesarComando();
#if USAR_MQTT
  mantenerMqtt();
#endif

  // Vence la ventana de "r" o "b" si no se acercó ninguna etiqueta
  if ((modo == REGISTRO_UNO || modo == BORRAR_UNO) && (long)(millis() - limiteModo) > 0) {
    modo = LECTURA;
    Serial.println(F("Tiempo agotado. Modo LECTURA."));
  }

  if (!rfid.PICC_IsNewCardPresent()) return;
  if (!rfid.PICC_ReadCardSerial())   return;

  String uid = uidATexto(rfid.uid);
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  // Antirrebote: la misma etiqueta apoyada se leería muchas veces seguidas
  if (uid == ultimoUid && millis() - ultimoMs < ANTIRREBOTE_MS) { ultimoMs = millis(); return; }
  ultimoUid = uid;
  ultimoMs = millis();

  atenderEtiqueta(uid);
}
