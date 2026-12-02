(function (global) {
  'use strict';

  const menusPorTecla = {
    SPECTRUM: {
      titulo: 'Spectrum',
      softkeys: ['Measure', 'Center\nFreq', 'Span', 'Ref\nLevel', 'RBW', 'Mode'],
      activaIndice: 1,
      parametro: 'frecuenciaCentroGhz'
    },
    CH_POWER: {
      titulo: 'Channel Power',
      softkeys: ['Measure', 'Standard', 'Level\nAdjust', 'Channel\nBW', 'Power\nUnit', 'Power\nDisplay'],
      activaIndice: 3,
      parametro: 'anchoCanalMhz'
    },
    MEASURE: {
      titulo: 'Measure',
      softkeys: ['Channel\nPower', 'Adjacent\nCh Pwr', 'Occupied\nBW', 'SEM', 'Harmonics', 'More'],
      activaIndice: 0
    },
    STANDARD: {
      titulo: 'Standard',
      softkeys: ['3GPP\nWCDMA', 'GSM', 'CDMA2000', 'LTE FDD', 'LTE TDD', 'User Std'],
      activaIndice: 0
    },
    AMPT: {
      titulo: 'Level Adjust',
      softkeys: ['Ref Level', 'Range / Ref Pos', 'Unit', 'Ref Offset', 'RF Att / Amp / Imp'],
      activaIndice: 0,
      parametro: 'referenciaDbm'
    },
    BW: {
      titulo: 'Channel BW',
      softkeys: ['Channel\nBW', 'RBW', 'VBW', 'Auto BW', 'Filter\nType', 'Coupling'],
      activaIndice: 0,
      parametro: 'anchoCanalMhz'
    },
    FREQ: {
      titulo: 'Frequency',
      softkeys: ['Center\nFreq', 'Start\nFreq', 'Stop\nFreq', 'CF Step\nSize', 'Freq\nOffset', 'Signal\nTrack'],
      activaIndice: 0,
      parametro: 'frecuenciaCentroGhz'
    },
    SPAN: {
      titulo: 'Span',
      softkeys: ['Span', 'Full Span', 'Zero Span', 'Last Span', 'Zoom', 'More'],
      activaIndice: 0,
      parametro: 'spanMhz'
    },
    SWEEP: {
      titulo: 'Sweep',
      softkeys: ['Auto SWP\nTime', 'Manual\nSWP Time', 'Cont\nSweep', 'Single\nSweep', 'Trigger', 'More'],
      activaIndice: 0,
      parametro: 'tiempoBarridoMs'
    },
    TRACE: {
      titulo: 'Trace',
      softkeys: ['Trace\nMode', 'Detector', 'Show', 'Trace ->\nMemory', 'Select\nTrace', 'Trace\nMath'],
      activaIndice: 0
    },
    SAVE_RECALL: {
      titulo: 'Save / Recall',
      softkeys: ['Save', 'Recall', 'Recall\nScreen', 'File\nManager', 'Delete\nDataset', 'Exit'],
      activaIndice: 0
    },
    USER: {
      titulo: 'User',
      softkeys: ['User-Pref\n1', 'User-Pref\n2', 'User-Pref\n3', 'User-Pref\n4', 'EMF', 'Wizard'],
      activaIndice: 0
    },
    MARKER: {
      titulo: 'Marker',
      softkeys: ['Select\nMarker', 'New\nMarker', 'Marker\nType', 'Delete\nMarker', 'View\nList', 'Marker\nFunction'],
      activaIndice: 0,
      parametro: 'marcadorFreq'
    },
    // Manual 5.2.6.5: funciones de posicionado automatico (tecla MKR)
    MKR: {
      titulo: 'Marker To',
      softkeys: ['Set to\nPeak', 'Set to\nNext Peak', 'Set to\nMinimum', 'Mkr ->\nCenter', 'Search\nLimits', ''],
      activaIndice: 0
    },
    // Manual 3.3-3.5: Instrument Setup, Measurement Setup y User Preference
    SETUP: {
      titulo: 'Setup',
      softkeys: ['Instrument\nSetup', 'Measure\nSetup', 'User\nPreference', '', '', ''],
      activaIndice: 0
    },
    // Manual 5.2.7 y 5.2.8: display line y limit lines
    LINES: {
      titulo: 'Lines',
      softkeys: ['Display\nLine', 'Upper\nLimit', 'Lower\nLimit', 'Limits\nOn/Off', 'Options', ''],
      activaIndice: 0,
      parametro: 'displayLineDbm'
    }
  };

  // Tecla USER (manual 3.9.2.3): cada softkey "User-Pref n" carga al instante el dataset
  // que tiene asignado. La asignacion se cambia en SETUP > User Preference.
  // De inicio se dejan asignados datasets de ejemplo. null = sin dataset asignado.
  const comunDatasetUsuario = {
    modoOperacion: 'Channel Power',
    senalPresente: true,
    rbw: '30 kHz',
    vbw: '300 kHz',
    detector: 'RMS',
    modoTraza: 'Clear/Write',
    tiempoBarridoMs: 300,
    triggerFuente: 'Free Run'
  };
  const datasetsEjemploUsuario = [
    Object.assign({}, comunDatasetUsuario, { nombre: 'UserPref1.set', estandarActivo: '3GPP WCDMA', frecuenciaCentroGhz: 2.1, spanMhz: 10, anchoCanalMhz: 3.84, referenciaDbm: -15.0 }),
    Object.assign({}, comunDatasetUsuario, { nombre: 'UserPref2.set', estandarActivo: 'User Std', frecuenciaCentroGhz: 0.91, spanMhz: 20, anchoCanalMhz: 5.0, referenciaDbm: -20.0 }),
    Object.assign({}, comunDatasetUsuario, { nombre: 'UserPref3.set', estandarActivo: 'LTE FDD', frecuenciaCentroGhz: 2.4, spanMhz: 40, anchoCanalMhz: 10.0, referenciaDbm: -10.0 }),
    Object.assign({}, comunDatasetUsuario, { nombre: 'UserPref4.set', estandarActivo: 'CDMA2000', frecuenciaCentroGhz: 1.8, spanMhz: 5, anchoCanalMhz: 1.25, referenciaDbm: -25.0 })
  ];
  const datasetsTeclaUsuario = datasetsEjemploUsuario.slice();
  // Asignacion en curso (SETUP > User Preference > User-Pref n)
  let userPrefEnEdicion = -1;
  let candidatosUserPref = [];


  // Unidades del eje vertical con conversion desde dBm.
  // En 50 ohm: dBuV = dBm + 107, dBmV = dBm + 47. En 75 ohm se suma 10*log10(75/50) = 1.76 dB.
  const opcionesUnidades = ['dBm', 'dBµV', 'dBmV'];
  const offsetUnidadDb = { 'dBm': 0, 'dBµV': 107, 'dBmV': 47 };

  function offsetUnidad(estado) {
    const unidad = estado.unidadEje || 'dBm';
    const base = offsetUnidadDb[unidad] || 0;
    const extra75 = unidad !== 'dBm' && Number(estado.impedanciaOhm) === 75 ? 1.76 : 0;
    // Ref Offset se suma al nivel mostrado (manual 5.2.2.4)
    return base + extra75 + (Number(estado.refOffsetDb) || 0);
  }

  // Nivel (dBm) de la linea superior de la reticula segun Ref Level y Ref Position (manual 5.2.2.1)
  function nivelSuperior(estado) {
    const ref = Number(estado.referenciaDbm);
    const rango = Number(estado.rangoVerticalDb) || 100;
    const pos = Number.isFinite(Number(estado.refPosicion)) ? Number(estado.refPosicion) : 10;
    return ref + ((10 - pos) / 10) * rango;
  }

  // Display Range (manual 5.2.2.2). El manual no enumera los rangos fijos: se ofrecen 100/50/20/10 dB.
  const rangosFijosDb = [100, 50, 20, 10];

  // Atenuacion automatica segun Ref Level (tabla del manual 5.2.2.5, pag. 113).
  // Columnas: [Low Noise sin preamp, Low Distortion sin preamp, Low Noise con preamp, Low Distortion con preamp]
  const tablaAtenuacion = [
    { hasta: -30, att: [0, 0, 0, 0] },
    { hasta: -25, att: [0, 0, 0, 5] },
    { hasta: -20, att: [0, 0, 0, 10] },
    { hasta: -15, att: [0, 5, 5, 15] },
    { hasta: -10, att: [0, 10, 10, 20] },
    { hasta: -5, att: [5, 15, 15, 25] },
    { hasta: 0, att: [10, 20, 20, 30] },
    { hasta: 5, att: [15, 25, 25, 35] },
    { hasta: 10, att: [20, 30, 30, 40] },
    { hasta: 15, att: [25, 35, 35, 40] },
    { hasta: 20, att: [30, 40, 40, 40] },
    { hasta: 25, att: [35, 40, 40, 40] },
    { hasta: 30, att: [40, 40, 40, 40] }
  ];

  function atenuacionAutomatica(estado) {
    const ref = Math.round(Number(estado.referenciaDbm));
    const fila = tablaAtenuacion.find((f) => ref <= f.hasta) || tablaAtenuacion[tablaAtenuacion.length - 1];
    const col = (estado.preamp ? 2 : 0) + (estado.attModo === 'Auto Low Noise' ? 0 : 1);
    return fila.att[col];
  }

  const configsEstandar = {
    0: { estandarActivo: '3GPP WCDMA', anchoCanalMhz: 3.84, spanMhz: 10 },
    1: { estandarActivo: 'GSM', anchoCanalMhz: 0.2, spanMhz: 1 },
    2: { estandarActivo: 'CDMA2000', anchoCanalMhz: 1.23, spanMhz: 5 },
    3: { estandarActivo: 'LTE FDD', anchoCanalMhz: 10, spanMhz: 20 },
    4: { estandarActivo: 'LTE TDD', anchoCanalMhz: 10, spanMhz: 20 },
    5: { estandarActivo: 'User Std', anchoCanalMhz: 5, spanMhz: 15 }
  };

  const fuentesTrigger = ['Free Run', 'Trace Video', 'External Rise', 'External Fall'];
  const modosTraza = ['Clear/Write', 'Average', 'Max Hold', 'Min Hold', 'View'];
  const detectoresTraza = ['Auto Peak', 'Max Peak', 'Min Peak', 'Sample', 'RMS'];
  const modosTraceMath = ['Off', 'Trace-Memory', 'Memory-Trace'];
  const opcionesRbw = ['1 kHz', '3 kHz', '10 kHz', '30 kHz', '100 kHz', '300 kHz', '1 MHz'];
  const opcionesVbw = ['1 kHz', '10 kHz', '30 kHz', '100 kHz', '300 kHz', '1 MHz', '3 MHz'];
  // Secuencia 1-3-10 de RBW de 1 Hz a 3 MHz (manual 5.2.3.1)
  const pasosRbwHz = [1, 3, 10, 30, 100, 300, 1e3, 3e3, 10e3, 30e3, 100e3, 300e3, 1e6, 3e6];
  // Canal minimo 833 Hz (manual 5.1.2.3). Span = 1.2 x Ch BW por defecto; maximo 10 x Ch BW (5.1.2.4)
  const CH_BW_MIN_MHZ = 0.000833;
  const FACTOR_SPAN_CANAL = 1.2;
  const FACTOR_SPAN_CANAL_MAX = 10;

  // Lineas (manual 5.2.7-5.2.8)
  const etiquetasLineas = {
    displayLineDbm: 'Display Line:',
    limiteSupDbm: 'Upper Limit:',
    limiteInfDbm: 'Lower Limit:'
  };
  const opcionesLimite = ['Load From File...', 'Threshold', 'Unselect Limit'];
  // Con 100 dB de rango cada pixel equivale a 0.3 dB (manual 5.2.7): ~300 pasos verticales
  const PIXELES_VERTICALES = 300;

  function esParametroLinea(p) {
    return Object.prototype.hasOwnProperty.call(etiquetasLineas, p);
  }

  function nivelPorDefectoLinea(estado, parametro) {
    const ref = nivelSuperior(estado);
    const rango = Number(estado.rangoVerticalDb) || 100;
    const fraccion = parametro === 'limiteSupDbm' ? 0.2 : parametro === 'limiteInfDbm' ? 0.8 : 0.5;
    return Number((ref - rango * fraccion).toFixed(1));
  }

  function nivelLinea(estado, parametro) {
    const v = estado[parametro];
    return typeof v === 'number' ? v : nivelPorDefectoLinea(estado, parametro);
  }

  // ---------- Extensiones de los modos de medida (modos.js) ----------
  // Cada modo registra sus menus, la accion de cada softkey, sus desplegables y sus parametros
  // de entrada numerica. Si un menu, desplegable o parametro esta registrado aqui, tiene prioridad.
  const ext = { softkeys: {}, submenus: {}, parametros: {} };

  function extender(def) {
    if (!def) return;
    if (def.menus) Object.assign(menusPorTecla, def.menus);
    if (def.softkeys) Object.assign(ext.softkeys, def.softkeys);
    if (def.submenus) Object.assign(ext.submenus, def.submenus);
    if (def.parametros) Object.assign(ext.parametros, def.parametros);
  }

  function parametroExt(nombre) {
    return Object.prototype.hasOwnProperty.call(ext.parametros, nombre) ? ext.parametros[nombre] : null;
  }

  // Funciones que los modos pueden usar desde sus manejadores
  const api = {
    obtener: () => global.FSH4Estado.obtener(),
    actualizar: (cambios) => global.FSH4Estado.actualizar(cambios),
    abrirSub: (tipo, titulo, opciones, actual) => abrirSubdesplegable(tipo, titulo, opciones, actual || ''),
    abrirCampo: (parametro) => { parametroSeleccionado = parametro; campoAbierto = true; },
    cerrarCampo: () => { campoAbierto = false; limpiarBuffer(); },
    aplicarMenu: (clave) => aplicarMenu(clave),
    mensaje: (texto) => global.FSH4Estado.actualizar({ estadoBarridoTexto: texto }),
    marca: (v) => (v ? '[X]' : '[ ]'),
    parametroActual: () => parametroSeleccionado,
    menuActual: () => menuActualKey,
    formatearFrecuenciaGhz: (v) => formatearFrecuenciaGhz(v),
    formatearFrecuenciaMhz: (v) => formatearFrecuenciaMhz(v),
    formatearNivel: (dbm, e) => formatearNivel(dbm, e),
    ajusteNivel: (e) => ejecutarAjusteNivelAutomatico(e)
  };

  function modos() {
    return global.FSH4Modos || null;
  }

  // Preferencias de usuario (SETUP > User Preference). Se conservan tras PRESET.
  const preferenciasUsuario = {
    capturaFormato: 'PNG',   // Capture Screen Format: PNG | JPG (manual 3.6)
    capturaDataset: false    // Capture Dataset: la tecla de captura guarda tambien un dataset (manual 3.9.1.4)
  };

  let menuActualKey = 'CH_POWER';
  let parametroSeleccionado = 'anchoCanalMhz';
  let bufferEntrada = '';
  let cursorPos = 0;
  let campoAbierto = false;
  let indiceRecallActual = 0;

  function estaEncendido() {
    return !global.FSH4Estado || global.FSH4Estado.obtener().encendido !== false;
  }

  // ---------- Buffer de entrada con cursor (manual 3.2.4: izq/der mueven el cursor) ----------
  function ponerBuffer(texto) {
    bufferEntrada = String(texto);
    cursorPos = bufferEntrada.length;
  }

  function limpiarBuffer() {
    bufferEntrada = '';
    cursorPos = 0;
  }

  function bufferConCursor() {
    return bufferEntrada.slice(0, cursorPos) + '|' + bufferEntrada.slice(cursorPos);
  }

  function obtenerPicoPorDefecto() {
    if (global.FSH4Grafica && typeof global.FSH4Grafica.obtenerPicoIndice === 'function') {
      return global.FSH4Grafica.obtenerPicoIndice();
    }
    return 315;
  }

  // Frecuencia (GHz) de un punto de la traza; misma formula que el dibujo
  function rangoFrecuenciaGhz(estado) {
    const spanGhz = (Number(estado.spanMhz) || 10) / 1000;
    const centro = Number(estado.frecuenciaCentroGhz) || 2.1;
    const off = (Number(estado.freqOffsetMhz) || 0) / 1000;
    return {
      inicio: Math.max(0.0001, centro - spanGhz / 2) + off,
      fin: Math.min(3.6, centro + spanGhz / 2) + off
    };
  }

  // Start/Stop (manual 5.2.1.4). valorGhz es la frecuencia mostrada (incluye Freq Offset).
  // Se recalculan centro y span y el pie pasa a "Start"/"Stop". Stop se limita a 3.6 GHz.
  function fijarInicioFin(estado, esInicio, valorGhz) {
    const off = (Number(estado.freqOffsetMhz) || 0) / 1000;
    const spanGhz = (Number(estado.spanMhz) || 10) / 1000;
    const centro = Number(estado.frecuenciaCentroGhz) || 2.1;
    const SPAN_MIN_GHZ = 1e-8; // 10 Hz (manual 5.2.1.5)
    let inicio = Math.max(0, centro - spanGhz / 2);
    let fin = Math.min(3.6, centro + spanGhz / 2);
    const v = Math.max(0, Math.min(3.6, valorGhz - off));
    if (esInicio) {
      inicio = v;
      if (fin - inicio < SPAN_MIN_GHZ) fin = Math.min(3.6, inicio + spanGhz);
      if (fin - inicio < SPAN_MIN_GHZ) inicio = fin - SPAN_MIN_GHZ;
    } else {
      fin = v;
      if (fin - inicio < SPAN_MIN_GHZ) inicio = Math.max(0, fin - spanGhz);
      if (fin - inicio < SPAN_MIN_GHZ) fin = inicio + SPAN_MIN_GHZ;
    }
    global.FSH4Estado.actualizar({
      frecuenciaCentroGhz: Number(((inicio + fin) / 2).toFixed(9)),
      spanMhz: Number(((fin - inicio) * 1000).toFixed(6)),
      vistaFrecuencia: 'startstop'
    });
  }

  function frecuenciaDeIndiceGhz(estado, indice) {
    const r = rangoFrecuenciaGhz(estado);
    return r.inicio + (indice / 630) * (r.fin - r.inicio);
  }

  function indiceDeFrecuenciaGhz(estado, freqGhz) {
    const r = rangoFrecuenciaGhz(estado);
    const ancho = r.fin - r.inicio;
    if (ancho <= 0) return 0;
    return Math.max(0, Math.min(630, Math.round(((freqGhz - r.inicio) / ancho) * 630)));
  }

  // Eje X de los marcadores: frecuencia en Spectrum o el eje propio del modo
  // (DTF en metros, scan del receptor...). unidad 'GHz' = frecuencia.
  function ejeMarcador(estado) {
    const M = modos();
    const fuente = M && M.esModoPropio(estado) ? M.fuenteTraza(estado) : null;
    const ex = fuente && typeof fuente.ejeX === 'function' ? fuente.ejeX(estado) : null;
    if (ex) return { inicio: ex.inicio, fin: ex.fin, unidad: ex.unidad || 'GHz', fmt: ex.fmt || null, propio: true };
    const r = rangoFrecuenciaGhz(estado);
    return { inicio: r.inicio, fin: r.fin, unidad: 'GHz', fmt: null, propio: false };
  }

  function valorDeIndiceMarcador(estado, indice) {
    const e = ejeMarcador(estado);
    return e.inicio + (indice / 630) * (e.fin - e.inicio);
  }

  function indiceDeValorMarcador(estado, valor) {
    const e = ejeMarcador(estado);
    const ancho = e.fin - e.inicio;
    if (ancho <= 0) return 0;
    return Math.max(0, Math.min(630, Math.round(((valor - e.inicio) / ancho) * 630)));
  }

  // Rango de indices donde actuan Peak/Next Peak/Minimum (manual 5.2.6.7)
  function rangoBusqueda(estado) {
    if (!estado.busquedaLimitesOn) return [0, 630];
    const r = rangoFrecuenciaGhz(estado);
    const inf = typeof estado.busquedaInfGhz === 'number' ? estado.busquedaInfGhz : r.inicio;
    const sup = typeof estado.busquedaSupGhz === 'number' ? estado.busquedaSupGhz : r.fin;
    const a = indiceDeFrecuenciaGhz(estado, Math.min(inf, sup));
    const b = indiceDeFrecuenciaGhz(estado, Math.max(inf, sup));
    return [a, b];
  }

  function marcadorActivo(estado) {
    const lista = Array.isArray(estado.marcadores) ? estado.marcadores : [];
    if (!lista.length) return null;
    return lista.find((m) => m.id === estado.marcadorActivoId) || lista[lista.length - 1];
  }

  // Borrado de marcadores (manual 5.2.6.6)
  function borrarMarcadores(estado, modo) {
    let lista = Array.isArray(estado.marcadores) ? estado.marcadores.slice() : [];
    const activo = marcadorActivo(estado);
    if (modo === 'Delete All') {
      lista = [];
    } else if (modo === 'Delete All Delta') {
      lista = lista.filter((m) => m.tipo !== 'D');
    } else if (modo === 'Delete Selected' && activo) {
      // Si se borra M1 tambien se borran los delta, que son relativos a el
      lista = activo.id === 1
        ? lista.filter((m) => m.id !== 1 && m.tipo !== 'D')
        : lista.filter((m) => m.id !== activo.id);
    }
    const existe = (id) => lista.some((m) => m.id === id);
    global.FSH4Estado.actualizar({
      marcadores: lista,
      marcadorActivoId: lista.length ? lista[lista.length - 1].id : null,
      funcNoiseId: existe(estado.funcNoiseId) ? estado.funcNoiseId : null,
      funcCountId: existe(estado.funcCountId) ? estado.funcCountId : null,
      ndbActivo: existe(1) ? estado.ndbActivo : false
    });
  }

  // Posicionado automatico del marcador activo (manual 5.2.6.5)
  function indiceAutomatico(modo, indiceActual, estadoOpc) {
    const lim = rangoBusqueda(estadoOpc || (global.FSH4Estado ? global.FSH4Estado.obtener() : {}));
    const niveles = global.FSH4Grafica && typeof global.FSH4Grafica.capturarTrazaActual === 'function'
      ? global.FSH4Grafica.capturarTrazaActual()
      : null;
    if (!Array.isArray(niveles) || !niveles.length) return indiceActual;
    const n = niveles.length;
    if (modo === 'peak' || modo === 'min') {
      let mejor = lim[0];
      for (let i = lim[0] + 1; i <= lim[1]; i++) {
        if (modo === 'peak' ? niveles[i] > niveles[mejor] : niveles[i] < niveles[mejor]) mejor = i;
      }
      return mejor;
    }
    // Next Peak: maximo local mas alto por debajo del nivel actual (o igual en otra posicion)
    const nivelActual = niveles[Math.max(0, Math.min(n - 1, indiceActual))];
    let mejor = -1;
    for (let i = Math.max(1, lim[0]); i <= Math.min(n - 2, lim[1]); i++) {
      if (i === indiceActual) continue;
      if (!(niveles[i] >= niveles[i - 1] && niveles[i] > niveles[i + 1])) continue;
      if (niveles[i] > nivelActual) continue;
      if (mejor < 0 || niveles[i] > niveles[mejor]) mejor = i;
    }
    return mejor < 0 ? indiceActual : mejor;
  }

  // ---------- Parseo / formato de frecuencias ----------
  function parsearHz(texto) {
    const m = String(texto || '').trim().match(/^(-?\d+(?:\.\d+)?)\s*(ghz|mhz|khz|hz)?/i);
    if (!m) return 0;
    const v = parseFloat(m[1]);
    const u = (m[2] || 'hz').toLowerCase();
    if (u === 'ghz') return v * 1e9;
    if (u === 'mhz') return v * 1e6;
    if (u === 'khz') return v * 1e3;
    return v;
  }

  function formatearHz(hz) {
    if (hz >= 1e6) return `${Number((hz / 1e6).toFixed(3))} MHz`;
    if (hz >= 1e3) return `${Number((hz / 1e3).toFixed(3))} kHz`;
    return `${Math.round(hz)} Hz`;
  }

  // ---------- Acoplamientos automaticos (manual 5.2.3 y 5.2.4.1) ----------
  // Supuesto de diseño: el manual no da la razon span/RBW exacta; se usa ~100 puntos de RBW por span.
  function calcularRbwAutoHz(spanMhz) {
    const objetivo = Math.max(1, (Number(spanMhz) * 1e6) / 100);
    let elegido = pasosRbwHz[0];
    pasosRbwHz.forEach((p) => {
      if (p <= objetivo) elegido = p;
    });
    return elegido;
  }

  // SWT minimo: 20 ms por cada 600 MHz de span (manual 5.2.4.1) y
  // crece con 1/RBW^2 (RBW/3 -> SWT x9, manual 5.2.3.1).
  function calcularTiempoBarridoAutoMs(estado) {
    const spanMhz = Math.max(0.01, Number(estado.spanMhz) || 10);
    const rbwHz = Math.max(1, parsearHz(estado.rbw) || 30e3);
    const porSpan = (spanMhz / 600) * 20;
    const porRbw = 2.5 * ((spanMhz * 1e6) / (rbwHz * rbwHz)) * 1000;
    return Number(Math.max(20, porSpan, porRbw).toFixed(1));
  }

  function aplicarAcoplamientos(estado) {
    if (estado.rbwAuto) {
      estado.rbw = formatearHz(calcularRbwAutoHz(estado.spanMhz));
    }
    if (estado.vbwAuto) {
      estado.vbw = estado.rbw;
    }
    if (estado.autoTiempoBarrido) {
      estado.tiempoBarridoMs = calcularTiempoBarridoAutoMs(estado);
    }
    // RF Att acoplada al Ref Level salvo en modo Manual (manual 5.2.2.5)
    if (estado.attModo !== 'Manual') {
      estado.atenuacionDb = atenuacionAutomatica(estado);
      estado.atenuacionManual = false;
    }
  }

  function acotarSpanPorCanal(spanMhz, chMhz) {
    return Math.max(FACTOR_SPAN_CANAL * chMhz, Math.min(FACTOR_SPAN_CANAL_MAX * chMhz, spanMhz));
  }

  // ---------- Niveles con unidad ----------
  function formatearNivel(dbm, estado) {
    const unidad = estado.unidadEje || 'dBm';
    return `${(Number(dbm) + offsetUnidad(estado)).toFixed(1)} ${unidad}`;
  }

  function asegurarEstadoBarrido(estado) {
    if (typeof estado.autoTiempoBarrido !== 'boolean') estado.autoTiempoBarrido = false;
    if (!Number(estado.tiempoBarridoMs)) estado.tiempoBarridoMs = 300;
    if (!estado.modoOperacion) estado.modoOperacion = 'Channel Power';
    if (typeof estado.estandarActivo !== 'string') estado.estandarActivo = '3GPP WCDMA';
    if (typeof estado.senalPresente !== 'boolean') estado.senalPresente = true;
    if (!estado.rbw) estado.rbw = '30 kHz';
    if (!estado.vbw) estado.vbw = '300 kHz';
    if (typeof estado.atenuacionDb !== 'number') estado.atenuacionDb = 5;
    if (!estado.attModo) estado.attModo = 'Auto Low Distortion';
    if (typeof estado.preamp !== 'boolean') estado.preamp = false;
    if (Number(estado.impedanciaOhm) !== 75) estado.impedanciaOhm = 50;
    if (!Number.isFinite(Number(estado.refPosicion))) estado.refPosicion = 10;
    if (!estado.cfStepModo) estado.cfStepModo = '0.1 x Span';
    if (estado.vistaFrecuencia !== 'startstop') estado.vistaFrecuencia = 'center';
    if (!estado.unidadPotencia) estado.unidadPotencia = 'dBm';
    if (!estado.unidadEje) estado.unidadEje = 'dBm';
    if (typeof estado.refOffsetDb !== 'number') estado.refOffsetDb = 0;
    if (!estado.modoBarrido) estado.modoBarrido = 'Continuous';
    if (!estado.triggerFuente) estado.triggerFuente = 'Free Run';
    if (!Number(estado.rangoVerticalDb)) estado.rangoVerticalDb = 100.0;
    if (!estado.modoTraza) estado.modoTraza = 'Clear/Write';
    if (!estado.detector) estado.detector = 'RMS';
    if (!estado.traceMath) estado.traceMath = 'Off';
    if (!Array.isArray(estado.datasetsGuardados)) estado.datasetsGuardados = [];
  }

  function asegurarEstadoMarcador(estado) {
    if (!Array.isArray(estado.marcadores)) {
      if (estado.marcador && estado.marcador.activo) {
        const listaMigrada = [{ id: 1, tipo: 'M', indice: Number(estado.marcador.indice) || obtenerPicoPorDefecto() }];
        if (estado.marcador.deltaActivo) {
          listaMigrada.push({ id: 2, tipo: 'D', indice: Number(estado.marcador.deltaIndice) || 255 });
        }
        estado.marcadores = listaMigrada;
        estado.marcadorActivoId = listaMigrada[listaMigrada.length - 1].id;
      } else {
        const pico = obtenerPicoPorDefecto();
        estado.marcadores = [{ id: 1, tipo: 'M', indice: pico }];
        estado.marcadorActivoId = 1;
      }
    }

    if (!estado.marcadores.length) {
      const pico = obtenerPicoPorDefecto();
      estado.marcadores.push({ id: 1, tipo: 'M', indice: pico });
      estado.marcadorActivoId = 1;
    }

    if (!estado.marcadores.some((m) => m.id === estado.marcadorActivoId)) {
      estado.marcadorActivoId = estado.marcadores[estado.marcadores.length - 1].id;
    }

    return estado.marcadores;
  }

  function abrirSubdesplegable(tipo, titulo, opciones, valorActual) {
    if (!global.FSH4Estado) return;
    const idxInicial = Math.max(0, opciones.indexOf(valorActual));
    global.FSH4Estado.actualizar({
      subdesplegable: {
        tipo,
        titulo,
        opciones: opciones.slice(),
        indiceSeleccionado: idxInicial
      }
    });
  }

  // Lista de datasets para asignar a User-Pref n: ninguno, los de ejemplo y los guardados
  function abrirSelectorUserPref(indiceTecla) {
    const estado = global.FSH4Estado.obtener();
    const guardados = Array.isArray(estado.datasetsGuardados) ? estado.datasetsGuardados : [];
    userPrefEnEdicion = indiceTecla;
    candidatosUserPref = [null].concat(datasetsEjemploUsuario, guardados);
    const nombres = candidatosUserPref.map((ds) => (ds ? ds.nombre : '(none)'));
    const actual = datasetsTeclaUsuario[indiceTecla];
    abrirSubdesplegable('USER_PREF_DS', `User-Pref ${indiceTecla + 1}`, nombres, actual ? actual.nombre : '(none)');
  }

  function aplicarOpcionSubdesplegable(sub, opcionElegida) {
    if (!global.FSH4Estado || !sub || !opcionElegida) return;
    if (ext.submenus[sub.tipo]) {
      // Desplegable de un modo: se cierra y el manejador puede abrir otro
      global.FSH4Estado.actualizar({ subdesplegable: null });
      ext.submenus[sub.tipo](opcionElegida, sub, global.FSH4Estado.obtener(), api);
      return;
    }
    if (sub.tipo === 'TRACE_MODE') {
      // Detector automatico segun modo de traza (manual 5.2.5.2)
      const patch = { modoTraza: opcionElegida, subdesplegable: null, detectorAuto: true };
      if (opcionElegida === 'Max Hold') patch.detector = 'Max Peak';
      else if (opcionElegida === 'Min Hold') patch.detector = 'Min Peak';
      else if (opcionElegida === 'Average') patch.detector = 'Sample';
      else if (opcionElegida === 'Clear/Write') patch.detector = 'Auto Peak';
      global.FSH4Estado.actualizar(patch);
    } else if (sub.tipo === 'DETECTOR') {
      // Seleccion manual: el detector deja de depender del modo de traza
      global.FSH4Estado.actualizar({
        detector: opcionElegida,
        detectorAuto: false,
        subdesplegable: null
      });
    } else if (sub.tipo === 'RBW') {
      global.FSH4Estado.actualizar({
        rbw: opcionElegida,
        rbwAuto: false,
        subdesplegable: null
      });
    } else if (sub.tipo === 'VBW') {
      global.FSH4Estado.actualizar({
        vbw: opcionElegida,
        vbwAuto: false,
        subdesplegable: null
      });
    } else if (sub.tipo === 'UNIT') {
      global.FSH4Estado.actualizar({
        unidadEje: opcionElegida,
        subdesplegable: null
      });
    } else if (sub.tipo === 'LIMIT_SUP' || sub.tipo === 'LIMIT_INF') {
      const param = sub.tipo === 'LIMIT_SUP' ? 'limiteSupDbm' : 'limiteInfDbm';
      if (opcionElegida === 'Threshold') {
        parametroSeleccionado = param;
        campoAbierto = true;
        global.FSH4Estado.actualizar({ subdesplegable: null });
      } else if (opcionElegida === 'Unselect Limit') {
        global.FSH4Estado.actualizar({ [param]: null, subdesplegable: null });
      } else {
        // La carga de archivos .abslim/.rellim requiere R&S InstrumentView (manual 5.2.8)
        global.FSH4Estado.actualizar({ subdesplegable: null, estadoBarridoTexto: 'No Limit Files' });
      }
    } else if (sub.tipo === 'MKR_FUNC') {
      const e = global.FSH4Estado.obtener();
      const act = marcadorActivo(e);
      const patch = { subdesplegable: null };
      if (opcionElegida.indexOf('Noise') >= 0) {
        // Seleccionar de nuevo una funcion activa la desactiva (manual 5.2.6.8)
        patch.funcNoiseId = e.funcNoiseId ? null : (act ? act.id : null);
      } else if (opcionElegida.indexOf('Frequency Count Resolution') === 0) {
        patch.funcCountRes = e.funcCountRes === 'High' ? 'Low' : 'High';
      } else if (opcionElegida.indexOf('Frequency Count') >= 0) {
        patch.funcCountId = e.funcCountId ? null : (act ? act.id : null);
      } else if (opcionElegida.indexOf('n dB Down') >= 0) {
        if (e.ndbActivo && campoAbierto && parametroSeleccionado === 'ndbDown') {
          patch.ndbActivo = false;
          campoAbierto = false;
        } else {
          // Activa (3 dB por defecto) y abre el campo para ajustar n
          patch.ndbActivo = true;
          parametroSeleccionado = 'ndbDown';
          campoAbierto = true;
        }
      }
      global.FSH4Estado.actualizar(patch);
    } else if (sub.tipo === 'MKR_SEARCH') {
      const e = global.FSH4Estado.obtener();
      if (opcionElegida.indexOf('Search Limits On/Off') >= 0) {
        global.FSH4Estado.actualizar({ busquedaLimitesOn: !e.busquedaLimitesOn, subdesplegable: null });
      } else {
        parametroSeleccionado = opcionElegida === 'Lower Limit' ? 'busquedaInfGhz' : 'busquedaSupGhz';
        campoAbierto = true;
        global.FSH4Estado.actualizar({ subdesplegable: null });
      }
    } else if (sub.tipo === 'MKR_DEL') {
      global.FSH4Estado.actualizar({ subdesplegable: null });
      borrarMarcadores(global.FSH4Estado.obtener(), opcionElegida);
    } else if (sub.tipo === 'LINES_OPT') {
      const e = global.FSH4Estado.obtener();
      global.FSH4Estado.actualizar({ audioBeep: e.audioBeep === false, subdesplegable: null });
    } else if (sub.tipo === 'USER_PREF') {
      const mUser = opcionElegida.match(/^User-Pref (\d+):/);
      if (mUser) {
        // Asignar dataset a la tecla (manual 3.9.2.3): lista de datasets disponibles
        abrirSelectorUserPref(Number(mUser[1]) - 1);
        return;
      }
      if (opcionElegida.indexOf('Capture Screen Format') === 0) {
        preferenciasUsuario.capturaFormato = preferenciasUsuario.capturaFormato === 'PNG' ? 'JPG' : 'PNG';
      } else if (opcionElegida.indexOf('Capture Dataset') >= 0) {
        preferenciasUsuario.capturaDataset = !preferenciasUsuario.capturaDataset;
      }
      global.FSH4Estado.actualizar({ subdesplegable: null });
    } else if (sub.tipo === 'USER_PREF_DS') {
      const idx = sub.opciones.indexOf(opcionElegida);
      if (userPrefEnEdicion >= 0 && idx >= 0) {
        datasetsTeclaUsuario[userPrefEnEdicion] = candidatosUserPref[idx] || null;
      }
      const n = userPrefEnEdicion + 1;
      userPrefEnEdicion = -1;
      global.FSH4Estado.actualizar({
        subdesplegable: null,
        estadoBarridoTexto: idx > 0 ? `User-Pref ${n}: ${opcionElegida}` : `User-Pref ${n}: none`
      });
    } else if (sub.tipo === 'RF_ATT') {
      // RF Att / Amp / Imp (manual 5.2.2.5 a 5.2.2.7)
      const patch = { subdesplegable: null };
      if (opcionElegida.indexOf('Auto Low Distortion') >= 0) {
        patch.attModo = 'Auto Low Distortion';
      } else if (opcionElegida.indexOf('Auto Low Noise') >= 0) {
        patch.attModo = 'Auto Low Noise';
      } else if (opcionElegida.indexOf('Manual') >= 0) {
        // Abre el campo de entrada: 0 a 40 dB en pasos de 5 dB
        patch.attModo = 'Manual';
        patch.atenuacionManual = true;
        parametroSeleccionado = 'atenuacionDb';
        campoAbierto = true;
      } else if (opcionElegida.indexOf('Preamp On') >= 0) {
        patch.preamp = true;
      } else if (opcionElegida.indexOf('Preamp Off') >= 0) {
        patch.preamp = false;
      } else if (opcionElegida.indexOf('75') >= 0) {
        patch.impedanciaOhm = 75;
      } else if (opcionElegida.indexOf('50') >= 0) {
        patch.impedanciaOhm = 50;
      }
      global.FSH4Estado.actualizar(patch);
    } else if (sub.tipo === 'RANGE_REF_POS') {
      // Display Range y Ref Position (manual 5.2.2.1 y 5.2.2.2)
      const fijo = rangosFijosDb.find((r) => opcionElegida.indexOf(`] ${r} dB`) >= 0);
      if (fijo) {
        global.FSH4Estado.actualizar({ rangoVerticalDb: fijo, subdesplegable: null });
      } else if (opcionElegida.indexOf('Manual Range') >= 0) {
        parametroSeleccionado = 'rangoVerticalDb';
        campoAbierto = true;
        global.FSH4Estado.actualizar({ subdesplegable: null });
      } else if (opcionElegida.indexOf('Ref Position') >= 0) {
        parametroSeleccionado = 'refPosicion';
        campoAbierto = true;
        global.FSH4Estado.actualizar({ subdesplegable: null });
      } else {
        global.FSH4Estado.actualizar({ subdesplegable: null });
      }
    } else if (sub.tipo === 'CF_STEP') {
      // CF Step Size (manual 5.2.1.2)
      if (opcionElegida.indexOf('Manual') >= 0) {
        parametroSeleccionado = 'cfStepMhz';
        campoAbierto = true;
        global.FSH4Estado.actualizar({ cfStepModo: 'Manual', subdesplegable: null });
      } else {
        parametroSeleccionado = 'frecuenciaCentroGhz';
        global.FSH4Estado.actualizar({
          cfStepModo: opcionElegida.indexOf('Center') >= 0 ? '=Center' : '0.1 x Span',
          subdesplegable: null
        });
      }
    } else {
      global.FSH4Estado.actualizar({ subdesplegable: null });
    }
  }

  function obtenerPestanasSoftkey() {
    return Array.from(document.querySelectorAll('.lcd-softkey-bar .softkey-tab'));
  }

  function obtenerBotonesFisicosF() {
    return Array.from(document.querySelectorAll('.f-keys-row .btn-fkey'));
  }

  function limpiarCeros(num, decimales) {
    return String(Number(num.toFixed(decimales)));
  }

  function formatearFrecuenciaGhz(valorGhz) {
    const hz = Math.abs(valorGhz) * 1e9;
    if (hz >= 1e9) return `${limpiarCeros(valorGhz, 6)} GHz`;
    if (hz >= 1e6) return `${limpiarCeros(valorGhz * 1e3, 6)} MHz`;
    if (hz >= 1e3) return `${limpiarCeros(valorGhz * 1e6, 3)} kHz`;
    return `${Math.round(valorGhz * 1e9)} Hz`;
  }

  function formatearFrecuenciaMhz(valorMhz) {
    const hz = Math.abs(valorMhz) * 1e6;
    if (hz >= 1e9) return `${limpiarCeros(valorMhz / 1e3, 6)} GHz`;
    if (hz >= 1e6) return `${limpiarCeros(valorMhz, 6)} MHz`;
    if (hz >= 1e3) return `${limpiarCeros(valorMhz * 1e3, 3)} kHz`;
    return `${Math.round(valorMhz * 1e6)} Hz`;
  }

  function formatearTiempoBarrido(ms) {
    const val = Math.max(0.2, Number(ms) || 20);
    if (val >= 1000) return `${limpiarCeros(val / 1000, 3)} s`;
    return `${limpiarCeros(val, 1)} ms`;
  }

  function obtenerEtiqueta(parametro) {
    const pe = parametroExt(parametro);
    if (pe) return pe.etiqueta;
    switch (parametro) {
      case 'frecuenciaCentroGhz': return 'Center:';
      case 'spanMhz': return 'Span:';
      case 'referenciaDbm': return 'Ref Level:';
      case 'refOffsetDb': return 'Ref Offset:';
      case 'displayLineDbm':
      case 'limiteSupDbm':
      case 'limiteInfDbm': return etiquetasLineas[parametro];
      case 'busquedaInfGhz': return 'Search Lower:';
      case 'busquedaSupGhz': return 'Search Upper:';
      case 'ndbDown': return 'n dB Down:';
      case 'marcadorFreq': {
        const m = global.FSH4Estado ? marcadorActivo(global.FSH4Estado.obtener()) : null;
        return m ? `${m.tipo === 'D' ? 'D' : 'M'}${m.id}:` : 'Marker:';
      }
      case 'tiempoBarridoMs': return 'Sweep Time:';
      case 'cfStepMhz': return 'CF Step:';
      case 'freqOffsetMhz': return 'Freq Offs:';
      case 'freqInicioGhz': return 'Start:';
      case 'freqFinGhz': return 'Stop:';
      case 'atenuacionDb': return 'RF Att:';
      case 'rangoVerticalDb': return 'Range:';
      case 'refPosicion': return 'Ref Position:';
      case 'anchoCanalMhz':
      default: return 'Ch BW:';
    }
  }

  // Centro mostrado = centro + Freq Offset (manual 5.2.1.3)
  function centroMostradoGhz(estado) {
    return Number(estado.frecuenciaCentroGhz) + (Number(estado.freqOffsetMhz) || 0) / 1000;
  }

  function formatearEntrada(parametro, estado) {
    if (bufferEntrada.length > 0) {
      return {
        etiqueta: obtenerEtiqueta(parametro),
        valor: bufferConCursor()
      };
    }

    const pe = parametroExt(parametro);
    if (pe) return { etiqueta: pe.etiqueta, valor: pe.valor(estado) };

    switch (parametro) {
      case 'frecuenciaCentroGhz':
        return { etiqueta: 'Center:', valor: formatearFrecuenciaGhz(centroMostradoGhz(estado)) };
      case 'freqInicioGhz':
        return { etiqueta: 'Start:', valor: formatearFrecuenciaGhz(rangoFrecuenciaGhz(estado).inicio) };
      case 'freqFinGhz':
        return { etiqueta: 'Stop:', valor: formatearFrecuenciaGhz(rangoFrecuenciaGhz(estado).fin) };
      case 'atenuacionDb':
        return { etiqueta: 'RF Att:', valor: `${Number(estado.atenuacionDb)} dB` };
      case 'rangoVerticalDb':
        return { etiqueta: 'Range:', valor: `${Number(estado.rangoVerticalDb)} dB` };
      case 'refPosicion':
        return { etiqueta: 'Ref Position:', valor: String(Number(estado.refPosicion)) };
      case 'spanMhz':
        return { etiqueta: 'Span:', valor: formatearFrecuenciaMhz(Number(estado.spanMhz)) };
      case 'referenciaDbm':
        return { etiqueta: 'Ref Level:', valor: formatearNivel(estado.referenciaDbm, estado) };
      case 'displayLineDbm':
      case 'limiteSupDbm':
      case 'limiteInfDbm':
        return { etiqueta: etiquetasLineas[parametro], valor: formatearNivel(nivelLinea(estado, parametro), estado) };
      case 'ndbDown':
        return { etiqueta: 'n dB Down:', valor: `${Number(estado.ndbDb).toFixed(1)} dB` };
      case 'busquedaInfGhz':
      case 'busquedaSupGhz': {
        const r = rangoFrecuenciaGhz(estado);
        const def = parametro === 'busquedaInfGhz' ? r.inicio : r.fin;
        const v = typeof estado[parametro] === 'number' ? estado[parametro] : def;
        return { etiqueta: parametro === 'busquedaInfGhz' ? 'Search Lower:' : 'Search Upper:', valor: formatearFrecuenciaGhz(v) };
      }
      case 'marcadorFreq': {
        const m = marcadorActivo(estado);
        if (!m) return { etiqueta: 'Marker:', valor: '' };
        const eje = ejeMarcador(estado);
        const f = valorDeIndiceMarcador(estado, Number(m.indice) || 0);
        const m1 = (estado.marcadores || []).find((x) => x.id === 1);
        if (eje.fmt) {
          // Eje propio del modo (p. ej. distancia en DTF)
          if (m.tipo === 'D' && m.id > 1 && m1) {
            const d = f - valorDeIndiceMarcador(estado, Number(m1.indice) || 0);
            return { etiqueta: `D${m.id}:`, valor: `${d < 0 ? '-' : '+'}${eje.fmt(Math.abs(d))}` };
          }
          return { etiqueta: `M${m.id}:`, valor: eje.fmt(f) };
        }
        if (m.tipo === 'D' && m.id > 1 && m1) {
          // Delta: frecuencia relativa a M1 (manual 5.2.6.1)
          const dMhz = (f - valorDeIndiceMarcador(estado, Number(m1.indice) || 0)) * 1000;
          return { etiqueta: `D${m.id}:`, valor: `${dMhz >= 0 ? '+' : ''}${formatearFrecuenciaMhz(dMhz)}` };
        }
        return { etiqueta: `M${m.id}:`, valor: formatearFrecuenciaGhz(f) };
      }
      case 'refOffsetDb':
        return { etiqueta: 'Ref Offset:', valor: `${Number(estado.refOffsetDb).toFixed(1)} dB` };
      case 'tiempoBarridoMs':
        return { etiqueta: 'Sweep Time:', valor: formatearTiempoBarrido(Number(estado.tiempoBarridoMs)) };
      case 'cfStepMhz':
        return { etiqueta: 'CF Step:', valor: formatearFrecuenciaMhz(Number(estado.cfStepMhz) || 0) };
      case 'freqOffsetMhz':
        return { etiqueta: 'Freq Offs:', valor: formatearFrecuenciaMhz(Number(estado.freqOffsetMhz)) };
      case 'anchoCanalMhz':
      default:
        return { etiqueta: 'Ch BW:', valor: formatearFrecuenciaMhz(Number(estado.anchoCanalMhz)) };
    }
  }

  function formatearLecturaPotencia(potenciaDbm, estado) {
    const unidad = estado.unidadPotencia || 'dBm';
    if (unidad === 'dBm/Hz') {
      const bwHz = Math.max(1, (Number(estado.anchoCanalMhz) || 3.84) * 1e6);
      const densidad = potenciaDbm - 10 * Math.log10(bwHz);
      return { valor: densidad.toFixed(1), unidad: 'dBm/Hz' };
    }
    if (unidad === 'mW') {
      const mw = Math.pow(10, potenciaDbm / 10);
      const valor = mw >= 100 ? mw.toFixed(1) : mw >= 1 ? mw.toFixed(2) : mw.toFixed(3);
      return { valor, unidad: 'mW' };
    }
    return { valor: Number(potenciaDbm).toFixed(1), unidad: 'dBm' };
  }

  function refrescarPantalla() {
    if (!global.FSH4Estado) return;
    const estado = global.FSH4Estado.obtener();
    asegurarEstadoBarrido(estado);

    const encendido = estado.encendido !== false;
    const displayEl = document.getElementById('fsh4-display');
    if (displayEl) {
      displayEl.classList.toggle('powered-off', !encendido);
    }
    const powerBtn = document.getElementById('btn-power');
    if (powerBtn) {
      powerBtn.classList.toggle('standby', !encendido);
      powerBtn.setAttribute('aria-pressed', encendido ? 'true' : 'false');
    }
    if (!encendido) return;

    aplicarAcoplamientos(estado);

    if (estado.modoOperacion === 'Channel Power' && global.FSH4Grafica && typeof global.FSH4Grafica.calcularPotenciaCanal === 'function') {
      estado.potenciaDbm = global.FSH4Grafica.calcularPotenciaCanal(estado);
    }

    const entrada = formatearEntrada(parametroSeleccionado, estado);
    estado.entradaActiva = Object.assign({}, estado.entradaActiva, entrada, { buffer: bufferEntrada });

    const M = modos();
    const topLeftSpan = document.querySelector('.lcd-topbar > div > span:first-child');
    const stdSpan = document.querySelector('.lcd-topbar .std-name');
    const barraModo = M && typeof M.barraSuperior === 'function' ? M.barraSuperior(estado) : null;
    if (topLeftSpan) {
      topLeftSpan.textContent = barraModo ? barraModo.modo : (estado.modoOperacion || 'Spectrum');
    }
    if (stdSpan) {
      stdSpan.textContent = barraModo ? (barraModo.estandar || '') : (estado.estandarActivo || '');
    }

    const powerBanner = document.querySelector('.lcd-power-banner');
    if (powerBanner) {
      powerBanner.style.display = estado.modoOperacion === 'Channel Power' && !(M && M.esModoPropio(estado)) ? '' : 'none';
    }

    // Puntos rojos: solo cuando el parametro NO esta acoplado/automatico (manual 5.2.2.4, 5.2.2.5, 5.2.3, 5.2.4.1)
    const puntoRojo = '<span class="red-dot"></span>';
    const hwRef = document.getElementById('hw-ref');
    if (hwRef) {
      const conOffset = Number(estado.refOffsetDb) !== 0;
      hwRef.innerHTML = `${conOffset ? puntoRojo : ''}Ref: ${formatearNivel(estado.referenciaDbm, estado)}`;
    }

    const hwAtt = document.getElementById('hw-att');
    if (hwAtt) {
      // Estado del preamplificador en la cabecera de hardware (manual 5.2.2.5)
      hwAtt.innerHTML = `${estado.atenuacionManual ? puntoRojo : ''}Att: ${Number(estado.atenuacionDb) || 0} dB${estado.preamp ? ' Preamp' : ''}`;
    }

    const hwRbw = document.getElementById('hw-rbw');
    if (hwRbw) hwRbw.textContent = `RBW: ${estado.rbw || '30 kHz'}`;

    const hwVbw = document.getElementById('hw-vbw');
    if (hwVbw) hwVbw.textContent = `VBW: ${estado.vbw || '300 kHz'}`;

    const hwSwt = document.getElementById('hw-swt');
    if (hwSwt) hwSwt.textContent = `SWT: ${formatearTiempoBarrido(estado.tiempoBarridoMs)}`;

    const dotRbw = document.getElementById('dot-rbw');
    if (dotRbw) dotRbw.style.visibility = estado.rbwAuto ? 'hidden' : 'visible';

    const dotSwt = document.getElementById('dot-swt');
    if (dotSwt) dotSwt.style.visibility = estado.autoTiempoBarrido ? 'hidden' : 'visible';

    const dotDetect = document.getElementById('dot-detect');
    if (dotDetect) dotDetect.style.visibility = estado.detectorAuto ? 'hidden' : 'visible';

    const hwTrace = document.getElementById('hw-trace');
    if (hwTrace) hwTrace.textContent = `Trace: ${estado.modoTraza}`;

    const hwTrig = document.getElementById('hw-trig');
    if (hwTrig) hwTrig.textContent = `Trig: ${estado.triggerFuente}`;

    const hwDetect = document.getElementById('hw-detect');
    if (hwDetect) hwDetect.textContent = `Detect: ${estado.detector}`;

    // Cabecera de hardware propia de cada modo (6 campos: Ref, Att, RBW, VBW, SWT y Trace/Trig/Detect)
    const cabModo = M && typeof M.cabecera === 'function' ? M.cabecera(estado) : null;
    if (cabModo) {
      ['hw-ref', 'hw-att', 'hw-rbw', 'hw-vbw', 'hw-swt', 'hw-trace', 'hw-trig', 'hw-detect'].forEach((id, i) => {
        const el = document.getElementById(id);
        if (el) el.textContent = cabModo[i] || '';
      });
      ['dot-rbw', 'dot-swt', 'dot-detect'].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.style.visibility = 'hidden';
      });
    }

    const lecturaPot = formatearLecturaPotencia(Number(estado.potenciaDbm), estado);
    const powerPill = document.querySelector('.power-pill');
    if (powerPill) {
      powerPill.textContent = lecturaPot.valor;
    }
    const powerUnit = document.querySelector('.power-unit');
    if (powerUnit) {
      powerUnit.textContent = lecturaPot.unidad;
    }

    const chBwInfo = document.querySelector('.ch-bw-info');
    if (chBwInfo) {
      chBwInfo.innerHTML = `Channel BW: &nbsp;&nbsp; ${formatearFrecuenciaMhz(Number(estado.anchoCanalMhz))}`;
    }

    const inputOverlay = document.querySelector('.lcd-input-overlay');
    const inputLabel = document.querySelector('.lcd-input-overlay span');
    const inputValue = document.querySelector('.lcd-input-value');
    if (inputOverlay) {
      inputOverlay.style.display = (campoAbierto || bufferEntrada.length > 0) ? '' : 'none';
    }
    if (inputLabel && inputValue) {
      inputLabel.textContent = entrada.etiqueta;
      inputValue.textContent = entrada.valor;
    }

    const freqFooterSpans = document.querySelectorAll('.lcd-freq-footer span');
    if (freqFooterSpans.length >= 2) {
      if (estado.vistaFrecuencia === 'startstop') {
        // Con Start/Stop el pie cambia de "Center"/"Span" a "Start"/"Stop" (manual 5.2.1.4)
        const r = rangoFrecuenciaGhz(estado);
        freqFooterSpans[0].textContent = `Start: ${formatearFrecuenciaGhz(r.inicio)}`;
        freqFooterSpans[1].textContent = `Stop: ${formatearFrecuenciaGhz(r.fin)}`;
      } else {
        freqFooterSpans[0].textContent = `Center: ${formatearFrecuenciaGhz(centroMostradoGhz(estado))}`;
        freqFooterSpans[1].textContent = `Span: ${formatearFrecuenciaMhz(Number(estado.spanMhz))}`;
      }
      // Punto rojo en la frecuencia cuando hay Freq Offset (manual 5.2.1.3)
      freqFooterSpans[0].classList.toggle('con-offset', Number(estado.freqOffsetMhz) !== 0);
      const pieModo = M && typeof M.pie === 'function' ? M.pie(estado) : null;
      if (pieModo) {
        freqFooterSpans[0].textContent = pieModo[0] || '';
        freqFooterSpans[1].textContent = pieModo[1] || '';
        freqFooterSpans[0].classList.remove('con-offset');
      }
    }
  }

  function escribirCaracter(car) {
    if (!car || !estaEncendido()) return;
    if (car === '.' && bufferEntrada.includes('.')) return;
    if (car === '-' && bufferEntrada.length > 0) return;
    bufferEntrada = bufferEntrada.slice(0, cursorPos) + car + bufferEntrada.slice(cursorPos);
    cursorPos += 1;
    refrescarPantalla();
  }

  // BACK: borra el caracter anterior al cursor (manual 3.2.1)
  function borrarCaracter() {
    if (!estaEncendido() || !bufferEntrada.length || cursorPos <= 0) return;
    bufferEntrada = bufferEntrada.slice(0, cursorPos - 1) + bufferEntrada.slice(cursorPos);
    cursorPos -= 1;
    refrescarPantalla();
  }

  function cancelarEntrada() {
    if (!estaEncendido()) return;
    if (global.FSH4Estado) {
      const estado = global.FSH4Estado.obtener();
      if (estado.subdesplegable) {
        global.FSH4Estado.actualizar({ subdesplegable: null });
        refrescarPantalla();
        if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
        return;
      }
    }
    limpiarBuffer();
    campoAbierto = false;
    refrescarPantalla();
    if (global.FSH4Grafica) {
      global.FSH4Grafica.renderizar();
    }
  }

  function convertirAUnidadBase(num, unidad) {
    const u = (unidad || 'HZ').toUpperCase();
    if (parametroSeleccionado === 'frecuenciaCentroGhz' || parametroSeleccionado === 'marcadorFreq' ||
        parametroSeleccionado === 'busquedaInfGhz' || parametroSeleccionado === 'busquedaSupGhz' ||
        parametroSeleccionado === 'freqInicioGhz' || parametroSeleccionado === 'freqFinGhz') {
      if (u.includes('GHZ')) return num;
      if (u.includes('MHZ')) return num / 1000;
      if (u.includes('KHZ')) return num / 1e6;
      return num / 1e9;
    }
    if (parametroSeleccionado === 'spanMhz' || parametroSeleccionado === 'anchoCanalMhz' ||
        parametroSeleccionado === 'cfStepMhz' || parametroSeleccionado === 'freqOffsetMhz') {
      if (u.includes('GHZ')) return num * 1000;
      if (u.includes('MHZ')) return num;
      if (u.includes('KHZ')) return num / 1000;
      return num / 1e6;
    }
    if (parametroSeleccionado === 'tiempoBarridoMs') {
      // Las teclas de unidad sirven tambien para tiempo (leyendas del panel):
      // GHz = s, MHz = ms, kHz = us, Hz = ns. ENTER usa la unidad mas pequeña (manual 3.2.2).
      if (u.includes('GHZ')) return num * 1000;
      if (u.includes('MHZ')) return num;
      if (u.includes('KHZ')) return num / 1000;
      if (u === 'HZ') return num / 1e6;
      if (u.includes('S') && !u.includes('MS')) return num * 1000;
      if (u.includes('US')) return num / 1000;
      return num;
    }
    return num;
  }

  function confirmarEntrada(unidad) {
    if (!global.FSH4Estado || !estaEncendido()) return;
    const estado = global.FSH4Estado.obtener();

    if (estado.subdesplegable) {
      const sub = estado.subdesplegable;
      const elegida = sub.opciones[sub.indiceSeleccionado];
      aplicarOpcionSubdesplegable(sub, elegida);
      refrescarPantalla();
      if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
      return;
    }

    if (!bufferEntrada.length) {
      campoAbierto = false;
      refrescarPantalla();
      return;
    }

    const raw = parseFloat(bufferEntrada);
    limpiarBuffer();
    campoAbierto = false;
    if (Number.isNaN(raw)) {
      refrescarPantalla();
      return;
    }

    const val = convertirAUnidadBase(raw, unidad);
    const esCanalPower = estado.modoOperacion === 'Channel Power';
    const peConf = parametroExt(parametroSeleccionado);

    if (peConf) {
      // Parametro de un modo: convierte y aplica su propia funcion
      peConf.confirmar(raw, unidad, estado, api);
    } else if (parametroSeleccionado === 'frecuenciaCentroGhz') {
      // Se teclea el centro mostrado (con Freq Offset); internamente se guarda el centro fisico
      const fisico = val - (Number(estado.freqOffsetMhz) || 0) / 1000;
      const clamped = Math.max(0.0001, Math.min(3.6, fisico));
      global.FSH4Estado.actualizar({ frecuenciaCentroGhz: Number(clamped.toFixed(9)), vistaFrecuencia: 'center' });
    } else if (parametroSeleccionado === 'freqInicioGhz' || parametroSeleccionado === 'freqFinGhz') {
      fijarInicioFin(estado, parametroSeleccionado === 'freqInicioGhz', val);
    } else if (parametroSeleccionado === 'atenuacionDb') {
      // Manual: 0 a 40 dB en pasos de 5 dB; punto rojo en "Att:" (manual 5.2.2.5)
      const att = Math.max(0, Math.min(40, Math.round(raw / 5) * 5));
      global.FSH4Estado.actualizar({ atenuacionDb: att, attModo: 'Manual', atenuacionManual: true });
    } else if (parametroSeleccionado === 'rangoVerticalDb') {
      // Manual Range (manual 5.2.2.2). Supuesto: de 1 a 200 dB
      const rango = Math.max(1, Math.min(200, Math.abs(raw)));
      global.FSH4Estado.actualizar({ rangoVerticalDb: Number(rango.toFixed(1)) });
    } else if (parametroSeleccionado === 'refPosicion') {
      // 0 = linea inferior, 10 = linea superior (manual 5.2.2.1)
      global.FSH4Estado.actualizar({ refPosicion: Math.max(0, Math.min(10, Math.round(raw))) });
    } else if (parametroSeleccionado === 'spanMhz') {
      let spanNuevo = Math.max(0.00001, Math.min(3600, val));
      if (esCanalPower) {
        spanNuevo = acotarSpanPorCanal(spanNuevo, Number(estado.anchoCanalMhz));
      }
      global.FSH4Estado.actualizar({ spanMhz: Number(spanNuevo.toFixed(6)), vistaFrecuencia: 'center' });
    } else if (parametroSeleccionado === 'referenciaDbm') {
      // El valor tecleado esta en la unidad del eje; se convierte a dBm internamente
      const off = offsetUnidad(estado);
      const valorRef = (String(unidad || '').includes('-dBm') ? -Math.abs(raw) : raw) - off;
      const clamped = Math.max(-80, Math.min(30, valorRef));
      global.FSH4Estado.actualizar({ referenciaDbm: Number(clamped.toFixed(1)) });
    } else if (parametroSeleccionado === 'ndbDown') {
      // Positivo: marcadores temporales por debajo de M1; negativo: n dB up (manual 5.2.6.8)
      let n = String(unidad || '').includes('-dBm') ? -Math.abs(raw) : raw;
      n = Math.max(-100, Math.min(100, n));
      if (Math.abs(n) < 0.1) n = n < 0 ? -0.1 : 0.1;
      global.FSH4Estado.actualizar({ ndbDb: Number(n.toFixed(1)) });
      parametroSeleccionado = 'marcadorFreq';
    } else if (parametroSeleccionado === 'busquedaInfGhz' || parametroSeleccionado === 'busquedaSupGhz') {
      // val en GHz; el limite inferior no puede quedar por encima del superior
      const r = rangoFrecuenciaGhz(estado);
      const v = Math.max(0.0001, Math.min(3.6, val));
      const esInf = parametroSeleccionado === 'busquedaInfGhz';
      let inf = typeof estado.busquedaInfGhz === 'number' ? estado.busquedaInfGhz : r.inicio;
      let sup = typeof estado.busquedaSupGhz === 'number' ? estado.busquedaSupGhz : r.fin;
      if (esInf) inf = v; else sup = v;
      if (inf > sup) { const t = inf; inf = sup; sup = t; }
      global.FSH4Estado.actualizar({
        busquedaInfGhz: Number(inf.toFixed(9)),
        busquedaSupGhz: Number(sup.toFixed(9))
      });
    } else if (parametroSeleccionado === 'marcadorFreq') {
      const m = marcadorActivo(estado);
      if (m) {
        // En frecuencia val esta en GHz; en un eje propio que no es frecuencia (metros en DTF)
        // el numero tecleado ya esta en la unidad del eje. Delta: relativo a M1.
        const eje = ejeMarcador(estado);
        const v = eje.unidad === 'GHz' ? val : raw;
        const m1 = (estado.marcadores || []).find((x) => x.id === 1);
        const esDelta = m.tipo === 'D' && m.id > 1 && m1;
        const objetivo = esDelta
          ? valorDeIndiceMarcador(estado, Number(m1.indice) || 0) + v
          : v;
        m.indice = indiceDeValorMarcador(estado, objetivo);
        global.FSH4Estado.actualizar({ marcadores: estado.marcadores });
      }
    } else if (esParametroLinea(parametroSeleccionado)) {
      const off = offsetUnidad(estado);
      let v = (String(unidad || '').includes('-dBm') ? -Math.abs(raw) : raw) - off;
      const ref = nivelSuperior(estado);
      const rango = Number(estado.rangoVerticalDb) || 100;
      if (parametroSeleccionado === 'displayLineDbm') {
        // Redondeo a la resolucion vertical de la pantalla (manual 5.2.7)
        const res = rango / PIXELES_VERTICALES;
        v = Math.max(ref - rango, Math.min(ref, v));
        v = ref - Math.round((ref - v) / res) * res;
        global.FSH4Estado.actualizar({ displayLineDbm: Number(v.toFixed(2)), displayLineActiva: true });
      } else {
        v = Math.max(-150, Math.min(40, v));
        global.FSH4Estado.actualizar({ [parametroSeleccionado]: Number(v.toFixed(2)) });
      }
    } else if (parametroSeleccionado === 'refOffsetDb') {
      // Perdida = positivo, ganancia = negativo (manual 5.2.2.4)
      const valorOff = String(unidad || '').includes('-dBm') ? -Math.abs(raw) : raw;
      const clamped = Math.max(-100, Math.min(100, valorOff));
      global.FSH4Estado.actualizar({ refOffsetDb: Number(clamped.toFixed(1)) });
    } else if (parametroSeleccionado === 'tiempoBarridoMs') {
      const clamped = Math.max(0.2, Math.min(1000000, val));
      global.FSH4Estado.actualizar({
        tiempoBarridoMs: Number(clamped.toFixed(2)),
        autoTiempoBarrido: false
      });
    } else if (parametroSeleccionado === 'cfStepMhz') {
      const clamped = Math.max(0.000001, Math.min(3600, val));
      global.FSH4Estado.actualizar({ cfStepMhz: Number(clamped.toFixed(6)), cfStepModo: 'Manual' });
      parametroSeleccionado = 'frecuenciaCentroGhz';
    } else if (parametroSeleccionado === 'freqOffsetMhz') {
      // Positivo hasta 100 GHz; el negativo no puede dejar el Start por debajo de 0 Hz (manual 5.2.1.3)
      const inicioFisicoMhz = Math.max(0, Number(estado.frecuenciaCentroGhz) * 1000 - Number(estado.spanMhz) / 2);
      const clamped = Math.max(-inicioFisicoMhz, Math.min(100000, val));
      global.FSH4Estado.actualizar({ freqOffsetMhz: Number(clamped.toFixed(6)) });
    } else {
      // Channel BW: el span se fija a 1.2 x Ch BW (manual 5.1.2.3)
      const maxCh = 3600 / FACTOR_SPAN_CANAL;
      const chNuevo = Math.max(CH_BW_MIN_MHZ, Math.min(maxCh, val));
      const patch = { anchoCanalMhz: Number(chNuevo.toFixed(6)) };
      if (esCanalPower) {
        patch.spanMhz = Number((FACTOR_SPAN_CANAL * chNuevo).toFixed(6));
      } else {
        patch.anchoCanalMhz = Math.min(patch.anchoCanalMhz, Number(estado.spanMhz));
      }
      global.FSH4Estado.actualizar(patch);
    }

    refrescarPantalla();
    if (global.FSH4Grafica) {
      global.FSH4Grafica.renderizar();
    }
  }

  function ejecutarAjusteNivelAutomatico(estado) {
    const stats = global.FSH4Grafica && typeof global.FSH4Grafica.obtenerEstadisticas === 'function'
      ? global.FSH4Grafica.obtenerEstadisticas()
      : { maxVal: -25.4, minVal: -87.0 };

    const refOptima = Math.max(-80, Math.min(30, Math.ceil(stats.maxVal + 10)));
    return {
      referenciaDbm: Number(refOptima.toFixed(1)),
      rangoVerticalDb: 100.0,
      refPosicion: 10,
      estadoBarridoTexto: estado.modoBarrido === 'Single' ? 'Single Sweep (Hold)' : 'Level Adjusted'
    };
  }

  function guardarDatasetActual(estado) {
    const lista = Array.isArray(estado.datasetsGuardados) ? estado.datasetsGuardados.slice() : [];
    const numero = String(lista.length + 1).padStart(3, '0');
    const nombre = `Dataset${numero}.set`;
    const traza = global.FSH4Grafica && typeof global.FSH4Grafica.capturarTrazaActual === 'function'
      ? global.FSH4Grafica.capturarTrazaActual()
      : null;

    const snapshot = {
      nombre,
      ruta: `\\Public\\Datasets\\${nombre}`,
      fechaHora: new Date().toISOString(),
      modo: estado.modo || 'SPECTRUM',
      ajustesModos: estado.ajustesModos ? JSON.parse(JSON.stringify(estado.ajustesModos)) : undefined,
      frecuenciaCentroGhz: Number(estado.frecuenciaCentroGhz),
      spanMhz: Number(estado.spanMhz),
      anchoCanalMhz: Number(estado.anchoCanalMhz),
      referenciaDbm: Number(estado.referenciaDbm),
      refPosicion: Number(estado.refPosicion),
      rangoVerticalDb: Number(estado.rangoVerticalDb),
      attModo: estado.attModo,
      atenuacionDb: Number(estado.atenuacionDb),
      preamp: !!estado.preamp,
      impedanciaOhm: Number(estado.impedanciaOhm),
      freqOffsetMhz: Number(estado.freqOffsetMhz) || 0,
      vistaFrecuencia: estado.vistaFrecuencia,
      potenciaDbm: Number(estado.potenciaDbm),
      modoOperacion: estado.modoOperacion,
      estandarActivo: estado.estandarActivo,
      senalPresente: estado.senalPresente !== false,
      rbw: estado.rbw,
      vbw: estado.vbw,
      rbwAuto: !!estado.rbwAuto,
      vbwAuto: !!estado.vbwAuto,
      detectorAuto: !!estado.detectorAuto,
      autoTiempoBarrido: !!estado.autoTiempoBarrido,
      modoTraza: estado.modoTraza,
      detector: estado.detector,
      tiempoBarridoMs: Number(estado.tiempoBarridoMs),
      triggerFuente: estado.triggerFuente,
      marcadores: Array.isArray(estado.marcadores) ? estado.marcadores.map((m) => Object.assign({}, m)) : null,
      marcadorActivoId: estado.marcadorActivoId,
      traza: traza ? traza.slice() : null
    };

    lista.push(snapshot);
    indiceRecallActual = lista.length - 1;
    global.FSH4Estado.actualizar({
      datasetsGuardados: lista,
      estadoBarridoTexto: `Saved ${nombre}`
    });
  }

  function restaurarDataset(estado) {
    const lista = Array.isArray(estado.datasetsGuardados) ? estado.datasetsGuardados : [];
    if (!lista.length) {
      global.FSH4Estado.actualizar({ estadoBarridoTexto: 'No Datasets' });
      return;
    }

    if (indiceRecallActual < 0 || indiceRecallActual >= lista.length) {
      indiceRecallActual = lista.length - 1;
    }

    const ds = lista[indiceRecallActual];
    indiceRecallActual = (indiceRecallActual - 1 + lista.length) % lista.length;
    aplicarDataset(ds);
  }

  // Carga en el equipo los ajustes guardados en un dataset.
  // Los campos que el dataset no trae se dejan como estan (marcadores, traza).
  function aplicarDataset(ds) {
    const patch = {
      frecuenciaCentroGhz: ds.frecuenciaCentroGhz,
      spanMhz: ds.spanMhz,
      anchoCanalMhz: ds.anchoCanalMhz,
      referenciaDbm: ds.referenciaDbm,
      refPosicion: ds.refPosicion,
      rangoVerticalDb: ds.rangoVerticalDb,
      attModo: ds.attModo,
      atenuacionDb: ds.atenuacionDb,
      atenuacionManual: ds.attModo === undefined ? undefined : ds.attModo === 'Manual',
      preamp: ds.preamp,
      impedanciaOhm: ds.impedanciaOhm,
      freqOffsetMhz: ds.freqOffsetMhz,
      vistaFrecuencia: ds.vistaFrecuencia,
      potenciaDbm: ds.potenciaDbm,
      modo: ds.modo || 'SPECTRUM',
      ajustesModos: ds.ajustesModos ? JSON.parse(JSON.stringify(ds.ajustesModos)) : undefined,
      modoOperacion: ds.modoOperacion,
      estandarActivo: typeof ds.estandarActivo === 'string' ? ds.estandarActivo : '',
      senalPresente: typeof ds.senalPresente === 'boolean' ? ds.senalPresente : true,
      rbw: ds.rbw || '30 kHz',
      vbw: ds.vbw || '300 kHz',
      rbwAuto: !!ds.rbwAuto,
      vbwAuto: !!ds.vbwAuto,
      detectorAuto: !!ds.detectorAuto,
      autoTiempoBarrido: !!ds.autoTiempoBarrido,
      modoTraza: ds.modoTraza || 'Clear/Write',
      detector: ds.detector || 'Auto Peak',
      tiempoBarridoMs: ds.tiempoBarridoMs || 20,
      triggerFuente: ds.triggerFuente || 'Free Run',
      marcadores: Array.isArray(ds.marcadores) ? ds.marcadores.map((m) => Object.assign({}, m)) : undefined,
      marcadorActivoId: ds.marcadorActivoId,
      ultimaTrazaCapturada: Array.isArray(ds.traza) ? ds.traza.slice() : null,
      estadoBarridoTexto: `Recalled ${ds.nombre}`
    };
    Object.keys(patch).forEach((k) => {
      if (patch[k] === undefined) delete patch[k];
    });
    global.FSH4Estado.actualizar(patch);
  }

  function ajustarParametroPorPaso(direccion, porCursor) {
    if (!global.FSH4Estado || !direccion || !estaEncendido()) return;
    const estado = global.FSH4Estado.obtener();
    asegurarEstadoBarrido(estado);

    if (estado.subdesplegable && Array.isArray(estado.subdesplegable.opciones) && estado.subdesplegable.opciones.length) {
      const total = estado.subdesplegable.opciones.length;
      const actual = Number(estado.subdesplegable.indiceSeleccionado) || 0;
      const siguiente = (actual + (direccion > 0 ? 1 : -1) + total) % total;
      global.FSH4Estado.actualizar({
        subdesplegable: Object.assign({}, estado.subdesplegable, { indiceSeleccionado: siguiente })
      });
      refrescarPantalla();
      if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
      return;
    }

    limpiarBuffer();
    const esCanalPower = estado.modoOperacion === 'Channel Power';

    const pePaso = parametroExt(parametroSeleccionado);
    if (pePaso && menuActualKey !== 'MARKER' && menuActualKey !== 'MKR') {
      if (typeof pePaso.paso === 'function') pePaso.paso(direccion, !!porCursor, estado, api);
      refrescarPantalla();
      if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
      return;
    }

    if (menuActualKey === 'MARKER' || menuActualKey === 'MKR') {
      if (!Array.isArray(estado.marcadores) || !estado.marcadores.length) return;
      const lista = estado.marcadores;
      const activoId = Number(estado.marcadorActivoId) || lista[lista.length - 1].id;
      const mActual = lista.find((m) => m.id === activoId) || lista[lista.length - 1];
      // Rueda: un pixel; cursores: 10 % del span (manual 5.2.6.2)
      const pasoPuntos = porCursor ? 63 : 1;
      mActual.indice = Math.max(0, Math.min(630, Number(mActual.indice) + direccion * pasoPuntos));
      global.FSH4Estado.actualizar({
        marcadores: lista,
        marcadorActivoId: mActual.id
      });
      refrescarPantalla();
      if (global.FSH4Grafica) {
        global.FSH4Grafica.renderizar();
      }
      return;
    }

    if (parametroSeleccionado === 'tiempoBarridoMs') {
      const actual = Number(estado.tiempoBarridoMs) || 20;
      const paso = Math.max(5, actual * 0.2);
      const nuevo = Math.max(0.2, Math.min(1000000, actual + direccion * paso));
      global.FSH4Estado.actualizar({
        tiempoBarridoMs: Number(nuevo.toFixed(2)),
        autoTiempoBarrido: false
      });
    } else if (parametroSeleccionado === 'frecuenciaCentroGhz') {
      // Paso (manual 5.2.1.2): por defecto rueda = 1 pixel (span/630), cursores = 10 % del span.
      // Con "=Center" o "Manual" el paso es el centro o el CF Step definido.
      const spanGhz = Number(estado.spanMhz) / 1000;
      let pasoGhz;
      if (estado.cfStepModo === '=Center') pasoGhz = Number(estado.frecuenciaCentroGhz);
      else if (estado.cfStepModo === 'Manual' && Number(estado.cfStepMhz) > 0) pasoGhz = Number(estado.cfStepMhz) / 1000;
      else pasoGhz = porCursor ? spanGhz * 0.1 : spanGhz / 630;
      pasoGhz = Math.max(1e-9, pasoGhz);
      const nuevo = Math.max(0.0001, Math.min(3.6, Number(estado.frecuenciaCentroGhz) + direccion * pasoGhz));
      global.FSH4Estado.actualizar({ frecuenciaCentroGhz: Number(nuevo.toFixed(9)), vistaFrecuencia: 'center' });
    } else if (parametroSeleccionado === 'freqInicioGhz' || parametroSeleccionado === 'freqFinGhz') {
      const spanGhz = Number(estado.spanMhz) / 1000;
      const paso = porCursor ? spanGhz * 0.1 : spanGhz / 630;
      const r = rangoFrecuenciaGhz(estado);
      const esInicio = parametroSeleccionado === 'freqInicioGhz';
      fijarInicioFin(estado, esInicio, (esInicio ? r.inicio : r.fin) + direccion * paso);
    } else if (parametroSeleccionado === 'atenuacionDb') {
      const att = Math.max(0, Math.min(40, (Number(estado.atenuacionDb) || 0) + direccion * 5));
      global.FSH4Estado.actualizar({ atenuacionDb: att, attModo: 'Manual', atenuacionManual: true });
    } else if (parametroSeleccionado === 'rangoVerticalDb') {
      const actual = Number(estado.rangoVerticalDb) || 100;
      const paso = actual > 20 ? 10 : 1;
      global.FSH4Estado.actualizar({ rangoVerticalDb: Math.max(1, Math.min(200, actual + direccion * paso)) });
    } else if (parametroSeleccionado === 'refPosicion') {
      const pos = Math.max(0, Math.min(10, (Number(estado.refPosicion) || 0) + direccion));
      global.FSH4Estado.actualizar({ refPosicion: pos });
    } else if (parametroSeleccionado === 'cfStepMhz') {
      const actual = Number(estado.cfStepMhz) || Number(estado.spanMhz) * 0.1;
      const nuevo = Math.max(0.000001, Math.min(3600, actual * (direccion > 0 ? 2 : 0.5)));
      global.FSH4Estado.actualizar({ cfStepMhz: Number(nuevo.toFixed(6)), cfStepModo: 'Manual' });
    } else if (parametroSeleccionado === 'freqOffsetMhz') {
      const paso = porCursor ? Number(estado.spanMhz) * 0.1 : Number(estado.spanMhz) / 630;
      const inicioFisicoMhz = Math.max(0, Number(estado.frecuenciaCentroGhz) * 1000 - Number(estado.spanMhz) / 2);
      const nuevo = Math.max(-inicioFisicoMhz, Math.min(100000, (Number(estado.freqOffsetMhz) || 0) + direccion * paso));
      global.FSH4Estado.actualizar({ freqOffsetMhz: Number(nuevo.toFixed(6)) });
    } else if (parametroSeleccionado === 'spanMhz') {
      const pasoSpan = Math.max(0.001, Number(estado.spanMhz) * 0.1);
      let nuevo = Math.max(0.00001, Math.min(3600, Number(estado.spanMhz) + direccion * pasoSpan));
      if (esCanalPower) {
        nuevo = acotarSpanPorCanal(nuevo, Number(estado.anchoCanalMhz));
      }
      global.FSH4Estado.actualizar({ spanMhz: Number(nuevo.toFixed(6)), vistaFrecuencia: 'center' });
    } else if (parametroSeleccionado === 'referenciaDbm') {
      const nuevo = Math.max(-80, Math.min(30, Number(estado.referenciaDbm) + direccion * 1.0));
      global.FSH4Estado.actualizar({ referenciaDbm: Number(nuevo.toFixed(1)) });
    } else if (esParametroLinea(parametroSeleccionado)) {
      // Rueda: 1 pixel; cursores: 10 % del rango (manual 5.2.7)
      const activa = parametroSeleccionado === 'displayLineDbm'
        ? estado.displayLineActiva === true
        : typeof estado[parametroSeleccionado] === 'number';
      if (!activa) return;
      const ref = nivelSuperior(estado);
      const rango = Number(estado.rangoVerticalDb) || 100;
      const paso = porCursor ? rango * 0.1 : rango / PIXELES_VERTICALES;
      let nuevo = Number(estado[parametroSeleccionado]) + direccion * paso;
      if (parametroSeleccionado === 'displayLineDbm') nuevo = Math.max(ref - rango, Math.min(ref, nuevo));
      else nuevo = Math.max(-150, Math.min(40, nuevo));
      global.FSH4Estado.actualizar({ [parametroSeleccionado]: Number(nuevo.toFixed(2)) });
    } else if (parametroSeleccionado === 'refOffsetDb') {
      const nuevo = Math.max(-100, Math.min(100, Number(estado.refOffsetDb) + direccion * 1.0));
      global.FSH4Estado.actualizar({ refOffsetDb: Number(nuevo.toFixed(1)) });
    } else {
      const pasoBw = Math.max(0.001, Number(estado.anchoCanalMhz) * 0.05);
      const maxCh = esCanalPower ? 3600 / FACTOR_SPAN_CANAL : Number(estado.spanMhz);
      const nuevo = Math.max(CH_BW_MIN_MHZ, Math.min(maxCh, Number(estado.anchoCanalMhz) + direccion * pasoBw));
      const patch = { anchoCanalMhz: Number(nuevo.toFixed(6)) };
      if (esCanalPower) {
        patch.spanMhz = Number((FACTOR_SPAN_CANAL * nuevo).toFixed(6));
      }
      global.FSH4Estado.actualizar(patch);
    }

    refrescarPantalla();
    if (global.FSH4Grafica) {
      global.FSH4Grafica.renderizar();
    }
  }

  // Cursores izquierda/derecha (manual 3.2.4): mueven el cursor dentro del campo de entrada.
  // No modifican valores; para ello estan arriba/abajo y la rueda.
  function moverDireccion(direccion) {
    if (!global.FSH4Estado || !direccion || !estaEncendido()) return;
    if (bufferEntrada.length > 0) {
      cursorPos = Math.max(0, Math.min(bufferEntrada.length, cursorPos + (direccion > 0 ? 1 : -1)));
      refrescarPantalla();
    }
  }

  function moverVertical(direccion) {
    if (!global.FSH4Estado || !direccion || !estaEncendido()) return;
    const estado = global.FSH4Estado.obtener();
    if (estado.subdesplegable && Array.isArray(estado.subdesplegable.opciones) && estado.subdesplegable.opciones.length) {
      ajustarParametroPorPaso(-direccion);
      return;
    }
    ajustarParametroPorPaso(direccion, true);
  }

  function alternarEncendido() {
    if (!global.FSH4Estado) return;
    const estado = global.FSH4Estado.obtener();
    const nuevoEstado = !(estado.encendido !== false);
    if (!nuevoEstado) {
      limpiarBuffer();
      campoAbierto = false;
      global.FSH4Estado.actualizar({
        encendido: false,
        subdesplegable: null
      });
      refrescarPantalla();
    } else {
      global.FSH4Estado.actualizar({
        encendido: true,
        modo: 'SPECTRUM',
        modoOperacion: 'Spectrum',
        estandarActivo: '',
        senalPresente: false,
        referenciaDbm: -20.0,
        refOffsetDb: 0,
        unidadEje: 'dBm',
        attModo: 'Auto Low Distortion',
        atenuacionManual: false,
        preamp: false,
        rangoVerticalDb: 100.0,
        refPosicion: 10,
        vistaFrecuencia: 'center',
        freqOffsetMhz: 0,
        cfStepModo: '0.1 x Span',
        rbw: '1 MHz',
        vbw: '1 MHz',
        rbwAuto: true,
        vbwAuto: true,
        detectorAuto: true,
        autoTiempoBarrido: true,
        tiempoBarridoMs: 20,
        modoBarrido: 'Continuous',
        modoTraza: 'Clear/Write',
        triggerFuente: 'Free Run',
        detector: 'Auto Peak',
        frecuenciaCentroGhz: 1.8,
        spanMhz: 100,
        mostrarLimitesCanal: false,
        mostrarTrace2: false,
        mostrarMemoria: false,
        traceMath: 'Off',
        marcadores: null,
        marcadorActivoId: null,
        ultimaTrazaCapturada: null,
        subdesplegable: null,
        estadoBarridoTexto: ''
      });
      parametroSeleccionado = 'frecuenciaCentroGhz';
      if (modos()) modos().reiniciar();
      aplicarMenu('SPECTRUM');
    }
  }

  function capturarPantalla() {
    if (!global.FSH4Estado || !estaEncendido()) return;
    const formato = preferenciasUsuario.capturaFormato;
    const ok = global.FSH4Grafica && typeof global.FSH4Grafica.descargarCapturaPng === 'function'
      ? global.FSH4Grafica.descargarCapturaPng(formato)
      : false;
    // Con "Capture Dataset" activo se guarda tambien un dataset (manual 3.9.1.4)
    const conDataset = ok && preferenciasUsuario.capturaDataset;
    if (conDataset) guardarDatasetActual(global.FSH4Estado.obtener());
    global.FSH4Estado.actualizar({
      estadoBarridoTexto: ok
        ? `Screenshot Saved (.${formato.toLowerCase()})${conDataset ? ' + Dataset' : ''}`
        : 'Screenshot Error'
    });
    refrescarPantalla();
    if (global.FSH4Grafica) {
      global.FSH4Grafica.renderizar();
    }
  }

  function actualizarPestanasActivas(indiceActivo) {
    const tabs = obtenerPestanasSoftkey();
    tabs.forEach((tab, idx) => {
      tab.classList.toggle('active-red', idx === indiceActivo);
    });
  }

  // Softkeys de funciones que el simulador aun no tiene: avisan en pantalla en lugar de no hacer nada
  const softkeysSinImplementar = {
    MEASURE: { 1: 'Adjacent Channel Power', 2: 'Occupied Bandwidth', 3: 'Spectrum Emission Mask', 4: 'Harmonic Distortion', 5: 'More Measurements' },
    SPAN: { 2: 'Zero Span', 4: 'Zoom', 5: 'More' },
    BW: { 4: 'Filter Type', 5: 'Coupling' },
    SWEEP: { 5: 'More' }
  };

  function avisoSinImplementar(nombre) {
    global.FSH4Estado.actualizar({ estadoBarridoTexto: `${nombre}: not implemented in simulator` });
  }

  // Span de pantalla completa del FSH4 (9 kHz a 3.6 GHz)
  const SPAN_COMPLETO_MHZ = 3600;

  // Last Span restaura "el span que habia justo antes de mostrar todo el rango" (manual 5.2.1.5).
  // Como Full Span tambien mueve el centro, se restaura el centro anterior (supuesto).
  function cambiarSpan(estado, cambios, guardarAnterior) {
    const base = { vistaFrecuencia: 'center' };
    if (guardarAnterior) {
      base.spanAnteriorMhz = Number(estado.spanMhz);
      base.centroAnteriorGhz = Number(estado.frecuenciaCentroGhz);
    }
    global.FSH4Estado.actualizar(Object.assign(base, cambios));
  }

  function ejecutarSoftkey(idx) {
    if (!estaEncendido()) return;
    const def = menusPorTecla[menuActualKey];
    if (!def) return;

    def.activaIndice = idx;
    actualizarPestanasActivas(idx);

    if (!global.FSH4Estado) return;
    const estado = global.FSH4Estado.obtener();
    asegurarEstadoBarrido(estado);

    // Menu de un modo de medida: su manejador decide que hace la softkey
    if (ext.softkeys[menuActualKey]) {
      if (estado.subdesplegable) global.FSH4Estado.actualizar({ subdesplegable: null });
      campoAbierto = false;
      limpiarBuffer();
      ext.softkeys[menuActualKey](idx, global.FSH4Estado.obtener(), api);
      refrescarPantalla();
      if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
      return;
    }

    const conservaSubdesplegable =
      (menuActualKey === 'TRACE' && (idx === 0 || idx === 1)) ||
      (menuActualKey === 'BW' && (idx === 1 || idx === 2)) ||
      (menuActualKey === 'AMPT' && (idx === 1 || idx === 2 || idx === 4)) ||
      (menuActualKey === 'LINES' && (idx === 1 || idx === 2 || idx === 4)) ||
      (menuActualKey === 'MARKER' && (idx === 3 || idx === 5)) ||
      (menuActualKey === 'MKR' && idx === 4) ||
      (menuActualKey === 'SETUP' && idx <= 2) ||
      (menuActualKey === 'FREQ' && idx === 3) ||
      (menuActualKey === 'SPECTRUM' && idx === 4);
    if (!conservaSubdesplegable && estado.subdesplegable) {
      global.FSH4Estado.actualizar({ subdesplegable: null });
    }

    const sinImplementar = (softkeysSinImplementar[menuActualKey] || {})[idx];
    if (sinImplementar) {
      campoAbierto = false;
      limpiarBuffer();
      avisoSinImplementar(sinImplementar);
      refrescarPantalla();
      if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
      return;
    }

    if (menuActualKey === 'SPECTRUM') {
      if (idx === 0) {
        aplicarMenu('MEASURE');
        return;
      }
      if (idx === 1) {
        parametroSeleccionado = 'frecuenciaCentroGhz';
        campoAbierto = true;
      } else if (idx === 2) {
        parametroSeleccionado = 'spanMhz';
        campoAbierto = true;
      } else if (idx === 3) {
        parametroSeleccionado = 'referenciaDbm';
        campoAbierto = true;
      } else if (idx === 4) {
        abrirSubdesplegable('RBW', 'RBW', opcionesRbw, estado.rbw);
      } else if (idx === 5) {
        aplicarMenu('MODE');
        return;
      }
    } else if (menuActualKey === 'CH_POWER') {
      if (idx === 0) {
        aplicarMenu('MEASURE');
        return;
      }
      if (idx === 1) {
        aplicarMenu('STANDARD');
        return;
      }
      if (idx === 2) {
        global.FSH4Estado.actualizar(ejecutarAjusteNivelAutomatico(estado));
      } else if (idx === 3) {
        parametroSeleccionado = 'anchoCanalMhz';
        campoAbierto = true;
      } else if (idx === 4) {
        const unidades = ['dBm', 'dBm/Hz', 'mW'];
        const actualIdx = unidades.indexOf(estado.unidadPotencia || 'dBm');
        const siguiente = unidades[(actualIdx + 1) % unidades.length];
        global.FSH4Estado.actualizar({ unidadPotencia: siguiente });
      } else if (idx === 5) {
        const visible = estado.mostrarLimitesCanal !== false;
        global.FSH4Estado.actualizar({
          mostrarLimitesCanal: !visible,
          estadoBarridoTexto: visible ? 'Ch Lines Off' : ''
        });
      }
    } else if (menuActualKey === 'MEASURE') {
      if (idx === 0) {
        global.FSH4Estado.actualizar({
          modoOperacion: 'Channel Power',
          estandarActivo: estado.estandarActivo || '3GPP WCDMA',
          senalPresente: true,
          mostrarLimitesCanal: true
        });
        aplicarMenu('CH_POWER');
        return;
      }
    } else if (menuActualKey === 'USER') {
      if (idx >= 0 && idx < datasetsTeclaUsuario.length) {
        const ds = datasetsTeclaUsuario[idx];
        if (ds) {
          aplicarDataset(ds);
          // El dataset fija el modo: se muestra su menu (Channel Power o Spectrum)
          aplicarMenu(menuRaiz(global.FSH4Estado.obtener()));
          return;
        }
        global.FSH4Estado.actualizar({ estadoBarridoTexto: 'No Dataset Assigned' });
      } else if (idx === 4) {
        // EMF (manual cap. 12): requiere la opcion R&S FSH-K105 y un Meas Set de InstrumentView
        global.FSH4Estado.actualizar({ submodoUsuario: 'EMF', estadoBarridoTexto: 'EMF: Option FSH-K105 required' });
      } else if (idx === 5) {
        // Wizard (manual 4.2.1): necesita un Meas Set creado con R&S InstrumentView
        global.FSH4Estado.actualizar({ submodoUsuario: 'Wizard', estadoBarridoTexto: 'Wizard: No Meas Set loaded' });
      }
    } else if (menuActualKey === 'SETUP') {
      if (idx === 0) {
        // Instrument Setup (manual 3.5): ajustes independientes del modo; detalle en la Quick Start Guide
        abrirSubdesplegable('INFO', 'Instrument Setup', [
          'Model: R&S FSH4',
          'Firmware: V3.60',
          `Datasets: ${Array.isArray(estado.datasetsGuardados) ? estado.datasetsGuardados.length : 0}`
        ], '');
      } else if (idx === 1) {
        // Measurement Setup (manual 3.4): resumen de la configuracion actual
        abrirSubdesplegable('INFO', 'Measurement Setup', [
          `Mode: ${estado.modoOperacion}`,
          `Center: ${formatearFrecuenciaGhz(Number(estado.frecuenciaCentroGhz))}`,
          `Span: ${formatearFrecuenciaMhz(Number(estado.spanMhz))}`,
          `Ref Level: ${formatearNivel(estado.referenciaDbm, estado)}`,
          `Range: ${Number(estado.rangoVerticalDb)} dB  Ref Pos: ${Number(estado.refPosicion)}`,
          `RF Att: ${Number(estado.atenuacionDb) || 0} dB (${estado.attModo})`,
          `Preamp: ${estado.preamp ? 'On' : 'Off'}  Impedance: ${Number(estado.impedanciaOhm)} Ω`,
          `RBW: ${estado.rbw}${estado.rbwAuto ? ' (Auto)' : ''}`,
          `VBW: ${estado.vbw}${estado.vbwAuto ? ' (Auto)' : ''}`,
          `Sweep Time: ${formatearTiempoBarrido(estado.tiempoBarridoMs)}${estado.autoTiempoBarrido ? ' (Auto)' : ''}`,
          `Trace: ${estado.modoTraza}`,
          `Detector: ${estado.detector}`,
          `Trigger: ${estado.triggerFuente}`
        ], '');
      } else if (idx === 2) {
        // User Preference (manual 3.6, 3.9.1.4 y 3.9.2.3)
        const marca = (v) => (v ? '[X]' : '[ ]');
        const opciones = [
          `Capture Screen Format: ${preferenciasUsuario.capturaFormato}`,
          `${marca(preferenciasUsuario.capturaDataset)} Capture Dataset`
        ];
        datasetsTeclaUsuario.forEach((ds, i) => {
          opciones.push(`User-Pref ${i + 1}: ${ds ? ds.nombre : '(none)'}`);
        });
        abrirSubdesplegable('USER_PREF', 'User Preference', opciones, '');
      }
    } else if (menuActualKey === 'STANDARD' && configsEstandar[idx]) {
      // El estandar fija span, RBW, VBW, SWT y detector (manual 5.1.2.1): se desacoplan
      const patch = Object.assign({}, configsEstandar[idx], { senalPresente: true });
      global.FSH4Estado.actualizar(patch);
    } else if (menuActualKey === 'FREQ') {
      if (idx === 0) {
        parametroSeleccionado = 'frecuenciaCentroGhz';
        campoAbierto = true;
      } else if (idx === 1) {
        // Start Freq / Stop Freq (manual 5.2.1.4)
        parametroSeleccionado = 'freqInicioGhz';
        campoAbierto = true;
      } else if (idx === 2) {
        parametroSeleccionado = 'freqFinGhz';
        campoAbierto = true;
      } else if (idx === 3) {
        // CF Step Size (manual 5.2.1.2)
        const modo = estado.cfStepModo || '0.1 x Span';
        const marca = (v) => (v ? '[X]' : '[ ]');
        abrirSubdesplegable('CF_STEP', 'CF Step Size', [
          `${marca(modo === '0.1 x Span')} 0.1 x Span`,
          `${marca(modo === '=Center')} =Center`,
          `${marca(modo === 'Manual')} Manual...`
        ], '');
      } else if (idx === 4) {
        parametroSeleccionado = 'freqOffsetMhz';
        campoAbierto = true;
      }
    } else if (menuActualKey === 'SPAN') {
      parametroSeleccionado = 'spanMhz';
      if (idx === 0) {
        campoAbierto = true;
      } else if (idx === 1) {
        // Full Span: todo el rango de frecuencias del equipo (manual 5.2.1.5)
        campoAbierto = false;
        if (Number(estado.spanMhz) !== SPAN_COMPLETO_MHZ) {
          cambiarSpan(estado, { spanMhz: SPAN_COMPLETO_MHZ, frecuenciaCentroGhz: SPAN_COMPLETO_MHZ / 2000 }, true);
        }
      } else if (idx === 3) {
        // Last Span: vuelve al span anterior al ultimo cambio (manual 5.2.1.5)
        campoAbierto = false;
        if (Number(estado.spanAnteriorMhz) > 0) {
          const cambios = { spanMhz: Number(estado.spanAnteriorMhz) };
          if (Number(estado.centroAnteriorGhz) > 0) cambios.frecuenciaCentroGhz = Number(estado.centroAnteriorGhz);
          cambiarSpan(estado, cambios, false);
        }
      }
    } else if (menuActualKey === 'AMPT') {
      parametroSeleccionado = 'referenciaDbm';
      if (idx === 0) {
        campoAbierto = true;
      } else if (idx === 1) {
        // Display Range y Ref Position (manual 5.2.2.1 y 5.2.2.2)
        const rango = Number(estado.rangoVerticalDb) || 100;
        const marca = (v) => (v ? '[X]' : '[ ]');
        const opciones = rangosFijosDb.map((r) => `${marca(rango === r)} ${r} dB`);
        opciones.push(`${marca(!rangosFijosDb.includes(rango))} Manual Range: ${rango} dB`);
        opciones.push(`Ref Position: ${Number(estado.refPosicion)}`);
        abrirSubdesplegable('RANGE_REF_POS', 'Range / Ref Pos', opciones, '');
      } else if (idx === 2) {
        // Unit del eje vertical (manual 5.2.2.3)
        abrirSubdesplegable('UNIT', 'Unit', opcionesUnidades, estado.unidadEje || 'dBm');
      } else if (idx === 3) {
        parametroSeleccionado = 'refOffsetDb';
        campoAbierto = true;
      } else if (idx === 4) {
        // RF Att / Amp / Imp (manual 5.2.2.5 a 5.2.2.7)
        const marca = (v) => (v ? '[X]' : '[ ]');
        const modo = estado.attModo || 'Auto Low Distortion';
        const imp = Number(estado.impedanciaOhm) === 75 ? 75 : 50;
        abrirSubdesplegable('RF_ATT', 'RF Att / Amp / Imp', [
          `${marca(modo === 'Auto Low Distortion')} Auto Low Distortion`,
          `${marca(modo === 'Auto Low Noise')} Auto Low Noise`,
          `${marca(modo === 'Manual')} Manual: ${Number(estado.atenuacionDb) || 0} dB`,
          `${marca(estado.preamp)} Preamp On`,
          `${marca(!estado.preamp)} Preamp Off`,
          `${marca(imp === 50)} 50 Ω`,
          `${marca(imp === 75)} 75 Ω`
        ], '');
      }
    } else if (menuActualKey === 'BW') {
      parametroSeleccionado = 'anchoCanalMhz';
      if (idx === 0) {
        campoAbierto = true;
      } else if (idx === 1) {
        abrirSubdesplegable('RBW', 'RBW', opcionesRbw, estado.rbw);
      } else if (idx === 2) {
        abrirSubdesplegable('VBW', 'VBW', opcionesVbw, estado.vbw);
      } else if (idx === 3) {
        // Auto RBW / Auto VBW: acopla RBW al span y VBW al RBW (manual 5.2.3.1-5.2.3.2)
        global.FSH4Estado.actualizar({ rbwAuto: true, vbwAuto: true });
      }
    } else if (menuActualKey === 'SWEEP') {
      parametroSeleccionado = 'tiempoBarridoMs';
      if (idx === 0) {
        campoAbierto = false;
        global.FSH4Estado.actualizar({ autoTiempoBarrido: true });
      } else if (idx === 1) {
        campoAbierto = true;
        global.FSH4Estado.actualizar({ autoTiempoBarrido: false });
        if (!bufferEntrada.length) {
          ponerBuffer(String(Number(estado.tiempoBarridoMs) || 20));
        }
      } else if (idx === 2) {
        global.FSH4Estado.actualizar({
          modoBarrido: 'Continuous',
          estadoBarridoTexto: ''
        });
      } else if (idx === 3) {
        global.FSH4Estado.actualizar({
          modoBarrido: 'Single',
          estadoBarridoTexto: 'Single Sweep (Hold)'
        });
      } else if (idx === 4) {
        const actualIdx = fuentesTrigger.indexOf(estado.triggerFuente);
        const siguiente = fuentesTrigger[(actualIdx + 1) % fuentesTrigger.length];
        global.FSH4Estado.actualizar({ triggerFuente: siguiente });
      }
    } else if (menuActualKey === 'TRACE') {
      if (idx === 0) {
        abrirSubdesplegable('TRACE_MODE', 'Trace Mode', modosTraza, estado.modoTraza);
      } else if (idx === 1) {
        abrirSubdesplegable('DETECTOR', 'Detector', detectoresTraza, estado.detector);
      } else if (idx === 2) {
        const mostrarT2 = !estado.mostrarTrace2;
        const mostrarMem = Array.isArray(estado.trazaMemoria) ? !estado.mostrarMemoria : false;
        global.FSH4Estado.actualizar({
          mostrarTrace2: mostrarT2,
          mostrarMemoria: mostrarMem
        });
      } else if (idx === 3) {
        const trazaActual = global.FSH4Grafica && typeof global.FSH4Grafica.capturarTrazaActual === 'function'
          ? global.FSH4Grafica.capturarTrazaActual()
          : null;
        if (trazaActual) {
          global.FSH4Estado.actualizar({
            trazaMemoria: trazaActual,
            mostrarMemoria: true,
            estadoBarridoTexto: 'Trace -> Memory'
          });
        }
      } else if (idx === 4) {
        const activa = estado.trazaActiva === 2 ? 1 : 2;
        global.FSH4Estado.actualizar({
          trazaActiva: activa,
          estadoBarridoTexto: `Active Trace ${activa}`
        });
      } else if (idx === 5) {
        const actualIdx = modosTraceMath.indexOf(estado.traceMath);
        const siguiente = modosTraceMath[(actualIdx + 1) % modosTraceMath.length];
        global.FSH4Estado.actualizar({
          traceMath: siguiente,
          estadoBarridoTexto: siguiente === 'Off' ? '' : `Math: ${siguiente}`
        });
      }
    } else if (menuActualKey === 'SAVE_RECALL') {
      if (idx === 0) {
        guardarDatasetActual(estado);
      } else if (idx === 1) {
        restaurarDataset(estado);
      } else if (idx === 2) {
        global.FSH4Estado.actualizar({ estadoBarridoTexto: 'Screenshot Saved (.png)' });
      } else if (idx === 3) {
        const count = Array.isArray(estado.datasetsGuardados) ? estado.datasetsGuardados.length : 0;
        global.FSH4Estado.actualizar({ estadoBarridoTexto: `\\Public\\Datasets (${count})` });
      } else if (idx === 4) {
        const lista = Array.isArray(estado.datasetsGuardados) ? estado.datasetsGuardados.slice() : [];
        if (lista.length > 0) {
          const borrado = lista.pop();
          indiceRecallActual = Math.max(0, lista.length - 1);
          global.FSH4Estado.actualizar({
            datasetsGuardados: lista,
            estadoBarridoTexto: `Deleted ${borrado.nombre}`
          });
        } else {
          global.FSH4Estado.actualizar({ estadoBarridoTexto: 'No Datasets to Del' });
        }
      } else if (idx === 5) {
        aplicarMenu(menuRaiz(estado));
        return;
      }
    } else if (menuActualKey === 'MKR') {
      const lista = asegurarEstadoMarcador(estado);
      const activoId = Number(estado.marcadorActivoId) || lista[lista.length - 1].id;
      const mActual = lista.find((m) => m.id === activoId) || lista[lista.length - 1];
      const modos = ['peak', 'next', 'min'];
      if (idx === 4) {
        const marca = estado.busquedaLimitesOn ? '[X]' : '[ ]';
        abrirSubdesplegable('MKR_SEARCH', 'Search Limits',
          [`${marca} Search Limits On/Off`, 'Lower Limit', 'Upper Limit'], '');
      } else if (idx === 3) {
        // Marker -> Center solo tiene sentido con eje de frecuencia de Spectrum
        if (!ejeMarcador(estado).propio) {
          const f = frecuenciaDeIndiceGhz(estado, Number(mActual.indice) || 0);
          global.FSH4Estado.actualizar({ frecuenciaCentroGhz: Number(f.toFixed(6)) });
        }
      } else if (idx < modos.length) {
        mActual.indice = indiceAutomatico(modos[idx], Number(mActual.indice) || 0);
        global.FSH4Estado.actualizar({ marcadores: lista, marcadorActivoId: mActual.id });
      }
    } else if (menuActualKey === 'LINES') {
      if (estado.estadoBarridoTexto === 'No Limit Files') {
        global.FSH4Estado.actualizar({ estadoBarridoTexto: '' });
      }
      if (idx === 0) {
        // Display Line (5.2.7): se muestra y abre el campo de entrada.
        // Una segunda pulsacion con la linea activa la apaga (comportamiento no descrito en el manual).
        if (estado.displayLineActiva && parametroSeleccionado === 'displayLineDbm' && !campoAbierto) {
          global.FSH4Estado.actualizar({ displayLineActiva: false });
        } else {
          parametroSeleccionado = 'displayLineDbm';
          campoAbierto = true;
          if (!estado.displayLineActiva) {
            global.FSH4Estado.actualizar({
              displayLineActiva: true,
              displayLineDbm: nivelPorDefectoLinea(estado, 'displayLineDbm')
            });
          }
        }
      } else if (idx === 1) {
        abrirSubdesplegable('LIMIT_SUP', 'Upper Limit', opcionesLimite, 'Threshold');
      } else if (idx === 2) {
        abrirSubdesplegable('LIMIT_INF', 'Lower Limit', opcionesLimite, 'Threshold');
      } else if (idx === 3) {
        global.FSH4Estado.actualizar({ limitesOn: estado.limitesOn === false });
      } else if (idx === 4) {
        const op = estado.audioBeep === false ? '[ ] Audio Beep' : '[X] Audio Beep';
        abrirSubdesplegable('LINES_OPT', 'Options', [op], op);
      }
    } else if (menuActualKey === 'MARKER') {
      const hayMarcadores = Array.isArray(estado.marcadores) && estado.marcadores.length > 0;
      const abrirCampo = () => { parametroSeleccionado = 'marcadorFreq'; campoAbierto = true; };
      if (idx === 0) {
        // Select Marker: pasa al siguiente marcador y abre su campo (manual 5.2.6.4)
        if (hayMarcadores) {
          const lista = estado.marcadores;
          const pos = lista.findIndex((m) => m.id === estado.marcadorActivoId);
          global.FSH4Estado.actualizar({ marcadorActivoId: lista[(pos + 1) % lista.length].id });
          abrirCampo();
        }
      } else if (idx === 1) {
        // New Marker: delta en el siguiente maximo (manual 5.2.6.3)
        if (!hayMarcadores) {
          global.FSH4Estado.actualizar({
            marcadores: [{ id: 1, tipo: 'M', indice: obtenerPicoPorDefecto() }],
            marcadorActivoId: 1
          });
        } else if (estado.marcadores.length < 6) {
          const lista = estado.marcadores;
          const usados = new Set(lista.map((m) => m.id));
          let nuevoId = 2;
          while (usados.has(nuevoId)) nuevoId++;
          const m1 = lista.find((m) => m.id === 1) || lista[0];
          const ocupados = new Set(lista.map((m) => Number(m.indice)));
          let cand = Number(m1.indice) || 0;
          for (let k = 0; k < 60; k++) {
            const sig = indiceAutomatico('next', cand);
            if (sig === cand) break;
            cand = sig;
            if (!ocupados.has(cand)) break;
          }
          if (ocupados.has(cand)) cand = Math.max(0, Math.min(630, cand + 20));
          lista.push({ id: nuevoId, tipo: 'D', indice: cand });
          global.FSH4Estado.actualizar({ marcadores: lista, marcadorActivoId: nuevoId });
        }
        abrirCampo();
      } else if (idx === 2) {
        // Marker Type: delta <-> normal (M1 siempre es normal)
        const m = marcadorActivo(estado);
        if (m && m.id > 1) {
          m.tipo = m.tipo === 'D' ? 'M' : 'D';
          global.FSH4Estado.actualizar({ marcadores: estado.marcadores });
        }
      } else if (idx === 3) {
        if (hayMarcadores) {
          abrirSubdesplegable('MKR_DEL', 'Delete Marker', ['Delete Selected', 'Delete All Delta', 'Delete All'], 'Delete Selected');
        }
      } else if (idx === 4) {
        global.FSH4Estado.actualizar({ verListaMarcadores: estado.verListaMarcadores === false });
      } else if (idx === 5) {
        if (hayMarcadores) {
          const marca = (v) => (v ? '[X]' : '[ ]');
          abrirSubdesplegable('MKR_FUNC', 'Marker Function', [
            `${marca(estado.funcNoiseId)} Noise`,
            `${marca(estado.funcCountId)} Frequency Count`,
            `Frequency Count Resolution: ${estado.funcCountRes || 'Low'}`,
            `${marca(estado.ndbActivo)} n dB Down`
          ], '');
        }
      }
    }

    refrescarPantalla();
    if (global.FSH4Grafica) {
      global.FSH4Grafica.renderizar();
    }
  }

  function aplicarMenu(nombreMenu) {
    if (!estaEncendido()) return;
    const def = menusPorTecla[nombreMenu];
    if (!def) return;

    menuActualKey = nombreMenu;
    limpiarBuffer();
    campoAbierto = false;
    const parametrosDeSubmenu = ['marcadorFreq', 'ndbDown', 'busquedaInfGhz', 'busquedaSupGhz',
      'freqInicioGhz', 'freqFinGhz', 'cfStepMhz', 'freqOffsetMhz', 'atenuacionDb', 'rangoVerticalDb', 'refPosicion', 'refOffsetDb'];
    if (def.parametro) {
      parametroSeleccionado = def.parametro;
    } else if (esParametroLinea(parametroSeleccionado) || parametrosDeSubmenu.includes(parametroSeleccionado) || parametroExt(parametroSeleccionado)) {
      parametroSeleccionado = 'anchoCanalMhz';
    }
    // Menus de los modos con un parametro principal (p. ej. FREQ de Power Meter)
    if (def.parametroExt) {
      parametroSeleccionado = def.parametroExt;
      def.activaIndice = def.indiceParametro || 0;
      campoAbierto = true;
    }
    // FREQ, SPAN y AMPT abren directamente su campo de entrada (manual 5.2.1.1, 5.2.1.5 y 5.2.2.1)
    if (nombreMenu === 'FREQ' || nombreMenu === 'SPAN' || nombreMenu === 'AMPT') {
      def.activaIndice = 0;
      campoAbierto = true;
    }

    if (global.FSH4Estado) {
      const estado = global.FSH4Estado.obtener();
      if (estado.subdesplegable) {
        global.FSH4Estado.actualizar({ subdesplegable: null });
      }
      if (nombreMenu === 'MARKER' && !(Array.isArray(estado.marcadores) && estado.marcadores.length)) {
        // Sin marcadores: se activa M1 en el maximo y se abre su campo (manual 5.2.6.2)
        global.FSH4Estado.actualizar({
          marcadores: [{ id: 1, tipo: 'M', indice: obtenerPicoPorDefecto() }],
          marcadorActivoId: 1
        });
        campoAbierto = true;
      }
    }

    const tabs = obtenerPestanasSoftkey();
    tabs.forEach((tab, idx) => {
      const texto = def.softkeys[idx] || '';
      tab.innerHTML = texto.replace('\n', '<br>');
    });
    actualizarPestanasActivas(def.activaIndice);

    if (global.FSH4Estado) {
      global.FSH4Estado.actualizar({ menuActivo: def.titulo });
    }
    refrescarPantalla();
    if (global.FSH4Grafica) {
      global.FSH4Grafica.renderizar();
    }
  }

  function buscarBotonPorTextoOId(idBtn, etiqueta) {
    return (
      document.getElementById(idBtn) ||
      document.querySelector(`.hw-btn[data-key="${etiqueta}"]`) ||
      Array.from(document.querySelectorAll('.hw-btn')).find(
        (btn) => btn.textContent.trim().toUpperCase() === etiqueta.toUpperCase()
      )
    );
  }

  function iniciarMenus() {
    aplicarMenu('CH_POWER');

    // btn-save y btn-std no existen en la carcasa: se eliminan de la lista
    const botonesMenu = [
      { id: 'btn-meas', key: 'MEASURE', label: 'MEAS' },
      { id: 'btn-ampt', key: 'AMPT', label: 'AMPT' },
      { id: 'btn-bw', key: 'BW', label: 'BW' },
      { id: 'btn-freq', key: 'FREQ', label: 'FREQ' },
      { id: 'btn-span', key: 'SPAN', label: 'SPAN' },
      { id: 'btn-sweep', key: 'SWEEP', label: 'SWEEP' },
      { id: 'btn-trace', key: 'TRACE', label: 'TRACE' },
      { id: 'btn-lines', key: 'LINES', label: 'LINES' },
      { id: 'btn-save-recall', key: 'SAVE_RECALL', label: 'SAVE/RECALL' },
      { id: 'btn-mode', key: 'MODE', label: 'MODE' },
      { id: 'btn-user', key: 'USER', label: 'USER' },
      { id: 'btn-setup', key: 'SETUP', label: 'SETUP' },
      { id: 'btn-mkr', key: 'MKR', label: 'MKR' },
      { id: 'btn-marker', key: 'MARKER', label: 'MARKER' }
    ];

    botonesMenu.forEach((item) => {
      const btn = buscarBotonPorTextoOId(item.id, item.label);
      if (btn) {
        btn.addEventListener('click', () => {
          if (!estaEncendido()) return;
          const M = modos();
          const destino = M && global.FSH4Estado ? M.resolverTecla(item.key, global.FSH4Estado.obtener()) : item.key;
          if (destino === '') {
            // Tecla sin funcion en este modo: se queda el menu actual con el aviso
            refrescarPantalla();
            if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
            return;
          }
          aplicarMenu(destino || item.key);
        });
      }
    });

    const tabs = obtenerPestanasSoftkey();
    tabs.forEach((tab, idx) => {
      tab.addEventListener('click', () => ejecutarSoftkey(idx));
    });

    const fButtons = obtenerBotonesFisicosF();
    fButtons.forEach((btn, idx) => {
      btn.addEventListener('click', () => ejecutarSoftkey(idx));
    });

    const btnPreset = document.getElementById('btn-preset');
    if (btnPreset && global.FSH4Estado) {
      btnPreset.addEventListener('click', () => {
        if (!estaEncendido()) return;
        // Manual 3.3: el preset devuelve todos los ajustes a su estado por defecto, y ese
        // estado por defecto es el del modo de funcionamiento activo (no se sale del modo)
        const modoActual = global.FSH4Estado.obtener().modo || 'SPECTRUM';
        global.FSH4Estado.restablecer();
        if (modos()) modos().reiniciar();
        limpiarBuffer();
        campoAbierto = false;
        parametroSeleccionado = 'anchoCanalMhz';
        if (modoActual !== 'SPECTRUM' && modos()) {
          modos().activar(modoActual);
        } else {
          aplicarMenu('CH_POWER');
        }
      });
    }
  }

  // Menu principal del modo activo (Spectrum: SPECTRUM o CH_POWER segun la medida)
  function menuRaiz(estado) {
    const M = modos();
    if (M && M.esModoPropio(estado)) return M.menuRaiz(estado);
    return estado.modoOperacion === 'Channel Power' ? 'CH_POWER' : 'SPECTRUM';
  }

  global.FSH4Menus = {
    extender: extender,
    api: api,
    menuRaiz: menuRaiz,
    iniciar: iniciarMenus,
    aplicarMenu: aplicarMenu,
    refrescar: refrescarPantalla,
    ajustarPaso: ajustarParametroPorPaso,
    moverVertical: moverVertical,
    moverDireccion: moverDireccion,
    alternarEncendido: alternarEncendido,
    capturarPantalla: capturarPantalla,
    escribir: escribirCaracter,
    borrar: borrarCaracter,
    cancelar: cancelarEntrada,
    confirmar: confirmarEntrada,
    seleccionarOpcionDesplegable: function (idx) {
      if (!global.FSH4Estado || !estaEncendido()) return;
      const estado = global.FSH4Estado.obtener();
      if (!estado.subdesplegable || !Array.isArray(estado.subdesplegable.opciones)) return;
      const opcion = estado.subdesplegable.opciones[idx];
      if (!opcion) return;
      aplicarOpcionSubdesplegable(estado.subdesplegable, opcion);
      refrescarPantalla();
      if (global.FSH4Grafica) global.FSH4Grafica.renderizar();
    }
  };
})(window);
