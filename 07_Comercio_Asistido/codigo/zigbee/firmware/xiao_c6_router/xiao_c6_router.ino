/*
 * A-E07 · Router Zigbee de la maqueta — Seeed XIAO ESP32-C6
 *
 * Qué hace: se une a la red del coordinador (ZBDongle-E + Zigbee2MQTT) como ROUTER.
 * Los sensores con pila son dispositivos finales y NO retransmiten; un router con
 * alimentación sí, así que la red pasa de estrella a malla y Zigbee2MQTT lo muestra
 * en el mapa de red. No mide nada: su trabajo es retransmitir.
 *
 * Basado en el ejemplo oficial Zigbee_Range_Extender del núcleo Arduino-ESP32
 * (Apache-2.0, Espressif). Cambios: selección explícita de la antena cerámica de la
 * XIAO, LED de usuario para «identificar», nombre del modelo y compatibilidad 3.x / 4.0.
 *
 * Arduino IDE (núcleo esp32 de Espressif; el usuario tiene el 3.3.12):
 *   Herramientas → Placa: «XIAO_ESP32C6»
 *   Herramientas → Zigbee mode: «Zigbee ZCZR (coordinator/router)»
 *   Herramientas → Partition Scheme: «Zigbee ZCZR 4MB with spiffs»
 *   Herramientas → Puerto: el COM de la XIAO
 *   Monitor serie: 115200 baudios
 *
 * Emparejar: en el PC, «npm run emparejar» y luego conectar la XIAO (o pulsar RESET).
 * Reiniciar a fábrica (sale de la red): mantener BOOT más de 3 s.
 */
#include <Arduino.h>
#ifndef ZIGBEE_MODE_ZCZR
#error "Selecciona Herramientas → Zigbee mode → «Zigbee ZCZR (coordinator/router)»"
#endif
#include "Zigbee.h"

#define ENDPOINT_EXTENSOR 1

// XIAO ESP32-C6 (wiki de Seeed): GPIO3 alimenta el conmutador RF (LOW = encendido);
// GPIO14 elige antena (LOW = cerámica integrada, HIGH = conector U.FL).
// GPIO15 = LED de usuario (amarillo), se enciende en LOW.
const uint8_t PIN_RF_ENCENDIDO = 3;
const uint8_t PIN_RF_ANTENA = 14;
const uint8_t PIN_LED = 15;
const uint8_t PIN_BOTON = BOOT_PIN;  // botón BOOT (GPIO9)

ZigbeeRangeExtender extensor = ZigbeeRangeExtender(ENDPOINT_EXTENSOR);

void ledEncendido(bool encendido) {
  digitalWrite(PIN_LED, encendido ? LOW : HIGH);
}

// Zigbee2MQTT → «Identify»: el LED parpadea para encontrar el equipo en la maqueta.
void identificar(uint16_t segundos) {
  static bool estado = false;
  if (segundos == 0) {
    ledEncendido(false);
    return;
  }
  estado = !estado;
  ledEncendido(estado);
}

void setup() {
  Serial.begin(115200);

  pinMode(PIN_RF_ENCENDIDO, OUTPUT);
  digitalWrite(PIN_RF_ENCENDIDO, LOW);  // conmutador RF encendido
  pinMode(PIN_RF_ANTENA, OUTPUT);
  digitalWrite(PIN_RF_ANTENA, LOW);     // antena cerámica (HIGH si se le pone antena externa U.FL)

  pinMode(PIN_LED, OUTPUT);
  ledEncendido(false);
  pinMode(PIN_BOTON, INPUT_PULLUP);

#if ESP_ARDUINO_VERSION_MAJOR >= 4
  // Núcleo 4.x: role() va antes de configurar y agregar los endpoints (guía de migración 3.x → 4.0).
  if (!Zigbee.role(ZIGBEE_ROUTER)) {
    Serial.println("No se pudo iniciar la pila Zigbee. Reiniciando...");
    delay(1000);
    ESP.restart();
  }
#endif

  extensor.onIdentify(identificar);
  extensor.setManufacturerAndModel("Espressif", "ZigbeeRangeExtender");  // así lo reconoce el catálogo (A-E07)
  Zigbee.addEndpoint(&extensor);

  Serial.println("Iniciando Zigbee como router...");
#if ESP_ARDUINO_VERSION_MAJOR >= 4
  bool iniciado = Zigbee.begin();
#else
  bool iniciado = Zigbee.begin(ZIGBEE_ROUTER);  // núcleo 3.x (el del usuario: 3.3.12)
#endif
  if (!iniciado) {
    Serial.println("Zigbee no arrancó. ¿Elegiste el Partition Scheme «Zigbee ZCZR 4MB with spiffs»? Reiniciando...");
    delay(1000);
    ESP.restart();
  }

  Serial.println("Buscando la red (en el PC: npm run emparejar)");
  uint32_t ultimo = 0;
  while (!Zigbee.connected()) {
    if (millis() - ultimo > 250) {  // parpadeo rápido mientras busca
      ultimo = millis();
      static bool e = false;
      e = !e;
      ledEncendido(e);
    }
    Serial.print(".");
    delay(100);
  }
  Serial.println();
  Serial.println("Unido a la red Zigbee como router. Ya retransmite.");
  ledEncendido(true);  // fijo: unido
  delay(1500);
  ledEncendido(false);
}

void loop() {
  // BOOT > 3 s → reinicio de fábrica de Zigbee (sale de la red y vuelve a buscar)
  if (digitalRead(PIN_BOTON) == LOW) {
    delay(100);
    uint32_t inicio = millis();
    while (digitalRead(PIN_BOTON) == LOW) {
      delay(50);
      if (millis() - inicio > 3000) {
        Serial.println("Reinicio de fábrica de Zigbee en 1 s...");
        ledEncendido(true);
        delay(1000);
        Zigbee.factoryReset();
      }
    }
  }
  delay(100);
}
