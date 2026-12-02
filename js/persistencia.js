(function (global) {
  'use strict';

  // ===================================================================================
  // Persistencia entre sesiones (localStorage)
  //
  // El FSH4 real conserva sus ajustes y datasets al apagarlo. El simulador guarda en el
  // navegador una instantanea con:
  //   - el estado del analizador (modo, frecuencias, niveles, marcadores, datasets...),
  //   - las preferencias de usuario y los datasets de las teclas USER,
  //   - el escenario elegido en el generador, los escenarios importados y los del
  //     catalogo que se han modificado.
  // Se guarda cada pocos segundos si algo ha cambiado y al cerrar la pagina, y se
  // recupera al abrirla. Si lo guardado no se puede cargar, se descarta y se arranca
  // con el estado inicial.
  // ===================================================================================

  const CLAVE = 'fsh4-simulador';
  const FORMATO = 'fsh4-simulador';
  const VERSION = 1;
  const INTERVALO_MS = 2000;
  // Datos transitorios que no tiene sentido recuperar
  const NO_GUARDAR = ['encendido', 'subdesplegable', 'estadoBarridoTexto', 'limiteResultado', 'ultimaTrazaCapturada'];

  let almacen = null;
  try { almacen = global.localStorage; } catch (err) { almacen = null; }
  let ultimoTexto = '';
  let bloqueado = false;      // tras "Borrar lo guardado" no se vuelve a guardar
  let avisoCuota = false;
  let temporizador = null;

  function instantanea() {
    const e = global.FSH4Estado.obtener();
    const estado = {};
    Object.keys(e).forEach((k) => { if (NO_GUARDAR.indexOf(k) < 0) estado[k] = e[k]; });
    return {
      formato: FORMATO,
      version: VERSION,
      estado,
      menus: global.FSH4Menus ? global.FSH4Menus.preferencias() : null,
      generador: global.FSH4Generador ? global.FSH4Generador.exportarEstado() : null
    };
  }

  function redibujar() {
    const G = global.FSH4Grafica;
    if (!G) return;
    G.reiniciarTrazas();
    G.renderizar();
  }

  // Aplica una instantanea. Devuelve false si no es valida o no se puede dibujar.
  function restaurar(datos) {
    if (!datos || datos.formato !== FORMATO || datos.version !== VERSION || !datos.estado) return false;
    const E = global.FSH4Estado;
    const M = global.FSH4Menus;
    try {
      if (datos.generador && global.FSH4Generador) global.FSH4Generador.importarEstado(datos.generador);
      if (datos.menus && M) M.fijarPreferencias(datos.menus);
      E.restablecer();
      E.actualizar(Object.assign(JSON.parse(JSON.stringify(datos.estado)), { encendido: true, subdesplegable: null, estadoBarridoTexto: '' }));
      if (M) M.aplicarMenu(M.menuRaiz(E.obtener()));
      if (global.FSH4Grafica) global.FSH4Grafica.limpiarErrorDibujo();
      redibujar();
      if (global.FSH4Grafica && global.FSH4Grafica.ultimoErrorDibujo()) return false;
      return true;
    } catch (err) {
      console.warn('FSH4: no se pudo recuperar la sesion guardada', err);
      return false;
    }
  }

  // Vuelve al estado inicial del simulador (sin tocar lo guardado)
  function estadoInicial() {
    // Igual que al abrir la pagina por primera vez
    const E = global.FSH4Estado;
    E.restablecer();
    E.actualizar({ datasetsGuardados: [] });
    if (global.FSH4Generador) {
      global.FSH4Generador.restaurarTodo();
      global.FSH4Generador.seleccionar('wcdma-2100');
    }
    if (global.FSH4Menus) {
      global.FSH4Menus.restablecerPreferencias();
      global.FSH4Menus.aplicarMenu('CH_POWER');
    }
    if (global.FSH4Grafica) global.FSH4Grafica.limpiarErrorDibujo();
    redibujar();
  }

  function guardar() {
    if (bloqueado || !almacen || !global.FSH4Estado) return false;
    let texto;
    try {
      texto = JSON.stringify(instantanea());
    } catch (err) {
      return false;
    }
    if (texto === ultimoTexto) return false;
    try {
      almacen.setItem(CLAVE, texto);
      ultimoTexto = texto;
      return true;
    } catch (err) {
      if (!avisoCuota) {
        avisoCuota = true;
        console.warn('FSH4: no se pudo guardar la sesion (¿almacenamiento lleno?)', err);
      }
      return false;
    }
  }

  function cargar() {
    if (!almacen) return false;
    let texto = null;
    try { texto = almacen.getItem(CLAVE); } catch (err) { return false; }
    if (!texto) return false;
    let datos = null;
    try { datos = JSON.parse(texto); } catch (err) { datos = null; }
    if (restaurar(datos)) {
      ultimoTexto = texto;
      return true;
    }
    // Lo guardado no sirve: se descarta para no quedar atascado en cada arranque
    try { almacen.removeItem(CLAVE); } catch (err) { /* nada */ }
    estadoInicial();
    return false;
  }

  // Borra lo guardado y vuelve al estado inicial
  function borrar() {
    try { if (almacen) almacen.removeItem(CLAVE); } catch (err) { /* nada */ }
    ultimoTexto = '';
    estadoInicial();
    if (global.FSH4Estado) global.FSH4Estado.actualizar({ estadoBarridoTexto: 'Saved session cleared' });
    if (global.FSH4Menus) global.FSH4Menus.refrescar();
    // A partir de aqui se vuelve a guardar con normalidad
    ultimoTexto = JSON.stringify(instantanea());
  }

  function iniciar() {
    // Las pruebas automaticas arrancan siempre del estado inicial y no guardan nada
    if (global.FSH4_PRUEBAS) return;
    cargar();
    temporizador = global.setInterval(guardar, INTERVALO_MS);
    global.addEventListener('pagehide', guardar);
    global.document.addEventListener('visibilitychange', () => {
      if (global.document.visibilityState === 'hidden') guardar();
    });
  }

  global.FSH4Persistencia = {
    iniciar,
    guardar,
    cargar,
    borrar,
    instantanea,
    restaurar,
    // Pruebas: almacen alternativo (objeto con getItem/setItem/removeItem)
    usarAlmacen: (a) => { almacen = a; ultimoTexto = ''; },
    bloquear: (v) => { bloqueado = v !== false; },
    clave: CLAVE,
    activo: () => temporizador !== null
  };
})(window);
