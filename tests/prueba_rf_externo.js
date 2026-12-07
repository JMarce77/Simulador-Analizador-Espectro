/* Bus virtual RF: portadoras de un generador externo (RIGOL DG5508 por BroadcastChannel
 * 'rf_lab_bus') que se suman en RF IN a las del generador de escenarios. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const R = () => window.FSH4RfExterno;
  const S = () => window.FSH4Senal;
  const E = () => window.FSH4Estado.obtener();

  let ahora = 1000;
  const mensaje = (signals, connected) => ({ source: 'RIGOL_DG5508_PRO', connected: connected !== false, signals });
  const externos = () => S().escenarioEfectivo().emisores.filter((em) => em.externa);
  // Pico de la traza en Spectrum centrado en fMhz con 1 MHz de span
  function picoEn(fMhz) {
    A.tecla('btn-freq'); A.teclear(String(fMhz), 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('1', 'MHz/dBm');
    return Math.max.apply(null, A.traza());
  }

  prueba('RF externo: las portadoras del RIGOL se suman en RF IN con la pérdida del cable', () => {
    R().usarReloj(() => ahora);
    try {
      A.tecla('btn-preset');
      window.FSH4Generador.seleccionar('wcdma-2100');
      igual(R().recibir({ source: 'OTRO', connected: true, signals: [{ freqHz: 100e6, powerDbm: -10 }] }), false, 'se ignoran otras fuentes');
      igual(externos().length, 0, 'sin portadoras externas');

      R().recibir(mensaje([{ freqHz: 433.92e6, powerDbm: -30 }, { freqHz: 'x', powerDbm: 0 }, { freqHz: 1e9, powerDbm: -50 }]));
      igual(externos().length, 2, 'dos portadoras válidas');
      cerca(externos()[0].potenciaDbm, -30.5, 0.01, 'con 0.5 dB de pérdida del latiguillo');
      esperar(S().escenarioEfectivo().emisores.some((em) => !em.externa), 'y siguen las señales del escenario (combinador)');
      cerca(picoEn(433.92), -30.5, 1.5, 'el FSH4 mide la portadora');
      esperar(document.getElementById('fsh4-ext-gen-badge').textContent.indexOf('2 portadoras') >= 0, 'indicador con las portadoras');

      S().fijarSalidaRf(false);
      igual(externos().length, 2, 'el RF OFF del SG-8 no corta el generador externo');
      igual(S().escenarioEfectivo().emisores.length, 2, 'y solo llegan las externas');
      S().fijarSalidaRf(true);

      R().recibir(mensaje([{ freqHz: 433.92e6, powerDbm: -30 }], false));
      igual(externos().length, 0, 'con el RIGOL en standby no llega nada');
      esperar(document.getElementById('fsh4-ext-gen-badge').textContent.indexOf('standby') >= 0, 'indicador en standby');

      R().recibir(mensaje([{ freqHz: 433.92e6, powerDbm: -30 }]));
      ahora += 600;
      igual(externos().length, 0, 'sin mensajes durante más de 500 ms se desconecta');
      esperar(picoEn(433.92) < -70, 'y la portadora desaparece de la traza');
      R().usarReloj(null);
      esperar(document.getElementById('fsh4-ext-gen-badge').hidden, 'el indicador se oculta');
    } finally {
      R().usarReloj(null);
      S().fijarSalidaRf(true);
      A.tecla('btn-preset');
    }
  });
})();
