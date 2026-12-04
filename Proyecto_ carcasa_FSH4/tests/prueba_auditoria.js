/* Fallos encontrados en la auditoria del 3 de diciembre de 2026.
 * Cada prueba reproduce uno de ellos para que no vuelva a aparecer. */
(function () {
  'use strict';
  const { prueba, esperar, igual } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;

  prueba('Auditoria 1: las cifras no se acumulan con un desplegable abierto', () => {
    A.tecla('btn-ampt');                           // abre el campo Ref Level
    A.sk(1);                                       // Range / Ref Pos: lista de seleccion
    esperar(E().subdesplegable, 'debe abrirse el desplegable');
    A.tecla('btn-minus');
    A.tecla('btn-num-5');
    window.FSH4Menus.confirmar();                  // elige la opcion marcada
    igual(E().subdesplegable, null, 'el desplegable se cierra');
    window.FSH4Menus.confirmar();                  // un segundo ENTER no debe aplicar nada
    igual(E().referenciaDbm, -15, 'Ref Level sin cambios');
    const campo = document.querySelector('.lcd-input-overlay');
    esperar(!campo || campo.textContent.indexOf('-5') < 0, 'no debe quedar "-5" en el campo: ' + (campo && campo.textContent));
  });
  prueba('Auditoria 2: una sesion guardada danada no bloquea PRESET', () => {
    const P = window.FSH4Persistencia;
    const Gr = window.FSH4Grafica;
    const snap = JSON.parse(JSON.stringify(P.instantanea()));
    Object.assign(snap.estado, {
      modo: 'XYZ', spanMhz: 'abc', referenciaDbm: null, rbw: 7,
      marcadores: [{ id: 1 }], campoInventado: 1
    });
    esperar(P.restaurar(snap), 'la sesion se recupera con lo que sea valido');
    igual(E().modo, 'SPECTRUM', 'modo desconocido -> Spectrum');
    igual(E().spanMhz, 10, 'span no numerico -> valor por defecto');
    igual(E().referenciaDbm, -15, 'Ref Level nulo -> valor por defecto');
    igual(E().rbw, '30 kHz', 'RBW de otro tipo -> valor por defecto');
    igual(E().marcadores, null, 'marcadores incompletos descartados');
    esperar(!('campoInventado' in E()), 'campos desconocidos descartados');
    esperar(!/NaN|undefined/.test(document.getElementById('fsh4-display').innerText), 'sin textos rotos');
    window.FSH4Estado.actualizar({ modo: 'XYZ' });   // aunque llegue por otra via
    A.tecla('btn-preset');
    igual(E().modo, 'SPECTRUM', 'PRESET vuelve a Spectrum');
    esperar(!Gr.ultimoErrorDibujo(), 'sin error de dibujo');
  });
  prueba('Auditoria 3: la importacion rechaza valores que no son numeros o estan fuera de rango', () => {
    const G = window.FSH4Generador;
    const con = (em) => ({ formato: 'fsh4-escenario', nombre: 'Prueba auditoria', escenario: { emisores: [em] } });
    const cw = { nombre: 'a', tipo: 'cw', fcHz: 2.1e9, potenciaDbm: -20 };
    const malos = [
      ['potencia nula', Object.assign({}, cw, { potenciaDbm: null })],
      ['potencia vacia', Object.assign({}, cw, { potenciaDbm: '' })],
      ['potencia en texto', Object.assign({}, cw, { potenciaDbm: '-20' })],
      ['potencia absurda', Object.assign({}, cw, { potenciaDbm: 1e6 })],
      ['frecuencia booleana', Object.assign({}, cw, { fcHz: true })],
      ['ancho en texto', { nombre: 'b', tipo: 'banda', fcHz: 2.1e9, potenciaDbm: -20, anchoHz: '5e6' }],
      ['aclr en texto', { nombre: 'b', tipo: 'banda', fcHz: 2.1e9, potenciaDbm: -20, anchoHz: 5e6, aclrDbc: 'x' }]
    ];
    malos.forEach(([caso, em]) => {
      const r = G.importarEscenario(con(em));
      esperar(!r.ok, caso + ' deberia rechazarse');
    });
    const muchas = [];
    for (let i = 0; i < 201; i += 1) muchas.push(Object.assign({}, cw, { nombre: 's' + i }));
    esperar(!G.importarEscenario({ formato: 'fsh4-escenario', nombre: 'Muchas', escenario: { emisores: muchas } }).ok, '201 señales deberian rechazarse');
    esperar(G.importarEscenario(con(cw)).ok, 'un escenario correcto se importa');
  });

  prueba('Auditoria 4: dos nombres con el mismo id no se pisan', () => {
    const G = window.FSH4Generador;
    const esc = (nombre, f) => ({ formato: 'fsh4-escenario', nombre, escenario: { emisores: [{ nombre: 'x', tipo: 'cw', fcHz: f, potenciaDbm: -10 }] } });
    const a = G.importarEscenario(esc('Mi Prueba', 1e9));
    const b = G.importarEscenario(esc('mi-prueba!', 2e9));
    esperar(a.ok && b.ok, 'los dos se importan');
    esperar(a.id !== b.id, 'ids distintos: ' + a.id + ' / ' + b.id);
    const c = G.importarEscenario(esc('Mi Prueba', 3e9));
    igual(c.id, a.id, 'reimportar el mismo nombre lo sustituye');
    const nombres = G.exportarEstado().importados.map((d) => d.nombre);
    esperar(nombres.indexOf('Mi Prueba') >= 0 && nombres.indexOf('mi-prueba!') >= 0, 'siguen los dos: ' + nombres.join(', '));
    G.quitarImportado(a.id); G.quitarImportado(b.id);
  });
  prueba('Auditoria 5: Save/Recall conserva Zero Span, lineas, limites y trazas', () => {
    window.FSH4Estado.actualizar({ modoOperacion: 'Spectrum', estandarActivo: '' });
    A.menu('SPAN');
    const zero = A.softkeys().findIndex((t) => /Zero/.test(t));
    A.sk(zero);
    window.FSH4Menus.cancelar();
    esperar(E().spanCero, 'Zero Span activo');
    window.FSH4Estado.actualizar({
      displayLineActiva: true, displayLineDbm: -40, limiteSupDbm: -30, limiteInfDbm: -90,
      mostrarTrace2: true, traceMath: 'Trace-Memory', trazaMemoria: A.traza().slice(), unidadEje: 'dBmV'
    });
    A.menu('SAVE_RECALL'); A.sk(0);
    A.tecla('btn-preset');
    esperar(!E().spanCero && !E().displayLineActiva, 'PRESET lo deja todo por defecto');
    A.menu('SAVE_RECALL'); A.sk(1);
    esperar(E().spanCero, 'Zero Span recuperado');
    igual(E().displayLineActiva, true, 'display line');
    igual(E().displayLineDbm, -40, 'nivel de la display line');
    igual(E().limiteSupDbm, -30, 'limite superior');
    igual(E().limiteInfDbm, -90, 'limite inferior');
    igual(E().mostrarTrace2, true, 'Trace 2');
    igual(E().traceMath, 'Trace-Memory', 'Trace Math');
    esperar(Array.isArray(E().trazaMemoria) && E().trazaMemoria.length > 0, 'traza de memoria');
    igual(E().unidadEje, 'dBmV', 'unidad del eje');
    esperar(!/NaN|undefined/.test(document.getElementById('fsh4-display').innerText), 'sin textos rotos');
  });
  prueba('Auditoria 6: SWT minimo segun el span y listas RBW/VBW completas', () => {
    A.tecla('btn-sweep');
    A.sk(1);                                       // Manual SWP Time
    A.teclear('1', 'MHz/dBm');                     // 1 ms con span de 10 MHz
    igual(E().tiempoBarridoMs, 20, 'con span > 0, como minimo 20 ms');
    window.FSH4Estado.actualizar({ spanMhz: 3000 });
    A.tecla('btn-sweep'); A.sk(1);
    A.teclear('20', 'MHz/dBm');
    igual(E().tiempoBarridoMs, 100, '20 ms por cada 600 MHz de span');
    window.FSH4Estado.actualizar({ spanMhz: 10, spanCero: true });
    A.tecla('btn-sweep'); A.sk(1);
    A.teclear('0.2', 'MHz/dBm');
    igual(E().tiempoBarridoMs, 0.2, 'en Zero Span, desde 200 us');
    window.FSH4Estado.actualizar({ spanCero: false });
    A.tecla('btn-bw');
    const rbw = A.softkeys().findIndex((t) => /^RBW/.test(t.trim()));
    A.sk(rbw);
    ['1 Hz', '3 kHz', '3 MHz'].forEach((v) => esperar(A.opciones().indexOf(v) >= 0, 'RBW ' + v));
    A.elegir('1 Hz');
    window.FSH4Estado.actualizar({ autoTiempoBarrido: true });
    window.FSH4Grafica.renderizar();
    esperar(E().tiempoBarridoMs <= 1e6, 'SWT automatico con tope de 1000 s: ' + E().tiempoBarridoMs);
    A.tecla('btn-bw');
    A.sk(rbw + 1);
    esperar(A.opciones().indexOf('3 kHz') >= 0, 'VBW 3 kHz: ' + A.opciones().join(', '));
  });
  prueba('Auditoria 7: tope de 100 datasets', () => {
    const previos = E().datasetsGuardados;
    try {
      const relleno = [];
      for (let i = 0; i < 100; i += 1) relleno.push({ nombre: `Dataset${String(i + 1).padStart(3, '0')}.set` });
      window.FSH4Estado.actualizar({ datasetsGuardados: relleno });
      A.menu('SAVE_RECALL'); A.sk(0);
      igual(E().datasetsGuardados.length, 100, 'no pasa de 100');
      esperar(/Memory full/.test(E().estadoBarridoTexto), 'aviso en pantalla: ' + E().estadoBarridoTexto);
    } finally {
      window.FSH4Estado.actualizar({ datasetsGuardados: previos });
    }
  });
})();
