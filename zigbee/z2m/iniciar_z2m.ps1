#Requires -Version 5.1
<#
.SYNOPSIS
  Arranca Zigbee2MQTT con los chequeos previos de la maqueta y guarda la salida en ..\logs\.
.DESCRIPTION
  Revisa que Mosquitto esté corriendo, que exista secret.yaml y que el puerto del dongle aparezca.
  Luego ejecuta «node index.js» (lo mismo que «pnpm start») en C:\dev\zigbee2mqtt.
  Interfaz web: http://localhost:8080 (solo desde este PC). Ctrl+C para detener.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\iniciar_z2m.ps1
#>
param([string]$Destino = 'C:\dev\zigbee2mqtt')
$ErrorActionPreference = 'Stop'
$paquete = Split-Path -Parent $PSScriptRoot
$logs = Join-Path $paquete 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$log = Join-Path $logs ('z2m_{0:yyyyMMdd_HHmm}.log' -f (Get-Date))

$servicio = Get-Service mosquitto -ErrorAction SilentlyContinue
if (-not $servicio) { Write-Host 'No está instalado el servicio de Mosquitto (paso 2 del LEEME).' -ForegroundColor Red; exit 1 }
if ($servicio.Status -ne 'Running') {
  Write-Host 'Mosquitto está detenido. Ábrelo como administrador: Start-Service mosquitto' -ForegroundColor Red; exit 1
}
$data = Join-Path $Destino 'data'
if (-not (Test-Path (Join-Path $data 'secret.yaml'))) { Write-Host 'Falta data\secret.yaml: corre instalar_z2m.ps1 después de configurar_mosquitto.ps1.' -ForegroundColor Red; exit 1 }
$cfg = Get-Content (Join-Path $data 'configuration.yaml') -Raw
if ($cfg -match 'port:\s*(COM\d+)') {
  $com = $Matches[1]
  $hay = Get-CimInstance Win32_PnPEntity | Where-Object { $_.Name -like "*($com)*" }
  if (-not $hay) { Write-Host "El dongle no aparece en $com. Conéctalo o corrige el puerto en $data\configuration.yaml." -ForegroundColor Red; exit 1 }
  Write-Host "Dongle en $com · Mosquitto en marcha · registro en $log" -ForegroundColor Green
}

Write-Host 'Si el registro dice «NCP EZSP protocol version ... does not match Host version 13», el firmware del dongle es viejo: sigue el paso 5 del LEEME.' -ForegroundColor Yellow
Write-Host 'Interfaz web: http://localhost:8080 · Ctrl+C para detener.' -ForegroundColor Cyan
Push-Location $Destino
try {
  # La salida va a pantalla y al registro en UTF-8 (Tee-Object de PowerShell 5.1 escribiría UTF-16).
  $ErrorActionPreference = 'Continue'
  node index.js 2>&1 | ForEach-Object {
    $linea = "$_"
    Write-Host $linea
    Add-Content -Path $log -Value $linea -Encoding UTF8
  }
} finally {
  Pop-Location
}
