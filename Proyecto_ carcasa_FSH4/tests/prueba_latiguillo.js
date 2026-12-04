/* Latiguillo de dos puertos en el analizador de redes: perdida de insercion, fase y retardo,
 * adaptacion de cada extremo y aplastamiento localizable por el rizado de S11. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const S = () => window.FSH4Senal;
  const M = () => window.FSH4Modos;
  const G = () => window.FSH4Generador;
  const cfg = () => M().ajustes().NA.cfg;
  const C = 299792458;

  prueba('Latiguillo: perdida de insercion que crece con la raiz de f y retardo L / (vf·c)', () => {
    G().seleccionar('latiguillo-bueno');
    const il1 = -S().s21Db(1e9);
    const il3 = -S().s21Db(3e9);
    cerca(il1, 0.22, 0.06, 'perdida a 1 GHz (dB)');
    esperar(il3 > il1 * 1.5 && il3 < il1 * 1.9, `crece con √f: ${il1.toFixed(3)} -> ${il3.toFixed(3)} dB`);
    esperar(S().s11Db(1e9) < -25, 'adaptado: ' + S().s11Db(1e9).toFixed(1));
    // Fase de S21: -2πf·τ con τ = L/(vf·c)
    const tau = 2 / (0.82 * C);
    const f1 = 1.0e9, f2 = 1.01e9;
    const ph = (f) => { const s = S().latiguilloComplejo(S().escenario().dut, f).s21; return Math.atan2(s.im, s.re); };
    let d = ph(f2) - ph(f1);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    cerca(-d / (2 * Math.PI * (f2 - f1)) * 1e9, tau * 1e9, 0.1, 'retardo de grupo (ns)');
  });

  prueba('Latiguillo: RG-58 de 5 m pierde mucho mas', () => {
    G().seleccionar('latiguillo-rg58');
    cerca(-S().s21Db(0.9e9), 3.2, 0.4, 'a 900 MHz');
    cerca(-S().s21Db(2.6e9), 5.3, 0.6, 'a 2.6 GHz');
  });

  prueba('Latiguillo aplastado: S11 riza y el DTF lo localiza a 0.7 m', () => {
    G().seleccionar('latiguillo-aplastado');
    esperar(S().s11Db(3e9) > -20, 'pierde adaptacion en alta frecuencia: ' + S().s11Db(3e9).toFixed(1));
    // Rizado: la diferencia entre maximos y minimos de |S11| entre 1.5 y 3.5 GHz
    const v = []; for (let f = 1.5e9; f <= 3.5e9; f += 5e6) v.push(S().s11Db(f));
    esperar(Math.max.apply(null, v) - Math.min.apply(null, v) > 3, 'S11 riza');
    // El modo DTF localiza el golpe a 0.7 m con el modelo de cable del latiguillo
    A.modo(3);
    A.sk(3); A.elegir('Select Cable Model'); A.elegir('SCF12-50J');
    M().ajustes().DTF.cfg.longitudM = 3;
    window.FSH4Estado.actualizar({ frecuenciaCentroGhz: 1.8, spanMhz: 3400 });
    const golpe = M().listaDtf().find((r) => /Aplastamiento/.test(r.nombre));
    esperar(golpe, 'el DTF ve el aplastamiento');
    cerca(golpe.x, 0.7, 0.05, 'distancia en DTF (m)');
    // Red reciproca casi sin perdidas: |S22| = |S11|, pero la fase es otra (el golpe esta a 1.3 m del puerto 2)
    const dut = S().escenario().dut;
    const r = S().latiguilloComplejo(dut, 2.2e9);
    cerca(Math.hypot(r.s22.re, r.s22.im), Math.hypot(r.s11.re, r.s11.im), 0.01, '|S22| = |S11|');
    esperar(Math.abs(Math.atan2(r.s22.im, r.s22.re) - Math.atan2(r.s11.im, r.s11.re)) > 0.1, 'fase distinta');
    G().seleccionar('wcdma-2100');
    A.modo(0);
  });

  prueba('Latiguillo: la sugerencia mide S21 calibrado Full 2-Port y la guia pide el Through', () => {
    G().seleccionar('latiguillo-bueno');
    const pasos = G().guia();
    esperar(pasos.some((p) => /Transmission Fwd/.test(p.como)), 'paso de S21');
    esperar(pasos.some((p) => /Full 2-Port › Continue/.test(p.como)), 'paso de calibracion Full 2-Port');
    G().aplicarSugerencia();
    igual(cfg().resultado, 'S21', 'S21');
    igual(cfg().formato, 'Magnitude', 'en dB');
    igual(cfg().calMetodo, 'Full 2-Port', 'calibrado Full 2-Port');
    esperar(G().guia().every((p) => p.hecho), 'todos los pasos hechos');
    const t = A.traza();
    const centro = t[315];
    esperar(centro < 0 && centro > -1.5, 'S21 en el centro (1.8 GHz): ' + centro.toFixed(2));
    // Con el asistente: hace falta Full 2-Port (siete estandares, el ultimo el Through)
    cfg().calibrado = false;
    A.tecla('btn-meas'); A.sk(1); A.elegir('Full 2-Port');
    igual(M().asistenteCal().pasos.length, 7, 'siete pasos');
    A.completarCal();
    esperar(G().guia().every((p) => p.hecho), 'todo hecho con el asistente');
  });

  prueba('Latiguillo: pestaña DUT con longitud, perdida y el fallo', () => {
    G().seleccionar('latiguillo-bueno');
    const panel = document.getElementById('gen-panel');
    const pest = Array.from(panel.querySelectorAll('.gen-pestana')).find((b) => b.textContent === 'DUT');
    esperar(pest, 'pestaña DUT');
    pest.click();
    esperar(/Longitud eléctrica 2\.439 m/.test(panel.querySelector('[data-dut="lectura"]').textContent), panel.querySelector('[data-dut="lectura"]').textContent);
    const inp = panel.querySelector('[data-dut="longitudM"]');
    inp.value = '4';
    inp.dispatchEvent(new Event('change'));
    cerca(S().escenario().dut.latiguillo.longitudM, 4, 1e-9, 'longitud nueva');
    esperar(-S().s21Db(1e9) > 0.4, 'mas largo, mas perdida');
    G().restaurar('latiguillo-bueno');
    G().seleccionar('wcdma-2100');
    A.modo(0);
  });
})();
