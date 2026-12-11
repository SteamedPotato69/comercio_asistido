#Requires -Version 5.1
#Requires -RunAsAdministrator
<#
.SYNOPSIS
  Configura Mosquitto para la maqueta: sin anónimos, tres usuarios, puerto 1883 en la red privada.
.DESCRIPTION
  Requisito: Mosquitto instalado desde https://mosquitto.org/download/ (Windows x64), con el servicio.
  Crea:
    C:\dev\mosquitto\passwd          claves cifradas (las lee el servicio)
    C:\dev\secretos\mqtt.env         usuario «borde» para el monitor, el simulador y el borde
    C:\dev\secretos\z2m_secret.yaml  usuario «z2m» para Zigbee2MQTT
    C:\dev\secretos\nodos.env        usuario «nodos» para los ESP32
  C:\dev\secretos queda solo para tu usuario, SYSTEM y Administradores. Nada de esto va a OneDrive
  ni al repositorio. Las claves las escribes tú; no se muestran ni se registran.
.EXAMPLE
  (PowerShell como administrador)
  powershell -ExecutionPolicy Bypass -File .\configurar_mosquitto.ps1
#>
param([string]$Instalacion = (Join-Path $env:ProgramFiles 'mosquitto'))
$ErrorActionPreference = 'Stop'
$paquete = Split-Path -Parent $PSScriptRoot
$logs = Join-Path $paquete 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$log = Join-Path $logs ('configurar_mosquitto_{0:yyyyMMdd_HHmm}.log' -f (Get-Date))
function Registrar([string]$t) { Write-Host $t; Add-Content -Path $log -Value "$(Get-Date -Format s) $t" -Encoding UTF8 }
function Escribir-Utf8SinBom([string]$ruta, [string]$texto) { [IO.File]::WriteAllText($ruta, $texto, (New-Object Text.UTF8Encoding $false)) }

function Pedir-Clave([string]$usuario) {
  # Solo letras, números y . _ - : así la clave no se rompe en YAML, .env ni en la línea de comandos.
  while ($true) {
    $a = Read-Host "Clave para «$usuario» (mín. 10 caracteres: letras, números, . _ -)" -AsSecureString
    $b = Read-Host "Repite la clave de «$usuario»" -AsSecureString
    $pa = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($a))
    $pb = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($b))
    if ($pa -cne $pb) { Write-Host 'No coinciden. Otra vez.' -ForegroundColor Yellow; continue }
    if ($pa -notmatch '^[A-Za-z0-9._\-]{10,}$') { Write-Host 'Debe tener 10 o más caracteres y solo letras, números, . _ -' -ForegroundColor Yellow; continue }
    return $pa
  }
}

try {
  $exe = Join-Path $Instalacion 'mosquitto.exe'
  $passwdExe = Join-Path $Instalacion 'mosquitto_passwd.exe'
  if (-not (Test-Path $exe)) { throw "No encuentro $exe. Instala Mosquitto (Windows x64, con la casilla «Service») desde https://mosquitto.org/download/ y vuelve a correr este script." }
  Registrar "Mosquitto en $Instalacion"

  # Carpetas
  foreach ($d in 'C:\dev\mosquitto', 'C:\dev\mosquitto\data', 'C:\dev\mosquitto\log', 'C:\dev\secretos') {
    New-Item -ItemType Directory -Force -Path $d | Out-Null
  }
  # C:\dev\secretos: solo el usuario actual, SYSTEM (*S-1-5-18) y Administradores (*S-1-5-32-544)
  icacls 'C:\dev\secretos' /inheritance:r /grant:r "${env:USERNAME}:(OI)(CI)F" '*S-1-5-18:(OI)(CI)F' '*S-1-5-32-544:(OI)(CI)F' | Out-Null
  Registrar 'Carpetas listas; C:\dev\secretos con permisos restringidos.'

  # Configuración del servicio
  $conf = Join-Path $Instalacion 'mosquitto.conf'
  $respaldo = Join-Path $Instalacion 'mosquitto.conf.original'
  if ((Test-Path $conf) -and -not (Test-Path $respaldo)) { Copy-Item $conf $respaldo; Registrar "Respaldo del original: $respaldo" }
  Copy-Item (Join-Path $PSScriptRoot 'mosquitto.conf') $conf -Force
  Registrar "Configuración copiada a $conf"

  # Usuarios
  $passwd = 'C:\dev\mosquitto\passwd'
  $recrear = $true
  if (Test-Path $passwd) {
    $r = Read-Host 'Ya existe C:\dev\mosquitto\passwd. ¿Crear de nuevo los tres usuarios? (s/n)'
    $recrear = $r -match '^[sS]'
  }
  if ($recrear) {
    $claves = [ordered]@{}
    foreach ($u in 'borde', 'z2m', 'nodos') { $claves[$u] = Pedir-Clave $u }
    $primero = $true
    foreach ($u in $claves.Keys) {
      if ($primero) { & $passwdExe -c -b $passwd $u $claves[$u] } else { & $passwdExe -b $passwd $u $claves[$u] }
      if ($LASTEXITCODE -ne 0) { throw "mosquitto_passwd falló con el usuario $u" }
      $primero = $false
    }
    Escribir-Utf8SinBom 'C:\dev\secretos\mqtt.env' "MQTT_URL=mqtt://localhost:1883`nMQTT_USUARIO=borde`nMQTT_CLAVE=$($claves['borde'])`n"
    Escribir-Utf8SinBom 'C:\dev\secretos\z2m_secret.yaml' "server: 'mqtt://localhost:1883'`nuser: z2m`npassword: '$($claves['z2m'])'`n"
    Escribir-Utf8SinBom 'C:\dev\secretos\nodos.env' "MQTT_PUERTO=1883`nMQTT_USUARIO=nodos`nMQTT_CLAVE=$($claves['nodos'])`n"
    $claves.Clear()
    Registrar 'Usuarios borde, z2m y nodos creados; archivos de secretos escritos en C:\dev\secretos (no se registran las claves).'
  } else {
    Registrar 'Se conservan los usuarios existentes.'
  }

  # Firewall: solo perfil Privado (la red del router de la maqueta debe estar marcada como Privada)
  $regla = 'Mosquitto MQTT 1883 (maqueta)'
  if (-not (Get-NetFirewallRule -DisplayName $regla -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName $regla -Direction Inbound -Protocol TCP -LocalPort 1883 -Action Allow -Profile Private | Out-Null
    Registrar "Regla de firewall creada: $regla (perfil Privado)"
  } else { Registrar "La regla de firewall ya existía: $regla" }

  # Servicio
  Set-Service mosquitto -StartupType Automatic
  Restart-Service mosquitto
  Start-Sleep -Seconds 2
  $estado = (Get-Service mosquitto).Status
  Registrar "Servicio mosquitto: $estado"
  if ($estado -ne 'Running') {
    $ultimo = 'C:\dev\mosquitto\log\mosquitto.log'
    if (Test-Path $ultimo) { Get-Content $ultimo -Tail 15 | ForEach-Object { Registrar "  $_" } }
    throw 'El servicio no arrancó: revisa las líneas de arriba.'
  }
  Registrar 'Listo. Siguiente: .\probar_mosquitto.ps1 (sin administrador).'
}
catch {
  Registrar "ERROR: $($_.Exception.Message)"
  exit 1
}
