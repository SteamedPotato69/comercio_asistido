#Requires -Version 5.1
<#
.SYNOPSIS
  Instala Zigbee2MQTT en C:\dev\zigbee2mqtt (fuera de OneDrive) y deja la configuración de la maqueta.
.DESCRIPTION
  Pasos: revisa Node, Git y pnpm; clona Zigbee2MQTT; instala y compila; detecta el puerto COM del
  ZBDongle-E; copia configuration.yaml (canal 25, adapter ember) y el secret.yaml que dejó
  configurar_mosquitto.ps1. No necesita permisos de administrador.
  Registro (sin claves) en ..\logs\instalar_z2m_<fecha>.log para que Claude lo lea.
.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\instalar_z2m.ps1
  powershell -ExecutionPolicy Bypass -File .\instalar_z2m.ps1 -Puerto COM5
#>
param(
  [string]$Destino = 'C:\dev\zigbee2mqtt',
  [string]$Puerto
)
$ErrorActionPreference = 'Stop'
$paquete = Split-Path -Parent $PSScriptRoot
$logs = Join-Path $paquete 'logs'
New-Item -ItemType Directory -Force -Path $logs | Out-Null
$log = Join-Path $logs ('instalar_z2m_{0:yyyyMMdd_HHmm}.log' -f (Get-Date))
Start-Transcript -Path $log | Out-Null

function Paso([string]$n, [string]$texto) { Write-Host "`n[$n] $texto" -ForegroundColor Cyan }
function Revisar([string]$que) { if ($LASTEXITCODE -ne 0) { throw "Falló: $que (código $LASTEXITCODE). Revisa el registro $log" } }
function Escribir-Utf8SinBom([string]$ruta, [string]$texto) {
  [IO.File]::WriteAllText($ruta, $texto, (New-Object Text.UTF8Encoding $false))
}

try {
  Paso 1 'Herramientas: Node, Git y pnpm'
  $versionNode = [version]((node --version).TrimStart('v'))
  Write-Host "Node $versionNode"
  # Zigbee2MQTT 2.14 pide node ^22.2.0 || ^24 (package.json, engines)
  if (-not (($versionNode.Major -eq 22 -and $versionNode.Minor -ge 2) -or $versionNode.Major -eq 24)) {
    throw "Zigbee2MQTT necesita Node 22.2+ o 24.x; tienes $versionNode."
  }
  git --version; Revisar 'git'
  $env:COREPACK_ENABLE_DOWNLOAD_PROMPT = '0'   # que corepack no se quede esperando un «sí»
  if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    $dirNpm = Join-Path $env:APPDATA 'npm'
    New-Item -ItemType Directory -Force -Path $dirNpm | Out-Null
    if (Get-Command corepack -ErrorAction SilentlyContinue) {
      # Sin administrador: los atajos de pnpm van a %APPDATA%\npm en vez de Archivos de programa
      corepack enable pnpm --install-directory $dirNpm
    }
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path (Join-Path $dirNpm 'pnpm.cmd'))) {
      npm install -g pnpm; Revisar 'npm install -g pnpm'
    }
    if ($env:Path -notlike "*$dirNpm*") { $env:Path = "$dirNpm;$env:Path" }
  }
  pnpm --version; Revisar 'pnpm'

  Paso 2 "Código de Zigbee2MQTT en $Destino"
  if (Test-Path (Join-Path $Destino 'package.json')) {
    Write-Host 'Ya estaba clonado: se deja como está.'
  } else {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $Destino) | Out-Null
    git clone --depth 1 https://github.com/Koenkk/zigbee2mqtt.git $Destino; Revisar 'git clone'
  }
  Push-Location $Destino
  try {
    pnpm install --frozen-lockfile; Revisar 'pnpm install'
    pnpm run build; Revisar 'pnpm run build'
    $versionZ2m = (Get-Content package.json -Raw | ConvertFrom-Json).version
    Write-Host "Zigbee2MQTT $versionZ2m compilado." -ForegroundColor Green
  } finally { Pop-Location }

  Paso 3 'Puerto COM del ZBDongle-E'
  $puertos = foreach ($d in Get-CimInstance Win32_PnPEntity) {
    if ($d.Name -match '\((COM\d+)\)') { [pscustomobject]@{ Puerto = $Matches[1]; Nombre = $d.Name } }
  }
  if ($puertos) { $puertos | Format-Table -AutoSize | Out-Host }
  if (-not $Puerto) {
    # ZBDongle-E: puente USB-serie WCH CH9102F (a veces CP2102N); ZBDongle-P: Silicon Labs CP210x
    $candidatos = @($puertos | Where-Object { $_.Nombre -match 'CH9102|CH343|CH910|Sonoff|CP210|Silicon Labs' })
    if ($candidatos.Count -eq 1) {
      $Puerto = $candidatos[0].Puerto
      Write-Host "Dongle detectado en $Puerto ($($candidatos[0].Nombre))" -ForegroundColor Green
    } else {
      if (-not $puertos) {
        Write-Warning 'Windows no muestra ningún puerto COM. Conecta el dongle (mejor con la extensión USB).'
        Write-Warning 'Si sigue sin aparecer, instala el controlador CH343SER de WCH (el CH341SER de la carpeta del curso es para el CH340, no sirve para el CH9102).'
      }
      $Puerto = Read-Host 'Escribe el puerto del dongle (por ejemplo COM5)'
    }
  }
  if ($Puerto -notmatch '^COM\d+$') { throw "Puerto inválido: «$Puerto»" }

  Paso 4 'configuration.yaml'
  $data = Join-Path $Destino 'data'
  New-Item -ItemType Directory -Force -Path $data | Out-Null
  $cfg = Join-Path $data 'configuration.yaml'
  if (Test-Path $cfg) {
    # Ya tiene la clave de red generada y los equipos emparejados: no se pisa.
    Write-Warning "Ya existe $cfg (puede tener la red y los equipos emparejados). No se reemplaza."
    $actual = Get-Content $cfg -Raw
    if ($actual -notmatch "port:\s*$Puerto\b") { Write-Warning "Ojo: el puerto en ese archivo no es $Puerto. Corrígelo a mano en la sección serial si cambió." }
  } else {
    $plantilla = Get-Content (Join-Path $PSScriptRoot 'configuration.yaml') -Raw -Encoding UTF8
    Escribir-Utf8SinBom $cfg ($plantilla -replace '__PUERTO_COM__', $Puerto)
    Write-Host "Copiado con port: $Puerto, adapter: ember, canal 25." -ForegroundColor Green
  }

  Paso 5 'secret.yaml (usuario z2m de Mosquitto)'
  $secretoOrigen = 'C:\dev\secretos\z2m_secret.yaml'
  $secreto = Join-Path $data 'secret.yaml'
  if (Test-Path $secretoOrigen) {
    Copy-Item $secretoOrigen $secreto -Force
    Write-Host 'secret.yaml copiado (no se muestra la clave).' -ForegroundColor Green
  } elseif (Test-Path $secreto) {
    Write-Host 'secret.yaml ya existía.'
  } else {
    Write-Warning 'Falta C:\dev\secretos\z2m_secret.yaml: ejecuta primero ..\mosquitto\configurar_mosquitto.ps1 (como administrador) y vuelve a correr este script.'
  }

  Paso 6 'Listo'
  Write-Host "Siguiente: powershell -ExecutionPolicy Bypass -File `"$PSScriptRoot\iniciar_z2m.ps1`"" -ForegroundColor Green
}
catch {
  Write-Host "`nERROR: $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
finally {
  Stop-Transcript | Out-Null
  Write-Host "Registro: $log"
}
