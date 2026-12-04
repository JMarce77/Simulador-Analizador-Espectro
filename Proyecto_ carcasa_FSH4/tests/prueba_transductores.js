/* Transductores (manual 5.4): factores de antena y de perdida, unidad del eje, desplazamiento
 * del nivel de referencia y factor de antena de la Yagi del generador. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const T = () => window.FSH4Transductores;
  const S = () => window.FSH4Senal;
  const G = () => window.FSH4Generador;
  const Est = () => window.FSH4Estado;
  const numero = (txt) => parseFloat(String(txt).split(' ')[0]);

  // Tono limpio en el laboratorio libre, centrado en pantalla con un marcador encima
  function tonoConMarcador(fHz, potenciaDbm) {
    G().seleccionar('laboratorio-libre');
    const t = G().escenario().emisores[0];
    Object.assign(t, { fcHz: fHz, potenciaDbm, armonicosDbc: [] });
    G().notificarCambio();
    Est().actualizar({ frecuenciaCentroGhz: fHz / 1e9, spanMhz: 1, rbw: '30 kHz', rbwAuto: false, vbw: '300 kHz', vbwAuto: false,
      marcadores: [{ id: 1, tipo: 'M', indice: 315 }], marcadorActivoId: 1 });
    A.traza();
  }
  const nivelMarcador = () => { A.traza(); return window.FSH4Grafica.listaMarcadores()[0].nivel; };

  function elegirPrimario(nombre) {
    A.tecla('btn-ampt');
    window.FSH4Menus.cancelar();
    A.sk(5);
    A.elegir('Primary');
    A.elegir(nombre);
  }

  prueba('Transductores: tablas, interpolacion y valor 0 fuera de rango (manual 5.4.3)', () => {
    esperar(T().lista().indexOf('HL223') >= 0, 'hay transductores de ejemplo');
    esperar(T().lista('dB').every((n) => T().obtener(n).unidad === 'dB'), 'filtro por unidad');
    const af = T().valorDb('HL223', 800e6);
    cerca(af, T().factorAntena(800e6, 5.5), 0.6, 'factor de antena de unos 5.5 dBi');
    igual(T().valorDb('HL223', 150e6), 0, 'por debajo del rango vale 0');
    igual(T().valorDb('HL223', 2e9), 0, 'por encima del rango vale 0');
    // Interpolacion: entre dos puntos queda entre sus valores
    const p = T().obtener('HL223').puntos;
    const fm = Math.sqrt(p[3][0] * p[4][0]);
    const v = T().valorDb('HL223', fm);
    esperar(v >= Math.min(p[3][1], p[4][1]) - 1e-9 && v <= Math.max(p[3][1], p[4][1]) + 1e-9, 'interpolado entre los puntos vecinos');
    igual(T().registrar('MALO', { unidad: 'W', puntos: [[1e6, 1]] }), false, 'unidad no admitida');
  });

  prueba('Transductor HL223: el eje pasa a dBµV/m y el Ref Level se desplaza (manual 5.4.1 y 5.4.2)', () => {
    tonoConMarcador(800e6, -40);
    const antes = numero(nivelMarcador());
    const refAntes = A.cabecera();
    elegirPrimario('HL223');
    igual(E().transductorPrimario, 'HL223', 'transductor elegido con AMPT > Transducer');
    const nivel = nivelMarcador();
    esperar(/dBµV\/m/.test(nivel), `el marcador se lee en dBµV/m: ${nivel}`);
    cerca(numero(nivel), antes + 107 + T().valorDb('HL223', 800e6), 0.3, 'nivel = dBm + 107 + factor de antena');
    esperar(/dBµV\/m/.test(A.cabecera()), 'Ref Level en dBµV/m');
    const refDbm = Number(E().referenciaDbm);
    cerca(numero(A.cabecera().split('Ref: ')[1]), refDbm + 107 + T().desplazamientoDb(E()), 0.11, 'Ref desplazado con el maximo del transductor');
    esperar(refAntes !== A.cabecera(), 'la cabecera cambia');
    // Unit: solo la del transductor
    A.tecla('btn-ampt'); window.FSH4Menus.cancelar(); A.sk(2);
    igual(A.opciones().join('|'), 'dBµV/m', 'con factor de antena no se puede elegir otra unidad');
    window.FSH4Menus.cancelar();
    // Fuera del rango del transductor el factor es 0
    tonoConMarcador(2e9, -40);
    cerca(numero(nivelMarcador()), -40 + 107, 0.5, 'a 2 GHz (fuera de rango) sin factor');
    // Quitar el transductor
    A.tecla('btn-ampt'); window.FSH4Menus.cancelar(); A.sk(5); A.elegir('Primary'); A.elegir('(None)');
    esperar(/dBm/.test(nivelMarcador()) && !/dBµV/.test(nivelMarcador()), 'sin transductor vuelve a dBm');
  });

  prueba('Transductor secundario: solo en dB, se suma al primario y no cambia la unidad', () => {
    tonoConMarcador(800e6, -40);
    const antes = numero(nivelMarcador());
    A.tecla('btn-ampt'); window.FSH4Menus.cancelar(); A.sk(5); A.elegir('Secondary');
    esperar(A.opciones().every((o) => o === '(None)' || / \(dB\)$/.test(o)), 'el secundario solo ofrece transductores en dB');
    A.elegir('ATT-20DB');
    const nivel = nivelMarcador();
    esperar(/dBm/.test(nivel), 'la unidad sigue en dBm');
    cerca(numero(nivel), antes + 20, 0.3, 'compensa el atenuador de 20 dB');
    elegirPrimario('HL223');
    cerca(numero(nivelMarcador()), antes + 107 + T().valorDb('HL223', 800e6) + 20, 0.3, 'primario + secundario');
    esperar(/HL223 \+ ATT-20DB/.test(T().rotulo(E())), 'el nombre de los dos en pantalla');
    // No disponibles con el generador de seguimiento ni con sensores de potencia
    igual(T().activo(Object.assign({}, E(), { modo: 'NA' })), false, 'sin transductor en el analizador de redes');
    igual(T().activo(Object.assign({}, E(), { modo: 'IA' })), true, 'si en el Interference Analyzer');
    // PRESET los quita
    A.tecla('btn-preset');
    igual(T().activo(E()), false, 'PRESET quita los transductores');
  });

  prueba('Factor de antena de la Yagi: la intensidad de campo no depende de la ganancia', () => {
    tonoConMarcador(900e6, -50);
    const yagiCon = (g) => {
      S().fijarCadenaRx({ yagi: true, gananciaDbi: g, apuntamientoDeg: 0 });
      G().pintarPanel();
      const pest = document.querySelectorAll('.gen-pestana');
      pest[pest.length - 1].click();
      const boton = Array.from(document.querySelectorAll('.gen-btn')).find((b) => /Transferir factor de antena/.test(b.textContent));
      esperar(!!boton, 'boton para transferir el factor de antena');
      boton.click();
      esperar(/YAGI-SG8/.test(document.querySelector('[data-yagi="transductor"]').textContent), 'aviso de la transferencia');
    };
    yagiCon(11);
    elegirPrimario('YAGI-SG8');
    const e11 = numero(nivelMarcador());
    // E = P_iso + 77.2 + 20·log10(f/MHz): la ganancia se cancela con el factor de antena
    cerca(e11, -50 + 107 - 29.79 + 20 * Math.log10(900), 0.4, 'campo a partir del nivel isotropico');
    yagiCon(16);
    cerca(numero(nivelMarcador()), e11, 0.4, 'con otra Yagi (y su factor) el campo medido es el mismo');
    igual(G().exportarEstado().transductorYagi.unidad, 'dBµV/m', 'el factor transferido se guarda con la sesion');
    G().restaurarTodo();
  });
})();
