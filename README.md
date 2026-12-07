# Simulador del analizador R&S FSH4

Simulador de formación del analizador de espectro y redes portátil **Rohde & Schwarz FSH4**
(100 kHz – 3,6 GHz). Reproduce el frontal del equipo, sus menús y sus medidas siguiendo el
manual de operación (firmware 3.60), con un generador de escenarios RF y prácticas guiadas.

Es una página web sin dependencias: HTML, CSS y JavaScript, sin compilar y sin servidor propio.

## Qué incluye

- **Frontal del equipo:** teclas, softkeys F1–F6, rueda, teclado numérico y pantalla.
- **Modos de medida:** Spectrum, Network Analyzer, Distance-to-Fault, Power Meter, Receiver,
  Interference Analyzer, Maps y Digital Modulation.
- **Calibración** con los kits R&S FSH-Z28 / FSH-Z29 y su asistente paso a paso.
- **Generador RF** (panel derecho): 30 escenarios. Incluyen emisoras, telefonía, interferencias,
  cables, antenas y latiguillos. Cada escenario indica cómo conectar el equipo y qué lectura
  esperar.
- **Pantallas:** en PC y tableta horizontal, paneles laterales; en vertical (móvil o tableta),
  la carcasa arriba y los paneles como hoja inferior, con una barra para abrirlos.
- **Ayuda y práctica** (panel izquierdo):
  - explica cada tecla y menú, con enlace a su página del manual;
  - guía las medidas paso a paso, resaltando la tecla que toca pulsar.
  - **itinerario de aprendizaje**: los escenarios ordenados en 7 niveles, de lo básico a los
    retos. Un escenario se supera al completar sus pasos con las teclas (no con «Hazlo por
    mí»), y el progreso se guarda en el navegador.
  - **tres modos de práctica**, con cada vez menos ayuda: *guiado* (todos los pasos y la tecla
    resaltada), *con pistas* (solo el objetivo; las pistas se piden y quedan anotadas) y
    *examen* (sin ayudas, con cronómetro y corrección al entregar). De cada escenario se guarda
    el mejor resultado.
  - **preguntas de comprobación**: al terminar cada escenario, 2 o 3 preguntas cortas (de
    opciones o numéricas, con tolerancia) sobre lo que se ve en pantalla, con la explicación
    y el apartado del manual. Los aciertos se anotan en el itinerario.
- **Sesión:** se guarda entre usos.

Qué es fiel al equipo real y qué es una aproximación se detalla en
[docs/FIDELIDAD.md](docs/FIDELIDAD.md).

## Cómo usarlo

| Dónde | Cómo |
|---|---|
| Navegador del PC | Abrir `app/carcasa_fsh4.html` (Edge o Chrome). |
| Windows, como programa | Instalador generado con Electron: [docs/instalar-windows.md](docs/instalar-windows.md). |
| Android o tableta | App web instalable (PWA), sin conexión: [docs/instalar-android.md](docs/instalar-android.md). |

Al cargar, el analizador está apagado: pulsa **POWER** (tecla amarilla) para encenderlo con
los ajustes de fábrica.

### Generador externo (bus virtual RF)

Otra página web del **mismo origen** (por ejemplo, otra web publicada en `jmarce77.github.io`),
abierta en el mismo navegador, puede enviar portadoras a la entrada RF IN del FSH4 por el
`BroadcastChannel` `rf_lab_bus`:

```js
new BroadcastChannel('rf_lab_bus').postMessage({
  source: 'RIGOL_DG5508_PRO',
  connected: true,                                  // false = generador en standby
  signals: [{ freqHz: 2.1e9, powerDbm: -20 }]       // hasta 64 portadoras CW
});
```

Las portadoras se suman a las del generador de escenarios (como con un combinador), con 0.5 dB de
pérdida del latiguillo, y se ven en todos los modos. Hay que enviar el mensaje al menos cada
500 ms: si deja de llegar, el generador se da por desconectado. Un indicador arriba a la derecha
muestra el estado. No funciona entre la app de Windows y una web, ni entre orígenes distintos.

## Estructura

```
app/                      la app web: lo único que se publica y se empaqueta
  carcasa_fsh4.html       página del simulador (frontal y paneles)
  index.html              redirige al simulador (raíz del sitio publicado)
  manifest.webmanifest    app web instalable: nombre, iconos, pantalla completa
  sw.js                   service worker: uso sin conexión
  css/                    estilos del frontal, la pantalla, el generador y la ayuda
  js/                     módulos del simulador (ver abajo)
  icons/                  iconos de la app
escritorio/               proceso principal de la app de Windows (Electron)
tests/                    pruebas automáticas (tests/LEEME.md)
docs/                     documentación y manual del fabricante (el PDF no va en git)
.github/workflows/        publicación de app/ en GitHub Pages
package.json              Electron, npm test y npm run dist
```

Módulos de `app/js/` (cada uno expone un objeto `window.FSH4...`):

| Fichero | Función |
|---|---|
| `utilidades.js` | Funciones puras comunes y versión del simulador. |
| `estado.js` | Estado del instrumento y ajustes de fábrica. |
| `senal.js` | Modelo de señal: emisores, ruido, cables, DUT y kits de calibración. |
| `rf_externo.js` | Receptor del bus virtual RF: portadoras de un generador externo en RF IN. |
| `grafica.js` | Dibujo de la pantalla: trazas, rejilla, marcadores y diálogos. |
| `controles.js` | Eventos del frontal: teclas, rueda y arranque. |
| `menus.js` | Menús, softkeys y campos de entrada. |
| `modos.js` | Modos de medida y asistente de calibración. |
| `medidas.js` | Medidas de Spectrum: potencia de canal, OBW, ACLR, etc. |
| `transductores.js` | Factores de antena y transductores. |
| `demodulador.js`, `audio.js` | Demodulación AM/FM y sonido. |
| `generador.js` | Panel del generador de escenarios RF. |
| `ayuda_textos.js`, `ayuda.js` | Textos de ayuda y panel de ayuda y práctica. |
| `itinerario.js` | Itinerario de aprendizaje: niveles, modos guiado / pistas / examen y resultados. |
| `preguntas.js` | Preguntas de comprobación de cada escenario y su corrección. |
| `persistencia.js` | Guardar y recuperar la sesión (localStorage). |

## Pruebas

```powershell
npm test
```

Sin Node.js: `powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1`. Necesitan
Microsoft Edge (se ejecutan sin ventana). Detalles en [tests/LEEME.md](tests/LEEME.md).

## Versión

La versión aparece junto al título del panel de ayuda. Está en `package.json` y en
`app/js/utilidades.js` (`VERSION`); las pruebas comprueban que coincidan.

## Manual del fabricante

Los enlaces de la ayuda apuntan a `docs/FSH_OperatingManual_en_FW3.60~1.pdf`, el manual de
operación de Rohde & Schwarz. Es un documento de terceros y no se guarda en el repositorio:
descárgalo de la web del fabricante y colócalo en `docs/` con ese nombre.

Si la página se sirve sin ese fichero (por ejemplo, la versión publicada en GitHub Pages), los
enlaces abren la misma edición del manual en la web de Rohde & Schwarz, en la misma página.

R&S y FSH son marcas de Rohde & Schwarz. Este simulador es un proyecto de formación
independiente.
