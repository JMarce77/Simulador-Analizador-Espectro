/* Maquetado según la pantalla: escritorio (paneles laterales) y vertical, móvil o tableta (carcasa
 * arriba, barra inferior y paneles como hoja inferior). La ventana de las pruebas no se puede
 * redimensionar: se sustituyen las medidas que lee el ajuste de la carcasa. */
(function () {
  'use strict';
  const { prueba, esperar, igual } = window.FSH4Pruebas;
  const C = () => window.FSH4Carcasa;
  const raiz = document.documentElement;

  // Simula una ventana de ancho x alto mientras se ejecuta fn
  function conVentana(ancho, alto, fn) {
    Object.defineProperty(raiz, 'clientWidth', { configurable: true, get: () => ancho });
    Object.defineProperty(raiz, 'clientHeight', { configurable: true, get: () => alto });
    try {
      C().ajustar();
      fn();
    } finally {
      delete raiz.clientWidth;
      delete raiz.clientHeight;
      document.querySelectorAll('.ay-panel.abierto, .gen-panel.abierto').forEach((p) => p.classList.remove('abierto'));
      C().ajustar();
    }
  }
  // El observador de los paneles es asíncrono: se ajusta a mano tras abrir o cerrar
  function pulsar(sel) {
    document.querySelector(sel).click();
    C().ajustar();
  }
  const escala = () => {
    const m = /scale\(([\d.]+)\)/.exec(document.getElementById('rs-fsh4-chassis').style.transform);
    return m ? Number(m[1]) : 1;
  };

  prueba('Maquetado: en un móvil en vertical la carcasa ocupa el ancho y hay barra inferior', () => {
    conVentana(375, 812, () => {
      esperar(C().vertical() && raiz.classList.contains('vertical'), 'disposición vertical');
      const e = escala();
      esperar(Math.abs(e * 560 - (375 - 8)) < 2, `la carcasa ocupa el ancho (escala ${e})`);
      igual(getComputedStyle(document.querySelector('.barra-movil')).display, 'flex', 'barra inferior visible');
      igual(getComputedStyle(document.querySelector('.ay-tab')).display, 'none', 'sin pestañas laterales');
      igual(document.querySelectorAll('.barra-movil [data-panel]').length, 2, 'un botón por panel');
    });
    esperar(!raiz.classList.contains('vertical'), 'al volver a la ventana real se quita');
  });

  prueba('Maquetado: en vertical los paneles se abren como hoja inferior, uno cada vez', () => {
    conVentana(375, 812, () => {
      pulsar('.barra-movil [data-panel="ayuda"]');
      const ayuda = document.getElementById('ay-panel');
      esperar(ayuda.classList.contains('abierto'), 'la barra abre la ayuda');
      const g = C().geometria();
      const z = C().zonaPanel();
      igual(z.top + z.height, 812, 'la hoja llega al borde inferior');
      esperar(z.height >= 812 * 0.42 - 1, `la hoja tiene sitio (${z.height} px)`);
      esperar(g.top + g.height <= z.top, 'la hoja no tapa la carcasa');
      window.FSH4Ayuda.actualizar();
      igual(ayuda.style.top, `${z.top}px`, 'el panel se coloca en la zona de la hoja');
      igual(Math.round(ayuda.getBoundingClientRect().width), Math.round(raiz.getBoundingClientRect().width), 'todo el ancho');

      document.querySelector('.gen-tab').click();   // lo que hace el botón «Generador RF»
      C().ajustar(document.getElementById('gen-panel'));
      esperar(document.getElementById('gen-panel').classList.contains('abierto'), 'abre el generador');
      esperar(!ayuda.classList.contains('abierto'), 'y cierra la ayuda: solo cabe una hoja');

      // En la hoja baja nada se aplasta: el display FREQ / LEVEL se ve entero y la hoja se desplaza
      const gen = document.getElementById('gen-panel');
      gen.style.transition = 'none';                // sin la animación de la altura
      try {
        window.FSH4Generador.pintarPanel();
        window.dispatchEvent(new Event('resize'));   // el panel toma la zona de la hoja
        const cuerpo = gen.querySelector('.gen-body');
        const alto = Math.round(cuerpo.getBoundingClientRect().height);
        esperar(alto <= C().zonaPanel().height + 1, `la hoja del generador cabe en su zona (${alto} de ${C().zonaPanel().height} px)`);
        const display = gen.querySelector('.gen-display');
        esperar(display.clientHeight >= display.scrollHeight - 1, `display del generador entero (${display.clientHeight} de ${display.scrollHeight} px)`);
        esperar(cuerpo.scrollHeight > cuerpo.clientHeight, 'el contenido sobrante se ve desplazando la hoja');
      } finally {
        gen.style.transition = '';
      }
    });
  });

  prueba('Maquetado: en escritorio y en tableta horizontal se mantienen los paneles laterales', () => {
    conVentana(1366, 768, () => {
      esperar(!C().vertical(), 'pantalla ancha: sin disposición vertical');
      igual(getComputedStyle(document.querySelector('.barra-movil')).display, 'none', 'sin barra inferior');
      pulsar('.ay-tab');
      const z = C().zonaPanel();
      const g = C().geometria();
      igual(Math.round(z.height), Math.round(Math.min(768, g.height)), 'el panel tiene la altura de la carcasa');
    });
    conVentana(812, 375, () => {
      esperar(!C().vertical() && raiz.classList.contains('pantalla-baja'), 'móvil en horizontal: pantalla baja');
      pulsar('.ay-tab');
      const z = C().zonaPanel();
      igual(z.top, 0, 'el panel empieza arriba');
      igual(z.height, 375, 'y ocupa todo el alto');
    });
  });
})();
