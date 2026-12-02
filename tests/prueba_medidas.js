/* Medidas del modo Spectrum (MEAS > Meas Mode, manual 5.1) y Zero Span (manual 5.2.1.5).
 * Las medidas se hacen con las teclas, como en el equipo, sobre los escenarios del generador. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca, entre, fijarTiempo } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const Med = () => window.FSH4Medidas;
  const G = () => window.FSH4Generador;
  const Est = () => window.FSH4Estado;
  const S = () => window.FSH4Senal;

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
    // aclrDbc del emisor (-50) = ACLR medido en el canal adyacente a 5 MHz, mas la regeneracion
    // propia del analizador con 10 dB de atenuacion (unos -57 dBc): -49.2 dBc
    cerca(r.adj[0].inf.dbc, -49.2, 1, 'Adj inferior (dBc)');
    cerca(r.adj[0].sup.dbc, -49.2, 1, 'Adj superior (dBc)');
    esperar(r.adj[1].sup.dbc < -55, 'Alt1 por debajo de -55 dBc: ' + r.adj[1].sup.dbc);
    // Check Channel Limits: pasa con la portadora sana...
    A.sk(3); A.elegir('Check Channel Limits');
    esperar(Med().resultado().pasa, 'pasa los limites');
    // ...y falla si el amplificador fuga mas al canal adyacente
    G().escenario().emisores[0].aclrDbc = -35;
    G().notificarCambio();
    A.traza();
    const r2 = Med().resultado();
    cerca(r2.adj[0].sup.dbc, -35, 1, 'Adj con mas fuga');
    esperar(!r2.pasa, 'falla el limite de -45 dBc');
    esperar(/FAIL/.test(bannerTexto()), 'barra con FAIL: ' + bannerTexto());
  });

  prueba('ACLR: la fuga del emisor (aclrDbc) es la que se mide en el canal adyacente de cada estandar', () => {
    const casos = [
      { estandar: 'LTE FDD', fcHz: 1.8425e9, anchoHz: 9e6, aclrDbc: -40 },
      // User Std: separacion de 1.3 x el ancho de canal, la misma que supone el modelo
      { estandar: 'Otro', activo: 'User Std', fcHz: 2.4e9, anchoHz: 5e6, aclrDbc: -38 }
      // GSM y CDMA2000 en la prueba siguiente: con canales casi pegados manda el faldon
    ];
    casos.forEach((c) => {
      G().seleccionar('laboratorio-libre');
      const em = { nombre: 'Portadora ' + c.estandar, tipo: 'banda', potenciaDbm: -10, armonicosDbc: [], estandar: c.estandar, fcHz: c.fcHz, anchoHz: c.anchoHz, aclrDbc: c.aclrDbc };
      Object.assign(G().escenario().emisores[0], em);
      G().notificarCambio();
      Est().actualizar({ estandarActivo: c.activo || c.estandar, anchoCanalMhz: c.anchoHz / 1e6, frecuenciaCentroGhz: c.fcHz / 1e9, referenciaDbm: -20 });
      Med().activar('ACLR');
      Est().actualizar({ frecuenciaCentroGhz: c.fcHz / 1e9 });
      // User Std: el ancho y la separacion se teclean (Channel BW y Channel Spacing)
      if (c.activo) Est().actualizar({ anchoCanalMhz: c.anchoHz / 1e6, aclrEspMhz: 1.3 * c.anchoHz / 1e6, spanMhz: 5 * 1.3 * c.anchoHz / 1e6 });
      A.traza();
      const r = Med().resultado();
      cerca(r.adj[0].inf.dbc, c.aclrDbc, 1, c.estandar + ': Adj inferior');
      cerca(r.adj[0].sup.dbc, c.aclrDbc, 1, c.estandar + ': Adj superior');
    });
  });

  prueba('GSM y CDMA2000: bordes suaves; con canales casi pegados el faldon de la modulacion fija el ACLR', () => {
    const dbm = (mw) => 10 * Math.log10(mw);
    const G0 = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) - z * (1 - 0.5 * (1 + erfAprox(z / Math.SQRT2)));
    function erfAprox(x) { const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)); }
    const casos = [
      // borde: desviacion del borde; s: separacion de canales; obw99: ancho ocupado del 99 % (aprox.)
      { estandar: 'GSM', fcHz: 947.4e6, anchoHz: 0.2e6, borde: 20e3, s: 0.2e6, pasoHz: 125e3, aclrDbc: -32,
        dentro: [[0, 0], [100e3, -3]], fuera: 200e3 },
      { estandar: 'CDMA2000', fcHz: 870.03e6, anchoHz: 1.2288e6, borde: 30e3, s: 1.25e6, pasoHz: 628e3, aclrDbc: -45,
        dentro: [[0, 0], [590e3, -1]], fuera: 740e3 }
    ];
    casos.forEach((c) => {
      G().seleccionar('laboratorio-libre');
      Object.assign(G().escenario().emisores[0], { nombre: c.estandar, tipo: 'banda', estandar: c.estandar, fcHz: c.fcHz, anchoHz: c.anchoHz, potenciaDbm: -10, aclrDbc: c.aclrDbc, armonicosDbc: [] });
      G().notificarCambio();
      const esc = S().escenario();
      // La potencia se conserva y el 99 % cabe en el ancho ocupado
      cerca(dbm(S().potenciaBanda(c.fcHz - 5e6, c.fcHz + 5e6, esc)), -10, 0.01, c.estandar + ': potencia total');
      const frac = (m) => S().potenciaBanda(c.fcHz - m, c.fcHz + m, esc) / S().potenciaBanda(c.fcHz - 5e6, c.fcHz + 5e6, esc);
      esperar(frac(c.pasoHz * 0.96) < 0.99 && frac(c.pasoHz * 1.04) > 0.99,
        c.estandar + ': ancho ocupado del 99 % de unos ' + (2 * c.pasoHz / 1e3) + ' kHz (' + frac(c.pasoHz).toFixed(4) + ')');
      // Forma: banda de paso y banda eliminada (densidad con RBW 1 kHz respecto al centro)
      const dens = (df) => { const p = S().potenciaEnRbw(c.fcHz + df, 1e3, esc); return dbm(p.cw + p.ruidosa); };
      const centro = dens(0);
      c.dentro.forEach(([df, db]) => cerca(dens(df) - centro, db, 0.6, c.estandar + ' a ' + df / 1e3 + ' kHz'));
      esperar(dens(c.fuera) - centro < -40, c.estandar + ': por debajo de -40 dB a ' + c.fuera / 1e3 + ' kHz: ' + (dens(c.fuera) - centro).toFixed(1));
      // ACLR: el faldon de la modulacion en el canal adyacente ya pasa del aclrDbc configurado.
      // La traza lo ve a traves del RBW: la gaussiana del filtro se suma en cuadratura a la del borde.
      Est().actualizar({ estandarActivo: c.estandar, frecuenciaCentroGhz: c.fcHz / 1e9, referenciaDbm: -20 });
      Med().activar('ACLR');
      Est().actualizar({ frecuenciaCentroGhz: c.fcHz / 1e9 });
      const sRbw = window.FSH4Util.parsearHz(E().rbw) / (2 * Math.sqrt(2 * Math.LN2));
      const st = Math.sqrt(c.borde * c.borde + sRbw * sRbw);
      const faldon = st * (G0((c.s - c.anchoHz) / st) - G0(c.s / st));
      const enCanal = c.anchoHz - 2 * st * G0(0);
      const esperado = 10 * Math.log10(faldon / enCanal);
      esperar(esperado > c.aclrDbc, c.estandar + ': faldon (' + esperado.toFixed(1) + ') por encima del aclrDbc');
      A.traza();
      const r = Med().resultado();
      cerca(r.adj[0].inf.dbc, esperado, 1, c.estandar + ': ACLR inferior');
      cerca(r.adj[0].sup.dbc, esperado, 1, c.estandar + ': ACLR superior');
    });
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

  // ---------- TDMA Power (manual 5.1.4) ----------
  const trazaEn = (t) => { fijarTiempo(t); return A.traza(); };

  prueba('TDMA Power: rafaga GSM en Zero Span con disparo de video', () => {
    G().seleccionar('gsm-tdma');
    G().aplicarSugerencia();
    igual(E().modoOperacion, 'TDMA Power', 'medida');
    esperar(E().spanCero, 'Zero Span');
    igual(E().estandarActivo, 'GSM', 'estandar GSM/EDGE por defecto');
    igual(E().triggerFuente, 'Trace Video', 'disparo de video');
    cerca(E().tiempoBarridoMs, 1, 1e-9, 'SWT 1 ms');
    cerca(E().tdmaBurstMs, 0.5428, 1e-9, 'Burst Length');
    // Con disparo, la rafaga (577 µs de 1 ms) empieza siempre al principio del barrido
    [10, 10.0021, 10.0377].forEach((t0) => {
      const t = trazaEn(t0);
      esperar(t[2] > -25 && t[330] > -25, `rafaga al principio (t = ${t0}): ${t[2].toFixed(1)}`);
      esperar(t[400] < -60 && t[620] < -60, `sin rafaga al final (t = ${t0})`);
    });
    const r = Med().resultado();
    cerca(r.potenciaDbm, -20, 0.5, 'potencia de la rafaga (dBm)');
    esperar(/^TDMA Power: -20\.\d dBm/.test(bannerTexto()), 'barra: ' + bannerTexto());
    // Burst Length mas corto: la media sigue siendo la de la rafaga
    A.sk(3); A.teclear('200', 'kHz');                                 // kHz = µs
    cerca(E().tdmaBurstMs, 0.2, 1e-9, 'Burst Length 200 µs');
    cerca(Med().resultado().potenciaDbm, -20, 0.5, 'potencia con 200 µs');
    // Un Burst Length mas largo que la rafaga mete tiempo sin señal: la media baja
    A.sk(3); A.teclear('1', 'MHz/dBm');                               // 1 ms = todo el barrido
    esperar(Med().resultado().potenciaDbm < -22, 'media de todo el barrido: ' + Med().resultado().potenciaDbm.toFixed(1));
  });

  prueba('TDMA Power: Free Run, Trigger Delay y salida al teclear un span', () => {
    G().seleccionar('gsm-tdma');
    G().aplicarSugerencia();
    A.tecla('btn-sweep'); A.sk(4);
    esperar(A.opciones().indexOf('[X] Trace Video') >= 0, 'opciones de disparo: ' + A.opciones().join(' / '));
    A.elegir('Free Run');
    igual(E().triggerFuente, 'Free Run', 'Free Run');
    // Sin disparo la rafaga cae donde le toca: en t = 10 s empieza hacia la mitad del barrido
    const libre = trazaEn(10);
    esperar(libre[2] < -60 && libre[600] > -25, 'rafaga desplazada sin disparo');
    // Retardo del disparo: la rafaga se adelanta en pantalla y acaba antes
    A.tecla('btn-sweep'); A.sk(4); A.elegir('Trace Video');
    A.tecla('btn-sweep'); A.sk(4); A.elegir('Trigger Delay');
    A.teclear('100', 'kHz');                                          // 100 µs
    cerca(E().triggerDelayMs, 0.1, 1e-9, 'Trigger Delay');
    const conRetardo = trazaEn(10);
    esperar(conRetardo[2] > -25 && conRetardo[320] < -60, 'con 100 µs de retardo la rafaga acaba hacia 477 µs');
    A.tecla('btn-sweep'); A.sk(4); A.elegir('Video Level');
    A.teclear('70');
    igual(E().triggerVideoPct, 70, 'Video Level');
    // Teclear un span sale del dominio del tiempo y de la medida
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    esperar(!E().spanCero, 'span 10 MHz');
    igual(E().modoOperacion, 'Spectrum', 'TDMA Power vuelve a Spectrum');
  });

  prueba('Rafagas TDMA en Spectrum: cada punto ve la rafaga en su instante; Max Hold la completa', () => {
    G().seleccionar('gsm-tdma');
    Est().actualizar({ frecuenciaCentroGhz: 0.9024, spanMhz: 1, rbw: '30 kHz', vbw: '100 kHz', rbwAuto: false, vbwAuto: false, detector: 'Max Peak', tiempoBarridoMs: 50, autoTiempoBarrido: false, referenciaDbm: -10 });
    A.menu('SPECTRUM');
    const centro = (t) => t.slice(270, 361);                          // ±72 kHz de la portadora
    const encendidos = (t) => centro(t).filter((v) => v > -50).length / centro(t).length;
    const f1 = encendidos(trazaEn(10));
    entre(f1, 0.03, 0.3, 'fraccion de puntos con la rafaga en un barrido');
    A.tecla('btn-trace'); A.sk(0); A.elegir('Max Hold');
    // Un solo reloj que avanza (cambiar de reloj reinicia la traza, como un cambio de escenario)
    const reloj = { t: 10 };
    S().fijarReloj(() => reloj.t);
    // (fijarSemilla reinicia las trazas; siguienteBarrido acumula como el temporizador)
    for (let k = 0; k < 40; k++) { reloj.t = 10 + k * 0.0371; window.FSH4Grafica.siguienteBarrido(); window.FSH4Grafica.renderizar(); }
    const t = window.FSH4Grafica.capturarTrazaActual();
    esperar(encendidos(t) > 0.9, 'Max Hold completa la señal: ' + encendidos(t).toFixed(2));
  });

  // ---------- AM Modulation Depth (manual 5.1.8) ----------
  prueba('AM Modulation Depth: portadora y bandas laterales de un tono al 60 %', () => {
    G().seleccionar('am-profundidad');
    G().aplicarSugerencia();
    igual(E().modoOperacion, 'AM Modulation Depth', 'medida');
    A.traza();
    const r = Med().resultado();
    esperar(r.encontrado, 'encuentra la señal AM');
    cerca(r.portadora.f, 125e6, 20, 'M1 en la portadora');
    cerca(r.inferior.df, -1000, 20, 'D2 a -1 kHz');
    cerca(r.superior.df, 1000, 20, 'D3 a +1 kHz');
    cerca(r.inferior.rel, 20 * Math.log10(0.3), 0.3, 'banda lateral (dBc)');
    cerca(r.profundidadPct, 60, 1.5, 'profundidad (%)');
    esperar(/^Mod Depth: 6\d\.\d %/.test(bannerTexto()), 'barra: ' + bannerTexto());
    // Otra profundidad en el transmisor
    G().escenario().emisores[0].am.profundidadPct = 30;
    G().notificarCambio();
    A.traza();
    cerca(Med().resultado().profundidadPct, 30, 1, 'profundidad al 30 %');
    // Umbral por encima de la portadora: no hay medida
    A.sk(1); A.teclear('10', 'GHz/-dBm');                             // Threshold -10 dBm
    cerca(E().amUmbralDbm, -10, 1e-9, 'Threshold');
    esperar(!Med().resultado().encontrado, 'portadora bajo el umbral');
    esperar(/No AM signal found/.test(bannerTexto()), 'aviso: ' + bannerTexto());
  });

  prueba('AM Modulation Depth: Adjust Settings centra la portadora y ajusta span y RBW', () => {
    G().seleccionar('am-profundidad');
    G().aplicarSugerencia();
    Est().actualizar({ frecuenciaCentroGhz: 0.1250025, spanMhz: 0.02, rbw: '100 Hz', rbwAuto: false });
    A.traza();
    A.sk(2);                                                          // Adjust Settings
    cerca(E().frecuenciaCentroGhz * 1e9, 125e6, 20, 'centro en la portadora (Hz)');
    cerca(E().spanMhz * 1e6, 5000, 200, 'span = 5 x fm (Hz)');
    igual(E().rbw, '100 Hz', 'RBW <= fm / 10');
    A.traza();
    cerca(Med().resultado().profundidadPct, 60, 1.5, 'profundidad tras ajustar');
  });

  // ---------- Spurious Emission (manual 5.1.9) ----------
  prueba('Spurious Emission: rangos con su RBW, limite de -13 dBm y la fuga del oscilador local', () => {
    G().seleccionar('bts-espurias');
    G().aplicarSugerencia();
    igual(E().modoOperacion, 'Spurious Emission', 'medida');
    cerca(E().refOffsetDb, 30, 1e-9, 'Ref Offset del acoplador');
    const t = A.traza();
    const r = Med().resultado();
    igual(r.tramos.length, 5, 'tramos (4 rangos, el de > 1 GHz partido por la portadora)');
    igual(r.tramos.map((x) => x.rbw).join(','), '1 kHz,10 kHz,100 kHz,1 MHz,1 MHz', 'RBW de cada rango');
    const lo = r.tramos[3];
    cerca(lo.hastaHz, 2097.5e6, 1, 'el tramo acaba 12.5 MHz antes de la portadora');
    cerca(lo.peor.fHz, 1950e6, 1e6, 'pico del tramo en la fuga del OL');
    cerca(lo.peor.abs, -8, 1, 'nivel en el conector de la estacion (dBm)');
    esperar(!lo.pasa, 'la fuga supera el limite');
    cerca(r.tramos[2].peor.abs, -36, 1, 'armonico del reloj (dBm)');
    esperar(r.tramos[2].pasa && r.tramos[4].pasa, 'el resto pasa');
    esperar(!r.pasa, 'resultado global FAIL');
    esperar(/^Limit Check: FAIL/.test(bannerTexto()), 'barra: ' + bannerTexto());
    // Cada rango con su RBW: el ruido de 30 MHz-1 GHz (100 kHz) queda ~10 dB por debajo del de > 2.6 GHz (1 MHz)
    const c = window.FSH4Util.rangoFisicoHz(E());
    const idx = (f) => Math.round((f - c.inicio) / (c.fin - c.inicio) * (t.length - 1));
    const mediana = (a, b) => { const v = t.slice(idx(a), idx(b)).sort((x, y) => x - y); return v[Math.floor(v.length / 2)]; };
    entre(mediana(2.7e9, 3.5e9) - mediana(400e6, 900e6), 9, 17, 'ruido con RBW 1 MHz frente a 100 kHz (dB)');
    // Si la banda de la portadora empieza en 1940 MHz, la fuga queda dentro de la exclusion
    A.sk(2); A.teclear('1940', 'MHz/dBm');                            // Carrier Start
    cerca(E().espPortIniMhz, 1940, 1e-9, 'Carrier Start');
    esperar(Med().resultado().pasa, 'pasa con la fuga dentro de la banda excluida');
    // View List quita la tabla
    A.sk(4);
    igual(E().espLista, false, 'View List');
  });
})();
