/* Modos de funcionamiento (tecla MODE): NA, DTF, Power Meter, Receiver,
 * Interference Analyzer, Maps y Digital Modulation. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca, entre, nota } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const M = () => window.FSH4Modos;

  prueba('MODE: menu con los seis modos', () => {
    A.menu('MODE');
    const t = A.softkeys().join(',');
    ['Spectrum', 'Network', 'DigMod', 'Distance', 'Power', 'Receiver'].forEach((n) => esperar(t.indexOf(n) >= 0, 'falta ' + n + ' en ' + t));
  });

  prueba('NA: S21 sin y con calibracion', () => {
    A.modo(1);
    esperar(A.barraSuperior().indexOf('Network Analyzer') === 0, 'barra superior: ' + A.barraSuperior());
    esperar(A.cabecera().indexOf('Uncal') >= 0, 'debe indicar Uncal: ' + A.cabecera());
    let t = A.traza();
    entre(t[315], -2, 2, 'S21 sin calibrar en el centro (dB)');
    esperar(t[0] < -40, 'S21 en el borde debe estar atenuado: ' + t[0]);
    A.sk(1); A.elegir('Full 2-Port');
    A.completarCal();
    t = A.traza();
    cerca(t[315], -0.77, 0.5, 'S21 calibrado en el centro (dB)');
    esperar(E().estadoBarridoTexto.indexOf('Calibration Done') >= 0, 'mensaje: ' + E().estadoBarridoTexto);
  });

  prueba('NA: formatos VSWR, Smith, Mag+Phase, Group Delay, voltimetro', () => {
    A.modo(1);
    A.sk(1); A.elegir('Full 2-Port');
    A.completarCal();
    A.sk(2); A.elegir('Reflection Port 1');
    A.sk(3); A.elegir('VSWR');
    entre(A.traza()[315], 1, 1.5, 'VSWR en banda');
    A.sk(3); A.elegir('Smith Chart'); A.traza();
    A.sk(3); A.elegir('Magnitude + Phase'); A.traza();
    A.sk(2); A.elegir('Transmission Fwd');
    A.sk(3); A.elegir('Group Delay');
    entre(A.traza()[315], 10, 30, 'retardo de grupo en el centro (ns)');
    A.sk(3); A.elegir('Phase');
    A.sk(0); A.elegir('Vector Voltmeter'); A.traza();
    A.sk(0); A.elegir('Scalar');
    igual(M().ajustes().NA.cfg.formato, 'Magnitude', 'el modo escalar solo admite magnitud');
  });

  prueba('NA: AMPT propio y ajustes conservados al cambiar de modo', () => {
    A.modo(1);
    A.menu('MOD_AMPT'); A.teclear('20', 'MHz/dBm');
    igual(E().referenciaDbm, 20, 'referencia en NA');
    A.modo(0);
    esperar(E().referenciaDbm !== 20, 'Spectrum recupera su propia referencia');
    A.modo(1);
    igual(E().referenciaDbm, 20, 'NA recupera su referencia');
    A.tecla('btn-ampt');
    igual(E().menuActivo, 'Amplitude', 'AMPT en NA');
  });

  prueba('DTF: reflexiones del cable y modelo de cable', () => {
    A.modo(3);
    esperar(A.barraSuperior().indexOf('Distance-to-Fault') === 0, 'barra superior: ' + A.barraSuperior());
    const t = A.traza();
    let mx = -1e9, im = 0;
    t.forEach((v, i) => { if (i > 400 && v > mx) { mx = v; im = i; } });
    cerca(im / 630 * 40, 35, 0.5, 'distancia del conector lejano (m)');
    A.sk(1); A.elegir('Calibrate');
    A.completarCal();
    const l = M().listaDtf();
    igual(l.length, 2, 'numero de reflexiones');
    cerca(l[0].x, 3.2, 0.1, 'primera reflexion (m)');
    cerca(l[1].x, 35, 0.1, 'segunda reflexion (m)');
    cerca(-20 * Math.log10(l[1].mag), 19, 1, 'RL de la segunda reflexion (dB)');
    // Con otro modelo de cable cambia el factor de velocidad y por tanto la distancia aparente
    A.sk(3); A.elegir('Select Cable Model'); A.elegir('RG213');
    cerca(M().listaDtf()[1].x, 26.25, 0.3, 'distancia con RG213 (m)');
    A.sk(3); A.elegir('Select Cable Model'); A.elegir('LCF12-50J');
    A.sk(4); A.teclear('50');
    igual(M().ajustes().DTF.cfg.longitudM, 50, 'longitud de cable');
    A.sk(5);
    esperar(A.opciones().join('/').indexOf('RL 19.0 dB') >= 0, 'lista de picos: ' + A.opciones().join(' / '));
    window.FSH4Menus.cancelar();
  });

  prueba('DTF: submodos Reflection y Spectrum', () => {
    A.modo(3);
    A.sk(1); A.elegir('Calibrate');
    A.completarCal();
    A.sk(0); A.elegir('Reflection');
    entre(A.traza()[315], -40, -15, 'return loss a 2.1 GHz (dB)');
    A.sk(0); A.elegir('Spectrum');
    esperar(A.cabecera().indexOf('RBW') >= 0, 'cabecera de espectro: ' + A.cabecera());
    A.sk(0); A.elegir('DTF');
  });

  prueba('Power Meter: lectura, referencia y preamplificador', () => {
    A.modo(4);
    cerca(M().lecturaPm().dbm, -3.71, 0.3, 'potencia WCDMA (dBm)');
    A.sk(3); A.sk(4);
    esperar(E().estadoBarridoTexto.indexOf('Reference') >= 0, 'mensaje: ' + E().estadoBarridoTexto);
    A.menu('PM_AMPT'); A.sk(2); A.elegir('Preamp On');
    igual(E().preamp, true, 'preamplificador');
  });

  prueba('Preamp de Power Meter no pasa a Spectrum', () => {
    A.modo(4);
    A.menu('PM_AMPT'); A.sk(2); A.elegir('Preamp On');
    A.modo(0);
    igual(E().preamp, false, 'preamp en Spectrum');
    A.modo(4);
    igual(E().preamp, true, 'preamp en Power Meter');
  });

  prueba('Receiver: frecuencia fija y scan', () => {
    A.modo(5, 'Receiver Mode');
    esperar(A.barraSuperior().indexOf('Receiver') === 0, 'barra superior: ' + A.barraSuperior());
    A.sk(2); A.elegir('RMS');
    A.sk(1);
    const t = A.traza();
    entre(Math.max.apply(null, t), -25, -10, 'maximo del scan (dBm)');
    esperar(Math.min.apply(null, t) < -80, 'el scan debe mostrar el suelo de ruido');
    A.sk(0);
  });

  prueba('Interference Analyzer: espectrograma y modo diferencia', () => {
    A.modo(5, 'Interference Analyzer');
    esperar(A.barraSuperior().indexOf('Interference Analyzer') === 0, 'barra superior: ' + A.barraSuperior());
    A.sk(3); A.sk(2);
    igual(E().traceMath, 'Trace-Memory', 'modo diferencia');
    A.sk(1); A.traza();
  });

  prueba('Espectrograma: escala de colores propia y límites en la traza (manual 5.1.11.3 y 5.2.8)', () => {
    A.tecla('btn-preset');
    A.modo(5, 'Interference Analyzer');
    igual(E().spgmRefDbm, 30, 'referencia del espectrograma por defecto');
    igual(E().spgmRangoDb, 150, 'rango del espectrograma por defecto');
    A.tecla('btn-meas'); A.sk(5);
    esperar(A.opciones().join('|').indexOf('Spectrogram Level Range') >= 0, 'menú Spectrogram Settings: ' + A.opciones().join(', '));
    A.elegir('Spectrogram Reference Level'); A.teclear('60', 'GHz/-dBm');
    A.tecla('btn-meas'); A.sk(5); A.elegir('Spectrogram Level Range'); A.teclear('40');
    igual(E().spgmRefDbm, -60, 'referencia del espectrograma');
    igual(E().spgmRangoDb, 40, 'rango del espectrograma');
    A.tecla('btn-ampt'); A.teclear('20', 'GHz/-dBm');
    igual(E().spgmRefDbm, -60, 'el Ref Level de AMPT no cambia la escala del espectrograma');
    igual(E().referenciaDbm, -20, 'ni la escala del espectrograma el Ref Level');

    // Upper Limit en la vista Spectrogram: se comprueba con la traza de arriba
    A.tecla('btn-meas'); A.sk(1);
    igual(window.FSH4Modos.ajustes().IA.cfg.vista, 'Spectrogram', 'vista Spectrogram');
    A.tecla('btn-lines'); A.sk(1); A.elegir('Threshold'); A.teclear('150', 'GHz/-dBm');
    E().limiteResultado = null;
    A.traza();
    igual(E().limiteResultado, 'Fail', 'todo el ruido supera -150 dBm');
    A.tecla('btn-lines'); A.sk(1); A.elegir('Threshold'); A.teclear('20', 'MHz/dBm');
    A.traza();
    igual(E().limiteResultado, 'Pass', 'nada supera +20 dBm');
    A.tecla('btn-lines'); A.sk(1); A.elegir('Unselect Limit');
    A.traza();
    igual(E().limiteResultado, null, 'sin límite no hay comprobación');

    // Spectrum: el espectrograma de MEAS tiene el mismo menú
    A.tecla('btn-preset');
    A.tecla('btn-mode'); A.sk(0);
    A.tecla('btn-meas'); A.sk(0); A.elegir('Spectrogram');
    A.tecla('btn-meas'); A.sk(3);
    esperar(A.opciones().join('|').indexOf('Spectrogram Reference Level') >= 0, 'Spectrum › Spectrogram › Spgm Settings');
    A.tecla('btn-preset');
  });

  prueba('Maps: pantalla de geoetiquetado', () => {
    A.modo(5, 'Maps');
    A.sk(2);
    esperar(A.barraSuperior().indexOf('Maps') === 0, 'barra superior: ' + A.barraSuperior());
  });

  prueba('DigMod WCDMA: metricas y todas las vistas', () => {
    A.modo(2, '3GPP WCDMA BTS');
    const m = M().metricasDM();
    igual(m.sync, true, 'sincronizado');
    cerca(m.potencia, -3.7, 0.5, 'potencia (dBm)');
    entre(m.evm * 100, 1, 5, 'EVM (%)');
    nota(`P=${m.potencia.toFixed(1)} dBm  EVM=${(m.evm * 100).toFixed(2)} %  SINR=${m.sinrDb.toFixed(1)} dB`);
    ['Code Domain Power', 'CDP Table', 'Scrambling Codes', 'Limits', 'Spectrum Overview', 'Result Summary'].forEach((r) => {
      A.sk(0); A.elegir(r); A.traza();
    });
    A.sk(1); A.elegir('EVM in dB');
    A.sk(2);
    esperar(E().estadoBarridoTexto.indexOf('Level Adjusted') >= 0, 'Level Adjust: ' + E().estadoBarridoTexto);
  });

  prueba('DigMod Spectrum Overview: cabecera y pie de Spectrum (manual 11.2)', () => {
    A.modo(2, '3GPP WCDMA BTS');
    A.sk(0); A.elegir('Spectrum Overview');
    const c = A.cabecera();
    esperar(c.indexOf('RBW') >= 0 && c.indexOf('SWT') >= 0, 'cabecera: ' + c);
    esperar(c.indexOf('Result:') < 0, 'sin la cabecera de DigMod: ' + c);
    esperar(A.pie().indexOf('Span') >= 0, 'pie: ' + A.pie());
    esperar(A.barraSuperior().indexOf('Digital Modulation') === 0, 'barra superior: ' + A.barraSuperior());
  });

  prueba('DigMod LTE sin portadora LTE: no sincroniza', () => {
    A.modo(2, 'LTE FDD BTS');
    igual(M().metricasDM().sync, false, 'sync');
    A.sk(0); A.elegir('Constellation');
    A.sk(5); A.elegir('MIMO 2x2');
  });

  prueba('Tecla sin funcion en el modo: aviso y menu intacto', () => {
    A.modo(2, '3GPP WCDMA BTS');
    const antes = E().menuActivo;
    A.tecla('btn-marker');
    esperar(E().estadoBarridoTexto.indexOf('Key not available') >= 0, 'mensaje: ' + E().estadoBarridoTexto);
    igual(E().menuActivo, antes, 'menu');
  });

  prueba('Vuelta a Spectrum recupera frecuencia y span', () => {
    A.modo(1);
    A.modo(0);
    cerca(E().frecuenciaCentroGhz, 2.1, 1e-9, 'centro (GHz)');
    cerca(E().spanMhz, 10, 1e-9, 'span (MHz)');
    esperar(A.barraSuperior().indexOf('Channel Power') === 0 || A.barraSuperior().indexOf('Spectrum') === 0, 'barra superior: ' + A.barraSuperior());
  });

  prueba('Dataset guardado recuerda el modo', () => {
    A.modo(1);
    A.menu('SAVE_RECALL'); A.sk(0);
    const ds = E().datasetsGuardados[E().datasetsGuardados.length - 1];
    igual(ds && ds.modo, 'NA', 'modo del dataset');
  });
})();
