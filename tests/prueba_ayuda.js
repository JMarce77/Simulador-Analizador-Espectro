/* Panel de Ayuda y Práctica: ayuda contextual con enlaces al manual y práctica guiada con
 * la tecla que toca pulsar resaltada. */
(function () {
  'use strict';
  const { prueba, esperar, igual } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const Ay = () => window.FSH4Ayuda;
  const Tx = () => window.FSH4AyudaTextos;
  const G = () => window.FSH4Generador;
  const Mo = () => window.FSH4Modos;
  const Mn = () => window.FSH4Menus;

  prueba('Ayuda: todos los apartados citados existen y enlazan con su pagina del PDF', () => {
    const tx = Tx();
    const citas = [];
    ['MODOS', 'MENUS', 'SOFTKEYS', 'TECLAS'].forEach((g) => Object.keys(tx[g]).forEach((k) => citas.push([g, k, tx[g][k].sec])));
    citas.push(['CAMPO', '', tx.CAMPO.sec], ['DESPLEGABLE', '', tx.DESPLEGABLE.sec]);
    citas.forEach(([g, k, sec]) => esperar(!!tx.SECCIONES[sec], `${g} ${k}: el apartado ${sec} no esta en la tabla`));
    const s = Ay().seccion('9.5.1.1');
    igual(s.pagina, 231, 'la carta de Smith esta en la pagina 231 del manual');
    esperar(/#page=233$/.test(s.url) && /FSH_OperatingManual/.test(s.url), 'enlace al PDF en su pagina: ' + s.url);
  });

  prueba('Ayuda: sin el PDF local, los enlaces van al manual en la web del fabricante', () => {
    // Abierta desde el disco (como en estas pruebas y en la app de escritorio): el PDF local
    esperar(!Ay().manualWeb(), 'con file: se usa el PDF local');
    esperar(/^\.\.\/docs\/FSH_OperatingManual_en_FW3\.60~1\.pdf#page=87$/.test(Ay().urlManual(87)), 'local: ' + Ay().urlManual(87));
    // Sitio publicado sin el PDF: la misma edición en scdn.rohde-schwarz.com, en la misma página
    Ay().usarManualWeb(true);
    try {
      igual(Ay().seccion('5.1.8').url, `${Tx().PDF_WEB}#page=87`, 'apartado 5.1.8 en la web');
      esperar(/^https:\/\/scdn\.rohde-schwarz\.com\/.*\/FSH_OperatingManual_en_FW3\.60~1\.pdf$/.test(Tx().PDF_WEB), 'URL oficial del fabricante');
      igual(Tx().PDF_WEB.split('/').pop(), Tx().PDF.split('/').pop(), 'misma edición que el PDF local');
      Ay().abrir('ayuda');
      Ay().actualizar();
      const enlaces = Array.from(document.querySelectorAll('#ay-panel a[href*=".pdf"]'));
      esperar(enlaces.length > 0, 'la ayuda tiene enlaces al manual');
      igual(enlaces.filter((a) => a.getAttribute('href').indexOf(Tx().PDF_WEB) !== 0).length, 0, 'todos los enlaces van a la web');
      esperar(enlaces.some((a) => /web de Rohde/.test(a.title)), 'el título avisa de que se abre en la web del fabricante');
    } finally {
      Ay().usarManualWeb(false);
      Ay().cerrar();
    }
    esperar(/^\.\.\/docs\//.test(Ay().seccion('5.1.8').url), 'vuelve al PDF local');
  });

  prueba('Ayuda: cada softkey de cada menu tiene su explicacion', () => {
    const faltan = [];
    const sinMenu = [];
    const revisar = (modo, menus) => {
      Mo().activar(modo);
      menus.forEach((k) => {
        Mn().aplicarMenu(k);
        const c = Ay().contexto();
        if (!c.textoMenu) sinMenu.push(`${modo}:${k}`);
        c.softkeys.forEach((s) => { if (s.etiqueta && !s.texto) faltan.push(`${k}|${s.etiqueta}`); });
      });
    };
    revisar('SPECTRUM', ['SPECTRUM', 'CH_POWER', 'STANDARD', 'AMPT', 'BW', 'FREQ', 'SPAN', 'SWEEP', 'TRACE', 'SAVE_RECALL', 'USER',
      'MARKER', 'MKR', 'SETUP', 'LINES', 'MODE', 'OBW', 'ACLR', 'SEM', 'HARM', 'SPGM', 'TDMA', 'AMMOD', 'SPUR']);
    revisar('NA', ['NA_MEAS', 'NA_ZOOM', 'NA_BW', 'MOD_AMPT', 'TRACE', 'MARKER']);
    revisar('DTF', ['DTF_MEAS', 'MOD_AMPT']);
    revisar('PM', ['PM_MEAS', 'PM_FREQ', 'PM_AMPT', 'PM_SWEEP']);
    revisar('RX', ['RX_MEAS', 'RX_FREQ', 'RX_BW', 'RX_SWEEP']);
    revisar('IA', ['IA_MEAS']);
    revisar('MAPS', ['MAPS_MEAS']);
    revisar('DIGMOD', ['DM_MEAS']);
    // Con la carta de Smith cambian dos softkeys (Marker Mode y Zoom)
    Object.assign(Mo().ajustes().NA.cfg, { medida: 'Vector', resultado: 'S11', formato: 'Smith Chart' });
    revisar('NA', ['TRACE', 'MARKER']);
    igual(faltan.join(', '), '', 'softkeys sin explicacion');
    igual(sinMenu.join(', '), '', 'menus sin explicacion');
    // El mismo texto de softkey se explica segun el menu
    Mo().activar('NA');
    Mn().aplicarMenu('NA_MEAS');
    esperar(/Scalar/.test(Ay().contexto().softkeys[0].texto), 'Meas Mode del analizador de redes: ' + Ay().contexto().softkeys[0].texto);
    Mn().aplicarMenu('MARKER');
    esperar(/Smith/.test(Ay().contexto().softkeys[5].texto), 'Marker Mode con la carta de Smith');
    Mo().activar('SPECTRUM');
  });

  prueba('Ayuda: modo, menu, campo de entrada, desplegable y buscador', () => {
    Ay().abrir('ayuda');
    A.tecla('btn-freq');
    let c = Ay().contexto();
    igual(c.modo, 'SPECTRUM', 'modo');
    esperar(c.campo, 'FREQ abre el campo de la frecuencia central');
    Ay().actualizar();
    const texto = () => document.getElementById('ay-panel').textContent;
    esperar(/Campo de entrada abierto/.test(texto()), 'tarjeta del campo de entrada');
    esperar(/Center Freq/.test(texto()) && /Manual 5\.2\.1\.1 · p\. 106/.test(texto()), 'softkey Center Freq con su apartado y pagina');
    A.tecla('btn-bw'); A.sk(1);
    c = Ay().contexto();
    esperar(!!c.desplegable && c.desplegable.titulo === 'RBW', 'desplegable RBW abierto');
    Ay().actualizar();
    esperar(/Desplegable «RBW»/.test(texto()), 'tarjeta del desplegable');
    Mn().cancelar();
    const r = Ay().buscar('smith');
    esperar(r.some((x) => x.nombre === 'Marker Mode') && r.some((x) => x.nombre === 'Zoom Factor'), 'el buscador encuentra Marker Mode y Zoom Factor');
    igual(Ay().buscar('x').length, 0, 'busqueda de menos de 2 letras');
    Ay().cerrar();
    igual(Ay().abierto(), false, 'panel cerrado');
  });

  prueba('Practica: pasos del escenario, tecla resaltada y avance al pulsarla', () => {
    G().seleccionar('smith-rl-serie');
    Ay().abrir('practica');
    let p = Ay().practica();
    igual(p.info.id, 'smith-rl-serie', 'escenario del generador');
    esperar(p.pasos.length >= 6 && !p.completo, `pasos pendientes: ${p.hechos} de ${p.pasos.length}`);
    igual(p.siguiente.que, 'Modo Network Analyzer', 'primer paso');
    igual(Ay().teclasPaso(p.siguiente).join(','), 'btn-mode', 'resalta la tecla MODE');
    Ay().actualizar();
    esperar(document.getElementById('btn-mode').classList.contains('ay-resaltada'), 'MODE resaltada en el frontal');
    // Con el menu MODE en pantalla, resalta la softkey del analizador de redes
    A.tecla('btn-mode');
    igual(Ay().teclasPaso(p.siguiente).join(','), 'btn-f2,softkey:1', 'resalta F2 (Network Analyzer)');
    A.sk(1);
    p = Ay().practica();
    esperar(p.pasos[0].hecho, 'el paso del modo queda hecho');
    // Campo abierto: resalta la tecla de unidad
    const pasoFreq = p.pasos.find((x) => /^Frecuencia central/.test(x.que));
    A.tecla('btn-freq');
    igual(Ay().teclasPaso(pasoFreq).join(','), 'btn-unit-ghz', 'con el campo abierto, la tecla GHz');
    Mn().cancelar();
    // Hazlo por mi completa todos los pasos y quita el resaltado
    G().aplicarSugerencia();
    Ay().actualizar();
    p = Ay().practica();
    esperar(p.completo, 'configurado');
    igual(document.querySelectorAll('.ay-resaltada').length, 0, 'sin teclas resaltadas al terminar');
    esperar(/Analizador configurado/.test(document.getElementById('ay-panel').textContent), 'mensaje final con como verlo');
    Ay().cerrar();
    igual(document.querySelectorAll('.ay-resaltada').length, 0, 'al cerrar el panel no queda nada resaltado');
  });
})();
