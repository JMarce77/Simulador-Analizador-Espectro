/* Medidas del modo Spectrum (MEAS > Meas Mode, manual 5.1) y Zero Span (manual 5.2.1.5).
 * Las medidas se hacen con las teclas, como en el equipo, sobre los escenarios del generador. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca, entre, fijarTiempo } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const Med = () => window.FSH4Medidas;
  const G = () => window.FSH4Generador;

  function medir(nombre) {
    A.tecla('btn-meas');
    A.sk(0);                                   // Meas Mode
    A.elegir(nombre);
    A.traza();
    return Med().resultado();
  }
  // Ref Level -10 dBm para la portadora de -3.7 dBm: 10 dB de atenuacion, el punto en que el ruido
  // propio y la distorsion del mezclador quedan equilibrados (ver prueba_fidelidad.js)
  function refCero() {
    A.tecla('btn-ampt'); A.teclear('10', 'GHz/-dBm');
  }
  const bannerTexto = () => ['.power-label', '.power-pill', '.power-unit', '.ch-bw-info']
    .map((s) => document.querySelector(s).textContent).join(' ');

  prueba('MEAS: la tecla abre el menu de la medida y Meas Mode lista las medidas', () => {
    A.tecla('btn-meas');
    igual(A.softkeys()[0].replace(/\s+/g, ''), 'MeasMode', 'primera softkey');
    A.sk(0);
    const ops = A.opciones().map((o) => o.replace(/^\[[ X]\]\s*/, ''));
    ['Spectrum', 'Channel Power', 'Occupied BW', 'ACLR', 'Spectrum Emission Mask', 'Harmonic Distortion', 'Spectrogram']
      .forEach((m) => esperar(ops.indexOf(m) >= 0, 'falta ' + m));
    esperar(A.opciones().some((o) => o === '[X] Channel Power'), 'marca la medida activa');
  });

  prueba('Zero Span: potencia en la frecuencia central frente al tiempo', () => {
    G().seleccionar('laboratorio-libre');
    const tono = G().escenario().emisores[0];
    tono.intermitente = { periodoS: 2, ciclo: 0.5 };
    G().notificarCambio();
    fijarTiempo(10);
    A.tecla('btn-freq'); A.teclear('1', 'GHz/-dBm');
    A.tecla('btn-sweep'); A.sk(1); A.teclear('4', 'GHz/-dBm');          // SWT 4 s
    A.tecla('btn-span'); A.sk(2);                                      // Zero Span
    esperar(E().spanCero, 'zero span activo');
    igual(E().modoOperacion, 'Spectrum', 'Channel Power vuelve a Spectrum');
    esperar(/SWT: 4 s/.test(A.pie()), 'pie con el tiempo de barrido: ' + A.pie());
    const t = A.traza();
    const altos = t.filter((v) => v > -45).length;
    const bajos = t.filter((v) => v < -70).length;
    entre(altos / t.length, 0.4, 0.6, 'fraccion de tiempo con la rafaga');
    entre(bajos / t.length, 0.4, 0.6, 'fraccion de tiempo sin la rafaga');
    // Teclear un span lo desactiva; un span de 0 Hz lo activa
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    esperar(!E().spanCero, 'un span nuevo sale de zero span');
    A.tecla('btn-span'); A.teclear('0', 'MHz/dBm');
    esperar(E().spanCero, 'span 0 = zero span');
    A.tecla('btn-span'); A.sk(1);                                      // Full Span
    esperar(!E().spanCero, 'Full Span sale de zero span');
  });

  prueba('Occupied BW: 99 % de una portadora WCDMA de 3.84 MHz', () => {
    const r = medir('Occupied BW');
    igual(E().menuActivo, 'Occupied BW', 'menu de la medida');
    cerca(E().spanMhz, 19.2, 1e-6, 'span = 5 x Ch BW');
    igual(E().rbw, '100 kHz', 'RBW <= 4 % del canal');
    igual(E().detector, 'RMS', 'detector');
    entre(r.obwHz / 1e6, 3.6, 4.0, 'OBW (MHz)');
    esperar(/^Occ BW: 3\.\d{3} MHz/.test(bannerTexto()), 'barra: ' + bannerTexto());
    A.sk(4); A.teclear('50');                                         // % Power BW
    const r50 = Med().resultado();
    entre(r50.obwHz / 1e6, 1.7, 2.1, 'OBW al 50 % (MHz)');
  });

  prueba('ACLR: canal y adyacentes de WCDMA, y comprobacion de limites', () => {
    refCero();
    const r = medir('ACLR');
    igual(E().rbw, '30 kHz', 'RBW <= Ch BW / 40');
    entre(E().spanMhz, 25, 27.5, 'span que cubre Adj y Alt1');
    cerca(r.totalDbm, -3.7, 0.5, 'potencia del canal (dBm)');
    igual(r.adj.length, 2, 'Adj y Alt1');
    cerca(r.adj[0].inf.dbc, -45, 1.5, 'Adj inferior (dBc)');
    cerca(r.adj[0].sup.dbc, -45, 1.5, 'Adj superior (dBc)');
    esperar(r.adj[1].sup.dbc < -55, 'Alt1 por debajo de -55 dBc: ' + r.adj[1].sup.dbc);
    // Check Channel Limits: pasa con la portadora sana...
    A.sk(3); A.elegir('Check Channel Limits');
    esperar(Med().resultado().pasa, 'pasa los limites');
    // ...y falla si el amplificador fuga mas al canal adyacente
    G().escenario().emisores[0].aclrDbc = -35;
    G().notificarCambio();
    A.traza();
    const r2 = Med().resultado();
    cerca(r2.adj[0].sup.dbc, -35, 1.5, 'Adj con mas fuga');
    esperar(!r2.pasa, 'falla el limite de -45 dBc');
    esperar(/FAIL/.test(bannerTexto()), 'barra con FAIL: ' + bannerTexto());
  });

  prueba('ACLR: varios canales de transmision y Power Display absoluto', () => {
    medir('ACLR');
    A.sk(3); A.elegir('Tx Channels'); A.teclear('2');
    const r = Med().resultado();
    igual(r.tx.length, 2, 'dos canales Tx');
    cerca(r.tx[1].fHz - r.tx[0].fHz, 5e6, 1, 'separados 5 MHz');
    A.sk(4); A.elegir('Absolute');
    esperar(E().aclrRelativo === false, 'absoluto');
  });

  prueba('Spectrum Emission Mask: pasa con la portadora sana y falla con fuga', () => {
    refCero();
    const r = medir('Spectrum Emission Mask');
    esperar(r.completo, 'la mascara cabe en el span');
    esperar(r.pasa, 'pasa: ' + r.tramos.map((t) => t.peor && t.peor.delta.toFixed(1)).join(', '));
    esperar(/SEM: PASS/.test(bannerTexto()), 'barra: ' + bannerTexto());
    G().escenario().emisores[0].aclrDbc = -28;
    G().notificarCambio();
    A.traza();
    const r2 = Med().resultado();
    esperar(!r2.pasa, 'falla con -28 dBc de fuga');
    esperar(r2.tramos.some((t) => !t.pasa && t.peor.delta > 0), 'algun tramo por encima de la mascara');
  });

  prueba('Harmonic Distortion: armonicos del tono del laboratorio y THD', () => {
    G().seleccionar('laboratorio-libre');
    A.tecla('btn-freq'); A.teclear('1', 'GHz/-dBm');
    A.tecla('btn-span'); A.teclear('20', 'MHz/dBm');
    const r = medir('Harmonic Distortion');
    cerca(r.armonicos[0].fHz, 1e9, 20e3, 'fundamental');
    cerca(r.armonicos[1].fHz, 2e9, 40e3, 'segundo armonico');
    cerca(r.armonicos[1].dbc, -30, 1, 'H2 (dBc)');
    cerca(r.thdDb, -30, 1, 'THD (dB) con 2 armonicos');
    esperar(E().spanMhz > 1500, 'el eje se ajusta para ver los armonicos: ' + E().spanMhz);
    A.sk(1); A.teclear('3');                                          // Harmonics = 3
    const r3 = Med().resultado();
    cerca(r3.armonicos[2].dbc, -40, 1.5, 'H3 (dBc)');
    cerca(r3.thdPct, 3.3, 0.3, 'THD (%)');
    esperar(/^THD: \d+\.\d\d %/.test(bannerTexto()), 'barra: ' + bannerTexto());
  });

  prueba('Spectrogram en Spectrum: una linea por barrido, Hold y Clear', () => {
    medir('Spectrogram');
    igual(E().menuActivo, 'Spectrogram', 'menu');
    const esp = Med().espectrograma();
    for (let i = 1; i <= 5; i++) { window.FSH4Grafica.fijarSemilla(100 + i); window.FSH4Grafica.renderizar(); }
    esperar(esp.lineas() >= 5, 'lineas: ' + esp.lineas());
    A.sk(1);                                                          // Hold
    const n = esp.lineas();
    for (let i = 1; i <= 3; i++) { window.FSH4Grafica.fijarSemilla(200 + i); window.FSH4Grafica.renderizar(); }
    igual(esp.lineas(), n, 'en Hold no se añaden lineas');
    A.sk(2);                                                          // Clear
    igual(esp.lineas(), 0, 'Clear vacia el espectrograma');
    A.tecla('btn-span'); A.teclear('5', 'MHz/dBm');
    window.FSH4Grafica.fijarSemilla(300); window.FSH4Grafica.renderizar();
    igual(esp.lineas(), 0, 'Hold sigue activo');
  });

  prueba('La medida activa decide el menu de MEAS y se guarda en los datasets', () => {
    medir('Occupied BW');
    A.tecla('btn-freq');
    A.tecla('btn-meas');
    igual(E().menuActivo, 'Occupied BW', 'MEAS vuelve al menu de la medida');
    medir('Spectrum');
    igual(E().menuActivo, 'Spectrum', 'Spectrum');
    esperar(window.FSH4Medidas.resultado() === null, 'Spectrum no tiene resultado de medida');
  });
})();
