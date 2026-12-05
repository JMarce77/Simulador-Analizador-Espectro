# Informe de auditoría — Simulador FSH4

| | |
|---|---|
| **Fecha** | 2026-12-05 |
| **Versión auditada** | 1.3.0 (commit `cef0c27`) |
| **Alcance** | App web (`app/`), app de escritorio Electron (`escritorio/`), pruebas (`tests/`), configuración de build, publicación y dependencias |
| **Logs** | Carpeta [`audit-logs/`](audit-logs/) |

> **Actualización 2026-12-05: correcciones aplicadas (v1.3.1).** Electron ha pasado de 39.8.10 a **45.6.1**, se ha ejecutado `npm audit fix` sin `--force` y se ha regenerado el instalador. Ya no queda ningún aviso que afecte a la app instalada. Detalle en la sección 10.

## 1. Resumen

| Área | Estado | Comentario |
|---|---|---|
| Pruebas automáticas | ✅ Correcto | 155/155 pruebas y 2 comprobaciones de empaquetado pasan; código de salida 0; unos 5 s |
| Sintaxis JavaScript | ✅ Correcto | 40/40 ficheros pasan `node --check` |
| Dependencias npm | ✅ Corregido (v1.3.1) | Al principio había 14 avisos (3 altos y 11 moderados). Electron está actualizado; quedan 12, todos de las herramientas de empaquetado (sección 10) |
| Seguridad Electron | ✅ Bien, con mejoras posibles | `contextIsolation` y `sandbox` activos, sin `nodeIntegration`, ventanas emergentes denegadas |
| Seguridad web (XSS) | ✅ Riesgo bajo | 4 asignaciones de `innerHTML` con datos internos. Los ficheros importados se validan |
| PWA / service worker | ✅ Correcto | Toda la página se guarda para uso sin conexión (comprobado por las pruebas); caché `fsh4-v4` |
| Contenido didáctico | ✅ Correcto | Los 14 cálculos de las preguntas de comprobación coinciden con lo calculado de nuevo |
| Repositorio | ✅ Limpio | 63 ficheros versionados; `dist/`, `node_modules/`, `.claude/` y el PDF quedan fuera de git |

**Conclusión:** el proyecto está en buen estado. No hay fallos en las pruebas ni problemas críticos. La acción más importante es **actualizar Electron**. El resto son mejoras de robustez y una limitación de la versión web: los enlaces al manual no funcionan en GitHub Pages.

## 2. Pruebas automáticas

Comando: `npm test`, que ejecuta `tests/ejecutar.ps1` en Edge sin interfaz. Log completo: [`audit-logs/npm-test.log`](audit-logs/npm-test.log).

```
RESUMEN total=155 ok=155 fallos=0 pendientes=0
OK         sw.js guarda todos los ficheros de la pagina (uso sin conexion)
OK         version 1.3.0 igual en utilidades.js y package.json
exit=0 segundos=5
```

Hay 20 ficheros de prueba. Cubren el espectro, las medidas, los modos, la carta de Smith, los kits de calibración, los transductores, el generador de escenarios, la guía, el itinerario, las preguntas, la persistencia, la fidelidad al manual y una auditoría de estado sin campos sin uso.

## 3. Análisis estático

### 3.1 Sintaxis
Se pasó `node --check` (Node v26.14.0) por los 40 ficheros `.js` de `app/js`, `app/sw.js`, `escritorio/` y `tests/`, sin errores. Log: [`audit-logs/sintaxis.log`](audit-logs/sintaxis.log).

### 3.2 Patrones de riesgo
Log: [`audit-logs/estatico.log`](audit-logs/estatico.log).

| Patrón | Resultado |
|---|---|
| `eval`, `new Function`, `document.write`, `insertAdjacentHTML` | No aparecen |
| `console.log/debug` olvidados | No aparecen |
| `TODO` / `FIXME` / `HACK` | No aparecen |
| URLs externas en el código | No aparecen. La app no hace peticiones a terceros |
| `innerHTML` con contenido | 4 casos, todos con datos internos (ver 4.2) |

### 3.3 Almacenamiento local
Claves de `localStorage`: `fsh4-simulador` (sesión), `fsh4-itinerario` (progreso y preguntas), `fsh4-display` y `fsh4-escenario`. Toda lectura pasa por `JSON.parse` dentro de `try/catch` con depuración del contenido, así que un valor corrupto no rompe el arranque. En las pruebas se usa un almacén en memoria, de modo que no tocan el progreso real.

## 4. Seguridad

### 4.1 App de escritorio (Electron) — `escritorio/main.js`

**Lo que está bien:**
- La ventana principal y el visor del PDF tienen `contextIsolation: true` y `sandbox: true`, y no usan `nodeIntegration` ni `preload`. La página no tiene ningún acceso a Node.
- `setWindowOpenHandler` siempre responde `deny`. Los enlaces http(s) se abren en el navegador del sistema con `shell.openExternal`, y los PDF en una ventana propia.
- `will-navigate` impide que la ventana principal salga a la web.
- Es de instancia única y no tiene menú.

**Mejoras recomendadas (riesgo bajo, porque todo el contenido es local):**

| # | Hallazgo | Recomendación |
|---|---|---|
| E1 | `will-navigate` permite cualquier URL `file:` que no sea PDF, no solo las de la propia app. | Permitir solo rutas bajo `app/`: comparar `fileURLToPath(url)` con `path.join(RAIZ, 'app')`. |
| E2 | `abrirPdf` abre cualquier `file:` que acabe en `.pdf`. | Limitarlo al manual de `docs/`. |
| E3 | Las herramientas de desarrollo (Ctrl+Shift+I) están activas en el instalador. | Activarlas solo si `!app.isPackaged`. Es opcional para una herramienta de formación. |
| E4 | `shell.openExternal` acepta cualquier URL http(s). | Aceptable. Opcionalmente, una lista de dominios permitidos. |

### 4.2 App web
- **`innerHTML`** (`menus.js:1770, 1776, 1831, 2397` y `ayuda.js:63`): se rellena con niveles numéricos formateados y con etiquetas de softkeys que salen de tablas internas. No usan ningún texto escrito por el usuario ni importado, así que hoy no hay riesgo de XSS. Como medida de robustez, se puede construir el `<br>` con nodos (`textContent` + `createElement('br')`) en `menus.js:2397`.
- **Importación de escenarios** (`generador.js:695`): JSON validado con tipos, rangos (frecuencia, potencia, ancho) y número máximo de emisores. Los nombres importados se pintan con `textContent`.
- **Sin Content-Security-Policy.** La app no carga nada externo, así que se puede añadir una CSP estricta sin romper nada, por ejemplo con `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'">`. Antes hay que comprobar si se usan estilos o scripts en línea en `carcasa_fsh4.html`.

### 4.3 Dependencias (`npm audit`)
Logs: [`audit-logs/npm-audit.log`](audit-logs/npm-audit.log), [`audit-logs/npm-audit-resumen.log`](audit-logs/npm-audit-resumen.log) y [`audit-logs/npm-outdated.log`](audit-logs/npm-outdated.log).

| Paquete | Gravedad | ¿Va en el instalador? | Aviso | Corrección |
|---|---|---|---|---|
| **electron 39.8.10** | Alta | **Sí** | Restricciones de sandbox HTML en ventanas emergentes | Electron ≥ 45.6.1 (versión mayor nueva) |
| extract-zip (vía electron) | Alta | No (instalación) | Path traversal con enlaces simbólicos | Se arregla con el Electron nuevo |
| tar | Alta | No (build) | Varias DoS / contención de symlinks | `npm audit fix` |
| glob, minimatch, @electron/asar, app-builder-lib… | Moderada | No (build) | DoS por patrones, `ignore` absoluto | El arreglo propuesto baja electron-builder a 25.x, **no aplicarlo** |
| rimraf, temp, electron-winstaller | Moderada | No (build) | Vía glob | `npm audit fix` |

**Valoración:**
- Solo Electron va dentro del programa instalado.
- Los avisos de Electron 39 afectan a ventanas emergentes de documentos con sandbox. La app deniega todas las ventanas emergentes, así que el impacto real es bajo, pero la versión 39 ya no recibe parches.
- Los demás avisos son de herramientas de empaquetado que solo se ejecutan en esta máquina con entradas propias.

**Acciones:**
1. `npm audit fix`, sin `--force`, para `tar`, `rimraf`, `temp` y `electron-winstaller`.
2. Subir `electron` a `^45` y regenerar el instalador. Después, repasar `npm start` y la apertura del PDF, porque el visor de PDF ha cambiado entre versiones.
3. No aplicar `npm audit fix --force`: bajaría electron-builder de la 26 a la 25.

## 5. PWA y publicación web

- **Service worker** (`app/sw.js`):
  - Estrategia "primero la red" con 4 s de límite y copia guardada para usar sin conexión.
  - Solo atiende peticiones GET del mismo origen y excluye el PDF.
  - Borra las cachés antiguas al activarse.
  - Las pruebas verifican que la lista `FICHEROS` cubre todo lo que carga la página, y la cubre (incluido el nuevo `preguntas.js`).
- **Manifest:** completo, con nombre, `start_url`, `scope`, iconos `any` y `maskable`, idioma `es` y pantalla completa.
- **GitHub Pages** (`.github/workflows/pages.yml`): publica solo `app/` con permisos mínimos (`contents: read`, `pages: write`, `id-token: write`).

| # | Hallazgo | Impacto | Recomendación |
|---|---|---|---|
| W1 | Los enlaces al manual apuntan a `../docs/FSH_OperatingManual_en_FW3.60~1.pdf`. Ese fichero está fuera de `app/` y además en `.gitignore`. | En la versión publicada (GitHub Pages / PWA) los enlaces «Manual x.y · p. N» dan error 404. En Electron y en local sí funcionan. | ✅ **Corregido en 1.3.2:** al cargar por http(s) se comprueba con un `HEAD` si existe el PDF local; si no existe, los enlaces van a la misma edición en la web oficial (`scdn.rohde-schwarz.com/.../FSH_OperatingManual_en_FW3.60~1.pdf`, 14 413 671 bytes, igual que la copia local), con la misma `#page`. El PDF de terceros sigue sin publicarse. |
| W2 | El repositorio no tiene remoto configurado. | El workflow no se ejecuta nunca. | Es informativo: publicarlo es decisión del autor. |

## 6. Build y repositorio

- `package.json`: versión 1.3.0, igual que `FSH4Util.VERSION` (comprobado por las pruebas). `private: true`.
- `dist/` solo contiene los instaladores 1.3.0 (Setup 105 MB y Portable 97,5 MB) y está fuera de git.
- `.gitignore` excluye `*.pdf`, `dist/`, `node_modules/` (417 MB) y `.claude/`. El `.git` ocupa 4,6 MB.

| # | Hallazgo | Recomendación |
|---|---|---|
| B1 | `build.files` incluye `docs/FSH_OperatingManual_en_FW3.60~1.pdf`, que no está en git. En un clon limpio el instalador saldría sin manual y sin avisar. | Documentar en `docs/instalar-windows.md` que hay que copiar el PDF antes de `npm run dist`, o añadir una comprobación previa en un script `predist`. |
| B2 | `.gitattributes` fija `eol=lf`, pero los ficheros de trabajo tienen CRLF y git avisa en cada commit. | Ejecutar una vez `git add --renormalize .` y hacer commit, o configurar el editor para LF. Es solo estético. |
| B3 | Los instaladores no van firmados («no code signing certificate configured»). | Windows SmartScreen avisará al instalar. Es aceptable para uso interno; para distribuirlo, hace falta un certificado de firma de código. |

## 7. Contenido didáctico (preguntas de comprobación)

- Hay 2 o 3 preguntas en cada uno de los 30 escenarios del itinerario. La prueba `prueba_preguntas.js` valida que estén bien formadas, que la opción correcta exista y que el apartado del manual exista.
- Se recalcularon las respuestas numéricas con fórmula: los 14 cálculos coinciden ([`audit-logs/preguntas-calculos.log`](audit-logs/preguntas-calculos.log)). Entre ellos: Channel Power frente a RBW, el ciclo TDMA, las bandas laterales de AM, la longitud eléctrica, la pérdida del RG-58, X_L y X_C, varias ROE, la pérdida de retorno, el adaptador, el IM3, Carson y el exceso de la espuria.
- Las cifras citadas en las explicaciones se contrastaron con `generador.js` y coinciden: el peine de espurias va de −96 a −111 dBm cada 2,4 MHz, y el radioenlace FWA de 3,5 MHz está en 3,47 GHz dentro de una NR de 98 MHz.

## 8. Plan de acción

| Prioridad | Acción | Esfuerzo |
|---|---|---|
| ~~Alta~~ ✅ | ~~Subir Electron a ≥ 45.6.1, regenerar el instalador y probar el visor de PDF (4.3)~~ Hecho en 1.3.1 | Medio |
| ~~Media~~ ✅ | ~~`npm audit fix` sin `--force` (4.3)~~ Hecho en 1.3.1 | Bajo |
| ~~Media~~ ✅ | ~~Enlaces al manual en la versión web (W1)~~ Hecho en 1.3.2: van al PDF oficial de Rohde & Schwarz | Bajo |
| Media | Comprobar el PDF antes de `npm run dist` (B1) | Bajo |
| Baja | Limitar `will-navigate` y `abrirPdf` a las carpetas de la app (E1, E2) | Bajo |
| Baja | Herramientas de desarrollo solo sin empaquetar (E3) | Bajo |
| Baja | Content-Security-Policy en `carcasa_fsh4.html` (4.2) | Bajo |
| Baja | Normalizar los finales de línea (B2) | Bajo |

## 9. Logs capturados

| Fichero | Contenido |
|---|---|
| `audit-logs/npm-test.log` | Salida completa de `npm test` |
| `audit-logs/npm-test.resumen.txt` | Código de salida y duración |
| `audit-logs/sintaxis.log` | `node --check` de cada fichero JS |
| `audit-logs/estatico.log` | Búsqueda de patrones de riesgo y claves de almacenamiento |
| `audit-logs/npm-audit.log` | Salida de `npm audit` |
| `audit-logs/npm-audit-resumen.log` | Avisos por paquete (gravedad, directo o no, corrección) |
| `audit-logs/npm-outdated.log` | Dependencias desactualizadas |
| `audit-logs/preguntas-calculos.log` | Cálculo de nuevo de las respuestas numéricas |
| `audit-logs/npm-audit-fix.log` | Salida de `npm audit fix` |
| `audit-logs/npm-install-electron.log`, `electron-install-js.log` | Instalación de Electron 45.6.1 |
| `audit-logs/humo-electron.js` / `.log` | Prueba de humo de la app de escritorio con Electron 45 |
| `audit-logs/humo-ventana.png`, `humo-visor-pdf.png` | Capturas de la ventana principal y del visor del manual (la del manual, solo en local: es un documento de terceros) |
| `audit-logs/npm-audit-despues.log` | `npm audit` después de las correcciones |
| `audit-logs/npm-test-1.3.1.log`, `npm-dist-1.3.1.log` | Pruebas e instalador de la versión 1.3.1 (el del instalador, solo en local: contiene rutas de la carpeta de usuario) |

## 10. Correcciones aplicadas (v1.3.1)

| Paso | Resultado |
|---|---|
| `npm audit fix` (sin `--force`) | Se quitaron 7 paquetes y se actualizaron otros 7. electron-builder pasa a 26.18.1 |
| `npm install -D electron@^45` | **Electron 45.6.1** (Chromium 156). El binario no se descomprimió dentro de OneDrive y se recuperó con `node node_modules/electron/install.js` |
| `escritorio/main.js` | Sin cambios: las opciones que usa (`contextIsolation`, `sandbox`, `plugins`, `setWindowOpenHandler`, `will-navigate`) siguen igual en la 45 |
| Prueba de humo (`humo-electron.js`) | La ventana carga v1.3.1 con todos los módulos y sin errores de consola. `require` y `process` no existen en la página. El enlace al manual abre el visor del PDF en la página 87 (5.1.8), que se dibuja bien. La navegación fuera de la app se bloquea |
| `npm test` | 155/155 correctas, más la comprobación de versión y la del service worker |
| `npm run dist` | `Simulador-FSH4-Setup-1.3.1.exe` (124 MB) y `Simulador-FSH4-Portable-1.3.1.exe` (113 MB). El ejecutable empaquetado arranca y responde, y el PDF está desempaquetado en `app.asar.unpacked/docs/` |

**Avisos que quedan** (`npm audit` después: 12, 1 alto y 11 moderados). Ninguno va dentro del instalador:

| Paquete | Por qué no se ha corregido |
|---|---|
| `tar` 7.5.x (alto) | Lo exigen `app-builder-lib` y `node-gyp` con `^7`. La corrección está en tar 8, una versión mayor distinta. Solo se usa al empaquetar, con ficheros propios |
| `glob`, `minimatch`, `@electron/asar`, `@electron/universal`, `app-builder-lib`, `dmg-builder` | La única corrección que ofrece npm es **bajar** electron-builder a 25.1.0. La 26.18.1 instalada es la última estable |
| `electron-winstaller`, `temp`, `rimraf`, `electron-builder-squirrel-windows` | Son del destino Squirrel, que este proyecto no usa (solo `nsis` y `portable`) |

Recomendación: revisar `npm audit` cuando salga electron-builder 27 estable, en lugar de forzar `overrides`.
