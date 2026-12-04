/* Kits de calibracion R&S FSH-Z28 / FSH-Z29 (manual 9.2.1.3): estandares roscados en el
 * generador, asistente Open-Short-Load con Continue y respuesta de cada estandar. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const S = () => window.FSH4Senal;
  const M = () => window.FSH4Modos;
  const G = () => window.FSH4Generador;
  const cfg = () => M().ajustes().NA.cfg;
  const modulo = (c) => Math.hypot(c.re, c.im);
  const grados = (c) => (Math.atan2(c.im, c.re) * 180) / Math.PI;

  function naS11() {
    A.modo(1);
    A.sk(0); A.elegir('Vector');
    A.sk(2); A.elegir('Reflection Port 1');
    cfg().calibrado = false;
  }

  prueba('Kit: respuesta de Open, Short y Load (offset de 5.27 mm)', () => {
    const f = 3e9;
    const op = S().gammaEstandar('Open', f, 'FSH-Z29');
    const sh = S().gammaEstandar('Short', f, 'FSH-Z29');
    const ld = S().gammaEstandar('Load', f, 'FSH-Z29');
    cerca(modulo(op), 1, 0.01, '|Γ| del Open');
    esperar(grados(op) < -30 && grados(op) > -45, 'el Open gira en sentido horario por el offset y su capacidad: ' + grados(op).toFixed(1));
    cerca(modulo(sh), 1, 0.01, '|Γ| del Short');
    esperar(Math.abs(Math.abs(grados(sh)) - 180) < 45, 'el Short cerca de 180°: ' + grados(sh).toFixed(1));
    esperar(-20 * Math.log10(modulo(ld)) > 38, 'la carga tiene mas de 38 dB de perdida de retorno');
    // Fuera de su margen (FSH-Z29 hasta 3.6 GHz) la carga deja de estar adaptada
    esperar(modulo(S().gammaEstandar('Load', 5e9, 'FSH-Z29')) > modulo(S().gammaEstandar('Load', 5e9, 'FSH-Z28')) * 3, 'Z29 por encima de 3.6 GHz');
  });

  prueba('Kit: Select Calkit y asistente Full 1-Port que solo avanza con el estandar correcto', () => {
    naS11();
    A.sk(1); A.elegir('Select Calkit');
    A.elegir('R&S FSH-Z28');
    igual(cfg().calKit, 'FSH-Z28', 'kit elegido');
    A.sk(1); A.elegir('Full 1-Port Port 1');
    igual(A.softkeys()[5], 'Continue', 'softkey Continue');
    esperar(/FSH-Z28/.test(E().dialogo.lineas.join(' ')), 'el FSH4 pide confirmar el kit');
    A.sk(5);
    esperar(/Connect the "Open" to port 1/.test(E().dialogo.lineas[0]), 'pide el Open: ' + E().dialogo.lineas[0]);
    // Sin el Open roscado no avanza
    S().fijarConexionCal({ kit: 'FSH-Z28', estandar: '', puerto: 1 });
    A.sk(5);
    esperar(/connect the OPEN of the R&S FSH-Z28 to port 1/.test(E().dialogo.error), 'aviso: ' + E().dialogo.error);
    igual(M().asistenteCal().paso, 0, 'sigue en el Open');
    // Con el Short en lugar del Open, tampoco
    S().fijarConexionCal({ estandar: 'Short' });
    A.sk(5);
    igual(M().asistenteCal().paso, 0, 'el Short no vale como Open');
    // Kit fisico distinto del elegido en Select Calkit
    S().fijarConexionCal({ kit: 'FSH-Z29', estandar: 'Open' });
    A.sk(5);
    esperar(/FSH-Z29 connected, but Calkit is R&S FSH-Z28/.test(E().dialogo.error), 'aviso de kit: ' + E().dialogo.error);
    S().fijarConexionCal({ kit: 'FSH-Z28' });
    A.sk(5);
    esperar(/"Short"/.test(E().dialogo.lineas[0]) && !E().dialogo.error, 'pide el Short');
    S().fijarConexionCal({ estandar: 'Short' }); A.sk(5);
    S().fijarConexionCal({ estandar: 'Load' }); A.sk(5);
    igual(E().dialogo, null, 'dialogo cerrado');
    esperar(cfg().calibrado && cfg().calMetodo === 'Full 1-Port Port 1', 'calibrado');
    esperar(/Calibration Done/.test(E().estadoBarridoTexto), 'mensaje: ' + E().estadoBarridoTexto);
    S().fijarConexionCal({ estandar: '' });
    cfg().calKit = 'FSH-Z29';
  });

  prueba('Kit: Cancel y otra tecla abandonan el asistente sin calibrar', () => {
    naS11();
    A.sk(1); A.elegir('Full 1-Port Port 1');
    A.sk(4);
    igual(E().dialogo, null, 'Cancel cierra el dialogo');
    esperar(!cfg().calibrado && /Aborted/.test(E().estadoBarridoTexto), 'sin calibrar');
    A.sk(1); A.elegir('Full 1-Port Port 1');
    A.tecla('btn-freq');
    igual(E().dialogo, null, 'otra tecla lo cancela');
    igual(M().asistenteCal(), null, 'sin asistente');
  });

  prueba('Kit: lo roscado se ve en la traza, en Smith y corta la señal del generador', () => {
    naS11();
    const medio = (estandar) => {
      S().fijarConexionCal({ kit: 'FSH-Z29', estandar, puerto: 1 });
      window.FSH4Grafica.reiniciarTrazas();
      const t = A.traza();
      return t[315];
    };
    cfg().calibrado = false;
    cerca(medio('Open'), 0, 2.5, 'Open sin calibrar: unos 0 dB');
    cerca(medio('Short'), 0, 2.5, 'Short sin calibrar: unos 0 dB');
    // Calibrado sobre el span, la carga queda por debajo de -38 dB
    A.sk(1); A.elegir('Full 1-Port Port 1'); A.completarCal();
    esperar(medio('Load') < -38, 'Load calibrado: ' + medio('Load'));
    // En el puerto 2 no se ve en S11 (el puerto 1 queda al aire)
    S().fijarConexionCal({ estandar: 'Load', puerto: 2 });
    window.FSH4Grafica.reiniciarTrazas();
    esperar(A.traza()[315] > -3, 'S11 con la carga en el puerto 2');
    // Con un estandar en la entrada RF no llega la señal del generador
    S().fijarConexionCal({ estandar: 'Load', puerto: 1 });
    esperar(S().entradaOcupada() && S().escenarioEfectivo().emisores.length === 0, 'sin señales en la entrada');
    S().fijarConexionCal({ estandar: '' });
    esperar(!S().entradaOcupada(), 'DUT conectado de nuevo');
  });

  prueba('Kit: panel del generador con el kit, el puerto y el indicador del FSH4', () => {
    G().pintarPanel();
    const panel = document.getElementById('gen-panel');
    const pest = Array.from(panel.querySelectorAll('.gen-pestana')).find((b) => b.textContent === 'Kit Cal');
    esperar(pest, 'pestaña Kit Cal');
    pest.click();
    panel.querySelector('[data-kit="modelo"]').value = 'FSH-Z29';
    panel.querySelector('[data-kit="modelo"]').dispatchEvent(new Event('change'));
    panel.querySelector('[data-estandar="Open"]').click();
    igual(S().conexionCal().estandar, 'Open', 'Open roscado');
    esperar(/Conectado: R&S FSH-Z29 \[OPEN\] en el puerto 1/.test(panel.querySelector('[data-kit="estado"]').textContent), 'estado: ' + panel.querySelector('[data-kit="estado"]').textContent);
    igual(panel.querySelector('[data-lectura="fsh4"]').textContent, 'P1: Z29 [OPEN]', 'indicador junto al FSH4');
    esperar(panel.querySelector('[data-estandar="Open"]').classList.contains('conectado'), 'boton marcado');
    panel.querySelector('[data-estandar="dut"]').click();
    igual(S().conexionCal().estandar, '', 'DUT conectado');
    igual(panel.querySelector('[data-lectura="fsh4"]').textContent, 'RF IN 50 Ω', 'indicador normal');
  });

  prueba('Kit: practica guiada de la carta de Smith con el asistente y el DUT de nuevo', () => {
    G().seleccionar('smith-rl-serie');
    const pendientes = () => G().guia().filter((p) => !p.hecho).map((p) => p.que);
    G().aplicarSugerencia();
    igual(pendientes().join(','), '', 'Configurar analizador lo deja todo hecho');
    cfg().calibrado = false;
    esperar(pendientes().some((q) => /Calibración/.test(q)), 'calibracion pendiente');
    A.tecla('btn-meas'); A.sk(1); A.elegir('Full 1-Port Port 1');
    igual(window.FSH4Ayuda.teclasPaso(G().guia().find((p) => !p.hecho)).join(','), 'btn-f6,softkey:5', 'resalta Continue');
    A.sk(5);
    S().fijarConexionCal({ kit: cfg().calKit, estandar: 'Open', puerto: 1 }); A.sk(5);
    S().fijarConexionCal({ estandar: 'Short' }); A.sk(5);
    S().fijarConexionCal({ estandar: 'Load' }); A.sk(5);
    igual(pendientes().join(','), 'DUT conectado de nuevo en el puerto 1', 'falta volver a conectar el DUT');
    S().fijarConexionCal({ estandar: '' });
    igual(pendientes().join(','), '', 'todo hecho');
    G().seleccionar('wcdma-2100');
    A.modo(0);
  });
})();
