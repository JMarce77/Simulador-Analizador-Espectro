/* Proceso principal de la app de escritorio (Electron) del simulador FSH4.
 *
 * Carga app/carcasa_fsh4.html desde los ficheros de la app (file://), sin barra de menús.
 * - F11 alterna pantalla completa; Ctrl+R recarga; Ctrl+Shift+I abre las herramientas de desarrollo.
 * - Los enlaces al manual (PDF con #page=N) se abren en una ventana propia con el visor de PDF.
 * - Los demás enlaces externos (http/https) se abren en el navegador del sistema.
 * - Las descargas (capturas, escenarios exportados) piden dónde guardarlas.
 * La sesión del simulador (localStorage) se guarda en la carpeta de datos de usuario de la app. */
'use strict';

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, shell, Menu } = require('electron');
const { pathToFileURL, fileURLToPath } = require('url');

const RAIZ = path.join(__dirname, '..');
const PAGINA = path.join(RAIZ, 'app', 'carcasa_fsh4.html');
const ICONO = path.join(RAIZ, 'app', 'icons', 'icono-512.png');

// Una sola instancia: al abrirla otra vez se trae la ventana existente al frente
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let principal = null;

  app.on('second-instance', () => {
    if (!principal) return;
    if (principal.isMinimized()) principal.restore();
    principal.focus();
  });

  // Dentro del paquete .asar el visor de PDF no puede leer el fichero: se usa la copia
  // desempaquetada (asarUnpack en package.json)
  function rutaReal(ruta) {
    const desempaquetada = ruta.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
    return fs.existsSync(desempaquetada) ? desempaquetada : ruta;
  }

  function abrirPdf(url) {
    const u = new URL(url);
    const ruta = rutaReal(fileURLToPath(u));
    if (!fs.existsSync(ruta)) {
      shell.beep();
      return;
    }
    const visor = new BrowserWindow({
      width: 1000,
      height: 900,
      icon: ICONO,
      autoHideMenuBar: true,
      title: 'Manual R&S FSH',
      webPreferences: { plugins: true, contextIsolation: true, sandbox: true }
    });
    visor.setMenu(null);
    visor.loadURL(pathToFileURL(ruta).href + u.hash);
  }

  function atajos(win) {
    win.webContents.on('before-input-event', (ev, input) => {
      if (input.type !== 'keyDown') return;
      const ctrl = input.control || input.meta;
      if (input.key === 'F11') {
        win.setFullScreen(!win.isFullScreen());
        ev.preventDefault();
      } else if (ctrl && !input.shift && input.key.toLowerCase() === 'r') {
        win.webContents.reload();
        ev.preventDefault();
      } else if (ctrl && input.shift && input.key.toLowerCase() === 'i') {
        win.webContents.toggleDevTools();
        ev.preventDefault();
      }
    });
  }

  function crearVentana() {
    principal = new BrowserWindow({
      width: 1600,
      height: 1000,
      minWidth: 900,
      minHeight: 600,
      show: false,
      backgroundColor: '#c4cbd3',
      icon: ICONO,
      title: 'Simulador FSH4',
      autoHideMenuBar: true,
      webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false }
    });
    principal.setMenu(null);
    principal.once('ready-to-show', () => {
      principal.maximize();
      principal.show();
    });
    atajos(principal);

    // Enlaces con target=_blank: PDF del manual en su visor; web externa en el navegador
    principal.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('file:') && /\.pdf(#|$)/i.test(url)) abrirPdf(url);
      else if (/^https?:/i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });
    // La ventana principal no navega fuera del simulador
    principal.webContents.on('will-navigate', (ev, url) => {
      if (url.startsWith('file:') && !/\.pdf(#|$)/i.test(url)) return;
      ev.preventDefault();
      if (/\.pdf(#|$)/i.test(url)) abrirPdf(url);
      else if (/^https?:/i.test(url)) shell.openExternal(url);
    });

    principal.loadFile(PAGINA);
    principal.on('closed', () => { principal = null; });
  }

  Menu.setApplicationMenu(null);
  app.whenReady().then(crearVentana);
  app.on('window-all-closed', () => app.quit());
}
