/* Fidelidad del modelo frente a la hoja de datos del R&S FSH4 (version 15.01, julio 2013):
 * DANL con y sin preamplificador, ruido de fase, intermodulacion y armonicos del propio
 * analizador, compresion y avisos de sobrecarga. Ver docs/FIDELIDAD.md. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca, entre } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const S = () => window.FSH4Senal;
  const G = () => window.FSH4Generador;
  const Est = () => window.FSH4Estado;

  const mw = (dbm) => Math.pow(10, dbm / 10);
  const dbm = (v) => 10 * Math.log10(v);

  // Laboratorio libre con un tono limpio (sin armonicos del generador)
  function tono(fHz, potenciaDbm) {
    G().seleccionar('laboratorio-libre');
    const t = G().escenario().emisores[0];
    Object.assign(t, { fcHz: fHz, potenciaDbm, armonicosDbc: [] });
    G().notificarCambio();
    return t;
  }
  function ajustar(cambios) {
    Est().actualizar(Object.assign({ rbwAuto: false, vbwAuto: false }, cambios));
  }
  function attManual(db) {
    ajustar({ attModo: 'Manual', atenuacionDb: db, atenuacionManual: true });
  }
  // Punto de la traza (0..630) que corresponde a fHz con el centro y el span actuales
  function indice(fHz) {
    const c = E().frecuenciaCentroGhz * 1e9;
    const s = E().spanMhz * 1e6;
    return Math.round(((fHz - (c - s / 2)) / s) * (window.FSH4Grafica.PUNTOS_TRAZA - 1));
  }
  // Media en potencia de los puntos [i0, i1] de la traza
  function mediaDbm(t, i0, i1) {
    let s = 0;
    for (let i = i0; i <= i1; i++) s += mw(t[i]);
    return dbm(s / (i1 - i0 + 1));
  }

  prueba('DANL: cifras tipicas de la hoja de datos por bandas y con preamplificador', () => {
    const d = (f, pre, att) => S().danlDbmHz({ preamp: pre, atenuacionDb: att || 0 }, f);
    igual(d(500e3), -125, '100 kHz-1 MHz sin preamp');
    igual(d(5e6), -144, '1-10 MHz sin preamp');
    igual(d(1e9), -146, '10 MHz-2 GHz sin preamp');
    igual(d(3e9), -143, '2-3.6 GHz sin preamp');
    igual(d(500e6, true), -165, '10 MHz-1 GHz con preamp');
    igual(d(1.5e9, true), -163, '1-2 GHz con preamp');
    igual(d(3e9, true), -159, '2-5 GHz con preamp');
    igual(d(1e9, false, 10), -136, 'el atenuador suma su valor al ruido');
  });

  prueba('DANL medido en la traza: RBW 100 Hz, VBW 10 Hz, sin señal (condiciones de la hoja)', () => {
    const t = tono(900e6, -30);
    t.apagado = true;
    G().notificarCambio();
    A.tecla('btn-freq'); A.teclear('900', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('100', 'kHz');
    ajustar({ rbw: '100 Hz', vbw: '10 Hz', detector: 'Sample' });
    attManual(0);
    const bn = 10 * Math.log10(100 * S().ENBW_GAUSS);
    cerca(mediaDbm(A.traza(), 0, 630) - bn, -146, 0.7, 'DANL sin preamp (dBm/Hz)');
    ajustar({ preamp: true });
    cerca(mediaDbm(A.traza(), 0, 630) - bn, -165, 0.7, 'DANL con preamp (dBm/Hz)');
  });

  prueba('Detectores sobre ruido (manual 5.2.5.2): RMS estable con SWT largo, Max/Min Peak se separan, Auto Peak muestra ambos', () => {
    const t = tono(900e6, -30);
    t.apagado = true;
    G().notificarCambio();
    A.tecla('btn-freq'); A.teclear('900', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    ajustar({ rbw: '100 kHz', vbw: '100 kHz', autoTiempoBarrido: false, tiempoBarridoMs: 20 });
    attManual(0);
    const esperado = -146 + 10 * Math.log10(100e3 * S().ENBW_GAUSS);
    const stats = (tr) => {
      const m = tr.reduce((a, v) => a + v, 0) / tr.length;
      return { media: m, desv: Math.sqrt(tr.reduce((a, v) => a + (v - m) * (v - m), 0) / tr.length), pot: mediaDbm(tr, 0, tr.length - 1) };
    };
    const con = (det) => { A.tecla('btn-trace'); A.sk(1); A.elegir(det); igual(E().detector, det, 'detector'); return stats(A.traza()); };
    // SWT 20 ms: unas 3 muestras de ruido por pixel
    const rms = con('RMS'), max = con('Max Peak'), min = con('Min Peak'), sam = con('Sample');
    cerca(rms.pot, esperado, 0.5, 'RMS da la potencia del ruido');
    entre(max.media - rms.media, 2, 5, 'Max Peak por encima de RMS (dB)');
    entre(rms.media - min.media, 3, 10, 'Min Peak por debajo de RMS (dB)');
    esperar(sam.desv > rms.desv, 'Sample fluctua mas que RMS: ' + sam.desv.toFixed(2) + ' / ' + rms.desv.toFixed(2));
    // Auto Peak: la traza es el maximo y la grafica guarda el minimo para dibujar el ancho
    con('Auto Peak');
    const crudo = S().barrido(E(), 895e6, 905e6, 631, 7);
    esperar(Array.isArray(crudo.minimos), 'Auto Peak devuelve los minimos');
    const ancho = crudo.reduce((a, v, i) => a + v - crudo.minimos[i], 0) / 631;
    entre(ancho, 4, 15, 'ancho medio de la traza con Auto Peak (dB)');
    // SWT 2 s: unas 300 muestras por pixel; RMS casi plano, Max y Min muy separados
    ajustar({ tiempoBarridoMs: 2000 });
    const rmsL = con('RMS'), maxL = con('Max Peak'), minL = con('Min Peak');
    cerca(rmsL.pot, esperado, 0.3, 'RMS con SWT largo');
    esperar(rmsL.desv < 0.4, 'RMS estable con SWT largo: ' + rmsL.desv.toFixed(2) + ' dB');
    esperar(rms.desv > 3 * rmsL.desv, 'RMS mas estable al subir el SWT');
    entre(maxL.media - rmsL.media, 7, 9, 'Max Peak: unos +8 dB con 300 muestras');
    esperar(rmsL.media - minL.media > 20, 'Min Peak suprime el ruido');
  });

  prueba('RMS con SWT automatico: aviso para subir el SWT; con 8 veces mas, traza fina y 3 dB bajo Auto Peak', () => {
    const t = tono(900e6, -30);
    t.apagado = true;
    G().notificarCambio();
    window.FSH4Medidas.activar('Spectrum');
    Est().actualizar({ frecuenciaCentroGhz: 0.9, spanMhz: 10, rbwAuto: true, vbwAuto: true, autoTiempoBarrido: true, referenciaDbm: -60 });
    window.FSH4Menus.refrescar();
    const pp = (tr) => { const s = tr.slice().sort((a, b) => a - b); return s[Math.floor(0.98 * s.length)] - s[Math.floor(0.02 * s.length)]; };
    const media = (tr) => tr.reduce((a, v) => a + v, 0) / tr.length;
    const swtAuto = E().tiempoBarridoMs;
    A.tecla('btn-trace'); A.sk(1); A.elegir('Auto Peak');
    const pico = A.traza();
    A.tecla('btn-trace'); A.sk(1); A.elegir('RMS');
    esperar(/increase SWT/.test(E().estadoBarridoTexto), 'aviso: ' + E().estadoBarridoTexto);
    igual(E().tiempoBarridoMs, swtAuto, 'el SWT automatico no depende del detector');
    const corto = A.traza();
    entre(media(pico) - media(corto), 2.5, 4, 'RMS unos 3 dB por debajo de Auto Peak');
    // SWEEP > Manual SWP Time: 8 veces el automatico
    A.tecla('btn-sweep'); A.sk(1); A.teclear(String(swtAuto * 8), 'MHz/dBm');
    igual(E().autoTiempoBarrido, false, 'SWT manual');
    cerca(E().tiempoBarridoMs, swtAuto * 8, 1e-6, 'SWT x8 (ms)');
    const largo = A.traza();
    esperar(pp(largo) < 4.5, 'RMS con SWT x8: ' + pp(largo).toFixed(1) + ' dB pico a pico (con el automatico, ' + pp(corto).toFixed(1) + ')');
    esperar(pp(corto) > 1.8 * pp(largo), 'mas fina al subir el SWT');
  });

  prueba('Ruido de fase: -110 dBc/Hz a 100 kHz de un tono de 0 dBm', () => {
    tono(1e9, 0);
    cerca(S().ruidoFaseDbcHz(30e3), -105, 0.01, 'a 30 kHz');
    cerca(S().ruidoFaseDbcHz(1e6), -127, 0.01, 'a 1 MHz');
    A.tecla('btn-ampt'); A.teclear('10', 'MHz/dBm');
    ajustar({ frecuenciaCentroGhz: 1, spanMhz: 0.4, rbw: '1 kHz', vbw: '10 Hz', detector: 'Sample' });
    attManual(10);
    const tr = A.traza();
    const i = indice(1e9 + 100e3);
    const nivel = mediaDbm(tr, i - 4, i + 4);
    const esperado = 0 - 110 + 10 * Math.log10(1e3 * S().ENBW_GAUSS);
    cerca(nivel, esperado, 1.5, 'falda de ruido de fase en RBW 1 kHz (dBm)');
    const suelo = -146 + 10 + 10 * Math.log10(1e3 * S().ENBW_GAUSS);
    esperar(nivel > suelo + 15, 'la falda queda muy por encima del DANL: ' + nivel.toFixed(1));
  });

  prueba('Intermodulacion propia: TOI +15 dBm y la prueba del atenuador (10 dB -> 20 dB)', () => {
    tono(1000e6, -20);
    G().escenario().emisores.push({ nombre: 'Tono 2', tipo: 'cw', origen: 'Generador', fcHz: 1001e6, potenciaDbm: -20 });
    G().notificarCambio();
    const im3 = () => S().escenarioMedido(E()).emisores.find((x) => x.propio && /^IM3/.test(x.nombre) && Math.abs(x.fcHz - 999e6) < 1);
    attManual(0);
    // Condiciones de la hoja: 2 x -20 dBm, 0 dB de atenuacion -> 70 dBc (> 60 dBc garantizado)
    cerca(im3().potenciaDbm, -90, 0.1, 'IM3 en 999 MHz con 0 dB de atenuacion');
    ajustar({ frecuenciaCentroGhz: 1.0005, spanMhz: 4, rbw: '1 kHz', vbw: '100 Hz', detector: 'Max Peak' });
    const tr = A.traza();
    const i = indice(999e6);
    const pico = Math.max(...tr.slice(i - 5, i + 6));
    cerca(pico, -90, 1.5, 'el producto se ve en la traza');
    // Con 10 dB mas de atenuacion la señal se ve igual pero el IM3 propio baja 20 dB
    attManual(10);
    cerca(im3().potenciaDbm, -110, 0.1, 'IM3 con 10 dB de atenuacion');
    // Con preamplificador el TOI baja a -12 dBm
    ajustar({ preamp: true });
    attManual(0);
    esperar(im3().potenciaDbm > -40, 'con preamp las señales de -20 dBm distorsionan mucho: ' + im3().potenciaDbm.toFixed(1));
  });

  prueba('Armonicos propios: SHI +40 dBm por debajo de 1.5 GHz', () => {
    tono(1e9, 0);
    const h2 = () => S().escenarioMedido(E()).emisores.find((x) => x.propio && /^H2/.test(x.nombre));
    // (la potencia total de 0 dBm comprime un poco con 0 dB de atenuacion: se descuenta)
    attManual(0);
    cerca(h2().potenciaDbm, -40 - S().compresionDb(0, E()), 0.05, 'H2 de un tono de 0 dBm con 0 dB de atenuacion');
    attManual(20);
    cerca(h2().potenciaDbm, -60 - S().compresionDb(0, E()), 0.05, 'con 20 dB de atenuacion baja 20 dB');
    // Los armonicos del generador y los del analizador se suman en la medida de armonicos
    tono(1e9, 0).armonicosDbc = [-50];
    G().notificarCambio();
    attManual(0);
    A.tecla('btn-ampt'); A.teclear('10', 'MHz/dBm');
    ajustar({ frecuenciaCentroGhz: 1, spanMhz: 20 });                // la fundamental en pantalla
    attManual(0);
    A.tecla('btn-meas'); A.sk(0); A.elegir('Harmonic Distortion');
    A.traza();
    const r = window.FSH4Medidas.resultado();
    cerca(r.armonicos[1].dbc, dbm(mw(-40) + mw(-50)), 1, 'H2 medido = analizador + generador');
  });

  prueba('Compresion: un tono de +10 dBm con 0 dB de atenuacion se lee bajo y avisa RF OVLD', () => {
    tono(1e9, 10);
    A.tecla('btn-freq'); A.teclear('1', 'GHz/-dBm');
    A.tecla('btn-span'); A.teclear('1', 'MHz/dBm');
    A.tecla('btn-ampt'); A.teclear('20', 'MHz/dBm');
    ajustar({ rbw: '10 kHz', vbw: '10 kHz', detector: 'Max Peak' });
    attManual(0);
    const c = S().compresionDb(10, E());
    entre(c, 3, 4.5, 'compresion con el mezclador 7 dB por encima de P1dB (dB)');
    cerca(Math.max(...A.traza()), 10 - c, 0.3, 'pico leido');
    igual(window.FSH4Grafica.indicadorSobrecarga(E()), 'RF OVLD', 'aviso');
    cerca(S().compresionDb(S().p1dbEntradaDbm(E()), E()), 1, 0.01, 'en P1dB comprime 1 dB');
    attManual(30);
    cerca(Math.max(...A.traza()), 10, 0.3, 'con 30 dB de atenuacion el nivel es correcto');
    igual(window.FSH4Grafica.indicadorSobrecarga(E()), null, 'sin aviso');
  });

  prueba('IF OVLD: una portadora muy por encima del nivel de referencia', () => {
    // Portadora WCDMA de -3.7 dBm del escenario inicial
    A.tecla('btn-ampt'); A.teclear('30', 'GHz/-dBm');                  // Ref -30 dBm
    igual(window.FSH4Grafica.indicadorSobrecarga(E()), 'IF OVLD', 'ref -30 dBm');
    A.tecla('btn-ampt'); A.teclear('0', 'MHz/dBm');
    igual(window.FSH4Grafica.indicadorSobrecarga(E()), null, 'ref 0 dBm');
    A.modo(1);                                                        // en otros modos no se avisa
    A.tecla('btn-ampt'); A.teclear('30', 'GHz/-dBm');
    igual(window.FSH4Grafica.indicadorSobrecarga(E()), null, 'Network Analyzer');
  });

  prueba('ACLR: con poca atenuacion el propio analizador empeora la medida', () => {
    const aclr = (ref) => {
      A.tecla('btn-ampt'); A.teclear(String(Math.abs(ref)), ref < 0 ? 'GHz/-dBm' : 'MHz/dBm');
      A.tecla('btn-meas'); A.sk(0); A.elegir('ACLR');
      A.traza();
      return window.FSH4Medidas.resultado().adj[0].sup.dbc;
    };
    const bien = aclr(-10);                                             // 10 dB de atenuacion
    const mal = aclr(-20);                                              // 0 dB: -3.7 dBm en el mezclador
    // -50 dBc del transmisor mas la regeneracion propia con 10 dB de atenuacion (unos -57 dBc)
    cerca(bien, -49.2, 1, 'ACLR con Ref -10 dBm');
    esperar(mal > bien + 2, `ACLR con Ref -20 dBm (${mal.toFixed(1)}) peor que con -10 dBm (${bien.toFixed(1)})`);
  });
  // Marcador 1 en fHz y una funcion de Marker Function (MARKER > softkey 6)
  function marcadorCon(fHz, funcion) {
    A.tecla('btn-marker');
    window.FSH4Menus.cancelar();
    Est().actualizar({ marcadores: [{ id: 1, tipo: 'M', indice: indice(fHz) }], marcadorActivoId: 1 });
    A.sk(5); A.elegir(funcion);
    window.FSH4Menus.cancelar();
  }
  const numero = (txt) => parseFloat(String(txt).split(' ')[0]);

  prueba('Noise Marker (manual 5.2.6.8): el DANL en dBm/Hz con cualquier detector', () => {
    const t = tono(900e6, -30);
    t.apagado = true;
    G().notificarCambio();
    A.tecla('btn-freq'); A.teclear('900', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    ajustar({ rbw: '100 kHz', vbw: '300 kHz' });
    attManual(0);
    marcadorCon(900e6, 'Noise');
    ['Auto Peak', 'Max Peak', 'RMS', 'Sample'].forEach((det) => {
      // Media de varios barridos: cada lectura usa 9 pixeles y fluctua algo
      let suma = 0;
      for (let k = 1; k <= 8; k += 1) {
        ajustar({ detector: det, detectorAuto: false });
        window.FSH4Grafica.fijarSemilla(k);
        A.traza();
        const l = window.FSH4Grafica.listaMarcadores()[0];
        esperar(/ dBm\/Hz$/.test(l.nivel), 'unidad dBm/Hz: ' + l.nivel);
        suma += numero(l.nivel);
      }
      cerca(suma / 8, -146, 1, 'Noise Marker con ' + det);
    });
  });

  prueba('Frequency Count (manual 5.2.6.8): frecuencia real del tono con 0.1 Hz o 0.1 mHz; simbolo C', () => {
    tono(900001234.5, -30);
    A.tecla('btn-freq'); A.teclear('900', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    marcadorCon(900001234.5, 'Frequency Count');
    A.traza();
    let l = window.FSH4Grafica.listaMarcadores()[0];
    igual(l.etiqueta, 'C', 'el simbolo cambia de M1 a C');
    igual(l.frecuencia, '900.0012345 MHz', 'Low: 0.1 Hz de resolucion, frecuencia exacta del tono');
    A.sk(5); A.elegir('Frequency Count Resolution');
    window.FSH4Menus.cancelar();
    A.traza();
    l = window.FSH4Grafica.listaMarcadores()[0];
    esperar(/^900\.0012345\d{3} MHz$/.test(l.frecuencia) && Math.abs(numero(l.frecuencia) - 900.0012345) < 1e-9, 'High: 0.1 mHz: ' + l.frecuencia);
    // Seleccionar de nuevo la funcion la desactiva
    A.sk(5); A.elegir('] Frequency Count');
    window.FSH4Menus.cancelar();
    A.traza();
    igual(window.FSH4Grafica.listaMarcadores()[0].etiqueta, 'M1', 'contador desactivado');
  });

  prueba('Frequency Count: con menos de 20 dB de S/N el ruido mueve la lectura', () => {
    // Ruido en 100 kHz de RBW: unos -95.7 dBm; el tono queda unos 5 dB por encima
    tono(900e6, -91);
    A.tecla('btn-freq'); A.teclear('900', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    ajustar({ rbw: '100 kHz', vbw: '300 kHz' });
    attManual(0);
    marcadorCon(900e6, 'Frequency Count');
    const errores = [];
    for (let k = 1; k <= 6; k += 1) {
      window.FSH4Grafica.fijarSemilla(k);
      A.traza();
      errores.push(Math.abs(numero(window.FSH4Grafica.listaMarcadores()[0].frecuencia) * 1e6 - 900e6));
    }
    esperar(errores.some((e) => e > 1), 'alguna lectura se aparta: ' + errores.map((e) => e.toFixed(0)).join(', ') + ' Hz');
    esperar(errores.every((e) => e <= 50e3 * Math.pow(10, -4.5 / 20)), 'dentro del filtro: ' + errores.map((e) => e.toFixed(0)).join(', ') + ' Hz');
  });
})();
