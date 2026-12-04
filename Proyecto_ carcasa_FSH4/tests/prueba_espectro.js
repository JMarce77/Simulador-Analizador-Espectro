/* Modo Spectrum: marcadores, View List, reproducibilidad del barrido
 * y fallos conocidos todavia sin corregir (marcados como pendientes). */
(function () {
  'use strict';
  const { prueba, pendiente, esperar, igual, cerca, entre, nota } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const Gr = () => window.FSH4Grafica;

  prueba('Formato de frecuencia de marcador (resolucion 100 Hz, manual)', () => {
    const f = Gr().formatearFrecuenciaMarcador;
    igual(f(2.1), '2.1000000 GHz', 'GHz');
    igual(f(0.8975), '897.5000 MHz', 'MHz');
    igual(f(0.0001234), '123.4 kHz', 'kHz');
    igual(f(0.00000025), '250 Hz', 'Hz');
  });

  prueba('Manual SWP Time: lo tecleado sustituye al valor actual', () => {
    igual(E().tiempoBarridoMs, 300, 'valor inicial');
    A.tecla('btn-sweep');
    A.sk(1);                                       // Manual SWP Time
    A.teclear('50', 'MHz/dBm');                    // MHz = ms
    igual(E().tiempoBarridoMs, 50, 'tiempo tras teclear 50 ms');
    esperar(!E().autoTiempoBarrido, 'queda en manual');
  });

  prueba('Al cargar arrancan apagados el analizador y la RF del generador; POWER enciende con la configuracion de fabrica', () => {
    window.FSH4Estado.actualizar({ frecuenciaCentroGhz: 0.9, preamp: true, impedanciaOhm: 75, funcDemod: 'FM' });
    window.FSH4Menus.apagarAlCargar();
    window.FSH4Generador.apagarSalidaRf();
    igual(E().encendido, false, 'apagado al cargar');
    esperar(document.getElementById('fsh4-display').classList.contains('powered-off'), 'pantalla apagada');
    igual(window.FSH4Senal.salidaRf(), false, 'generador en RF OFF');
    window.FSH4Menus.alternarEncendido();          // POWER
    igual(E().encendido, true, 'encendido');
    igual(E().modo, 'SPECTRUM', 'modo Spectrum');
    igual(E().frecuenciaCentroGhz, 1.8, 'centro de fabrica');
    igual(E().spanMhz, 100, 'span de fabrica');
    esperar(!E().preamp && E().impedanciaOhm === 50 && E().funcDemod === '', 'el resto de ajustes vuelve al valor por defecto');
    window.FSH4Menus.alternarEncendido();          // apagar
    window.FSH4Estado.actualizar({ frecuenciaCentroGhz: 0.9 });
    window.FSH4Menus.alternarEncendido();          // encender de nuevo
    igual(E().frecuenciaCentroGhz, 1.8, 'cada encendido vuelve a la configuracion de fabrica');
    window.FSH4Senal.fijarSalidaRf(true);
  });

  prueba('Manual SWP Time: aviso cuando el valor se ajusta al limite (ENTER = ns)', () => {
    A.tecla('btn-sweep');
    A.sk(1);
    A.teclear('500');                              // ENTER: 500 ns
    igual(E().tiempoBarridoMs, 20, 'al minimo de 20 ms');
    esperar(/500 ns -> min 20 ms/.test(E().estadoBarridoTexto) && /ENTER = ns/.test(E().estadoBarridoTexto), 'aviso: ' + E().estadoBarridoTexto);
    A.sk(1);
    A.teclear('2000', 'GHz/-dBm');                 // 2000 s
    esperar(/max 1000 s/.test(E().estadoBarridoTexto) && !/ENTER/.test(E().estadoBarridoTexto), 'aviso de maximo: ' + E().estadoBarridoTexto);
    A.sk(1);
    A.teclear('50', 'MHz/dBm');
    igual(E().estadoBarridoTexto, '', 'sin aviso con un valor valido');
  });

  prueba('Barrido reproducible con la misma semilla', () => {
    Gr().fijarSemilla(7);
    const t1 = A.traza().slice();
    Gr().fijarSemilla(7);
    const t2 = A.traza().slice();
    igual(t1.length, Gr().PUNTOS_TRAZA, 'puntos de traza');
    esperar(t1.every((v, i) => v === t2[i]), 'la misma semilla debe dar la misma traza');
    Gr().fijarSemilla(8);
    const t3 = A.traza().slice();
    esperar(t3.some((v, i) => v !== t1[i]), 'otra semilla debe cambiar el ruido');
  });

  prueba('Marcadores: New Marker y lista encima del diagrama', () => {
    A.tecla('btn-marker');                       // la tecla MARKER activa el marcador 1
    igual((E().marcadores || []).length, 1, 'marcadores tras pulsar MARKER');
    A.sk(1); A.sk(1);
    window.FSH4Menus.cancelar();
    A.traza();
    const l = Gr().listaMarcadores();
    igual(l.length, 3, 'entradas en la lista');
    igual(l[0].etiqueta.charAt(0), 'M', 'el marcador 1 es normal');
    esperar(/^\d\.\d{7} GHz$/.test(l[0].frecuencia), 'frecuencia del marcador 1: ' + l[0].frecuencia);
    esperar(/^-?\d+\.\d{2} dBm$/.test(l[0].nivel), 'nivel del marcador 1: ' + l[0].nivel);
    esperar(/ dB$/.test(l[1].nivel), 'un delta se mide en dB: ' + l[1].nivel);
    igual(l.filter((m) => m.activo).length, 1, 'un solo marcador activo');
    l.forEach((m) => nota(`${m.etiqueta}  ${m.frecuencia}  ${m.nivel}${m.activo ? '  (activo)' : ''}`));
  });

  prueba('View List off deja solo los marcadores 1 y 2', () => {
    A.tecla('btn-marker');
    A.sk(1); A.sk(1);
    window.FSH4Menus.cancelar();
    A.sk(4);
    igual(E().verListaMarcadores, false, 'View List');
    A.traza();
    igual(Gr().listaMarcadores().length, 2, 'entradas con View List off');
    A.sk(4);
    A.traza();
    igual(Gr().listaMarcadores().length, 3, 'entradas con View List on');
  });

  prueba('Un error al dibujar no congela la pantalla', () => {
    const Mo = window.FSH4Modos;
    const original = Mo.fuenteTraza;
    Mo.fuenteTraza = () => { throw new Error('fallo simulado'); };
    try {
      Gr().renderizar();                    // no debe lanzar
    } finally {
      Mo.fuenteTraza = original;
    }
    const err = Gr().ultimoErrorDibujo();
    esperar(err && err.mensaje === 'fallo simulado', 'el error debe quedar registrado');
    Gr().limpiarErrorDibujo();
    Gr().renderizar();
    igual(Gr().ultimoErrorDibujo(), null, 'el siguiente dibujo funciona');
    // El contexto no arrastra la escala del dibujo interrumpido
    const tr = document.getElementById('spectrumCanvas').getContext('2d').getTransform();
    igual(tr.a, 1, 'transformacion del canvas tras recuperarse');
  });

  prueba('DTF: el valor tecleado para el marcador es una distancia', () => {
    A.modo(3);                                   // cable de 40 m
    A.tecla('btn-marker');                       // M1 con su campo abierto
    A.teclear('22');
    const dist = (m) => Number(m.indice) / 630 * 40;
    cerca(dist(E().marcadores[0]), 22, 0.05, 'M1 (m)');
    A.sk(1);                                     // New Marker: D2 relativo a M1
    A.teclear('5');
    cerca(dist(E().marcadores[1]) - dist(E().marcadores[0]), 5, 0.1, 'D2 respecto a M1 (m)');
    A.traza();
    const l = Gr().listaMarcadores();
    igual(l[0].frecuencia, '22.0 m', 'lista: M1');
    esperar(/^5\.\d m$/.test(l[1].frecuencia) || /^4\.9 m$/.test(l[1].frecuencia), 'lista: D2 = ' + l[1].frecuencia);
    A.sk(0);                                     // Select Marker vuelve a M1 y abre su campo
    igual(document.querySelector('.lcd-input-value').textContent, '22.0 m', 'campo de entrada de M1');
  });

  prueba('SPAN: Full Span y Last Span (manual 5.2.1.5)', () => {
    A.tecla('btn-span');
    A.sk(1);
    cerca(E().spanMhz, 3600, 1e-9, 'Full Span (MHz)');
    cerca(E().frecuenciaCentroGhz, 1.8, 1e-9, 'centro con Full Span (GHz)');
    A.sk(3);
    cerca(E().spanMhz, 10, 1e-9, 'Last Span (MHz)');
    cerca(E().frecuenciaCentroGhz, 2.1, 1e-9, 'centro tras Last Span (GHz)');
  });

  prueba('SPAN: al reducirlo hace zoom; los marcadores conservan su frecuencia', () => {
    window.FSH4Medidas.activar('Spectrum');                          // en Channel Power el span no pasa de 10 x canal
    A.tecla('btn-freq'); A.teclear('837', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('50', 'MHz/dBm');
    const fMhz = (i) => { const e = E(); return e.frecuenciaCentroGhz * 1000 - e.spanMhz / 2 + (i / 630) * e.spanMhz; };
    window.FSH4Estado.actualizar({ marcadores: [{ id: 1, tipo: 'M', indice: 200 }, { id: 2, tipo: 'M', indice: 440 }], marcadorActivoId: 2 });
    window.FSH4Menus.refrescar();
    const f1 = fMhz(200), f2 = fMhz(440);                            // 824.87 y 843.92 MHz
    const pixel50 = 50 / 630;
    // Tecleado con ENTER: 30 MHz
    A.tecla('btn-span'); A.teclear('30', 'MHz/dBm');
    cerca(E().spanMhz, 30, 1e-9, 'span');
    const [m1, m2] = E().marcadores;
    cerca(fMhz(m1.indice), f1, 30 / 630, 'M1 sigue en su frecuencia');
    cerca(fMhz(m2.indice), f2, 30 / 630, 'M2 sigue en su frecuencia');
    entre(m2.indice - m1.indice, 395, 405, 'separacion en pixeles: 240 x 50/30');
    // El barrido nuevo cubre el rango nuevo: 822..852 MHz
    const tr = A.traza();
    igual(tr.length, 631, 'puntos de la traza');
    cerca(fMhz(0), 822, 1e-6, 'inicio del eje (MHz)');
    cerca(fMhz(630), 852, 1e-6, 'fin del eje (MHz)');
    // Con la rueda (paso del 10 %): 27 MHz
    A.tecla('btn-span'); window.FSH4Menus.ajustarPaso(-1);
    cerca(E().spanMhz, 27, 1e-9, 'span con la rueda');
    cerca(fMhz(E().marcadores[0].indice), f1, 27 / 630, 'M1 con la rueda');
    // Volver a 50 MHz deja los marcadores exactamente donde estaban (sin acumular redondeo)
    A.tecla('btn-span'); A.teclear('50', 'MHz/dBm');
    igual(E().marcadores.map((m) => m.indice).join(','), '200,440', 'indices al volver a 50 MHz');
    esperar(Math.abs(fMhz(200) - f1) < pixel50, 'M1 de vuelta');
    // Un marcador que queda fuera del span va al borde
    A.tecla('btn-span'); A.teclear('10', 'MHz/dBm');
    igual(E().marcadores.map((m) => m.indice).join(','), '0,630', 'fuera del span: a los bordes');
  });

  prueba('Softkeys sin implementar avisan en pantalla', () => {
    const casos = [['btn-span', 4, 'Zoom'], ['btn-bw', 4, 'Filter Type'], ['btn-sweep', 5, 'More']];
    casos.forEach(([tecla, sk, nombre]) => {
      A.tecla(tecla);
      const menu = E().menuActivo;
      A.sk(sk);
      igual(E().estadoBarridoTexto, nombre + ': not implemented in simulator', tecla + ' softkey ' + sk);
      igual(E().menuActivo, menu, 'el menu no cambia');
    });
  });

  prueba('PRESET conserva el modo activo y restablece sus ajustes (manual 3.3)', () => {
    A.modo(1);
    A.menu('MOD_AMPT'); A.teclear('20', 'MHz/dBm');
    igual(E().referenciaDbm, 20, 'referencia cambiada en NA');
    A.tecla('btn-preset');
    igual(E().modo, 'NA', 'modo tras PRESET');
    esperar(E().referenciaDbm !== 20, 'la referencia vuelve a su valor por defecto');
    esperar(A.barraSuperior().indexOf('Network Analyzer') === 0, 'barra superior: ' + A.barraSuperior());
    A.modo(0);
    A.tecla('btn-preset');
    igual(E().modo, 'SPECTRUM', 'PRESET en Spectrum');
    igual(E().menuActivo, 'Channel Power', 'menu tras PRESET');
  });

  prueba('PRESET con Preset Dataset y Preset Mode "User Defined" (manual 3.3)', () => {
    const preferencia = (texto) => {
      A.tecla('btn-setup'); A.sk(2);
      A.elegir(texto);
    };
    try {
      // Dataset con una configuracion reconocible
      window.FSH4Estado.actualizar({ frecuenciaCentroGhz: 0.9, spanMhz: 20 });
      A.menu('SAVE_RECALL'); A.sk(0);
      const nombre = E().datasetsGuardados[E().datasetsGuardados.length - 1].nombre;
      preferencia('Preset Dataset'); A.elegir(nombre);
      esperar(A.opciones().length === 0, 'el selector se cierra');
      // Con Preset Mode "Default" el PRESET sigue siendo el de fabrica
      A.tecla('btn-preset');
      cerca(E().frecuenciaCentroGhz, 2.1, 1e-9, 'PRESET de fabrica (GHz)');
      preferencia('Preset Mode'); A.elegir('User Defined');
      A.tecla('btn-setup'); A.sk(2);
      esperar(A.opciones().indexOf('Preset Dataset: ' + nombre) >= 0, 'opciones: ' + A.opciones().join(' / '));
      esperar(A.opciones().indexOf('Preset Mode: User Defined') >= 0, 'Preset Mode en la lista');
      window.FSH4Menus.cancelar();
      A.tecla('btn-preset');
      cerca(E().frecuenciaCentroGhz, 0.9, 1e-9, 'PRESET carga el dataset (GHz)');
      cerca(E().spanMhz, 20, 1e-9, 'span del dataset (MHz)');
      igual(E().estadoBarridoTexto, 'Preset: ' + nombre, 'mensaje');
    } finally {
      window.FSH4Menus.cancelar();
      preferencia('Preset Mode'); A.elegir('Default');
    }
  });

  // ---------- Fallos conocidos (auditoria). Al corregirlos, cambiar pendiente(...) por prueba(...) ----------

  // Un dataset del FSH guarda ajustes y traza (como el equipo real); se vigila que no crezca sin control
  prueba('Dataset: guarda la traza y tiene un tamano contenido', () => {
    A.traza();
    A.menu('SAVE_RECALL'); A.sk(0);
    const ds = E().datasetsGuardados[E().datasetsGuardados.length - 1];
    esperar(Array.isArray(ds.traza) && ds.traza.length > 0, 'el dataset debe incluir la traza');
    const n = JSON.stringify(ds).length;
    nota('tamano: ' + n + ' bytes (traza ' + JSON.stringify(ds.traza).length + ')');
    esperar(n < 20000, 'tamano del dataset: ' + n + ' bytes');
  });
})();
