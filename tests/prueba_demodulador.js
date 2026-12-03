/* Demodulador AM / FM del marcador (manual 5.2.6.8, "Demodulating Signals") y modulacion FM
 * del generador (rayas de Bessel). */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const S = () => window.FSH4Senal;
  const G = () => window.FSH4Generador;
  const D = () => window.FSH4Demodulador;
  const Est = () => window.FSH4Estado;

  // Marcador en fHz con el centro en fHz
  function marcadorEn(fHz, cambios) {
    Est().actualizar(Object.assign({ frecuenciaCentroGhz: fHz / 1e9, spanMhz: 1, rbwAuto: false, vbwAuto: false,
      marcadores: [{ id: 1, tipo: 'M', indice: 315 }], marcadorActivoId: 1 }, cambios || {}));
  }
  function elegirFuncion(texto) {
    A.tecla('btn-marker');
    window.FSH4Menus.cancelar();
    A.sk(5);
    A.elegir(texto);
  }

  prueba('Modulacion FM: rayas de Bessel y nulo de la portadora con β = 2.405', () => {
    cerca(S().besselJ(0, 0), 1, 1e-9, 'J0(0) = 1');
    cerca(S().besselJ(0, 2.405), 0, 1e-3, 'primer cero de J0');
    cerca(S().besselJ(1, 1.8412), 0.5819, 1e-3, 'maximo de J1');
    G().seleccionar('fm-pmr446');
    const ef = S().escenarioEfectivo().emisores;
    const total = ef.reduce((s, em) => s + S().dbmAMw(em.potenciaDbm), 0);
    cerca(S().mwADbm(total), -30, 0.01, 'las rayas conservan la potencia de la portadora');
    const portadora = ef.find((em) => em.nombre === 'Walkie PMR446 canal 1');
    cerca(portadora.potenciaDbm, -30 + 20 * Math.log10(Math.abs(S().besselJ(0, 2.5))), 0.01, 'portadora con J0(2.5)');
    G().escenario().emisores[0].fm.desvioHz = 2405;
    G().notificarCambio();
    const nula = S().escenarioEfectivo().emisores.find((em) => em.nombre === 'Walkie PMR446 canal 1');
    esperar(nula.potenciaDbm < -80, `con β = 2.405 la portadora desaparece (${nula.potenciaDbm.toFixed(1)} dBm)`);
    esperar(!!document.querySelector('.gen-select option[value="fm-pmr446"]'), 'el escenario aparece en la lista del generador');
    G().restaurarTodo();
  });

  prueba('Demodulacion en Marker Function: AM / FM, Time y Volume; apaga Noise y Counter', () => {
    G().seleccionar('am-profundidad');
    marcadorEn(125e6, { rbw: '10 kHz' });
    elegirFuncion('Noise');
    esperar(!!E().funcNoiseId, 'Noise Marker activo');
    elegirFuncion('AM Demodulation');
    igual(E().funcDemod, 'AM', 'AM activado');
    igual(E().funcNoiseId, null, 'al demodular se apaga el Noise Marker');
    elegirFuncion('Time...');
    A.teclear('2', 'GHz/-dBm');
    igual(E().demodTiempoMs, 2000, 'Time de 2 s');
    elegirFuncion('Time...');
    A.teclear('50', 'MHz/dBm');
    igual(E().demodTiempoMs, 100, 'el minimo es 100 ms');
    elegirFuncion('Volume...');
    A.teclear('80', 'ENTER');
    igual(E().demodVolumenPct, 80, 'volumen 80 %');
    elegirFuncion('FM Demodulation');
    igual(E().funcDemod, 'FM', 'cambia a FM');
    elegirFuncion('FM Demodulation');
    igual(E().funcDemod, '', 'pulsar de nuevo lo apaga');
    elegirFuncion('AM Demodulation');
    A.traza();
    G().restaurarTodo();
  });

  prueba('Demodulacion AM: tono de 1 kHz del transmisor AM si el RBW deja pasar las bandas laterales', () => {
    G().seleccionar('am-profundidad');
    marcadorEn(125e6, { rbw: '10 kHz', referenciaDbm: -20, funcDemod: 'AM' });
    const an = D().analizar(E());
    cerca(an.fHz, 125e6, 2e3, 'demodula en la frecuencia del marcador');
    const tono = D().amplitudTono(an, 1000);
    esperar(tono > 0.1, `se oye el tono de 1 kHz (amplitud ${tono.toFixed(3)})`);
    // Con un RBW mas estrecho que la modulacion solo pasa la portadora: no hay tono
    Est().actualizar({ rbw: '100 Hz' });
    esperar(D().amplitudTono(D().analizar(E()), 1000) < tono / 30, 'con RBW de 100 Hz no pasan las bandas laterales');
    // Volumen relativo al Ref Level: con el Ref Level 30 dB por encima, el tono baja 30 dB
    Est().actualizar({ rbw: '10 kHz', referenciaDbm: 10 });
    cerca(20 * Math.log10(D().amplitudTono(D().analizar(E()), 1000) / tono), -30, 0.5, 'la AM sigue a la tension de video respecto al Ref Level');
    // FM de una señal AM: no hay tono
    esperar(D().amplitudTono(D().analizar(E(), { modo: 'FM' }), 1000) < 0.02, 'el discriminador FM no oye la AM');
    G().restaurarTodo();
  });

  prueba('Demodulacion FM: tono del walkie, silencio en AM y ruido del discriminador sin portadora', () => {
    G().seleccionar('fm-pmr446');
    marcadorEn(446.00625e6, { rbw: '30 kHz', referenciaDbm: -20 });
    const fm = D().analizar(E(), { modo: 'FM' });
    esperar(D().amplitudTono(fm, 1000) > 0.1, 'FM: suena el tono de 1 kHz');
    esperar(D().amplitudRuido(fm) < 0.05, 'FM: una portadora fuerte silencia el ruido');
    const am = D().analizar(E(), { modo: 'AM' });
    esperar(D().amplitudTono(am, 1000) < 0.01, 'AM: la envolvente de FM es constante, no hay tono');
    // Lejos de la señal: solo ruido; en FM el discriminador sopla a fondo
    marcadorEn(447e6, { rbw: '30 kHz' });
    const solo = D().analizar(E(), { modo: 'FM' });
    esperar(D().amplitudRuido(solo) > 0.5, 'FM sin portadora: soplido fuerte');
    igual(D().amplitudTono(solo, 1000), 0, 'y ningun tono');
    G().restaurarTodo();
  });

  prueba('Demodulacion AM de una rafaga GSM: zumbido de 217 Hz', () => {
    G().seleccionar('gsm-tdma');
    const movil = G().escenario().emisores.find((em) => em.intermitente && em.intermitente.periodoS < 0.01);
    esperar(!!movil, 'hay un movil GSM a rafagas');
    marcadorEn(movil.fcHz, { rbw: '300 kHz', referenciaDbm: -10 });
    const an = D().analizar(E(), { modo: 'AM' });
    const pulsos = an.componentes.filter((c) => c.tipo === 'pulsos');
    esperar(pulsos.length > 0, 'la envolvente a rafagas da pulsos');
    cerca(1 / pulsos[0].gate.periodoS, 216.7, 0.5, 'a la frecuencia de trama de GSM (217 Hz)');
    G().restaurarTodo();
  });
})();
