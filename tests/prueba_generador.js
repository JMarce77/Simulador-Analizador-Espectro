/* Generador de escenarios RF: catalogo, emisores variables en el tiempo,
 * PIM y efecto de las interferencias sobre las medidas. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca, entre, nota, fijarTiempo } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const G = () => window.FSH4Generador;
  const S = () => window.FSH4Senal;

  prueba('Catalogo: 30 escenarios (29 casos y el laboratorio libre) y panel lateral', () => {
    igual(G().catalogo().length, 30, 'escenarios');
    // Todas las categorias del catalogo aparecen en la lista del panel
    G().catalogo().forEach((c) => esperar(!!document.querySelector(`.gen-select option[value="${c.id}"]`), `${c.id} en la lista`));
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
      if (c.categoria === 'Carta de Smith') {
        // Carta de Smith: |Γ| en la traza; lo que cuenta es que quede en S11 con formato Smith
        const na = window.FSH4Modos.ajustes().NA.cfg;
        esperar(E().modo === 'NA' && na.formato === 'Smith Chart' && na.resultado === 'S11' && isFinite(mx), c.id + ': analizador de redes en Smith');
      } else if (c.categoria === 'Latiguillos') {
        // Latiguillos: la traza es la perdida (pocos dB); basta con que este en NA, en dB y calibrado Full 2-Port
        const na = window.FSH4Modos.ajustes().NA.cfg;
        esperar(E().modo === 'NA' && na.formato === 'Magnitude' && na.calMetodo === 'Full 2-Port' && isFinite(mx), c.id + ': analizador de redes en transmision');
      } else {
        esperar(isFinite(mx) && isFinite(mn) && mx - mn > 10, c.id + ': traza sin contraste (' + mn + '..' + mx + ')');
      }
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
  prueba('Filtro BPF-1: respuesta, perdida de insercion, recorte de la señal y BYPASS', () => {
    G().restaurarTodo();
    G().seleccionar('wcdma-2100');
    igual(S().cadenaRx().bypass, true, 'arranca en BYPASS (los escenarios no cambian)');
    const banda = () => S().mwADbm(S().potenciaBanda(2.0975e9, 2.1025e9));
    const sinFiltro = banda();
    S().fijarCadenaRx({ bypass: false, f0Hz: 2.1e9, anchoHz: 20e6, tipo: 'Butterworth', orden: 5 });
    const il = S().cadenaRx().perdidaInsercionDb;
    esperar(il > 0.3 && il < 3, `perdida de insercion realista: ${il.toFixed(2)} dB`);
    cerca(S().filtroDb(2.1e9), -il, 0.01, 'en el centro solo la perdida de insercion');
    cerca(S().filtroDb(2.1e9 + 10e6) + il, -3, 0.3, '-3 dB en el borde del ancho de banda');
    esperar(S().filtroDb(2.1e9 + 60e6) < -60, 'fuera de banda atenua mucho');
    esperar(S().filtroDb(3e9) >= -80 - il - 0.1, 'el rechazo esta limitado');
    cerca(banda(), sinFiltro - il, 0.3, 'portadora centrada: pierde solo la insercion');
    // Ancho minimo realizable: 0.2 % de f0
    S().fijarCadenaRx({ anchoHz: 1e6 });
    cerca(S().cadenaRx().anchoHz, 4.2e6, 1, 'el ancho se limita al 0.2 % de f0');
    // Filtro estrecho y algo desintonizado: el flanco recorta un lado de la portadora
    S().fijarCadenaRx({ f0Hz: 2.103e9 });
    const e = S().escenarioEfectivo();
    const dentro = S().potenciaEnRbw(2.1015e9, 100e3, e).ruidosa;
    const flanco = S().potenciaEnRbw(2.0985e9, 100e3, e).ruidosa;
    esperar(10 * Math.log10(dentro / flanco) > 20, `la forma del filtro se ve dentro de la señal (${(10 * Math.log10(dentro / flanco)).toFixed(1)} dB)`);
    S().fijarCadenaRx({ f0Hz: 2.1e9 });
    // Chebyshev: tambien -3 dB en el borde
    S().fijarCadenaRx({ anchoHz: 20e6, tipo: 'Chebyshev' });
    const ilc = S().cadenaRx().perdidaInsercionDb;
    cerca(S().filtroDb(2.1e9 + 10e6) + ilc, -3, 0.6, 'Chebyshev: -3 dB en el borde');
    // Desintonizado: la portadora desaparece
    S().fijarCadenaRx({ f0Hz: 2.3e9 });
    esperar(banda() < sinFiltro - 50, 'filtro desintonizado: la señal cae mas de 50 dB');
    // Tecla del frontal
    G().pintarPanel();
    const tecla = document.querySelector('.gen-tecla-bpf');
    esperar(!!tecla, 'falta la tecla del BPF');
    igual(tecla.getAttribute('aria-pressed'), 'true', 'tecla hundida con el filtro insertado');
    tecla.click();
    igual(S().cadenaRx().bypass, true, 'la tecla lo pone en BYPASS');
    cerca(banda(), sinFiltro, 0.01, 'en BYPASS la señal no cambia');
    igual(G().exportarEstado().cadenaRx.f0Hz, 2.3e9, 'se guarda con la sesion');
    G().restaurarTodo();
    G().importarEstado({ cadenaRx: { bypass: false, f0Hz: 2.1e9, anchoHz: 5e6 } });
    igual(S().cadenaRx().bypass, false, 'se recupera de la sesion guardada');
    cerca(S().cadenaRx().anchoHz, 5e6, 1, 'con su ancho de banda');
    G().restaurarTodo();
    igual(S().cadenaRx().bypass, true, 'el estado inicial lo deja en BYPASS');
  });

  prueba('Antena Yagi: suma su ganancia a todas las señales', () => {
    G().restaurarTodo();
    G().seleccionar('wcdma-2100');
    const p0 = S().mwADbm(S().potenciaTotal(S().escenarioEfectivo()));
    S().fijarCadenaRx({ yagi: true, gananciaDbi: 12 });
    cerca(S().mwADbm(S().potenciaTotal(S().escenarioEfectivo())), p0 + 12, 0.05, '+12 dBi');
    G().pintarPanel();
    esperar(!!document.querySelector('.gen-bloque-yagi'), 'la Yagi aparece en el esquema de conexion');
    G().restaurarTodo();
  });

  prueba('BPF-1 como DUT del analizador de redes y visto por el DTF', () => {
    G().restaurarTodo();
    G().seleccionar('wcdma-2100');
    S().fijarCadenaRx({ bypass: false, f0Hz: 1.8e9, anchoHz: 40e6, comoDut: true });
    const il = S().cadenaRx().perdidaInsercionDb;
    cerca(S().s21Db(1.8e9), -il, 0.01, 'S21 en el centro = perdida de insercion');
    esperar(S().s21Db(1.9e9) < -40, 'S21 fuera de banda');
    esperar(S().s11Db(1.8e9) < -14, 'S11 adaptado en banda');
    esperar(S().s11Db(1.9e9) > -1, 'S11 refleja fuera de banda');
    const d = S().dutComplejo(1.8e9 + 15e6);
    cerca(20 * Math.log10(Math.hypot(d.s21.re, d.s21.im)), S().s21Db(1.8e9 + 15e6), 0.05, 'el modulo complejo coincide con S21');
    S().fijarCadenaRx({ comoDut: false });
    igual(S().s21Db(2.14e9) > -2, true, 'sin la casilla vuelve el DUT del escenario');
    // DTF a 2.1 GHz con el filtro a 1.8 GHz: la antena desaparece y el filtro refleja casi todo
    const cab = S().escenario().cable;
    const fuera = S().reflexionesCable(cab, 2.05e9, 2.15e9);
    const bpf = fuera.find((r) => r.nombre === 'BPF-1');
    esperar(bpf && bpf.rlDb < 1, `fuera de banda el filtro refleja casi todo (RL ${bpf && bpf.rlDb.toFixed(2)} dB)`);
    esperar(fuera.find((r) => r.nombre === 'Antena').rlDb > 100, 'la antena queda tapada');
    const dentro = S().reflexionesCable(cab, 1.79e9, 1.81e9);
    esperar(dentro.find((r) => r.nombre === 'BPF-1').rlDb > 14, 'dentro de banda el filtro esta adaptado');
    cerca(dentro.find((r) => r.nombre === 'Antena').rlDb, 19 + 2 * il, 0.5, 'la antena se ve con la perdida de ida y vuelta');
    G().restaurarTodo();
    igual(S().reflexionesCable(cab, 2.05e9, 2.15e9).length, cab.reflexiones.length, 'en BYPASS el DTF no cambia');
  });
  prueba('Yagi: diagrama de radiacion y apuntamiento hacia el interferente', () => {
    G().restaurarTodo();
    G().seleccionar('repetidor-ilegal-900');
    S().fijarCadenaRx({ yagi: true, gananciaDbi: 11, apuntamientoDeg: 0 });
    const k = S().cadenaRx();
    cerca(S().diagramaDb(0), 0, 1e-9, 'maximo en el eje');
    cerca(S().diagramaDb(k.anchoHazDeg / 2), -3, 0.05, '-3 dB a medio ancho de haz');
    cerca(S().diagramaDb(180), -k.fbDb, 0.01, 'lobulo trasero a -F/B');
    esperar(k.anchoHazDeg > 35 && k.anchoHazDeg < 65, `haz realista para 11 dBi: ${k.anchoHazDeg.toFixed(1)}°`);
    const osc = () => S().escenarioEfectivo().emisores.find((e) => e.nombre === 'Oscilación del repetidor');
    const bcch = () => S().escenarioEfectivo().emisores.find((e) => e.nombre === 'GSM 900 BCCH');
    // El marco de pruebas fija el reloj: la fluctuacion de la oscilacion no cambia entre lecturas
    S().fijarCadenaRx({ yagi: false });
    const original = osc();
    S().fijarCadenaRx({ yagi: true });
    const lejos = osc().potenciaDbm;
    S().fijarCadenaRx({ apuntamientoDeg: 140 });
    const enfocado = osc().potenciaDbm;
    cerca(enfocado, original.potenciaDbm + 11, 0.5, 'apuntando al repetidor: ganancia maxima');
    esperar(enfocado > lejos + 15, `girar la antena hacia el repetidor sube su nivel: ${lejos.toFixed(1)} -> ${enfocado.toFixed(1)} dBm`);
    esperar(bcch().potenciaDbm < S().escenario().emisores[0].potenciaDbm + 11 - 10, 'la BTS (0°) queda fuera del lobulo');
    S().fijarCadenaRx({ apuntamientoDeg: 320 });
    cerca(osc().potenciaDbm, original.potenciaDbm + 11 - k.fbDb, 0.5, 'de espaldas: baja F/B dB');
    // Moviles sin azimut: llegan de todas partes con la ganancia media
    const ue = S().escenarioEfectivo().emisores.find((e) => e.origen === 'Usuarios');
    const ueOrig = S().escenario().emisores.find((e) => e.origen === 'Usuarios');
    cerca(ue.potenciaDbm, ueOrig.potenciaDbm + k.gananciaMediaDbi, 0.01, 'moviles: ganancia media en 360°');
    // Panel: diagrama polar, mando y azimut de cada señal
    G().pintarPanel();
    document.querySelectorAll('.gen-pestana')[document.querySelectorAll('.gen-pestana').length - 1].click();
    esperar(!!document.querySelector('.gen-polar .gen-polar-lobulo'), 'diagrama polar con el lobulo');
    esperar(document.querySelectorAll('.gen-polar-emisor').length >= 2, 'emisores dibujados en su direccion');
    const rueda = document.querySelector('[data-yagi="rueda"]');
    rueda.value = '140';
    rueda.dispatchEvent(new Event('input'));
    cerca(S().cadenaRx().apuntamientoDeg, 140, 0.01, 'el mando gira la antena');
    esperar(/140°/.test(document.querySelector('[data-lectura="yagi"]').textContent), 'el esquema muestra el apuntamiento');
    esperar(!!document.querySelector('[data-azimut]'), 'cada señal tiene su azimut de llegada');
    igual(G().exportarEstado().cadenaRx.apuntamientoDeg, 140, 'el apuntamiento se guarda con la sesion');
    G().restaurarTodo();
    igual(S().cadenaRx().apuntamientoDeg, 0, 'el estado inicial apunta a 0°');
  });

  prueba('Yagi: los armonicos llegan de la misma direccion que su portadora', () => {
    G().restaurarTodo();
    G().seleccionar('laboratorio-libre');
    const tono = S().escenario().emisores[0];
    tono.azimutDeg = 90;
    S().notificarCambio();
    S().fijarCadenaRx({ yagi: true, apuntamientoDeg: 90 });
    const ef = S().escenarioEfectivo().emisores;
    const h2 = ef.find((e) => e.armonicoDe === tono.nombre);
    esperar(!!h2, 'el tono tiene armonicos');
    cerca(h2.potenciaDbm, tono.potenciaDbm + Number(tono.armonicosDbc[0]) + S().cadenaRx().gananciaDbi, 0.01, 'H2 con la ganancia del eje');
    G().restaurarTodo();
  });

  prueba('Configurar analizador enciende la salida RF y avisa de lo que cambia la traza', () => {
    G().restaurar('tdt-amplificador');
    G().seleccionar('tdt-amplificador');
    S().fijarSalidaRf(false);   // estado guardado en otro dispositivo
    let r = G().aplicarSugerencia();
    esperar(S().salidaRf(), 'la salida RF queda encendida');
    esperar(/salida RF encendida/.test(r) && !/Atención/.test(r), r);
    A.emisor('Ruido amplificador TDT').apagado = true;
    S().notificarCambio();
    r = G().aplicarSugerencia();
    esperar(/«Ruido amplificador TDT» está apagada/.test(r), `avisa de la señal apagada: ${r}`);
    esperar(/Restaurar escenario/.test(r), `y de que el escenario no es el original: ${r}`);
    S().fijarCadenaRx({ bypass: false });
    esperar(/BPF-1/.test(G().aplicarSugerencia()), 'avisa del filtro activado');
    S().fijarCadenaRx({ bypass: true });
    G().restaurar('tdt-amplificador');
    igual(G().aplicarSugerencia(), 'Analizador configurado.', 'sin avisos con el escenario original');
  });
})();
