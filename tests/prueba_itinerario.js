/* Itinerario de aprendizaje: niveles de menos a más y escenarios superados.
 * Un escenario solo cuenta si la guía se completa con las teclas (no con «Hazlo por mí»). */
(function () {
  'use strict';
  const { prueba, esperar, igual } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const G = () => window.FSH4Generador;
  const I = () => window.FSH4Itinerario;

  // Pasos de la guía de tdt-amplificador hechos con las teclas (como en prueba_guia.js)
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

  prueba('Itinerario: los niveles recogen cada escenario del catálogo una sola vez', () => {
    const enNiveles = [];
    I().NIVELES.forEach((n) => enNiveles.push(...n.escenarios));
    const catalogo = G().catalogo().map((c) => c.id);
    igual(enNiveles.length, new Set(enNiveles).size, 'sin escenarios repetidos');
    igual(enNiveles.filter((id) => catalogo.indexOf(id) < 0).join(','), '', 'escenarios que no existen en el catálogo');
    igual(catalogo.filter((id) => enNiveles.indexOf(id) < 0).join(','), '', 'escenarios del catálogo fuera del itinerario');
    igual(I().NIVELES.length, 7, 'niveles');
    igual(I().NIVELES[0].escenarios[0], 'wcdma-2100', 'empieza por la señal de referencia');
  });

  prueba('Itinerario: seguir la guía con las teclas supera el escenario', () => {
    I().usarAlmacen(null);
    igual(I().resumen().hechos, 0, 'sin progreso al empezar');
    igual(I().nivelRecomendado(), 0, 'recomienda el primer nivel');
    G().seleccionar('tdt-amplificador');
    I().comprobar();
    esperar(!I().superado('tdt-amplificador'), 'todavía no superado');
    hacerTdtConTeclas();
    I().comprobar();
    esperar(I().superado('tdt-amplificador'), 'superado al completar la guía');
    const n = I().niveles()[I().nivelDe('tdt-amplificador')];
    igual(n.titulo, 'Diagnóstico real', 'nivel del escenario');
    igual(n.hechos, 1, 'escenarios superados en el nivel');
    esperar(I().estadoActual().recienSuperado, 'se avisa de que se acaba de superar');
  });

  prueba('Itinerario: «Hazlo por mí» no cuenta hasta que se repite con las teclas', () => {
    I().usarAlmacen(null);
    G().seleccionar('tdt-amplificador');
    I().comprobar();
    G().aplicarSugerencia();
    I().comprobar();
    esperar(!I().superado('tdt-amplificador'), 'no cuenta configurado por el simulador');
    esperar(I().estadoActual().ayudado, 'marcado como ayudado');
    A.tecla('btn-preset');
    I().comprobar();
    esperar(!I().estadoActual().ayudado, 'tras PRESET ya no está ayudado');
    hacerTdtConTeclas();
    I().comprobar();
    esperar(I().superado('tdt-amplificador'), 'cuenta al repetirlo con las teclas');
  });

  prueba('Itinerario: un nivel se supera con todos sus escenarios y el progreso se guarda', () => {
    const datos = {};
    const almacen = { getItem: (k) => (k in datos ? datos[k] : null), setItem: (k, v) => { datos[k] = v; }, removeItem: (k) => { delete datos[k]; } };
    I().usarAlmacen(almacen);
    // Se simula lo guardado de una sesión anterior con el nivel 1 completo
    almacen.setItem('fsh4-itinerario', JSON.stringify({ version: 1, superados: { 'wcdma-2100': '2026-01-01T00:00:00Z', 'laboratorio-libre': '2026-01-01T00:00:00Z' } }));
    I().usarAlmacen(almacen);
    esperar(I().niveles()[0].superado, 'nivel 1 superado');
    igual(I().nivelRecomendado(), 1, 'recomienda el nivel 2');
    igual(I().resumen().nivelesSuperados, 1, 'niveles superados');
    I().reiniciar();
    igual(I().resumen().hechos, 0, 'reiniciar borra el progreso');
    igual(Object.keys(JSON.parse(datos['fsh4-itinerario']).superados).length, 0, 'y lo guarda');
    I().usarAlmacen(null);
  });

  prueba('Itinerario: la práctica lo muestra y elegir un escenario lo activa', () => {
    I().usarAlmacen(null);
    G().seleccionar('gsm-tdma');
    window.FSH4Ayuda.abrir('practica');
    window.FSH4Ayuda.actualizar();
    const caja = document.querySelector('#ay-panel .ay-itinerario');
    esperar(caja, 'tarjeta del itinerario');
    esperar(/nivel 3 de 7/.test(caja.textContent), 'muestra el nivel del escenario activo: ' + caja.textContent.slice(0, 80));
    esperar(/Medidas del modo Spectrum/.test(caja.textContent), 'título del nivel');
    igual(caja.querySelectorAll('.ay-itin-esc').length, 4, 'escenarios del nivel');
    esperar(caja.querySelector('li.actual [data-escenario="gsm-tdma"]'), 'marca el escenario activo');
    caja.querySelector('[data-escenario="fm-pmr446"]').click();
    igual(G().infoEscenario().id, 'fm-pmr446', 'el clic elige el escenario');
    document.querySelector('#ay-panel .ay-itin-nav[title="Nivel siguiente"]').click();
    esperar(/Cables y analizador de redes/.test(document.querySelector('#ay-panel .ay-itinerario').textContent), 'la flecha pasa al nivel siguiente');
    window.FSH4Ayuda.cerrar();
  });

  prueba('Itinerario: el formato antiguo del progreso se lee como modo guiado', () => {
    const datos = { 'fsh4-itinerario': JSON.stringify({ version: 1, superados: { 'gsm-tdma': '2026-01-01T00:00:00Z' } }) };
    I().usarAlmacen({ getItem: (k) => (k in datos ? datos[k] : null), setItem: (k, v) => { datos[k] = v; }, removeItem: () => {} });
    igual(I().resultado('gsm-tdma').modo, 'guiado', 'modo del resultado antiguo');
    I().usarAlmacen(null);
  });

  prueba('Modo con pistas: los pasos se desvelan poco a poco y las pistas quedan anotadas', () => {
    I().usarAlmacen(null);
    I().fijarModo('pistas');
    G().seleccionar('tdt-amplificador');
    window.FSH4Ayuda.abrir('practica');
    window.FSH4Ayuda.actualizar();
    const total = G().guia().length;
    const ocultos = () => document.querySelectorAll('#ay-panel .ay-pasos li.oculto').length;
    const pendientes = G().guia().filter((p) => !p.hecho).length;
    igual(ocultos(), pendientes, 'los pasos pendientes empiezan ocultos');
    igual(document.querySelectorAll('.ay-resaltada').length, 0, 'sin tecla resaltada antes de pedir pistas');
    igual(I().pista().nivel, 1, 'primera pista: qué ajustar');
    window.FSH4Ayuda.actualizar();
    igual(ocultos(), pendientes - 1, 'un paso desvelado');
    igual(I().pista().nivel, 2, 'segunda pista: con qué teclas');
    window.FSH4Ayuda.actualizar();
    esperar(document.querySelectorAll('.ay-resaltada').length > 0, 'con las teclas desveladas se resalta la tecla');
    hacerTdtConTeclas();
    I().comprobar();
    const r = I().resultado('tdt-amplificador');
    esperar(r, 'superado con pistas (' + total + ' pasos)');
    igual(r.modo, 'pistas', 'modo');
    igual(r.pistas, 2, 'pistas anotadas');
    window.FSH4Ayuda.cerrar();
    I().usarAlmacen(null);
  });

  prueba('Modo examen: sin ayudas, se corrige al entregar y guarda el tiempo', () => {
    I().usarAlmacen(null);
    I().fijarModo('examen');
    G().seleccionar('tdt-amplificador');
    window.FSH4Ayuda.abrir('practica');
    window.FSH4Ayuda.actualizar();
    esperar(document.querySelector('#ay-panel [data-ay="empezar-examen"]'), 'botón para empezar');
    esperar(!document.querySelector('#ay-panel .ay-pasos'), 'no se ven los pasos antes de entregar');
    I().empezarExamen();
    window.FSH4Ayuda.actualizar();
    esperar(document.querySelector('#ay-panel .ay-crono'), 'cronómetro en marcha');
    esperar(!document.querySelector('#ay-panel .ay-pasos'), 'ni durante el examen');
    igual(document.querySelectorAll('.ay-resaltada').length, 0, 'sin teclas resaltadas');
    const mal = I().entregarExamen();
    esperar(!mal.aprobado && mal.hechos < mal.total, 'entregarlo sin hacer nada no aprueba');
    esperar(!I().superado('tdt-amplificador'), 'y no cuenta');
    window.FSH4Ayuda.actualizar();
    esperar(document.querySelector('#ay-panel .ay-correccion li.fallo'), 'la corrección marca los fallos');
    I().reintentar();
    I().empezarExamen();
    hacerTdtConTeclas();
    const bien = I().entregarExamen();
    esperar(bien.aprobado, 'aprobado con todos los ajustes: ' + bien.hechos + '/' + bien.total);
    const r = I().resultado('tdt-amplificador');
    igual(r.modo, 'examen', 'modo guardado');
    esperar(Number.isFinite(r.segundos), 'tiempo guardado');
    // Un resultado guiado posterior no rebaja el de examen
    I().fijarModo('guiado');
    A.tecla('btn-preset'); I().comprobar();
    hacerTdtConTeclas(); I().comprobar();
    igual(I().resultado('tdt-amplificador').modo, 'examen', 'se conserva el mejor resultado');
    window.FSH4Ayuda.cerrar();
    I().usarAlmacen(null);
  });

  prueba('Modo examen: usar «Configurar analizador» lo anula', () => {
    I().usarAlmacen(null);
    I().fijarModo('examen');
    G().seleccionar('tdt-amplificador');
    I().empezarExamen();
    G().aplicarSugerencia();
    A.tecla('btn-preset'); I().comprobar();
    hacerTdtConTeclas();
    const r = I().entregarExamen();
    esperar(r.anulado && !r.aprobado, 'examen anulado');
    esperar(!I().superado('tdt-amplificador'), 'no cuenta');
    I().usarAlmacen(null);
  });
})();
