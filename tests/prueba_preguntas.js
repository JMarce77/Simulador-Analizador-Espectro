/* Preguntas de comprobación al terminar un escenario: datos, corrección y panel de práctica. */
(function () {
  'use strict';
  const { prueba, esperar, igual } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const G = () => window.FSH4Generador;
  const I = () => window.FSH4Itinerario;
  const Q = () => window.FSH4Preguntas;

  function hacerTdtConTeclas() {
    A.tecla('btn-mode');
    A.modo(5, 'Interference Analyzer');
    A.tecla('btn-freq'); A.teclear('840', 'MHz/dBm');
    A.tecla('btn-span'); A.teclear('80', 'MHz/dBm');
    A.tecla('btn-bw'); A.sk(1); A.elegir('100 kHz');
    A.tecla('btn-ampt'); A.teclear('40', 'GHz/-dBm');
    A.tecla('btn-meas'); A.sk(5); A.elegir('Spectrogram Reference Level'); A.teclear('40', 'GHz/-dBm');
    A.tecla('btn-meas'); A.sk(5); A.elegir('Spectrogram Level Range'); A.teclear('100');
    A.tecla('btn-ampt'); A.sk(4); A.elegir('Preamp On');
  }

  prueba('Preguntas: cada escenario del itinerario tiene 2 o 3 preguntas bien formadas', () => {
    const secciones = window.FSH4AyudaTextos.SECCIONES;
    const malas = [];
    I().NIVELES.forEach((n) => n.escenarios.forEach((id) => {
      const lista = Q().preguntas(id);
      if (lista.length < 2 || lista.length > 3) malas.push(`${id}: ${lista.length} preguntas`);
      lista.forEach((q) => {
        const donde = `${id}#${q.indice}`;
        if (!q.t || !q.e) malas.push(`${donde}: sin enunciado o explicación`);
        if (q.s && !secciones[q.s]) malas.push(`${donde}: apartado ${q.s} no está en el manual`);
        if (q.tipo === 'opciones') {
          if (q.o.length < 2 || !Number.isInteger(q.c) || q.c < 0 || q.c >= q.o.length) malas.push(`${donde}: opción correcta no válida`);
          if (new Set(q.o).size !== q.o.length) malas.push(`${donde}: opciones repetidas`);
        } else if (!Number.isFinite(q.n) || !Number.isFinite(q.tol) || q.tol < 0) {
          malas.push(`${donde}: respuesta numérica no válida`);
        }
      });
    }));
    igual(malas.join(' | '), '', 'preguntas mal formadas');
    igual(Object.keys(Q().PREGUNTAS).filter((id) => I().nivelDe(id) === null).join(','), '', 'preguntas de escenarios que no existen');
  });

  prueba('Preguntas: corrige opciones y números con tolerancia y coma decimal', () => {
    // am-profundidad: 0 = profundidad 60 % (±3), 1 = opciones (±1 kHz es la 1), 2 = 10.5 dB (±0.5)
    esperar(Q().corregir('am-profundidad', 0, '60').correcta, '60 exacto');
    esperar(Q().corregir('am-profundidad', 0, ' 62,5 ').correcta, 'dentro de la tolerancia, con coma');
    esperar(!Q().corregir('am-profundidad', 0, '64').correcta, 'fuera de la tolerancia');
    esperar(!Q().corregir('am-profundidad', 0, 'sesenta').valida, 'texto que no es un número');
    esperar(Q().corregir('am-profundidad', 1, 1).correcta, 'opción correcta');
    esperar(!Q().corregir('am-profundidad', 1, 0).correcta, 'opción incorrecta');
    esperar(!Q().corregir('am-profundidad', 1, 9).valida, 'opción que no existe');
    esperar(Q().corregir('smith-rc-serie', 0, '-79.6').correcta, 'valores negativos');
    esperar(!Q().corregir('smith-rc-serie', 0, '79.6').correcta, 'el signo cuenta');
    igual(Q().respuestaCorrecta('am-profundidad', 2), '10,5 dB', 'respuesta mostrada con coma y unidad');
    igual(Q().corregir('no-existe', 0, 1), null, 'escenario sin preguntas');
  });

  prueba('Preguntas: aparecen al terminar el escenario y guardan el mejor resultado', () => {
    I().usarAlmacen(null);
    I().fijarModo('guiado');
    G().seleccionar('tdt-amplificador');
    window.FSH4Ayuda.abrir('practica');
    window.FSH4Ayuda.actualizar();
    esperar(!document.querySelector('#ay-panel .ay-pregunta'), 'sin preguntas antes de terminar');
    hacerTdtConTeclas();
    I().comprobar();
    window.FSH4Ayuda.actualizar();
    const tarjetas = () => document.querySelectorAll('#ay-panel .ay-pregunta');
    igual(tarjetas().length, 3, 'tres preguntas al terminar');

    // 1: opción correcta (la 1); 2: número equivocado; 3: opción correcta (la 1)
    tarjetas()[0].querySelector('[data-op="1"]').click();
    window.FSH4Ayuda.actualizar();
    esperar(tarjetas()[0].classList.contains('bien'), 'primera, acertada');
    esperar(tarjetas()[0].querySelector('.ay-enlace-manual, .ay-pie'), 'enlace al manual tras responder');

    const caja = tarjetas()[1].querySelector('.ay-preg-num');
    caja.value = 'abc';
    tarjetas()[1].querySelector('[data-ay="responder"]').click();
    window.FSH4Ayuda.actualizar();
    esperar(!tarjetas()[1].classList.contains('mal') && /número/.test(tarjetas()[1].textContent), 'un texto no cuenta como respuesta');
    tarjetas()[1].querySelector('.ay-preg-num').value = '5';
    tarjetas()[1].querySelector('[data-ay="responder"]').click();
    window.FSH4Ayuda.actualizar();
    esperar(tarjetas()[1].classList.contains('mal'), 'segunda, fallada');
    esperar(/La respuesta es 20 dB/.test(tarjetas()[1].textContent), 'muestra la respuesta correcta');
    igual(I().resultadoPreguntas('tdt-amplificador'), null, 'no se guarda hasta responder todas');

    tarjetas()[2].querySelector('[data-op="1"]').click();
    window.FSH4Ayuda.actualizar();
    const r = I().resultadoPreguntas('tdt-amplificador');
    igual(r && `${r.aciertos}/${r.total}`, '2/3', 'resultado guardado');
    esperar(/Has acertado 2 de 3/.test(document.querySelector('#ay-panel .ay-preguntas-cab').textContent), 'resumen de aciertos');
    const marca = document.querySelector('#ay-panel li.actual .ay-itin-preg');
    igual(marca && marca.textContent, '? 2/3', 'marca en la lista del nivel');

    // Repetir: un resultado peor no sustituye al mejor; uno mejor sí
    document.querySelector('#ay-panel [data-ay="repetir-preguntas"]').click();
    window.FSH4Ayuda.actualizar();
    igual(tarjetas().length, 3, 'preguntas otra vez sin responder');
    esperar(!tarjetas()[0].classList.contains('bien'), 'respuestas borradas');
    tarjetas()[0].querySelector('[data-op="0"]').click();
    window.FSH4Ayuda.actualizar();
    tarjetas()[1].querySelector('.ay-preg-num').value = '0';
    tarjetas()[1].querySelector('[data-ay="responder"]').click();
    window.FSH4Ayuda.actualizar();
    tarjetas()[2].querySelector('[data-op="0"]').click();
    window.FSH4Ayuda.actualizar();
    igual(I().resultadoPreguntas('tdt-amplificador').aciertos, 2, 'se conserva el mejor resultado');
    document.querySelector('#ay-panel [data-ay="repetir-preguntas"]').click();
    window.FSH4Ayuda.actualizar();
    tarjetas()[0].querySelector('[data-op="1"]').click();
    window.FSH4Ayuda.actualizar();
    tarjetas()[1].querySelector('.ay-preg-num').value = '21';
    tarjetas()[1].querySelector('[data-ay="responder"]').click();
    window.FSH4Ayuda.actualizar();
    tarjetas()[2].querySelector('[data-op="1"]').click();
    window.FSH4Ayuda.actualizar();
    igual(I().resultadoPreguntas('tdt-amplificador').aciertos, 3, 'un resultado mejor sí se guarda');
    esperar(document.querySelector('#ay-panel li.actual .ay-itin-preg.todas'), 'marca de todas acertadas');

    document.querySelector('#ay-panel [data-ay="repetir-preguntas"]').click();
    I().reiniciar();
    igual(I().resultadoPreguntas('tdt-amplificador'), null, 'reiniciar el progreso borra también las preguntas');
    window.FSH4Ayuda.cerrar();
    G().restaurar();
  });
})();
