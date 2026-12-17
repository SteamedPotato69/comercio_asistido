// Plantilla de credenciales. Cópiala como «credenciales.h» en esta misma carpeta y llena los datos.
// credenciales.h está en .gitignore: nunca va al repositorio.
#pragma once
#include <stdint.h>

const char*    WIFI_SSID    = "CAMBIAR";        // red de 2,4 GHz (el ESP32 no ve la de 5 GHz)
const char*    WIFI_CLAVE   = "CAMBIAR";
const char*    MQTT_HOST    = "192.168.0.101";  // IP del PC del borde (ipconfig); puede cambiar
const uint16_t MQTT_PUERTO  = 1883;
const char*    MQTT_USUARIO = "nodos";          // usuario que crea configurar_mosquitto.ps1
const char*    MQTT_CLAVE   = "CAMBIAR";
