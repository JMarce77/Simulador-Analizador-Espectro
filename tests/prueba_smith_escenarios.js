/* Escenarios de la carta de Smith: cargas de un puerto (patrones, R-L, R-C, paralelo, antena,
 * cable de 75 Ω, entrada de TDT, filtro, red L y adaptador) y Offset Length (manual 9.2.1.3). */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const S = () => window.FSH4Senal;
  const G = () => window.FSH4Generador;
  const M = () => window.FSH4Modos;
  const Est = () => window.FSH4Estado;
  const na = () => M().ajustes().NA.cfg;
  const dut = () => S().escenario().dut;
  const modulo = (g) => Math.hypot(g.re, g.im);
  const lectura = (formato, fHz, z0) => M().valorMkrSmith({ smithMkr: formato, zRefOhm: z0 || 50 }, S().gammaDut(dut(), fHz), fHz);

  function abrir(id) {
    G().seleccionar(id);
    G().aplicarSugerencia();
  }

  prueba('Escenarios Smith: la sugerencia pone S11 en Smith Chart y calibra (salvo los patrones)', () => {
    const ids = G().catalogo().filter((c) => c.categoria === 'Carta de Smith').map((c) => c.id);
    igual(ids.length, 10, 'diez escenarios de la carta de Smith');
    ids.forEach((id) => {
      abrir(id);
      esperar(E().modo === 'NA' && na().medida === 'Vector' && na().resultado === 'S11' && na().formato === 'Smith Chart', id + ': S11 en Smith');
      igual(na().calibrado, id !== 'smith-patrones', id + ': calibracion');
      A.traza();
    });
    // Guia paso a paso del analizador de redes
    G().seleccionar('smith-rl-serie');
    const pasos = G().guia().map((p) => p.que).join(' | ');
    ['Medida vectorial', 'Reflexión en el puerto 1', 'Formato carta de Smith', 'Calibración del puerto 1'].forEach((t) => esperar(pasos.indexOf(t) >= 0, 'falta el paso ' + t + ': ' + pasos));
  });

  prueba('Patrones: corto, abierto y carga en -1, +1 y 0 (con 5.27 mm de offset)', () => {
    abrir('smith-patrones');
    const f = 100e6;
    const g = () => S().gammaDut(dut(), f);
    cerca(g().re, -1, 0.01, 'corto en Γ = -1');
    dut().carga.modelo = 'abierto'; G().notificarCambio();
    cerca(g().re, 1, 0.01, 'abierto en Γ = +1');
    dut().carga.modelo = 'carga50'; G().notificarCambio();
    cerca(modulo(g()), 0, 1e-6, 'carga en el centro');
    // A 3 GHz los 5.27 mm giran el corto unos 38°
    dut().carga.modelo = 'corto';
    const g3 = S().gammaDut(dut(), 3e9);
    cerca(Math.atan2(g3.im, g3.re) * 180 / Math.PI, 180 - 2 * 360 * 3e9 * 0.00527 / 299792458, 0.5, 'giro del offset del patron');
  });

  prueba('Cargas R-L y R-C en serie y R ∥ C: lectura en L, C y admitancia', () => {
    abrir('smith-rl-serie');
    [0.6e9, 1e9, 2.5e9].forEach((f) => esperar(/50\.00 Ω \+ j.*10\.00 nH$/.test(lectura('R + jX', f)), 'R-L: ' + lectura('R + jX', f)));
    abrir('smith-rc-serie');
    [0.6e9, 2.5e9].forEach((f) => esperar(/50\.00 Ω - j.*2\.00 pF$/.test(lectura('R + jX', f)), 'R-C: ' + lectura('R + jX', f)));
    abrir('smith-rc-paralelo');
    [0.6e9, 2.5e9].forEach((f) => esperar(/^10\.00 mS \+ j.*1\.00 pF$/.test(lectura('G + jB', f)), 'R ∥ C: ' + lectura('G + jB', f)));
    esperar(/^0\.500 \+ j/.test(lectura('(G + jB)/Z0', 1e9)), 'conductancia normalizada g = 0.5');
  });

  prueba('Antena: mejor adaptacion cerca de 2.14 GHz', () => {
    abrir('smith-antena');
    let mejor = { f: 0, m: 2 };
    for (let f = 1.84e9; f <= 2.44e9; f += 2e6) {
      const m = modulo(S().gammaDut(dut(), f));
      if (m < mejor.m) mejor = { f, m };
    }
    cerca(mejor.f / 1e6, 2140, 30, 'minimo de |Γ| cerca de la resonancia');
    esperar(mejor.m < 0.12, 'ROE de unos 1.2 en resonancia: |Γ| = ' + mejor.m.toFixed(3));
    esperar(modulo(S().gammaDut(dut(), 1.84e9)) > 0.6, 'lejos de la resonancia se va al borde');
  });

  prueba('Cable de 75 Ω: la espiral se centra con Ref Impedance = 75 Ω', () => {
    abrir('smith-cable-75');
    const radios = (z0) => {
      const r = [];
      for (let f = 450e6; f <= 470e6; f += 0.5e6) r.push(modulo(M().gammaRef(S().gammaDut(dut(), f), z0)));
      return Math.max.apply(null, r) - Math.min.apply(null, r);
    };
    esperar(radios(50) > 0.15, 'con 50 Ω, |Γ| cambia mucho a lo largo de una vuelta: ' + radios(50).toFixed(3));
    esperar(radios(75) < 0.01, 'con 75 Ω, |Γ| casi constante (espiral centrada): ' + radios(75).toFixed(4));
    esperar(modulo(M().gammaRef(S().gammaDut(dut(), 1e9), 75)) < modulo(M().gammaRef(S().gammaDut(dut(), 0.2e9), 75)), 'la espiral se cierra al subir la frecuencia (perdidas)');
  });

  prueba('TDT 75 Ω: desadaptada en 50 Ω y adaptada en 75 Ω', () => {
    abrir('smith-tdt-75');
    const g50 = modulo(S().gammaDut(dut(), 630e6));
    const g75 = modulo(M().gammaRef(S().gammaDut(dut(), 630e6), 75));
    esperar(g50 > 0.18, 'con 50 Ω ROE de unos 1.5: |Γ| = ' + g50.toFixed(3));
    esperar(g75 < 0.1, 'con 75 Ω cerca del centro: |Γ| = ' + g75.toFixed(3));
  });

  prueba('Reto de la red L: 7.16 nH y 3.18 pF adaptan 25 - j20 Ω a 1 GHz; el panel lo indica', () => {
    abrir('smith-red-l');
    esperar(modulo(S().gammaDut(dut(), 1e9)) > 0.3, 'sin red, desadaptada');
    G().pintarPanel();
    const pest = Array.from(document.querySelectorAll('.gen-pestana')).find((b) => b.textContent === 'DUT');
    esperar(!!pest, 'pestaña DUT en el generador');
    pest.click();
    const fijar = (campo, v) => {
      const inp = document.querySelector(`[data-dut="${campo}"]`);
      esperar(!!inp, 'campo ' + campo);
      inp.value = String(v);
      inp.dispatchEvent(new Event('change'));
    };
    fijar('lsNh', 7.16);
    fijar('cpPf', 3.18);
    esperar(modulo(S().gammaDut(dut(), 1e9)) < 0.03, 'adaptada: |Γ| = ' + modulo(S().gammaDut(dut(), 1e9)).toFixed(4));
    esperar(/Adaptada/.test(document.querySelector('[data-dut="reto"]').textContent), 'el panel avisa de que esta adaptada');
    // Cambiar la carga desde el panel
    const sel = document.querySelector('[data-dut="modelo"]');
    sel.value = 'abierto';
    sel.dispatchEvent(new Event('change'));
    igual(dut().carga.modelo, 'abierto', 'modelo de carga elegido en el panel');
    G().restaurar('smith-red-l');
  });

  prueba('Offset Length Port 1: el adaptador de 3 cm deja de girar la traza (manual 9.2.1.3)', () => {
    abrir('smith-adaptador');
    Est().actualizar({ marcadores: [{ id: 1, tipo: 'M', indice: 60 }, { id: 2, tipo: 'M', indice: 600 }], marcadorActivoId: 1 });
    na().smithMkr = '(R + jX)/Z0';
    const leer = () => M().lineasMkrSmith().map((l) => l.split('  ').pop());
    const antes = leer();
    esperar(antes[0] !== antes[1], 'sin compensar, la carga resistiva sale como un arco: ' + antes.join(' / '));
    // MEAS › Calibration › Offset Length Port 1 › 42.857 mm
    A.tecla('btn-meas');
    A.sk(1); A.elegir('Offset Length Port 1');
    A.teclear('42.857', 'MHz');
    cerca(na().offsetP1M, 0.042857, 1e-6, 'longitud electrica en metros');
    leer().forEach((t) => {
      const v = t.split(' ');
      cerca(parseFloat(v[0]), 2, 0.05, 'r = 2 en ' + t);
      cerca(Math.abs(parseFloat(v[2].replace('j', ''))), 0, 0.06, 'x = 0 en ' + t);
    });
    A.tecla('btn-meas');
    A.sk(1);
    esperar(A.opciones().some((o) => /^Offset Length Port 1: 42\.86 mm/.test(o)), 'el menu muestra la longitud: ' + A.opciones().join('|'));
    window.FSH4Menus.cancelar();
  });

  prueba('Importar: un DUT de carga con un modelo desconocido se rechaza', () => {
    G().seleccionar('smith-rl-serie');
    const datos = G().exportarEscenario();
    datos.escenario.dut.carga.modelo = 'bobina-magica';
    const r = G().importarEscenario(datos);
    igual(r.ok, false, 'rechazado');
    esperar(/modelo de carga/.test(r.mensaje), r.mensaje);
    datos.escenario.dut.carga.modelo = 'serie';
    datos.nombre = 'Mi carga';
    const r2 = G().importarEscenario(datos);
    esperar(r2.ok && S().escenario().dut.tipo === 'carga', 'el DUT de carga se importa');
    G().restaurarTodo();
  });
})();
