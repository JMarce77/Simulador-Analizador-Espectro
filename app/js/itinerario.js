/* Itinerario de aprendizaje (window.FSH4Itinerario).
 *
 * Ordena los escenarios del catálogo en niveles, de menos a más: del manejo básico del
 * analizador a los retos sin guía. El progreso se guarda en el navegador (clave propia,
 * aparte de la sesión del simulador) y no se borra con PRESET ni al restaurar escenarios.
 *
 * Un escenario cuenta como superado cuando la guía de la práctica pasa de tener pasos
 * pendientes a estar completa con las teclas del analizador. No cuenta si se ha completado
 * con «Hazlo por mí» / «Configurar analizador»: para que cuente hay que deshacer la
 * configuración (por ejemplo, PRESET) y hacerla uno mismo.
 *
 * Los niveles no se bloquean: el itinerario recomienda el primero sin superar, pero se puede
 * practicar cualquier escenario en cualquier orden.
 */
(function (global) {
  'use strict';

  const NIVELES = [
    {
      id: 'basico', titulo: 'Manejo básico',
      objetivo: 'Encender el equipo, centrar una señal con FREQ y SPAN, ajustar el nivel de referencia con AMPT y leerla con el marcador.',
      escenarios: ['wcdma-2100', 'laboratorio-libre']
    },
    {
      id: 'espectro', titulo: 'Leer el espectro',
      objetivo: 'Recorrer una banda con varias señales, distinguir portadoras de ruido y elegir RBW y nivel de referencia para verlas bien.',
      escenarios: ['emplazamiento-multibanda', 'ruido-fuente-conmutada']
    },
    {
      id: 'medidas', titulo: 'Medidas del modo Spectrum',
      objetivo: 'Usar las medidas del analizador: Zero Span con ráfagas TDMA, demodulación AM y FM, y búsqueda de espurias.',
      escenarios: ['gsm-tdma', 'am-profundidad', 'fm-pmr446', 'bts-espurias']
    },
    {
      id: 'cables', titulo: 'Cables y analizador de redes',
      objetivo: 'Calibrar con el kit, medir pérdidas de retorno e inserción (S11 y S21) y localizar fallos con Distance-to-Fault.',
      escenarios: ['latiguillo-bueno', 'latiguillo-rg58', 'latiguillo-aplastado', 'cable-agua']
    },
    {
      id: 'smith', titulo: 'Carta de Smith',
      objetivo: 'Leer impedancias en la carta de Smith: patrones de calibración, cargas inductivas y capacitivas, antenas, filtros y sistemas de 75 Ω.',
      escenarios: ['smith-patrones', 'smith-rl-serie', 'smith-rc-serie', 'smith-rc-paralelo', 'smith-antena', 'smith-cable-75', 'smith-tdt-75', 'smith-filtro']
    },
    {
      id: 'diagnostico', titulo: 'Diagnóstico real',
      objetivo: 'Encontrar la causa de un problema del emplazamiento: interferencias externas, intermodulación pasiva y averías en cable y antena.',
      escenarios: ['tdt-amplificador', 'repetidor-ilegal-900', 'inhibidor', 'tdt-canal48-lte700', 'srd-868', 'fwa-3500', 'pim-900', 'cable-danado']
    },
    {
      id: 'retos', titulo: 'Retos',
      objetivo: 'Problemas de adaptación y calibración para resolver con lo aprendido.',
      escenarios: ['smith-red-l', 'smith-adaptador']
    }
  ];

  const CLAVE = 'fsh4-itinerario';
  const INTERVALO_MS = 500;

  // Almacén: el del navegador; en las pruebas automáticas, uno en memoria
  function almacenMemoria() {
    const datos = {};
    return { getItem: (k) => (k in datos ? datos[k] : null), setItem: (k, v) => { datos[k] = String(v); }, removeItem: (k) => { delete datos[k]; } };
  }
  let almacen = null;
  if (global.FSH4_PRUEBAS) almacen = almacenMemoria();
  else { try { almacen = global.localStorage; } catch (err) { almacen = null; } }

  // superados: { idEscenario: fecha ISO de la primera vez }
  let superados = {};
  function cargar() {
    superados = {};
    try {
      const d = JSON.parse((almacen && almacen.getItem(CLAVE)) || '{}');
      if (d && d.superados && typeof d.superados === 'object') {
        Object.keys(d.superados).forEach((k) => { if (typeof d.superados[k] === 'string') superados[k] = d.superados[k]; });
      }
    } catch (err) { superados = {}; }
  }
  function guardar() {
    try { if (almacen) almacen.setItem(CLAVE, JSON.stringify({ version: 1, superados })); } catch (err) { /* sin espacio: el progreso dura la sesión */ }
  }

  // ---------- Consultas ----------
  function nivelDe(idEscenario) {
    const i = NIVELES.findIndex((n) => n.escenarios.indexOf(idEscenario) >= 0);
    return i < 0 ? null : i;
  }
  function superado(idEscenario) { return Object.prototype.hasOwnProperty.call(superados, idEscenario); }

  function niveles() {
    return NIVELES.map((n, i) => {
      const hechos = n.escenarios.filter(superado).length;
      return { indice: i, id: n.id, titulo: n.titulo, objetivo: n.objetivo, escenarios: n.escenarios.slice(), hechos, total: n.escenarios.length, superado: hechos === n.escenarios.length };
    });
  }

  // Primer nivel sin superar (el último si están todos)
  function nivelRecomendado() {
    const i = niveles().findIndex((n) => !n.superado);
    return i < 0 ? NIVELES.length - 1 : i;
  }

  function resumen() {
    const total = NIVELES.reduce((s, n) => s + n.escenarios.length, 0);
    const hechos = NIVELES.reduce((s, n) => s + n.escenarios.filter(superado).length, 0);
    return { hechos, total, nivelesSuperados: niveles().filter((n) => n.superado).length, niveles: NIVELES.length };
  }

  // ---------- Seguimiento del escenario activo ----------
  // vistoIncompleto: la guía ha tenido pasos pendientes desde que se eligió el escenario
  // ayudado: se ha usado «Hazlo por mí» y no se ha deshecho la configuración desde entonces
  const seguimiento = { id: null, vistoIncompleto: false, ayudado: false, recienSuperado: false };

  function comprobar() {
    const gen = global.FSH4Generador;
    if (!gen) return;
    let id; let pasos;
    try { id = gen.infoEscenario().id; pasos = gen.guia(); } catch (err) { return; }
    if (id !== seguimiento.id) Object.assign(seguimiento, { id, vistoIncompleto: false, ayudado: false, recienSuperado: false });
    if (nivelDe(id) === null || !pasos || !pasos.length) return;
    const completo = pasos.every((p) => p.hecho);
    if (!completo) {
      seguimiento.vistoIncompleto = true;
      seguimiento.ayudado = false;   // se ha deshecho lo que configuró el simulador
      seguimiento.recienSuperado = false;
      return;
    }
    if (seguimiento.vistoIncompleto && !seguimiento.ayudado && !superado(id)) {
      superados[id] = new Date().toISOString();
      seguimiento.recienSuperado = true;
      guardar();
    }
  }

  function alAplicarSugerencia() {
    seguimiento.ayudado = true;
    seguimiento.vistoIncompleto = false;
  }

  // Estado del escenario activo para la práctica
  function estadoActual() {
    comprobar();
    return {
      id: seguimiento.id,
      nivel: nivelDe(seguimiento.id),
      superado: superado(seguimiento.id),
      recienSuperado: seguimiento.recienSuperado,
      ayudado: seguimiento.ayudado
    };
  }

  function reiniciar() {
    superados = {};
    seguimiento.recienSuperado = false;
    guardar();
  }

  // Cambia con cualquier avance (para que la ayuda sepa cuándo volver a pintar)
  function firma() {
    return `${Object.keys(superados).sort().join(',')}|${seguimiento.ayudado ? 1 : 0}|${seguimiento.recienSuperado ? 1 : 0}`;
  }

  cargar();
  if (global.addEventListener) global.addEventListener('fsh4-sugerencia-aplicada', alAplicarSugerencia);
  if (global.setInterval) global.setInterval(() => { try { comprobar(); } catch (err) { /* nunca rompe el simulador */ } }, INTERVALO_MS);

  global.FSH4Itinerario = {
    NIVELES,
    niveles,
    nivelDe,
    nivelRecomendado,
    superado,
    resumen,
    estadoActual,
    comprobar,
    reiniciar,
    firma,
    // Pruebas: otro almacén (vuelve a leer el progreso de él)
    usarAlmacen: (a) => { almacen = a || almacenMemoria(); cargar(); }
  };
})(window);
