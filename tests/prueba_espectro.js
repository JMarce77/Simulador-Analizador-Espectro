/* Modo Spectrum: marcadores, View List, reproducibilidad del barrido
 * y fallos conocidos todavia sin corregir (marcados como pendientes). */
(function () {
  'use strict';
  const { prueba, pendiente, esperar, igual, cerca, nota } = window.FSH4Pruebas;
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

  // ---------- Fallos conocidos (auditoria). Al corregirlos, cambiar pendiente(...) por prueba(...) ----------

  pendiente('DTF: el valor tecleado para el marcador es una distancia', 'auditoria: se interpreta como frecuencia', () => {
    A.modo(3);
    A.tecla('btn-marker');
    A.sk(1);
    A.teclear('22');
    const m = E().marcadores[0];
    cerca(Number(m.indice) / 630 * 40, 22, 0.2, 'marcador a 22 m');
  });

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
