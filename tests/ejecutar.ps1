# Ejecuta las pruebas automaticas del simulador en Microsoft Edge sin ventana.
#
#   powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1          (resultado en la consola)
#   powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1 -Abrir   (ademas abre la pagina en el navegador)
#   powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1 -Perfil  (mide tiempos con tests\perfil.js)
#
# Monta una copia de app\carcasa_fsh4.html con los scripts de tests\ al final, la carga
# en Edge headless y lee el bloque <pre id="resultado">. Codigo de salida 0 si no hay
# fallos (los fallos conocidos marcados como pendientes no cuentan) y 1 en otro caso.
param([switch]$Abrir, [switch]$Perfil)

$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$dirTests = $PSScriptRoot
$dirApp = Join-Path $raiz 'app'
$trabajo = Join-Path $env:TEMP 'fsh4_pruebas'
New-Item -ItemType Directory -Force -Path $trabajo | Out-Null

$utf8 = New-Object System.Text.UTF8Encoding $false
$html = [System.IO.File]::ReadAllText((Join-Path $dirApp 'carcasa_fsh4.html'), $utf8)

# Rutas relativas del simulador resueltas contra la carpeta app\ (las pruebas, en ..\tests)
$urlRaiz = 'file:///' + (($dirApp -replace '\\', '/') -replace ' ', '%20') + '/'
$base = '<base href="' + $urlRaiz + '">'

# Orden: marco, ayudas y despues cada fichero prueba_*.js
$scripts = @('../tests/pruebas.js', '../tests/ayudas.js')
if ($Perfil) {
  $scripts = @('../tests/ayudas.js', '../tests/perfil.js')
} else {
  Get-ChildItem -Path $dirTests -Filter 'prueba_*.js' | Sort-Object Name | ForEach-Object { $scripts += '../tests/' + $_.Name }
}
$etiquetas = ($scripts | ForEach-Object { '<script src="' + $_ + '"></script>' }) -join "`n"

if ($html.IndexOf('<head>') -lt 0 -or $html.IndexOf('</body>') -lt 0) { throw 'carcasa_fsh4.html sin <head> o </body>' }
$html = $html.Replace('<head>', "<head>`n" + $base + "`n<script>window.FSH4_PRUEBAS = true;</script>").Replace('</body>', $etiquetas + "`n</body>")
$pagina = Join-Path $trabajo 'pruebas.html'
[System.IO.File]::WriteAllText($pagina, $html, $utf8)

$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'No se encuentra Microsoft Edge (msedge.exe)' }

$url = 'file:///' + ($pagina -replace '\\', '/')
$salida = Join-Path $trabajo 'dom.html'
$errores = Join-Path $trabajo 'consola.txt'
$dirPerfilEdge = Join-Path $trabajo 'perfil'
$argumentos = @(
  '--headless=new', '--disable-gpu', '--no-first-run', '--allow-file-access-from-files',
  "--user-data-dir=`"$dirPerfilEdge`"", '--enable-logging=stderr', '--v=0',
  '--virtual-time-budget=8000', '--dump-dom', "`"$url`""
)
Start-Process -FilePath $edge -ArgumentList $argumentos -RedirectStandardOutput $salida -RedirectStandardError $errores -Wait -WindowStyle Hidden

# Errores de JavaScript no capturados (por ejemplo, un error de sintaxis en un modulo)
$noCapturados = Select-String -Path $errores -Pattern 'Uncaught' | ForEach-Object { $_.Line }
$noCapturados | ForEach-Object { Write-Host $_ -ForegroundColor Red }

$dom = [System.IO.File]::ReadAllText($salida, $utf8)
$m = [regex]::Match($dom, '<pre id="resultado"[^>]*>([\s\S]*?)</pre>')
if (-not $m.Success) {
  Write-Host 'No se obtuvo resultado: la pagina no llego a ejecutar las pruebas.' -ForegroundColor Red
  exit 1
}
$texto = [System.Net.WebUtility]::HtmlDecode($m.Groups[1].Value)
foreach ($linea in $texto -split "`n") {
  $color = 'Gray'
  if ($linea.StartsWith('OK')) { $color = 'Green' }
  elseif ($linea.StartsWith('FALLO')) { $color = 'Red' }
  elseif ($linea.StartsWith('PENDIENTE')) { $color = 'Yellow' }
  elseif ($linea.StartsWith('RESUMEN')) { $color = 'Cyan' }
  Write-Host $linea -ForegroundColor $color
}

if ($Abrir) { Start-Process $url }

if ($Perfil) { exit 0 }

# App instalable: sw.js debe guardar cada fichero que carga la pagina (si no, falla sin conexion)
$original = [System.IO.File]::ReadAllText((Join-Path $dirApp 'carcasa_fsh4.html'), $utf8)
$sw = [System.IO.File]::ReadAllText((Join-Path $dirApp 'sw.js'), $utf8)
$enSw = [regex]::Matches($sw, "'\./([^']*)'") | ForEach-Object { $_.Groups[1].Value }
$faltanSw = [regex]::Matches($original, '(?:src|href)="((?:css|js|icons)/[^"]+|manifest\.webmanifest)"') |
  ForEach-Object { $_.Groups[1].Value } | Where-Object { $enSw -notcontains $_ } | Sort-Object -Unique
if ($faltanSw) { Write-Host ('FALLO      sw.js no guarda: ' + ($faltanSw -join ', ')) -ForegroundColor Red }
else { Write-Host 'OK         sw.js guarda todos los ficheros de la pagina (uso sin conexion)' -ForegroundColor Green }

# La version que muestra el simulador (FSH4Util.VERSION) coincide con la de package.json
$util = [System.IO.File]::ReadAllText((Join-Path $dirApp 'js\utilidades.js'), $utf8)
$verUtil = [regex]::Match($util, "const VERSION = '([^']+)'").Groups[1].Value
$verPkg = ([System.IO.File]::ReadAllText((Join-Path $raiz 'package.json'), $utf8) | ConvertFrom-Json).version
$versionMal = $verUtil -ne $verPkg
if ($versionMal) { Write-Host ("FALLO      version distinta: utilidades.js $verUtil, package.json $verPkg") -ForegroundColor Red }
else { Write-Host "OK         version $verPkg igual en utilidades.js y package.json" -ForegroundColor Green }

$r = [regex]::Match($texto, 'RESUMEN total=(\d+) ok=(\d+) fallos=(\d+) pendientes=(\d+)')
if (-not $r.Success -or [int]$r.Groups[3].Value -gt 0 -or $noCapturados -or $faltanSw -or $versionMal) { exit 1 }
exit 0
