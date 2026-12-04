/* Persistencia entre sesiones (localStorage) y ficheros JSON de escenario.
 * Las pruebas usan un almacen en memoria: nunca tocan el localStorage real. */
(function () {
  'use strict';
  const { prueba, esperar, igual } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const P = () => window.FSH4Persistencia;
  const G = () => window.FSH4Generador;
  const M = () => window.FSH4Menus;

  function almacenMemoria() {
    const datos = {};
    return {
      datos,
      getItem: (k) => (k in datos ? datos[k] : null),
      setItem: (k, v) => { datos[k] = String(v); },
      removeItem: (k) => { delete datos[k]; }
    };
  }

  // Simula cerrar y volver a abrir la pagina: estado inicial y despues cargar
  function reabrir() {
    window.FSH4Estado.restablecer();
    window.FSH4Estado.actualizar({ datasetsGuardados: [] });
    M().restablecerPreferencias();
    G().restaurarTodo();
    G().seleccionar('wcdma-2100');
    M().aplicarMenu('CH_POWER');
    return P().cargar();
  }

  prueba('Persistencia: las pruebas no cargan ni guardan la sesion real', () => {
    esperar(window.FSH4_PRUEBAS === true, 'bandera de pruebas');
    esperar(!P().activo(), 'sin guardado automatico durante las pruebas');
  });

  prueba('Persistencia: recupera analizador, datasets, preferencias y generador', () => {
    const alm = almacenMemoria();
    P().usarAlmacen(alm);
    // Analizador en Interference Analyzer con ajustes propios
    window.FSH4Modos.activar('IA');
    window.FSH4Estado.actualizar({ frecuenciaCentroGhz: 0.84, spanMhz: 80, referenciaDbm: -40, preamp: true });
    // Un dataset guardado y el Preset Mode "User Defined"
    M().aplicarMenu('SAVE_RECALL'); A.sk(0);
    const ds = E().datasetsGuardados.length;
    esperar(ds > 0, 'dataset guardado');
    M().fijarPreferencias({ usuario: { presetModo: 'User Defined', presetDataset: E().datasetsGuardados[0] } });
    // Generador: una señal modificada y otro escenario elegido
    G().seleccionar('wcdma-2100');
    G().escenario().emisores[0].potenciaDbm = -20;
    G().seleccionar('tdt-amplificador');
    G().escenario().emisores[2].apagado = true;
    esperar(P().guardar(), 'se guarda');
    esperar(!P().guardar(), 'sin cambios no se vuelve a escribir');

    esperar(reabrir(), 'se recupera la sesion');
    igual(E().modo, 'IA', 'modo');
    igual(E().frecuenciaCentroGhz, 0.84, 'centro');
    igual(E().spanMhz, 80, 'span');
    igual(E().referenciaDbm, -40, 'ref');
    esperar(E().preamp, 'preamplificador');
    igual(E().datasetsGuardados.length, ds, 'datasets');
    igual(M().preferencias().usuario.presetModo, 'User Defined', 'Preset Mode');
    igual(window.FSH4Senal.idEscenario(), 'tdt-amplificador', 'escenario elegido');
    esperar(G().escenario().emisores[2].apagado, 'señal apagada en el escenario elegido');
    igual(window.FSH4Senal.escenarios()['wcdma-2100'].emisores[0].potenciaDbm, -20, 'cambio en otro escenario');
    esperar(!window.FSH4Grafica.ultimoErrorDibujo(), 'se dibuja sin errores');
    esperar(E().encendido !== false && !E().subdesplegable, 'encendido y sin desplegables abiertos');
  });

  prueba('Persistencia: solo guarda los escenarios del catalogo que se han modificado', () => {
    igual(Object.keys(G().exportarEstado().modificados).length, 0, 'recien restaurados');
    G().seleccionar('pim-900');
    G().escenario().emisores[0].potenciaDbm += 3;
    igual(Object.keys(G().exportarEstado().modificados).join(','), 'pim-900', 'modificados');
  });

  prueba('Persistencia: lo guardado que no sirve se descarta y arranca limpio', () => {
    const alm = almacenMemoria();
    P().usarAlmacen(alm);
    alm.setItem(P().clave, '{esto no es JSON');
    esperar(!reabrir(), 'no se recupera');
    esperar(!(P().clave in alm.datos), 'se borra lo guardado');
    igual(E().modo, 'SPECTRUM', 'modo inicial');
    alm.setItem(P().clave, JSON.stringify({ formato: 'otro', version: 1, estado: {} }));
    esperar(!reabrir(), 'formato desconocido');
    esperar(!window.FSH4Grafica.ultimoErrorDibujo(), 'se dibuja sin errores');
  });

  prueba('Persistencia: "Borrar lo guardado" vuelve al estado inicial', () => {
    const alm = almacenMemoria();
    P().usarAlmacen(alm);
    window.FSH4Modos.activar('DTF');
    M().aplicarMenu('SAVE_RECALL'); A.sk(0);
    G().seleccionar('cable-agua');
    P().guardar();
    esperar(P().clave in alm.datos, 'hay algo guardado');
    P().borrar();
    esperar(!(P().clave in alm.datos), 'borrado');
    igual(E().modo, 'SPECTRUM', 'modo');
    igual(E().datasetsGuardados.length, 0, 'datasets');
    igual(window.FSH4Senal.idEscenario(), 'wcdma-2100', 'escenario');
    esperar(!P().guardar(), 'justo despues no hay nada nuevo que guardar');
  });

  prueba('Escenario JSON: exportar e importar conserva las señales y la guia', () => {
    G().seleccionar('tdt-amplificador');
    G().escenario().emisores[0].potenciaDbm = -33;
    const d = G().exportarEscenario();
    igual(d.formato, 'fsh4-escenario', 'formato');
    igual(d.escenario.emisores[0].potenciaDbm, -33, 'incluye los cambios');
    d.nombre = 'Mi TDT de prueba';
    const r = G().importarEscenario(JSON.stringify(d));
    esperar(r.ok, r.mensaje);
    igual(window.FSH4Senal.idEscenario(), 'importado-mi-tdt-de-prueba', 'queda seleccionado');
    igual(G().escenario().emisores.length, d.escenario.emisores.length, 'señales');
    igual(G().escenario().emisores[0].potenciaDbm, -33, 'potencia');
    igual(G().guia().length, 6, 'la sugerencia viaja con el fichero');
    esperar(Array.from(document.querySelectorAll('#gen-panel .gen-select option')).some((o) => o.textContent === 'Mi TDT de prueba'), 'aparece en el desplegable');
    // Se recuerda entre sesiones
    const alm = almacenMemoria();
    P().usarAlmacen(alm);
    P().guardar();
    esperar(reabrir(), 'se recupera');
    igual(window.FSH4Senal.idEscenario(), 'importado-mi-tdt-de-prueba', 'importado tras reabrir');
    esperar(G().quitarImportado('importado-mi-tdt-de-prueba'), 'se puede quitar');
    esperar(!G().catalogo().some((c) => c.id === 'importado-mi-tdt-de-prueba'), 'ya no esta en el catalogo');
  });

  prueba('Escenario JSON: los ficheros no validos se rechazan con un motivo', () => {
    const casos = [
      ['{roto', /JSON/],
      [JSON.stringify({ formato: 'otra-cosa' }), /no es un escenario/],
      [JSON.stringify({ formato: 'fsh4-escenario', nombre: 'X', escenario: {} }), /emisores/],
      [JSON.stringify({ formato: 'fsh4-escenario', nombre: 'X', escenario: { emisores: [{ nombre: 'a', tipo: 'laser', fcHz: 1e9, potenciaDbm: 0 }] } }), /tipo/],
      [JSON.stringify({ formato: 'fsh4-escenario', nombre: 'X', escenario: { emisores: [{ nombre: 'a', tipo: 'banda', fcHz: 1e9, potenciaDbm: 0 }] } }), /ancho/],
      [JSON.stringify({ formato: 'fsh4-escenario', nombre: 'X', escenario: { emisores: [], cable: { modelo: 'Cuerda', longitudM: 3, reflexiones: [] } } }), /cable/]
    ];
    const antes = G().catalogo().length;
    casos.forEach(([texto, motivo]) => {
      const r = G().importarEscenario(texto);
      esperar(!r.ok, 'rechazado: ' + texto.slice(0, 40));
      esperar(motivo.test(r.mensaje), 'motivo: ' + r.mensaje);
    });
    igual(G().catalogo().length, antes, 'el catalogo no cambia');
  });
})();
