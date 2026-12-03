/* Generador de escenarios RF: catalogo, emisores variables en el tiempo,
 * PIM y efecto de las interferencias sobre las medidas. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca, entre, nota, fijarTiempo } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const G = () => window.FSH4Generador;
  const S = () => window.FSH4Senal;

  prueba('Catalogo: 16 escenarios (15 casos y el laboratorio libre) y panel lateral', () => {
    igual(G().catalogo().length, 16, 'escenarios');
    esperar(!!document.getElementById('gen-panel'), 'falta el panel');
    igual(S().idEscenario(), 'wcdma-2100', 'escenario inicial');
  });

  prueba('Catalogo: la sugerencia de cada escenario configura el analizador', () => {
    G().catalogo().forEach((c) => {
      A.tecla('btn-preset');
      G().seleccionar(c.id);
      const r = G().aplicarSugerencia();
      const t = A.traza();
      const mx = Math.max.apply(null, t), mn = Math.min.apply(null, t);
      esperar(isFinite(mx) && isFinite(mn) && mx - mn > 10, c.id + ': traza sin contraste (' + mn + '..' + mx + ')');
      nota(`${c.id}: ${r} -> ${E().modo} ${E().frecuenciaCentroGhz} GHz / ${E().spanMhz} MHz, ${mn.toFixed(1)}..${mx.toFixed(1)}`);
    });
  });

  prueba('Sugerencia en Spectrum no deja estandar de DigMod en la barra', () => {
    G().seleccionar('fwa-3500');
    G().aplicarSugerencia();
    igual(E().modo, 'SPECTRUM', 'modo');
    igual(E().estandarActivo, '', 'estandar activo');
  });

  prueba('TDT: el amplificador eleva el ruido en el enlace ascendente', () => {
    G().seleccionar('tdt-amplificador');
    const con = A.nivel(845, 100e3);
    A.emisor('Ruido amplificador TDT').apagado = true;
    S().notificarCambio();
    const sin = A.nivel(845, 100e3);
    esperar(con - sin > 10, `subida de ruido insuficiente: ${con.toFixed(1)} frente a ${sin.toFixed(1)} dBm`);
  });

  prueba('PIM: IM3 sigue a las portadoras', () => {
    G().seleccionar('pim-900');
    const im3 = () => A.emisor('IM3', true);
    const esc = S().escenario();
    cerca(im3().fcHz / 1e6, 911.2, 0.05, 'frecuencia IM3 (MHz)');
    const p0 = im3().potenciaDbm;
    esc.emisores[0].potenciaDbm += 1;
    cerca(im3().potenciaDbm - p0, 2, 0.01, 'IM3 = 2·f1 − f2: +1 dB en f1 da +2 dB');
    esc.emisores[0].fcHz += 0.2e6;
    cerca(im3().fcHz / 1e6, 911.6, 0.05, 'IM3 tras mover f1 200 kHz');
    esc.emisores[1].apagado = true;
    igual(!!im3().apagado, true, 'sin f2 no hay intermodulacion');
  });

  prueba('Inhibidor: rompe la sincronizacion WCDMA solo mientras emite', () => {
    G().seleccionar('inhibidor');
    A.modo(2, '3GPP WCDMA BTS');
    window.FSH4Estado.actualizar({ frecuenciaCentroGhz: 2.1126 });
    // Periodo 12 s, encendido el 40 %: emite en [0, 4.8) s
    fijarTiempo(1);
    const on = window.FSH4Modos.metricasDM();
    igual(on.sync, false, 'sync con el inhibidor emitiendo (t = 1 s)');
    fijarTiempo(6);
    const off = window.FSH4Modos.metricasDM();
    igual(off.sync, true, 'sync con el inhibidor callado (t = 6 s)');
    entre(off.evm * 100, 1, 5, 'EVM sin inhibidor (%)');
  });

  prueba('Emplazamiento multibanda: DigMod sincroniza cada tecnologia', () => {
    G().seleccionar('emplazamiento-multibanda');
    [['LTE FDD BTS', 0.806], ['GSM/EDGE BTS', 0.9474], ['LTE FDD NB-IoT', 0.8108], ['3GPP WCDMA BTS', 2.1176]].forEach(([std, f]) => {
      window.FSH4Modos.activar('DIGMOD', { estandar: std });
      window.FSH4Estado.actualizar({ frecuenciaCentroGhz: f });
      const m = window.FSH4Modos.metricasDM();
      igual(m.sync, true, std + ' sync');
      entre(m.evm * 100, 0.5, 8, std + ' EVM (%)');
    });
  });

  prueba('Cable con agua: DTF muestra la reflexion del punto mojado', () => {
    G().seleccionar('cable-agua');
    G().aplicarSugerencia();
    const l = window.FSH4Modos.listaDtf();
    igual(l.length, 4, 'reflexiones');
    cerca(l[2].x, 22, 0.2, 'posicion del agua (m)');
    cerca(-20 * Math.log10(l[2].mag), 11, 1, 'RL del punto mojado (dB)');
  });

  prueba('Repetidor: la oscilacion deriva con el tiempo y es reproducible', () => {
    G().seleccionar('repetidor-ilegal-900');
    const f = () => A.emisor('Oscilación', true).fcHz / 1e6;
    fijarTiempo(0); cerca(f(), 897.3, 0.001, 'f en t = 0 s');
    fijarTiempo(1); cerca(f(), 897.7, 0.001, 'f en t = 1 s (+400 kHz)');
    fijarTiempo(3); cerca(f(), 896.9, 0.001, 'f en t = 3 s (−400 kHz)');
  });

  prueba('Panel: anadir una senal y apagarla', () => {
    document.querySelector('.gen-tab').click();
    const n0 = S().escenario().emisores.length;
    document.querySelector('.gen-nueva').open = true;
    document.querySelector('.gen-form .gen-btn.principal').click();
    igual(S().escenario().emisores.length, n0 + 1, 'emisores');
    esperar(document.getElementById('gen-panel').classList.contains('abierto'), 'el panel debe seguir abierto');
    cerca(A.nivel(1850), -40, 1, 'nivel de la senal nueva (dBm)');
    document.querySelector('.gen-senal input[type=checkbox]').click();
    igual(!!S().escenario().emisores[0].apagado, true, 'primera senal apagada');
    document.querySelector('.gen-tab').click();
  });
  prueba('Tecla RF ON/OFF: corta todas las señales sin tocar sus casillas y se guarda con la sesion', () => {
    G().seleccionar('wcdma-2100');
    A.tecla('btn-freq'); A.teclear('2.1', 'GHz/-dBm');
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    const conRf = Math.max.apply(null, A.traza());
    const tecla = document.querySelector('.gen-tecla-rf');
    esperar(!!tecla, 'falta la tecla RF ON/OFF');
    igual(tecla.getAttribute('aria-pressed'), 'true', 'arranca con la salida activa');
    tecla.click();
    igual(S().salidaRf(), false, 'salida cortada');
    const sinRf = Math.max.apply(null, A.traza());
    esperar(conRf > sinRf + 20, `sin RF solo queda ruido: ${conRf.toFixed(1)} -> ${sinRf.toFixed(1)} dBm`);
    esperar(G().escenario().emisores.every((em) => !em.apagado), 'las casillas de las señales no cambian');
    esperar(document.getElementById('gen-panel').classList.contains('rf-off'), 'panel en RF OFF');
    esperar(/RF OFF/.test(document.querySelector('[data-lectura="pie"]').textContent), 'el display indica RF OFF');
    igual(G().exportarEstado().salidaRf, false, 'se guarda con la sesion');
    document.querySelector('.gen-tecla-rf').click();
    igual(S().salidaRf(), true, 'salida de nuevo activa');
    cerca(Math.max.apply(null, A.traza()), conRf, 3, 'vuelve el escenario');
    G().importarEstado({ salidaRf: false });
    igual(S().salidaRf(), false, 'se recupera de la sesion guardada');
    G().restaurarTodo();
    igual(S().salidaRf(), true, 'el estado inicial tiene la salida activa');
  });
})();
