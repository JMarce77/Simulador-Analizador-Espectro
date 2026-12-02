(function (global) {
  'use strict';

  // ===================================================================================
  // Generador de escenarios RF
  //
  // Catalogo de situaciones reales en emplazamientos de telefonia movil en España:
  //   - Referencia: señales de la propia estacion base, sin problemas.
  //   - Interferencias externas: amplificadores de TDT, repetidores ilegales, inhibidores,
  //     TDT en el canal 48 junto a LTE 700, alarmas SRD de 868 MHz, radioenlaces en 3.5 GHz.
  //   - Problemas del emplazamiento: PIM, agua en conectores, cable dañado, ruido de fuentes
  //     conmutadas.
  //
  // Bandas en España (DL / UL):
  //   B28 700: 758-788 / 703-733 MHz       B20 800: 791-821 / 832-862 MHz
  //   B8  900: 925-960 / 880-915 MHz       B3 1800: 1805-1880 / 1710-1785 MHz
  //   B1 2100: 2110-2170 / 1920-1980 MHz   B7 2600: 2620-2690 / 2500-2570 MHz
  //   n78 3.5 GHz: 3400-3800 MHz (TDD)
  //
  // Cada escenario se registra en FSH4Senal; el panel permite elegirlo, encender y apagar
  // cada señal, cambiar su potencia y frecuencia, añadir señales propias y editar el cable.
  // ===================================================================================

  const S = () => global.FSH4Senal;
  const MHZ = 1e6;

  // ---------- Fabricas de señales ----------
  function lte(nombre, fcMhz, bwMhz, p, extra) {
    return Object.assign({
      nombre, tipo: 'banda', estandar: 'LTE FDD', origen: 'BTS', fcHz: fcMhz * MHZ, anchoHz: bwMhz * 0.9 * MHZ,
      nRb: Math.round(bwMhz * 5), potenciaDbm: p, aclrDbc: -45, evmPct: 2.4, cellId: 1
    }, extra || {});
  }
  function wcdma(nombre, fcMhz, p, codigo, extra) {
    return Object.assign({
      nombre, tipo: 'banda', estandar: '3GPP WCDMA', origen: 'BTS', fcHz: fcMhz * MHZ, anchoHz: 3.84 * MHZ,
      potenciaDbm: p, aclrDbc: -45, evmPct: 3.0, codigo: codigo
    }, extra || {});
  }
  function gsm(nombre, fcMhz, p, bsic, extra) {
    return Object.assign({
      nombre, tipo: 'banda', estandar: 'GSM', origen: 'BTS', fcHz: fcMhz * MHZ, anchoHz: 0.2 * MHZ,
      potenciaDbm: p, aclrDbc: -32, evmPct: 1.8, bsic: bsic
    }, extra || {});
  }
  function nbiot(nombre, fcMhz, p, extra) {
    return Object.assign({
      nombre, tipo: 'banda', estandar: 'NB-IoT', origen: 'BTS', fcHz: fcMhz * MHZ, anchoHz: 0.18 * MHZ,
      potenciaDbm: p, aclrDbc: -40, evmPct: 4, cellId: 7
    }, extra || {});
  }
  function dvbt(nombre, fcMhz, p, extra) {
    return Object.assign({
      nombre, tipo: 'banda', estandar: 'DVB-T', origen: 'Interferencia', fcHz: fcMhz * MHZ, anchoHz: 7.61 * MHZ,
      potenciaDbm: p, aclrDbc: -38
    }, extra || {});
  }
  function cw(nombre, fcMhz, p, extra) {
    return Object.assign({ nombre, tipo: 'cw', origen: 'Interferencia', fcHz: fcMhz * MHZ, anchoHz: 0, potenciaDbm: p }, extra || {});
  }
  function ruido(nombre, fcMhz, bwMhz, p, extra) {
    return Object.assign({ nombre, tipo: 'ruido', origen: 'Interferencia', fcHz: fcMhz * MHZ, anchoHz: bwMhz * MHZ, potenciaDbm: p }, extra || {});
  }

  // Cable y DUT por defecto
  function cableBueno(modelo, longitudM) {
    return {
      modelo: modelo || 'LCF12-50J',
      longitudM: longitudM || 35,
      reflexiones: [
        { nombre: 'Conector equipo', distM: 0.3, rlDb: 32 },
        { nombre: 'Latiguillo / conector', distM: 3.2, rlDb: 30 },
        { nombre: 'Antena', distM: longitudM || 35, rlDb: 19 }
      ]
    };
  }
  function dutFiltro() {
    return { nombre: 'Filtro TX 2.1 GHz', fcHz: 2.14e9, anchoHz: 60e6, orden: 5, perdidaDb: 0.8, rlBandaDb: 20 };
  }

  // Portadoras de una estacion multibanda tipica (niveles en el puerto de medida del acoplador)
  function portadorasEmplazamiento() {
    return [
      lte('LTE 800 (B20) DL', 806, 10, -18, { cellId: 101 }),
      nbiot('NB-IoT 800 (banda de guarda)', 810.8, -40, { cellId: 101 }),
      gsm('GSM 900 BCCH', 947.4, -22, 23),
      gsm('GSM 900 TCH', 949.0, -25, 23, { fluctuacionDb: 2 }),
      lte('LTE 1800 (B3) DL', 1815, 20, -15, { cellId: 202 }),
      wcdma('UMTS 2100 portadora 1', 2112.6, -12, 123),
      wcdma('UMTS 2100 portadora 2', 2117.6, -14, 124),
      lte('LTE 2600 (B7) DL', 2655, 20, -16, { cellId: 303 })
    ];
  }

  // ---------- Catalogo ----------
  // sugerencia: como configurar el analizador para verlo (modo, frecuencia, span, RBW, nivel, preamp)
  const CATALOGO = [
    {
      id: 'wcdma-2100', categoria: 'Referencia', nombre: 'Señal de prueba WCDMA 2.1 GHz',
      descripcion: 'Una portadora WCDMA de -3.7 dBm a 2.1 GHz, cable de 35 m en buen estado y filtro de transmisión para el analizador de redes.',
      comoVerlo: 'Spectrum > Channel Power con el estándar 3GPP WCDMA.',
      sugerencia: { modo: 'SPECTRUM', freqGhz: 2.1, spanMhz: 10, rbw: '30 kHz', refDbm: -10 },
      crear: () => ({
        emisores: [wcdma('Portadora WCDMA', 2100, -3.7, 0, { evmPct: 3.2, origen: 'BTS' })],
        cable: cableBueno('LCF12-50J', 35),
        dut: dutFiltro()
      })
    },
    {
      id: 'emplazamiento-multibanda', categoria: 'Referencia', nombre: 'Emplazamiento multibanda sin incidencias',
      descripcion: 'Estación con LTE 800, NB-IoT, GSM 900, LTE 1800, dos portadoras UMTS 2100 y LTE 2600. Sirve de referencia para comparar con los escenarios con problemas.',
      comoVerlo: 'Spectrum con span completo; DigMod con cada estándar (LTE 806 MHz, UMTS 2112.6 MHz, GSM 947.4 MHz, NB-IoT 810.8 MHz).',
      sugerencia: { modo: 'SPECTRUM', freqGhz: 1.75, spanMhz: 2000, rbw: '1 MHz', refDbm: 0 },
      crear: () => ({ emisores: portadorasEmplazamiento(), cable: cableBueno('LCF12-50J', 35), dut: dutFiltro() })
    },
    {
      id: 'tdt-amplificador', categoria: 'Interferencia externa', nombre: 'Amplificador de TDT sin filtro LTE (UL 800)',
      descripcion: 'Un amplificador de antena colectiva de TDT en un edificio cercano, sin filtro LTE, se satura y radia ruido de banda ancha entre 810 y 870 MHz. Eleva el ruido en el enlace ascendente de la banda 20 (832-862 MHz) y degrada la cobertura de los móviles.',
      comoVerlo: 'Interference Analyzer centrado en 840 MHz: el suelo de ruido de 832-862 MHz está unos 20 dB por encima de lo normal. Apaga la señal "Ruido amplificador TDT" para comparar.',
      sugerencia: { modo: 'IA', freqGhz: 0.84, spanMhz: 80, rbw: '100 kHz', refDbm: -40, preamp: true },
      crear: () => ({
        emisores: [
          lte('LTE 800 (B20) DL', 806, 10, -20, { cellId: 101 }),
          lte('Móviles LTE 800 (UL)', 847, 10, -92, { estandar: 'LTE UL', origen: 'Usuarios', fluctuacionDb: 3 }),
          ruido('Ruido amplificador TDT', 840, 60, -64, { fluctuacionDb: 1.5 }),
          dvbt('TDT canal 47 (re-radiado)', 682, -45)
        ],
        cable: cableBueno('LCF12-50J', 35),
        dut: dutFiltro()
      })
    },
    {
      id: 'repetidor-ilegal-900', categoria: 'Interferencia externa', nombre: 'Repetidor ilegal oscilando (UL 900)',
      descripcion: 'Un repetidor bidireccional comprado por internet e instalado sin control oscila: emite una portadora inestable que se mueve en el UL de GSM 900 (880-915 MHz), además de ruido amplificado en toda la banda.',
      comoVerlo: 'Interference Analyzer centrado en 897.5 MHz: en el espectrograma se ve la oscilación desplazándose. Con Max Hold en Spectrum se ve el ancho que barre.',
      sugerencia: { modo: 'IA', freqGhz: 0.8975, spanMhz: 50, rbw: '30 kHz', refDbm: -30, preamp: true },
      crear: () => ({
        emisores: [
          gsm('GSM 900 BCCH', 947.4, -22, 23),
          cw('Oscilación del repetidor', 897.3, -38, { deriva: { amplitudHz: 400e3, periodoS: 4 }, fluctuacionDb: 3 }),
          ruido('Ruido amplificado del repetidor', 897.5, 35, -72, { fluctuacionDb: 1 }),
          gsm('Móvil GSM (UL)', 902.4, -85, 23, { origen: 'Usuarios', intermitente: { periodoS: 2.3, ciclo: 0.5 } })
        ],
        cable: cableBueno('LCF12-50J', 35),
        dut: dutFiltro()
      })
    },
    {
      id: 'inhibidor', categoria: 'Interferencia externa', nombre: 'Inhibidor de frecuencias (jammer) intermitente',
      descripcion: 'Un inhibidor portátil (p. ej. en un vehículo que pasa o en un centro penitenciario cercano) emite ruido en los enlaces descendentes de 900, 1800 y 2100 MHz de forma intermitente. Los terminales pierden la sincronización.',
      comoVerlo: 'Interference Analyzer en 2.14 GHz con espectrograma: aparecen bloques de ruido periódicos. En DigMod WCDMA a 2112.6 MHz se pasa de Sync OK a Sync Not Found cuando el inhibidor emite.',
      sugerencia: { modo: 'IA', freqGhz: 2.14, spanMhz: 80, rbw: '300 kHz', refDbm: 0 },
      crear: () => {
        const ciclo = { periodoS: 12, ciclo: 0.4 };
        return {
          emisores: [
            wcdma('UMTS 2100 portadora 1', 2112.6, -12, 123),
            wcdma('UMTS 2100 portadora 2', 2117.6, -14, 124),
            gsm('GSM 900 BCCH', 947.4, -22, 23),
            lte('LTE 1800 (B3) DL', 1815, 20, -15, { cellId: 202 }),
            ruido('Inhibidor 900 MHz', 942.5, 35, 0, { intermitente: ciclo }),
            ruido('Inhibidor 1800 MHz', 1842.5, 75, 1, { intermitente: ciclo }),
            ruido('Inhibidor 2100 MHz', 2140, 60, 2, { intermitente: ciclo })
          ],
          cable: cableBueno('LCF12-50J', 35),
          dut: dutFiltro()
        };
      }
    },
    {
      id: 'tdt-canal48-lte700', categoria: 'Interferencia externa', nombre: 'TDT canal 48 junto a LTE 700 (UL B28)',
      descripcion: 'Tras el segundo dividendo digital la TDT termina en el canal 48 (686-694 MHz). Un centro emisor cercano y potente fuga emisiones fuera de banda que caen en el UL de la banda 28 (703-733 MHz).',
      comoVerlo: 'Spectrum centrado en 705 MHz con RBW 30 kHz: el hombro del múltiplex de TDT entra en el inicio del UL de 703 MHz.',
      sugerencia: { modo: 'SPECTRUM', freqGhz: 0.705, spanMhz: 50, rbw: '30 kHz', refDbm: 0 },
      crear: () => ({
        emisores: [
          dvbt('TDT canal 48', 690, -6, { aclrDbc: -36 }),
          dvbt('TDT canal 45', 666, -12),
          lte('Móviles LTE 700 (UL)', 718, 10, -90, { estandar: 'LTE UL', origen: 'Usuarios', fluctuacionDb: 3 }),
          lte('LTE 700 (B28) DL', 773, 10, -20, { cellId: 404 })
        ],
        cable: cableBueno('LCF12-50J', 35),
        dut: dutFiltro()
      })
    },
    {
      id: 'srd-868', categoria: 'Interferencia externa', nombre: 'Alarmas y telemetría SRD 868 MHz (UL 800)',
      descripcion: 'Equipos de corto alcance (alarmas, contadores, telemetría LoRa) en 863-870 MHz, junto al borde superior del UL de la banda 20. Un transmisor cercano emite ráfagas cortas con espurias que entran en 852-862 MHz.',
      comoVerlo: 'Interference Analyzer en 860 MHz: ráfagas periódicas en 868.3 MHz y su ruido de conmutación hacia el UL.',
      sugerencia: { modo: 'IA', freqGhz: 0.86, spanMhz: 30, rbw: '30 kHz', refDbm: -20, preamp: true },
      crear: () => {
        const rafaga = { periodoS: 3, ciclo: 0.18 };
        return {
          emisores: [
            lte('Móviles LTE 800 (UL)', 847, 10, -92, { estandar: 'LTE UL', origen: 'Usuarios', fluctuacionDb: 3 }),
            ruido('Ráfaga SRD 868.3 MHz', 868.3, 0.15, -28, { intermitente: rafaga }),
            ruido('Espurias de conmutación SRD', 864, 9, -78, { intermitente: rafaga }),
            ruido('Telemetría LoRa 868.1 MHz', 868.1, 0.125, -60, { intermitente: { periodoS: 7, ciclo: 0.1, desfaseS: 2 } })
          ],
          cable: cableBueno('LCF12-50J', 35),
          dut: dutFiltro()
        };
      }
    },
    {
      id: 'fwa-3500', categoria: 'Interferencia externa', nombre: 'Radioenlace antiguo en 3.5 GHz (5G n78)',
      descripcion: 'Un radioenlace de acceso fijo inalámbrico (FWA/WiMAX) antiguo, que debería haberse apagado tras la reordenación de la banda de 3.5 GHz, sigue emitiendo dentro de la portadora 5G NR del operador.',
      comoVerlo: 'Spectrum en 3.5 GHz con span 150 MHz: una portadora estrecha y estable sobresale dentro de la portadora NR de 100 MHz.',
      sugerencia: { modo: 'SPECTRUM', freqGhz: 3.5, spanMhz: 150, rbw: '300 kHz', refDbm: -10 },
      crear: () => ({
        emisores: [
          { nombre: '5G NR n78 (TDD)', tipo: 'banda', estandar: 'NR', origen: 'BTS', fcHz: 3.5e9, anchoHz: 98e6, potenciaDbm: -14, aclrDbc: -45, fluctuacionDb: 1 },
          ruido('Radioenlace FWA 3.47 GHz', 3470, 3.5, -38, { origen: 'Interferencia' })
        ],
        cable: cableBueno('LCF12-50J', 35),
        dut: dutFiltro()
      })
    },
    {
      id: 'pim-900', categoria: 'Problema del emplazamiento', nombre: 'Intermodulación pasiva (PIM) en 900 MHz',
      descripcion: 'Un conector flojo u oxidado, o un objeto metálico cerca de la antena, mezcla dos portadoras GSM 900 de transmisión (935.4 y 959.6 MHz). El producto de 3.er orden 2f1-f2 cae en 911.2 MHz y el de 5.º orden en 887.0 MHz, dentro del UL. Si apagas una de las dos portadoras, la PIM desaparece; si subes su potencia, la IM3 sube 3 dB por cada dB.',
      comoVerlo: 'Spectrum centrado en 897.5 MHz, RBW 30 kHz y preamplificador: se ven los productos de PIM en 911.2 MHz y, más débil, en 887.0 MHz (mejor con la traza en Average).',
      sugerencia: { modo: 'SPECTRUM', freqGhz: 0.8975, spanMhz: 40, rbw: '30 kHz', refDbm: -50, preamp: true },
      crear: () => ({
        emisores: [
          gsm('GSM 900 portadora f1', 935.4, -15, 23),
          gsm('GSM 900 portadora f2', 959.6, -15, 41),
          { nombre: 'PIM IM3 (2·f1 - f2)', tipo: 'banda', origen: 'Emplazamiento', fcHz: 911.2e6, anchoHz: 0.6e6, potenciaDbm: -88, fluctuacionDb: 2,
            pim: { a: 'GSM 900 portadora f1', b: 'GSM 900 portadora f2', m: 2, n: 1, baseDbm: -88, refA: -15, refB: -15 } },
          { nombre: 'PIM IM5 (3·f1 - 2·f2)', tipo: 'banda', origen: 'Emplazamiento', fcHz: 887.0e6, anchoHz: 1.0e6, potenciaDbm: -94, fluctuacionDb: 2,
            pim: { a: 'GSM 900 portadora f1', b: 'GSM 900 portadora f2', m: 3, n: 2, baseDbm: -94, refA: -15, refB: -15 } }
        ],
        cable: cableBueno('LCF12-50J', 35),
        dut: dutFiltro()
      })
    },
    {
      id: 'cable-agua', categoria: 'Problema del emplazamiento', nombre: 'Agua en un conector del cable',
      descripcion: 'Entrada de agua en un conector intermedio del cable de 7/8" de 45 m (mala impermeabilización con cinta y masilla). Aparece una reflexión fuerte a 22 m y la antena también está algo desadaptada.',
      comoVerlo: 'Distance to Fault: picos a 22 m (RL 11 dB) y 45 m. Con el modelo de cable equivocado las distancias salen mal.',
      sugerencia: { modo: 'DTF', freqGhz: 2.14, spanMhz: 400, dtf: { cable: 'LCF78-50JA', longitudM: 50, calibrado: true } },
      crear: () => ({
        emisores: portadorasEmplazamiento(),
        cable: {
          modelo: 'LCF78-50JA',
          longitudM: 45,
          reflexiones: [
            { nombre: 'Conector equipo', distM: 0.4, rlDb: 30 },
            { nombre: 'Latiguillo / conector', distM: 2.5, rlDb: 28 },
            { nombre: 'Conector con agua', distM: 22, rlDb: 11 },
            { nombre: 'Antena', distM: 45, rlDb: 17 }
          ]
        },
        dut: dutFiltro()
      })
    },
    {
      id: 'cable-danado', categoria: 'Problema del emplazamiento', nombre: 'Latiguillo dañado, cable aplastado y antena averiada',
      descripcion: 'Un latiguillo doblado por debajo de su radio mínimo de curvatura, el cable principal aplastado por una abrazadera a 18 m y una antena con el dipolo dañado (VSWR 2.3).',
      comoVerlo: 'Distance to Fault con formato VSWR: tres picos a 1.6 m, 18 m y 30 m; el de la antena supera VSWR 2.',
      sugerencia: { modo: 'DTF', freqGhz: 2.14, spanMhz: 400, dtf: { cable: 'LCF12-50J', longitudM: 35, calibrado: true } },
      crear: () => ({
        emisores: portadorasEmplazamiento(),
        cable: {
          modelo: 'LCF12-50J',
          longitudM: 30,
          reflexiones: [
            { nombre: 'Conector equipo', distM: 0.3, rlDb: 32 },
            { nombre: 'Latiguillo doblado', distM: 1.6, rlDb: 15 },
            { nombre: 'Cable aplastado', distM: 18, rlDb: 21 },
            { nombre: 'Antena', distM: 30, rlDb: 8 }
          ]
        },
        dut: dutFiltro()
      })
    },
    {
      id: 'ruido-fuente-conmutada', categoria: 'Problema del emplazamiento', nombre: 'Ruido de fuentes conmutadas / iluminación LED',
      descripcion: 'Un rectificador averiado o los drivers de la iluminación LED de la caseta generan un peine de espurias cada 2.4 MHz y ruido de banda ancha que entra por el cableado en el UL de 700 y 800 MHz.',
      comoVerlo: 'Spectrum de 690 a 870 MHz con preamplificador y RBW 100 kHz: peine de rayas que decrece con la frecuencia sobre un suelo elevado.',
      sugerencia: { modo: 'SPECTRUM', freqGhz: 0.78, spanMhz: 180, rbw: '100 kHz', refDbm: -40, preamp: true },
      crear: () => {
        const emisores = [
          lte('LTE 700 (B28) DL', 773, 10, -20, { cellId: 404 }),
          lte('LTE 800 (B20) DL', 806, 10, -20, { cellId: 101 }),
          ruido('Ruido de banda ancha (fuente conmutada)', 760, 140, -80, { origen: 'Emplazamiento', fluctuacionDb: 2 })
        ];
        for (let k = 0; k < 70; k++) {
          const f = 696 + k * 2.4;
          emisores.push(cw(`Espuria ${f.toFixed(1)} MHz`, f, -96 - k * 0.22, { origen: 'Emplazamiento', grupo: 'Peine de espurias' }));
        }
        return { emisores, cable: cableBueno('LCF12-50J', 35), dut: dutFiltro() };
      }
    }
  ];

  function entradaCatalogo(id) {
    return CATALOGO.find((c) => c.id === id) || null;
  }

  function construir(entrada) {
    const def = entrada.crear();
    return Object.assign({ nombre: entrada.nombre, categoria: entrada.categoria }, def);
  }

  function registrarCatalogo() {
    CATALOGO.forEach((c) => S().registrarEscenario(c.id, construir(c)));
  }

  function restaurar(id) {
    const c = entradaCatalogo(id);
    if (!c) return;
    S().registrarEscenario(id, construir(c));
  }

  function seleccionar(id) {
    if (!S().seleccionarEscenario(id)) return false;
    refrescarAnalizador();
    return true;
  }

  function refrescarAnalizador() {
    if (global.FSH4Grafica) {
      global.FSH4Grafica.reiniciarTrazas();
      global.FSH4Grafica.renderizar();
    }
    if (global.FSH4Menus) global.FSH4Menus.refrescar();
  }

  function cambio() {
    S().notificarCambio();
    refrescarAnalizador();
  }

  // Configura el analizador como indica la sugerencia del escenario
  function aplicarSugerencia(sug) {
    const E = global.FSH4Estado;
    const Mo = global.FSH4Modos;
    const Me = global.FSH4Menus;
    if (!E || !Mo || !Me || !sug) return 'Analizador no disponible';
    if (E.obtener().encendido === false) return 'Enciende el analizador (tecla POWER)';
    const modo = sug.modo || 'SPECTRUM';
    if (modo === 'DIGMOD') Mo.activar('DIGMOD', { estandar: sug.estandar || '3GPP WCDMA BTS', resultado: 'Result Summary' });
    else if (modo === 'DTF') Mo.activar('DTF', Object.assign({ submodo: 'DTF', formato: 'Magnitude' }, sug.dtf || {}));
    else Mo.activar(modo);
    const cambios = { frecuenciaCentroGhz: sug.freqGhz, spanMhz: sug.spanMhz, vistaFrecuencia: 'center', freqOffsetMhz: 0, estadoBarridoTexto: '' };
    if (sug.rbw) Object.assign(cambios, { rbw: sug.rbw, rbwAuto: false });
    if (typeof sug.refDbm === 'number') Object.assign(cambios, { referenciaDbm: sug.refDbm, refPosicion: 10, rangoVerticalDb: modo === 'DTF' ? 50 : 100 });
    cambios.preamp = !!sug.preamp;
    if (modo === 'SPECTRUM') Object.assign(cambios, { modoOperacion: 'Spectrum', estandarActivo: '', modoTraza: 'Clear/Write', mostrarLimitesCanal: false });
    if (modo === 'IA') Object.assign(cambios, { traceMath: 'Off' });
    E.actualizar(cambios);
    if (modo === 'SPECTRUM') Me.aplicarMenu('SPECTRUM');
    else Me.aplicarMenu(Me.menuRaiz(E.obtener()));
    refrescarAnalizador();
    return 'Analizador configurado';
  }

  // ===================================================================================
  // Panel
  // ===================================================================================
  const TIPOS_NUEVA = {
    'cw': { etiqueta: 'Portadora CW (tono)', bw: false },
    'lte10': { etiqueta: 'Portadora LTE 10 MHz', bw: false },
    'lte20': { etiqueta: 'Portadora LTE 20 MHz', bw: false },
    'wcdma': { etiqueta: 'Portadora UMTS (WCDMA)', bw: false },
    'gsm': { etiqueta: 'Portadora GSM', bw: false },
    'nbiot': { etiqueta: 'Portadora NB-IoT', bw: false },
    'dvbt': { etiqueta: 'Múltiplex TDT (DVB-T)', bw: false },
    'ruido': { etiqueta: 'Ruido de banda ancha', bw: true }
  };

  let panel = null;
  let contador = 1;

  function el(tag, attrs, hijos) {
    const e = document.createElement(tag);
    Object.keys(attrs || {}).forEach((k) => {
      if (k === 'class') e.className = attrs[k];
      else if (k === 'text') e.textContent = attrs[k];
      else if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (hijos || []).forEach((h) => { if (h) e.appendChild(typeof h === 'string' ? document.createTextNode(h) : h); });
    return e;
  }

  const fmtMhz = global.FSH4Util.frecuenciaEnMhz;

  // El panel tiene la altura del analizador y se alinea con el: se recalcula al abrirlo
  // y al cambiar el tamaño de la ventana (la carcasa se escala para caber en ella).
  function ajustarAlAnalizador() {
    if (!panel) return;
    const carcasa = document.getElementById('rs-fsh4-chassis');
    if (!carcasa) return;
    const r = carcasa.getBoundingClientRect();
    if (r.height < 100) return;
    panel.style.top = `${Math.max(0, r.top)}px`;
    panel.style.height = `${Math.min(window.innerHeight, r.height)}px`;
  }

  function construirPanel() {
    if (panel || !global.document || !document.body) return;
    panel = el('aside', { class: 'gen-panel', id: 'gen-panel', 'aria-label': 'Generador de escenarios RF' });
    const pestana = el('button', {
      class: 'gen-tab', type: 'button', title: 'Generador de escenarios RF', text: 'GENERADOR RF',
      onclick: () => { ajustarAlAnalizador(); panel.classList.toggle('abierto'); }
    });
    const cuerpo = el('div', { class: 'gen-body' });
    panel.appendChild(pestana);
    panel.appendChild(cuerpo);
    document.body.appendChild(panel);
    pintar();
    ajustarAlAnalizador();
    // Despues del ajuste de escala de la carcasa (registrado antes en la pagina)
    global.addEventListener('resize', ajustarAlAnalizador);
    global.addEventListener('load', ajustarAlAnalizador);
  }

  // Pestaña visible del panel: 'escenario' | 'senales' | 'cable'
  let pestanaActiva = 'escenario';

  function pintar() {
    if (!panel) return;
    const cuerpo = panel.querySelector('.gen-body');
    cuerpo.innerHTML = '';
    const id = S().idEscenario();
    const entrada = entradaCatalogo(id);
    const esc = S().escenario();
    if (pestanaActiva === 'cable' && !esc.cable) pestanaActiva = 'escenario';

    // Cabecera y selector (siempre visibles)
    cuerpo.appendChild(el('div', { class: 'gen-titulo' }, [
      el('span', { text: 'Generador de escenarios RF' }),
      el('button', { class: 'gen-cerrar', type: 'button', title: 'Cerrar', text: '×', onclick: () => panel.classList.remove('abierto') })
    ]));
    const sel = el('select', { class: 'gen-select', title: 'Escenario', onchange: (ev) => { seleccionar(ev.target.value); pintar(); } });
    ['Referencia', 'Interferencia externa', 'Problema del emplazamiento'].forEach((cat) => {
      const grupo = el('optgroup', { label: cat === 'Referencia' ? 'Referencia' : cat === 'Interferencia externa' ? 'Interferencias externas' : 'Problemas del emplazamiento' });
      CATALOGO.filter((c) => c.categoria === cat).forEach((c) => {
        const o = el('option', { value: c.id, text: c.nombre });
        if (c.id === id) o.selected = true;
        grupo.appendChild(o);
      });
      sel.appendChild(grupo);
    });
    cuerpo.appendChild(sel);

    // Pestañas: el contenido se reparte para que quepa en la altura del analizador
    const pestanas = [
      ['escenario', 'Escenario'],
      ['senales', `Señales (${esc.emisores.length})`],
      esc.cable ? ['cable', 'Cable'] : null
    ].filter(Boolean);
    const barra = el('div', { class: 'gen-pestanas', role: 'tablist' });
    const paginas = {};
    pestanas.forEach(([clave, texto]) => {
      const b = el('button', {
        class: `gen-pestana${clave === pestanaActiva ? ' activa' : ''}`, type: 'button', role: 'tab', text: texto,
        onclick: () => { pestanaActiva = clave; pintar(); }
      });
      barra.appendChild(b);
      paginas[clave] = el('div', { class: `gen-pagina${clave === pestanaActiva ? ' activa' : ''}`, role: 'tabpanel', 'data-pagina': clave });
    });
    cuerpo.appendChild(barra);

    // Escenario: descripcion y configuracion del analizador
    const pe = paginas.escenario;
    if (entrada) {
      pe.appendChild(el('p', { class: 'gen-desc', text: entrada.descripcion }));
      pe.appendChild(el('p', { class: 'gen-como' }, [el('b', { text: 'Cómo verlo: ' }), entrada.comoVerlo]));
    }
    const estadoMsg = el('div', { class: 'gen-msg' });
    pe.appendChild(el('div', { class: 'gen-botones' }, [
      entrada ? el('button', { class: 'gen-btn principal', type: 'button', text: 'Configurar analizador', onclick: () => { estadoMsg.textContent = aplicarSugerencia(entrada.sugerencia); } }) : null,
      entrada ? el('button', { class: 'gen-btn', type: 'button', text: 'Restaurar escenario', onclick: () => { restaurar(id); refrescarAnalizador(); pintar(); } }) : null
    ]));
    pe.appendChild(estadoMsg);

    // Señales
    const lista = el('div', { class: 'gen-lista' });
    const grupos = {};
    esc.emisores.forEach((em, i) => {
      if (em.grupo) {
        if (!grupos[em.grupo]) { grupos[em.grupo] = []; lista.appendChild(filaGrupo(em.grupo, esc)); }
        grupos[em.grupo].push(i);
        return;
      }
      lista.appendChild(filaSenal(em, i, esc));
    });
    paginas.senales.appendChild(lista);
    paginas.senales.appendChild(formNueva(esc));

    // Cable y antena
    if (esc.cable) paginas.cable.appendChild(seccionCable(esc));

    pestanas.forEach(([clave]) => cuerpo.appendChild(paginas[clave]));
  }
  function etiquetaOrigen(em) {
    const o = em.origen || 'Interferencia';
    const cls = o === 'BTS' ? 'bts' : o === 'Usuarios' ? 'ue' : o === 'Emplazamiento' ? 'emp' : o === 'Generador' ? 'gen' : 'int';
    return el('span', { class: `gen-tag ${cls}`, text: o === 'Interferencia' ? 'Interf.' : o === 'Emplazamiento' ? 'Emplaz.' : o });
  }

  function comportamiento(em) {
    const t = [];
    if (em.intermitente) t.push(`intermitente ${em.intermitente.periodoS} s`);
    if (em.deriva) t.push(`deriva ±${Math.round(em.deriva.amplitudHz / 1e3)} kHz`);
    if (em.fluctuacionDb) t.push(`fluctúa ±${em.fluctuacionDb} dB`);
    if (em.pim) t.push('depende de f1 y f2');
    return t.join(' · ');
  }

  function filaSenal(em, i, esc) {
    const fila = el('div', { class: `gen-senal${em.apagado ? ' apagada' : ''}` });
    const chk = el('input', { type: 'checkbox', title: 'Encender / apagar' });
    chk.checked = !em.apagado;
    chk.addEventListener('change', () => { em.apagado = !chk.checked; fila.classList.toggle('apagada', em.apagado); cambio(); });
    const borrar = el('button', { class: 'gen-borrar', type: 'button', title: 'Quitar señal', text: '×', onclick: () => { esc.emisores.splice(i, 1); cambio(); pintar(); } });
    const tipo = em.tipo === 'cw' ? 'CW' : em.tipo === 'ruido' ? `Ruido ${fmtMhz(em.anchoHz)}` : `${em.estandar || 'Banda'} ${fmtMhz(em.anchoHz)}`;
    const extra = comportamiento(em);
    const meta = `${tipo}${extra ? ' · ' + extra : ''}`;
    fila.title = `${em.nombre}\n${meta}`;
    fila.appendChild(el('div', { class: 'gen-fila1' }, [
      chk,
      el('span', { class: 'gen-nombre', text: em.nombre }),
      el('span', { class: 'gen-meta', text: meta }),
      etiquetaOrigen(em),
      borrar
    ]));

    const derivado = !!em.pim;
    const freq = el('input', { type: 'number', step: '0.1', class: 'gen-num', title: 'Frecuencia central (MHz)' });
    freq.value = Number((em.fcHz / MHZ).toFixed(3));
    freq.disabled = derivado;
    freq.addEventListener('change', () => {
      const v = parseFloat(freq.value);
      if (Number.isFinite(v) && v > 0.1 && v < 3600) { em.fcHz = v * MHZ; cambio(); }
    });
    const pot = el('input', { type: 'number', step: '0.5', class: 'gen-num', title: 'Potencia en la entrada del analizador (dBm)' });
    pot.value = em.potenciaDbm;
    pot.disabled = derivado;
    const slider = el('input', { type: 'range', min: '-130', max: '10', step: '0.5', class: 'gen-slider', title: 'Potencia (dBm)' });
    slider.value = em.potenciaDbm;
    slider.disabled = derivado;
    const fijarPot = (v) => {
      if (!Number.isFinite(v)) return;
      em.potenciaDbm = Math.max(-150, Math.min(20, v));
      pot.value = em.potenciaDbm;
      slider.value = em.potenciaDbm;
      cambio();
    };
    pot.addEventListener('change', () => fijarPot(parseFloat(pot.value)));
    slider.addEventListener('input', () => fijarPot(parseFloat(slider.value)));
    fila.appendChild(el('div', { class: 'gen-fila2' }, [
      el('label', {}, [freq, el('span', { text: 'MHz' })]),
      el('label', {}, [pot, el('span', { text: 'dBm' })]),
      slider
    ]));
    return fila;
  }

  // Varias señales del mismo grupo (p. ej. un peine de espurias) se controlan juntas
  function filaGrupo(nombre, esc) {
    const fila = el('div', { class: 'gen-senal grupo' });
    const miembros = () => esc.emisores.filter((e) => e.grupo === nombre);
    const chk = el('input', { type: 'checkbox', title: 'Encender / apagar el grupo' });
    chk.checked = true;
    chk.addEventListener('change', () => { miembros().forEach((e) => { e.apagado = !chk.checked; }); fila.classList.toggle('apagada', !chk.checked); cambio(); });
    const ajuste = el('input', { type: 'range', min: '-30', max: '30', step: '1', value: '0', class: 'gen-slider', title: 'Variar el nivel de todo el grupo (dB)' });
    let previo = 0;
    ajuste.addEventListener('input', () => {
      const v = parseFloat(ajuste.value);
      miembros().forEach((e) => { e.potenciaDbm += v - previo; });
      previo = v;
      cambio();
    });
    fila.appendChild(el('div', { class: 'gen-fila1' }, [chk, el('span', { class: 'gen-nombre', text: nombre }), el('span', { class: 'gen-meta', text: '' }), el('span', { class: 'gen-tag emp', text: 'Emplaz.' })]));
    setTimeout(() => {
      const m = miembros();
      if (m.length) {
        chk.checked = !m[0].apagado;
        fila.classList.toggle('apagada', !!m[0].apagado);
        const meta = `${m.length} rayas CW de ${fmtMhz(m[0].fcHz)} a ${fmtMhz(m[m.length - 1].fcHz)}`;
        fila.querySelector('.gen-meta').textContent = meta;
        fila.title = `${nombre}\n${meta}`;
      }
    }, 0);
    fila.appendChild(el('div', { class: 'gen-fila2' }, [el('span', { class: 'gen-rel', text: 'Nivel relativo (dB)' }), ajuste]));
    return fila;
  }

  function formNueva(esc) {
    const caja = el('details', { class: 'gen-nueva' });
    caja.appendChild(el('summary', { text: '+ Añadir señal del generador' }));
    const tipo = el('select', { class: 'gen-select' });
    Object.keys(TIPOS_NUEVA).forEach((k) => tipo.appendChild(el('option', { value: k, text: TIPOS_NUEVA[k].etiqueta })));
    const freq = el('input', { type: 'number', step: '0.1', value: '1850', class: 'gen-num' });
    const bw = el('input', { type: 'number', step: '0.1', value: '5', class: 'gen-num' });
    const pot = el('input', { type: 'number', step: '0.5', value: '-40', class: 'gen-num' });
    const comp = el('select', { class: 'gen-select' });
    [['continua', 'Continua'], ['intermitente', 'Intermitente (ráfagas)'], ['deriva', 'Deriva de frecuencia (oscilación)'], ['fluctua', 'Nivel fluctuante']]
      .forEach((o) => comp.appendChild(el('option', { value: o[0], text: o[1] })));
    const filaBw = el('label', { class: 'gen-campo' }, ['Ancho (MHz)', bw]);
    const actualizarBw = () => { filaBw.style.display = TIPOS_NUEVA[tipo.value].bw ? '' : 'none'; };
    tipo.addEventListener('change', actualizarBw);
    actualizarBw();
    const anadir = () => {
      const f = parseFloat(freq.value);
      const p = parseFloat(pot.value);
      if (!(f > 0.1 && f < 3600) || !Number.isFinite(p)) return;
      const nombre = `Generador ${contador++}: ${TIPOS_NUEVA[tipo.value].etiqueta}`;
      let em;
      switch (tipo.value) {
        case 'lte10': em = lte(nombre, f, 10, p, { cellId: 500 + contador }); break;
        case 'lte20': em = lte(nombre, f, 20, p, { cellId: 500 + contador }); break;
        case 'wcdma': em = wcdma(nombre, f, p, 200 + contador); break;
        case 'gsm': em = gsm(nombre, f, p, 10 + contador); break;
        case 'nbiot': em = nbiot(nombre, f, p); break;
        case 'dvbt': em = dvbt(nombre, f, p); break;
        case 'ruido': em = ruido(nombre, f, Math.max(0.01, parseFloat(bw.value) || 1), p); break;
        default: em = cw(nombre, f, p);
      }
      em.origen = 'Generador';
      if (comp.value === 'intermitente') em.intermitente = { periodoS: 4, ciclo: 0.3 };
      if (comp.value === 'deriva') em.deriva = { amplitudHz: 300e3, periodoS: 5 };
      if (comp.value === 'fluctua') em.fluctuacionDb = 4;
      esc.emisores.push(em);
      cambio();
      pintar();
    };
    caja.appendChild(el('div', { class: 'gen-form' }, [
      el('label', { class: 'gen-campo' }, ['Tipo', tipo]),
      el('label', { class: 'gen-campo' }, ['Frecuencia (MHz)', freq]),
      filaBw,
      el('label', { class: 'gen-campo' }, ['Potencia (dBm)', pot]),
      el('label', { class: 'gen-campo' }, ['Comportamiento', comp]),
      el('button', { class: 'gen-btn principal', type: 'button', text: 'Añadir', onclick: anadir })
    ]));
    return caja;
  }

  function seccionCable(esc) {
    const cab = esc.cable;
    const caja = el('div', { class: 'gen-cable' });
    caja.appendChild(el('h4', { text: 'Cable y antena (DTF / reflexión)' }));
    const modelo = el('select', { class: 'gen-select' });
    Object.keys(S().modelosCable).filter((k) => k !== 'Usuario').forEach((k) => {
      const o = el('option', { value: k, text: S().modelosCable[k].nombre });
      if (k === cab.modelo) o.selected = true;
      modelo.appendChild(o);
    });
    modelo.addEventListener('change', () => { cab.modelo = modelo.value; cambio(); });
    const longitud = el('input', { type: 'number', step: '0.5', class: 'gen-num' });
    longitud.value = cab.longitudM;
    longitud.addEventListener('change', () => {
      const v = parseFloat(longitud.value);
      if (!(v > 1 && v < 1500)) return;
      cab.longitudM = v;
      const ant = cab.reflexiones.find((r) => r.nombre === 'Antena');
      if (ant) ant.distM = v;
      cambio();
      pintar();
    });
    caja.appendChild(el('div', { class: 'gen-fila2' }, [
      el('label', { class: 'gen-campo' }, ['Cable real', modelo]),
      el('label', { class: 'gen-campo' }, ['Longitud (m)', longitud])
    ]));
    caja.appendChild(el('div', { class: 'gen-meta', text: 'Reflexiones (distancia y pérdida de retorno; RL bajo = fallo grave):' }));
    cab.reflexiones.forEach((r, i) => {
      const d = el('input', { type: 'number', step: '0.1', class: 'gen-num', value: r.distM });
      const rl = el('input', { type: 'number', step: '0.5', class: 'gen-num', value: r.rlDb });
      d.addEventListener('change', () => { const v = parseFloat(d.value); if (v >= 0 && v < 1500) { r.distM = v; cambio(); } });
      rl.addEventListener('change', () => { const v = parseFloat(rl.value); if (v > 0 && v < 80) { r.rlDb = v; cambio(); } });
      caja.appendChild(el('div', { class: 'gen-refl' }, [
        el('span', { class: 'gen-nombre', text: r.nombre }),
        el('label', {}, [d, el('span', { text: 'm' })]),
        el('label', {}, [rl, el('span', { text: 'dB' })]),
        el('button', { class: 'gen-borrar', type: 'button', title: 'Quitar', text: '×', onclick: () => { cab.reflexiones.splice(i, 1); cambio(); pintar(); } })
      ]));
    });
    caja.appendChild(el('button', {
      class: 'gen-btn', type: 'button', text: '+ Añadir fallo en el cable',
      onclick: () => { cab.reflexiones.push({ nombre: `Fallo ${cab.reflexiones.length}`, distM: Number((cab.longitudM / 2).toFixed(1)), rlDb: 15 }); cambio(); pintar(); }
    }));
    return caja;
  }

  // ---------- Arranque ----------
  if (S()) {
    registrarCatalogo();
    S().seleccionarEscenario('wcdma-2100');
  }
  if (global.document) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', construirPanel);
    else construirPanel();
  }

  global.FSH4Generador = {
    catalogo: () => CATALOGO.map((c) => ({ id: c.id, categoria: c.categoria, nombre: c.nombre })),
    seleccionar: (id) => { const ok = seleccionar(id); pintar(); return ok; },
    restaurar: (id) => { restaurar(id || S().idEscenario()); refrescarAnalizador(); pintar(); },
    // Vuelve a crear todos los escenarios del catalogo desde cero (pruebas automaticas)
    restaurarTodo: () => { registrarCatalogo(); S().notificarCambio(); refrescarAnalizador(); pintar(); },
    aplicarSugerencia: (id) => { const c = entradaCatalogo(id || S().idEscenario()); return c ? aplicarSugerencia(c.sugerencia) : 'Sin sugerencia'; },
    escenario: () => S().escenario(),
    notificarCambio: cambio,
    pintarPanel: pintar
  };
})(window);
