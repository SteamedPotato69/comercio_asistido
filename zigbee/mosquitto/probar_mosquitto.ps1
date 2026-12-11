#Requires -Version 5.1
<#
.SYNOPSIS
  Prueba NFR7: Mosquitto rechaza a un anónimo y acepta al usuario «borde». Muestra la IP para los ESP32.
.DESCRIPTION
  Usa mosquitto_pub y mosquitto_sub de la instalación y las credenciales de C:\dev\secretos\mqtt.env.
  Resultado (sin claves) en ..\logs\probar_mosquitto_<fecha>.log.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\probar_mosquitto.ps1
#>
param([string]$Instalacion = (Join-Path $env:ProgramFiles 'mosquitto'))
$ErrorActionPreference = 'Stop'
$paquete = Split-Path -Parent $PSScriptRoot
$logs = Join-Path $paquete 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$log = Join-Path $logs ('probar_mosquitto_{0:yyyyMMdd_HHmm}.log' -f (Get-Date))
function Registrar([string]$t, [string]$c = 'Gray') { Write-Host $t -ForegroundColor $c; Add-Content -Path $log -Value "$(Get-Date -Format s) $t" -Encoding UTF8 }

$pub = Join-Path $Instalacion 'mosquitto_pub.exe'
$sub = Join-Path $Instalacion 'mosquitto_sub.exe'
$cred = @{}
Get-Content 'C:\dev\secretos\mqtt.env' | ForEach-Object { if ($_ -match '^([A-Z_]+)=(.*)$') { $cred[$Matches[1]] = $Matches[2] } }
$u = $cred["MQTT_USUARIO"]; $p = $cred["MQTT_CLAVE"]
$aprobadas = 0

Registrar '1) Un cliente anónimo debe ser rechazado'
$ErrorActionPreference = 'Continue'
$salida = & $pub -h localhost -t prueba/anonimo -m x 2>&1 | Out-String
$codigo = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($codigo -ne 0) { Registrar "   OK: rechazado ($($salida.Trim()))" 'Green'; $aprobadas++ }
else { Registrar '   FALLA: aceptó a un anónimo. Revisa allow_anonymous en mosquitto.conf y reinicia el servicio.' 'Red' }

Registrar "2) El usuario «$u» publica y se recibe a sí mismo"
$marca = "hola-$(Get-Random)"
$tmp = [IO.Path]::GetTempFileName()
$proc = Start-Process -FilePath $sub -ArgumentList @('-h', 'localhost', '-u', $u, '-P', $p, '-t', 'prueba/borde', '-C', '1', '-W', '6') -RedirectStandardOutput $tmp -NoNewWindow -PassThru
Start-Sleep -Milliseconds 800
& $pub -h localhost -u $u -P $p -t prueba/borde -m $marca
$null = $proc.WaitForExit(8000)
$recibido = (Get-Content $tmp -Raw)
Remove-Item $tmp -ErrorAction SilentlyContinue
if ($recibido -and $recibido.Trim() -eq $marca) { Registrar '   OK: mensaje recibido' 'Green'; $aprobadas++ }
else { Registrar "   FALLA: no llegó el mensaje. Revisa C:\dev\mosquitto\log\mosquitto.log" 'Red' }

Registrar '3) IP de este PC para configurar los ESP32 (broker = esta IP, puerto 1883, usuario «nodos»)'
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.InterfaceAlias -notmatch 'Loopback|vEthernet|VirtualBox|WSL' -and $_.PrefixOrigin -ne 'WellKnown' } |
  ForEach-Object { Registrar "   $($_.IPAddress)  ($($_.InterfaceAlias))" }
$perfil = Get-NetConnectionProfile | Select-Object -First 1
Registrar "   Red actual: $($perfil.Name) · perfil $($perfil.NetworkCategory) (para que los ESP32 lleguen debe ser «Private»)"

Registrar "Resultado: $aprobadas de 2 pruebas" $(if ($aprobadas -eq 2) { 'Green' } else { 'Red' })
if ($aprobadas -ne 2) { exit 1 }
