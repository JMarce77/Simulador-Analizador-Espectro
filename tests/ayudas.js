/* Atajos para manejar el simulador desde las pruebas como lo haria una persona:
 * pulsar softkeys y teclas, elegir opciones de los desplegables y leer la pantalla. */
(function (global) {
  'use strict';

  const E = () => global.FSH4Estado.obtener();

  const A = {
    E,
    // Softkey n (0..5) de la barra inferior
    sk(i) {
      const tabs = document.querySelectorAll('.lcd-softkey-bar .softkey-tab');
      if (!tabs[i]) throw new Error('no hay softkey ' + i);
      tabs[i].click();
    },
    // Tecla fisica por id (btn-marker, btn-ampt...)
    tecla(id) {
      const b = document.getElementById(id);
      if (!b) throw new Error('no existe la tecla ' + id);
      b.click();
    },
    // Elige en el desplegable abierto la primera opcion que contenga el texto
    elegir(textoOpcion) {
      const s = E().subdesplegable;
      if (!s) throw new Error('no hay desplegable abierto para elegir ' + textoOpcion);
      const i = s.opciones.findIndex((o) => o.indexOf(textoOpcion) >= 0);
      if (i < 0) throw new Error('opcion no encontrada: ' + textoOpcion + ' en ' + s.opciones.join('|'));
      global.FSH4Menus.seleccionarOpcionDesplegable(i);
    },
    opciones() {
      const s = E().subdesplegable;
      return s ? s.opciones.slice() : [];
    },
    // Teclea un numero en el campo abierto y lo confirma con la unidad indicada
    teclear(numero, unidad) {
      String(numero).split('').forEach((c) => global.FSH4Menus.escribir(c));
      global.FSH4Menus.confirmar(unidad || 'ENTER');
    },
    menu(clave) {
      global.FSH4Menus.aplicarMenu(clave);
    },
    // Cambia de modo con la tecla MODE: softkey y, si hace falta, opcion del desplegable
    modo(indice, opcion) {
      global.FSH4Menus.aplicarMenu('MODE');
      A.sk(indice);
      if (opcion) A.elegir(opcion);
    },
    cabecera() {
      return ['hw-ref', 'hw-att', 'hw-rbw', 'hw-vbw', 'hw-swt', 'hw-trace', 'hw-trig', 'hw-detect']
        .map((id) => (document.getElementById(id) || {}).textContent || '').join(' | ');
    },
    barraSuperior() {
      const a = document.querySelector('.lcd-topbar > div > span:first-child');
      const b = document.querySelector('.lcd-topbar .std-name');
      return (a ? a.textContent : '') + ' / ' + (b ? b.textContent : '');
    },
    pie() {
      return Array.from(document.querySelectorAll('.lcd-freq-footer span')).map((s) => s.textContent).join(' | ');
    },
    softkeys() {
      return Array.from(document.querySelectorAll('.lcd-softkey-bar .softkey-tab')).map((t) => t.textContent);
    },
    traza() {
      global.FSH4Grafica.renderizar();
      return global.FSH4Grafica.capturarTrazaActual();
    },
    // Nivel en dBm que veria un RBW (Hz) centrado en fMhz
    nivel(fMhz, rbwHz) {
      const S = global.FSH4Senal;
      const p = S.potenciaEnRbw(fMhz * 1e6, rbwHz || 30e3);
      return S.mwADbm(p.cw + p.ruidosa);
    },
    emisor(nombreParcial, efectivo) {
      const S = global.FSH4Senal;
      const esc = efectivo ? S.escenarioEfectivo() : S.escenario();
      const e = esc.emisores.find((x) => x.nombre.indexOf(nombreParcial) >= 0);
      if (!e) throw new Error('no hay emisor ' + nombreParcial);
      return e;
    }
  };

  global.FSH4Ayudas = A;
})(window);
