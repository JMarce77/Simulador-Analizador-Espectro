/* Generador RF: laboratorio libre y guia paso a paso para configurar uno mismo el FSH4.
 * Las pruebas siguen la guia pulsando las teclas que indica, asi se comprueba que los
 * pasos que se enseñan son los que de verdad funcionan en el simulador. */
(function () {
  'use strict';
  const { prueba, esperar, igual } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const G = () => window.FSH4Generador;

  const hechos = () => G().guia().filter((p) => p.hecho).length;
  const pendientes = () => G().guia().filter((p) => !p.hecho).map((p) => p.que).join(', ');

  prueba('Laboratorio libre: empieza con un tono y propone como verlo', () => {
    esperar(G().catalogo().some((c) => c.id === 'laboratorio-libre'), 'el catalogo tiene el laboratorio libre');
    G().seleccionar('laboratorio-libre');
    G().elegirObjetivo(0);
    igual(G().escenario().emisores.length, 1, 'señales iniciales');
    const s = G().sugerenciaActual();
    igual(s.modo, 'SPECTRUM', 'modo');
    igual(s.freqGhz, 1, 'centro en el tono (GHz)');
    igual(s.spanMhz, 1, 'span de 1 MHz para un CW');
    igual(s.rbw, '3 kHz', 'RBW');
    igual(s.refDbm, -20, 'Ref Level por encima del tono de -30 dBm');
    esperar(!s.preamp, 'sin preamplificador para una señal fuerte');
  });

  prueba('Laboratorio libre: la sugerencia se adapta a la señal elegida', () => {
    G().seleccionar('laboratorio-libre');
    const esc = G().escenario();
    esc.emisores.push({ nombre: 'Ruido débil', tipo: 'ruido', origen: 'Generador', fcHz: 850e6, anchoHz: 30e6, potenciaDbm: -85 });
    G().notificarCambio();
    G().elegirObjetivo(1);
    const s = G().sugerenciaActual();
    igual(s.freqGhz, 0.85, 'centro');
    igual(s.spanMhz, 100, 'span que abarca los 30 MHz');
    igual(s.rbw, '300 kHz', 'RBW');
    esperar(s.preamp, 'preamplificador para -85 dBm');
    G().restaurar('laboratorio-libre');
    igual(G().escenario().emisores.length, 1, '"Empezar de cero" deja solo el tono');
  });

  prueba('Guia: "Configurar analizador" completa todos los pasos', () => {
    G().seleccionar('tdt-amplificador');
    esperar(hechos() < G().guia().length, 'tras PRESET quedan pasos por hacer');
    G().aplicarSugerencia();
    igual(pendientes(), '', 'pasos sin hacer');
  });

  prueba('Guia: seguirla con las teclas en Interference Analyzer', () => {
    G().seleccionar('tdt-amplificador');
    const total = G().guia().length;
    igual(total, 7, 'pasos: modo, centro, span, RBW, ref, colores del espectrograma, preamp');
    A.tecla('btn-mode');
    A.modo(5, 'Interference Analyzer');
    A.tecla('btn-freq'); A.teclear('840', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('80', 'MHz/dBm');
    A.tecla('btn-bw'); A.sk(1); A.elegir('100 kHz');
    A.tecla('btn-ampt'); A.teclear('40', 'GHz/-dBm');
    A.tecla('btn-meas'); A.sk(5); A.elegir('Spectrogram Reference Level'); A.teclear('40', 'GHz/-dBm');
    A.tecla('btn-meas'); A.sk(5); A.elegir('Spectrogram Level Range'); A.teclear('100');
    A.tecla('btn-ampt'); A.sk(4); A.elegir('Preamp On');
    igual(pendientes(), '', 'pasos sin hacer');
  });

  prueba('Guia: seguirla con las teclas en Distance to Fault', () => {
    G().seleccionar('cable-agua');
    A.tecla('btn-mode'); A.sk(3);
    A.tecla('btn-meas'); A.sk(3); A.elegir('Select Cable Model'); A.elegir('LCF78-50JA');
    A.tecla('btn-meas'); A.sk(4); A.teclear('50');
    A.tecla('btn-freq'); A.teclear('2.14', 'GHz/-dBm');
    A.tecla('btn-span'); A.teclear('400', 'MHz/dBm');
    esperar(pendientes().indexOf('Calibración') >= 0, 'la calibracion sigue pendiente: ' + pendientes());
    A.tecla('btn-meas'); A.sk(1); A.elegir('Calibrate (Open');
    A.completarCal();
    igual(pendientes(), '', 'pasos sin hacer');
  });

  prueba('Guia: el panel marca los pasos hechos y el siguiente', () => {
    G().seleccionar('tdt-amplificador');
    G().mostrarGuia(true);
    const lis = () => Array.from(document.querySelectorAll('#gen-panel .gen-guia .gen-paso'));
    igual(lis().length, 7, 'pasos en el panel');
    igual(document.querySelectorAll('#gen-panel .gen-paso.siguiente').length, 1, 'un unico paso siguiente');
    G().aplicarSugerencia();
    G().pintarPanel();
    igual(document.querySelectorAll('#gen-panel .gen-paso.hecho').length, 7, 'todos hechos');
    esperar(document.querySelector('#gen-panel .gen-guia-fin.hecho'), 'mensaje de analizador configurado');
    G().mostrarGuia(false);
    esperar(!document.querySelector('#gen-panel .gen-guia'), 'la guia se oculta');
  });
})();
