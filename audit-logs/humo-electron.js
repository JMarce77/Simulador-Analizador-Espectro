/* Prueba de humo de la app de escritorio: carga escritorio/main.js, espera a la ventana,
 * comprueba la versión, los errores de consola y la apertura del manual PDF, y sale. */
'use strict';
const path = require('path');
const { app, BrowserWindow } = require('electron');

const errores = [];
app.on('web-contents-created', (ev, wc) => {
  wc.on('console-message', (e) => { if (e.level === 'error') errores.push(e.message); });
  wc.on('render-process-gone', (e, d) => errores.push(`render-process-gone: ${d.reason}`));
});

require(path.join(__dirname, '..', 'escritorio', 'main.js'));

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
app.whenReady().then(async () => {
  const salida = { electron: process.versions.electron, chrome: process.versions.chrome };
  try {
    await espera(4000);
    const [win] = BrowserWindow.getAllWindows();
    const wc = win.webContents;
    salida.titulo = win.getTitle();
    salida.version = await wc.executeJavaScript('window.FSH4Util && FSH4Util.VERSION');
    salida.modulos = await wc.executeJavaScript("['FSH4Generador','FSH4Ayuda','FSH4Itinerario','FSH4Preguntas'].filter(m => !window[m]).join(',') || 'todos'");
    salida.contextIsolation = await wc.executeJavaScript('typeof require === "undefined" && typeof process === "undefined"');
    // Enlace al manual: debe abrir una segunda ventana con el visor de PDF
    await wc.executeJavaScript(`(() => { const a = document.createElement('a'); a.href = '../docs/FSH_OperatingManual_en_FW3.60~1.pdf#page=87'; a.target = '_blank'; document.body.appendChild(a); a.click(); a.remove(); })()`);
    await espera(3000);
    const visor = BrowserWindow.getAllWindows().find((w) => w !== win);
    salida.visorPdf = visor ? visor.webContents.getURL().replace(/^.*\/docs\//, 'docs/') : 'NO SE ABRIÓ';
    if (visor) {
      await espera(2000);
      const img = await visor.webContents.capturePage();
      require('fs').writeFileSync(path.join(__dirname, 'humo-visor-pdf.png'), img.toPNG());
      const img2 = await wc.capturePage();
      require('fs').writeFileSync(path.join(__dirname, 'humo-ventana.png'), img2.resize({ width: 800 }).toPNG());
    }
    // Navegar fuera de la app debe bloquearse (esquema no http para no abrir el navegador del sistema)
    await wc.executeJavaScript("location.href = 'ftp://ejemplo.invalid/'; 1").catch(() => {});
    await espera(800);
    salida.navegacionBloqueada = wc.getURL().startsWith('file:');
  } catch (err) {
    errores.push(String(err && err.stack || err));
  }
  salida.erroresConsola = errores;
  process.stdout.write(`${JSON.stringify(salida, null, 2)}\n`);
  app.exit(errores.length ? 1 : 0);
});
