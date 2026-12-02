/* Modulo comun js/utilidades.js (FSH4Util) y reglas de entrada del teclado. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const U = () => window.FSH4Util;

  prueba('Utilidades: lectura de frecuencias', () => {
    igual(U().parsearHz('30 kHz', 0), 30e3, '30 kHz');
    igual(U().parsearHz('1 MHz', 0), 1e6, '1 MHz');
    igual(U().parsearHz('2.5GHz', 0), 2.5e9, '2.5GHz');
    igual(U().parsearHz('120', 0), 120, 'sin unidad = Hz');
    igual(U().parsearHz('abc', -1), -1, 'texto no valido');
    igual(U().parsearHz(42, 0), 42, 'numero');
  });

  prueba('Utilidades: formatos de frecuencia de cada contexto', () => {
    igual(U().frecuenciaCorta(0.8975), '897.5 MHz', 'eje');
    igual(U().frecuenciaMarcador(-0.1893214), '-189.3214 MHz', 'marcador');
    igual(U().deltaFrecuencia(-0.3), '-300 kHz', 'delta');
    igual(U().frecuenciaGhz(2.1), '2.1 GHz', 'campo GHz');
    igual(U().frecuenciaMhz(3.84), '3.84 MHz', 'campo MHz');
    igual(U().frecuenciaHz(806e6), '806 MHz', 'modos');
    igual(U().anchoBanda(30e3), '30 kHz', 'RBW');
    igual(U().frecuenciaEnMhz(2140e6), '2140 MHz', 'generador');
    igual(U().tiempoBarrido(1500), '1.5 s', 'sweep time');
  });

  prueba('Utilidades: niveles y unidades del eje', () => {
    cerca(U().mwADbm(U().dbmAMw(-3.7)), -3.7, 1e-9, 'dBm -> mW -> dBm');
    igual(U().offsetNivelDb({ unidadEje: 'dBµV', impedanciaOhm: 50, refOffsetDb: 0 }), 107, 'dBµV en 50 ohm');
    cerca(U().offsetNivelDb({ unidadEje: 'dBmV', impedanciaOhm: 75, refOffsetDb: 2 }), 50.76, 1e-9, 'dBmV en 75 ohm con Ref Offset');
  });

  prueba('Teclas de unidad: ENTER usa la unidad mas pequeña (manual 3.2.2)', () => {
    igual(U().teclaAGhz(2.5, 'GHz/-dBm'), 2.5, 'GHz');
    igual(U().teclaAMhz(300, 'kHz'), 0.3, 'kHz -> MHz');
    igual(U().teclaAMhz(5, undefined), 5e-6, 'ENTER en frecuencia = Hz');
    igual(U().teclaAMs(2, 'GHz/-dBm'), 2000, 'GHz = s');
    igual(U().teclaAMs(50, 'MHz/dBm'), 50, 'MHz = ms');
    igual(U().teclaAMs(300, undefined), 0.0003, 'ENTER en tiempo = ns');
    igual(U().teclaConSigno(30, 'GHz/-dBm'), -30, 'tecla -dBm');
    igual(U().teclaConSigno(30, 'MHz/dBm'), 30, 'tecla dBm');
  });

  prueba('Modos: ENTER en un campo de frecuencia o tiempo toma Hz / ns', () => {
    A.modo(5, 'Receiver Mode');
    A.sk(1);                                       // Freq Scan
    A.menu('RX_FREQ'); A.sk(3);                     // Scan Step
    A.teclear('2', 'MHz/dBm');
    igual(window.FSH4Modos.ajustes().RX.cfg.pasoMhz, 2, 'paso con la tecla MHz');
    A.sk(3);
    window.FSH4Menus.escribir('2');
    window.FSH4Menus.confirmar();                  // tecla ENTER (sin unidad)
    esperar(window.FSH4Modos.ajustes().RX.cfg.pasoMhz < 0.01, 'con ENTER 2 = 2 Hz (al minimo): ' + window.FSH4Modos.ajustes().RX.cfg.pasoMhz);
  });

  prueba('Estado sin campos muertos', () => {
    ['senalPresente', 'signalTrack', 'anguloRueda', 'submodoUsuario', 'entradaActiva'].forEach((k) => {
      esperar(!(k in E()), 'el estado no debe tener ' + k);
    });
  });
})();
