(function (global) {
  'use strict';

  // ===================================================================================
  // Medidas del modo Spectrum (manual 5.1) y Zero Span (manual 5.2.1.5)
  //
  // MEAS > Meas Mode abre la lista de medidas. Cada medida tiene su menu de softkeys,
  // ajusta span, RBW, VBW y detector al entrar (como el FSH) y calcula sus resultados
  // a partir de la traza:
  //   Channel Power            (menus.js, ya existente)
  //   Occupied BW              ancho que contiene el % de potencia indicado (99 % por defecto)
  //   ACLR                     potencia de los canales de transmision y de los adyacentes
  //   Spectrum Emission Mask   comparacion con una mascara relativa al nivel del canal
  //   Harmonic Distortion      nivel de los armonicos y THD
  //   Spectrogram              espectrograma (el mismo que el Interference Analyzer)
  // Zero Span: con span 0 el FSH mide la potencia en la frecuencia central frente al tiempo.
  //
  // Simplificaciones (documentadas): las mascaras SEM y los limites ACLR son valores
  // didacticos relativos al canal, no las tablas completas de las normas 3GPP.
  // ===================================================================================

  const U = global.FSH4Util;
  const E = () => global.FSH4Estado;
  const G = () => global.FSH4Grafica;
  const S = () => global.FSH4Senal;
  const marca = U.marca;
  const sinMarca = (op) => String(op).replace(/^\[[ X]\]\s*/, '');
  const acotar = U.acotar;
  const MHZ = 1e6;

  // ---------- Lista de medidas (MEAS > Meas Mode) ----------
  const MEDIDAS = [
    { nombre: 'Spectrum', menu: 'SPECTRUM' },
    { nombre: 'Channel Power', menu: 'CH_POWER', conSpan: true },
    { nombre: 'Occupied BW', menu: 'OBW', conSpan: true },
    { nombre: 'TDMA Power', sinImplementar: true },
    { nombre: 'ACLR', menu: 'ACLR', conSpan: true },
    { nombre: 'Spectrum Emission Mask', menu: 'SEM', conSpan: true },
    { nombre: 'Harmonic Distortion', menu: 'HARM', conSpan: true },
    { nombre: 'AM Modulation Depth', sinImplementar: true },
    { nombre: 'Spurious Emissions', sinImplementar: true },
    { nombre: 'Spectrogram', menu: 'SPGM', conSpan: true }
  ];
  const medida = (nombre) => MEDIDAS.find((m) => m.nombre === nombre) || null;

  // ---------- Estandares ----------
  // bw: ancho de canal (MHz); esp: separacion entre canales (MHz); rbwSem: RBW de la SEM.
  // limAclr: limite de cada canal adyacente (dBc). mascara: tramos [desde, hasta, limite inicial,
  // limite final] en MHz de separacion respecto a la portadora y dB respecto al nivel del canal.
  const ESTANDARES = {
    '3GPP WCDMA': { bw: 3.84, esp: 5, rbwSem: '30 kHz', limAclr: [-45, -50], mascara: [[2.5, 3.5, -35, -35], [3.5, 7.5, -38, -38], [7.5, 12.5, -50, -50]] },
    'LTE FDD': { bw: 9, esp: 10, rbwSem: '100 kHz', limAclr: [-45, -45], mascara: [[5, 6, -33, -33], [6, 10, -38, -38], [10, 15, -40, -40]] },
    'LTE TDD': { bw: 9, esp: 10, rbwSem: '100 kHz', limAclr: [-45, -45], mascara: [[5, 6, -33, -33], [6, 10, -38, -38], [10, 15, -40, -40]] },
    'GSM': { bw: 0.2, esp: 0.2, rbwSem: '10 kHz', limAclr: [-25, -40], mascara: [[0.1, 0.3, -25, -25], [0.3, 0.5, -38, -38], [0.5, 1.0, -50, -50]] },
    'CDMA2000': { bw: 1.2288, esp: 1.25, rbwSem: '30 kHz', limAclr: [-45, -50], mascara: [[0.75, 1.98, -35, -35], [1.98, 4, -50, -50]] }
  };
  const NOMBRES_ESTANDAR = ['3GPP WCDMA', 'LTE FDD', 'LTE TDD', 'GSM', 'CDMA2000', 'User Std'];

  // User Std (o desconocido): se deduce del ancho de canal
  function estandar(estado) {
    const std = ESTANDARES[estado.estandarActivo];
    if (std) return std;
    const bw = Math.max(0.01, Number(estado.anchoCanalMhz) || 5);
    return {
      bw, esp: Number((bw * 1.3).toFixed(4)), rbwSem: rbwHasta(bw * MHZ / 100), limAclr: [-45, -50],
      mascara: [[bw * 0.55, bw, -30, -30], [bw, bw * 2, -38, -38], [bw * 2, bw * 3, -50, -50]]
    };
  }

  // ---------- Escalas de RBW y VBW ----------
  const RBWS = [['1 kHz', 1e3], ['3 kHz', 3e3], ['10 kHz', 10e3], ['30 kHz', 30e3], ['100 kHz', 100e3], ['300 kHz', 300e3], ['1 MHz', 1e6], ['3 MHz', 3e6]];
  const VBWS = [['1 kHz', 1e3], ['10 kHz', 10e3], ['30 kHz', 30e3], ['100 kHz', 100e3], ['300 kHz', 300e3], ['1 MHz', 1e6], ['3 MHz', 3e6]];
  // Mayor RBW que no pasa de maxHz (la menor si ninguna cabe)
  function rbwHasta(maxHz) {
    let t = RBWS[0][0];
    RBWS.forEach(([txt, hz]) => { if (hz <= maxHz) t = txt; });
    return t;
  }
  // Menor VBW que es al menos 3 x RBW (manual 5.1.5: VBW >= 3 x RBW)
  function vbwPara(rbwTxt) {
    const rbw = U.parsearHz(rbwTxt, 30e3);
    const v = VBWS.find(([, hz]) => hz >= 3 * rbw);
    return v ? v[0] : '3 MHz';
  }

  // ---------- Integracion de la traza ----------
  function contexto(estado, niveles) {
    const r = U.rangoFisicoHz(estado);
    const n = niveles.length;
    const paso = n > 1 ? (r.fin - r.inicio) / (n - 1) : 1;
    const rbwHz = Math.max(1, U.parsearHz(estado.rbw, 30e3));
    const enbw = (S() ? S().ENBW_GAUSS : 1.0645) * rbwHz;
    const lin = niveles.map((v) => Math.pow(10, v / 10));
    return {
      r, n, paso, rbwHz, enbw, niveles, lin,
      f: (i) => r.inicio + i * paso,
      dentro: (fHz) => fHz >= r.inicio - paso / 2 && fHz <= r.fin + paso / 2
    };
  }

  // Potencia de un canal (dBm) integrando la traza: suma(p_i) * paso / ENBW del RBW
  function potenciaCanal(c, centroHz, bwHz) {
    let s = 0;
    let cuenta = 0;
    for (let i = 0; i < c.n; i++) {
      if (Math.abs(c.f(i) - centroHz) <= bwHz / 2) { s += c.lin[i]; cuenta++; }
    }
    if (!cuenta || s <= 0) return null;
    return 10 * Math.log10((s * c.paso) / c.enbw);
  }

  const dbm = (mw) => 10 * Math.log10(Math.max(mw, 1e-30));
  const mw = (d) => Math.pow(10, d / 10);

  // ---------- Occupied BW (manual 5.1.3) ----------
  function calcularObw(estado, niveles) {
    const c = contexto(estado, niveles);
    const pct = acotar(Number(estado.obwPct) || 99, 10, 99.9) / 100;
    const total = c.lin.reduce((a, b) => a + b, 0);
    if (!(total > 0)) return null;
    const objetivoInf = total * (1 - pct) / 2;
    const objetivoSup = total * (1 + pct) / 2;
    let acum = 0;
    let iInf = null;
    let iSup = null;
    for (let i = 0; i < c.n; i++) {
      const antes = acum;
      acum += c.lin[i];
      if (iInf === null && acum >= objetivoInf) iInf = i - 1 + (objetivoInf - antes) / c.lin[i];
      if (iSup === null && acum >= objetivoSup) { iSup = i - 1 + (objetivoSup - antes) / c.lin[i]; break; }
    }
    if (iInf === null || iSup === null) return null;
    const fInfHz = c.r.inicio + Math.max(0, iInf + 0.5) * c.paso;
    const fSupHz = c.r.inicio + Math.min(c.n - 1, iSup + 0.5) * c.paso;
    return {
      tipo: 'Occupied BW', pct: pct * 100, obwHz: fSupHz - fInfHz, fInfHz, fSupHz,
      potenciaDbm: dbm((total * c.paso) / c.enbw)
    };
  }

  // ---------- ACLR (manual 5.1.5) ----------
  function configAclr(estado) {
    const std = estandar(estado);
    const bwHz = Math.max(1e3, (Number(estado.anchoCanalMhz) || std.bw) * MHZ);
    const espHz = Math.max(1e3, (Number(estado.aclrEspMhz) || std.esp) * MHZ);
    const nTx = acotar(Math.round(Number(estado.aclrTx) || 1), 1, 4);
    const nAdj = acotar(Math.round(Number(estado.aclrAdj)), 0, 5);
    const fc = (Number(estado.frecuenciaCentroGhz) || 2.1) * 1e9;
    const tx = [];
    for (let k = 0; k < nTx; k++) tx.push(fc + (k - (nTx - 1) / 2) * espHz);
    const adj = [];
    for (let j = 1; j <= nAdj; j++) {
      adj.push({
        nombre: j === 1 ? 'Adj' : `Alt${j - 1}`,
        inf: tx[0] - j * espHz,
        sup: tx[nTx - 1] + j * espHz,
        limDbc: std.limAclr[Math.min(j - 1, std.limAclr.length - 1)]
      });
    }
    return { bwHz, espHz, nTx, nAdj, fc, tx, adj };
  }

  // Span que cubre los canales con un 10 % de margen (manual 5.1.5)
  function spanAclrMhz(estado) {
    const cfg = configAclr(estado);
    const extremo = (cfg.nTx - 1) * cfg.espHz / 2 + (cfg.nAdj > 0 ? cfg.nAdj * cfg.espHz : 0) + cfg.bwHz / 2;
    return Number(((2 * extremo * 1.1) / MHZ).toFixed(4));
  }

  function calcularAclr(estado, niveles) {
    const c = contexto(estado, niveles);
    const cfg = configAclr(estado);
    const tx = cfg.tx.map((f) => ({ fHz: f, dbm: potenciaCanal(c, f, cfg.bwHz) }));
    const validos = tx.filter((t) => t.dbm !== null);
    if (!validos.length) return null;
    const totalDbm = dbm(validos.reduce((s, t) => s + mw(t.dbm), 0));
    // Referencia para los valores relativos: el canal Tx de mayor potencia
    const refDbm = Math.max(...validos.map((t) => t.dbm));
    const adj = cfg.adj.map((a) => {
      const lado = (f) => {
        if (!c.dentro(f - cfg.bwHz / 2) || !c.dentro(f + cfg.bwHz / 2)) return null;
        const p = potenciaCanal(c, f, cfg.bwHz);
        if (p === null) return null;
        return { dbm: p, dbc: p - refDbm, falla: !!estado.aclrLimites && p - refDbm > a.limDbc };
      };
      return { nombre: a.nombre, espHz: Math.abs(a.sup - cfg.tx[cfg.nTx - 1]), infHz: a.inf, supHz: a.sup, limDbc: a.limDbc, inf: lado(a.inf), sup: lado(a.sup) };
    });
    const falla = adj.some((a) => (a.inf && a.inf.falla) || (a.sup && a.sup.falla));
    return { tipo: 'ACLR', cfg, tx, totalDbm, refDbm, adj, comprobado: !!estado.aclrLimites, pasa: !falla };
  }

  // ---------- Spectrum Emission Mask (manual 5.1.6) ----------
  function limiteMascara(t, off) {
    const [d1, d2, l1, l2] = t;
    return l1 + (l2 - l1) * (off - d1) / Math.max(1e-9, d2 - d1);
  }

  function calcularSem(estado, niveles) {
    const c = contexto(estado, niveles);
    const std = estandar(estado);
    const fc = (Number(estado.frecuenciaCentroGhz) || 2.1) * 1e9;
    const bwHz = (Number(estado.anchoCanalMhz) || std.bw) * MHZ;
    // Nivel de referencia: nivel medio de la traza dentro del canal (misma RBW que la mascara)
    let s = 0;
    let k = 0;
    for (let i = 0; i < c.n; i++) if (Math.abs(c.f(i) - fc) <= bwHz / 2) { s += c.lin[i]; k++; }
    if (!k) return null;
    const refDb = dbm(s / k);
    const txDbm = potenciaCanal(c, fc, bwHz);
    const tramos = std.mascara.map((t, idx) => {
      let peor = null;
      [-1, 1].forEach((lado) => {
        for (let i = 0; i < c.n; i++) {
          const off = (c.f(i) - fc) * lado / MHZ;
          if (off < t[0] || off > t[1]) continue;
          const lim = refDb + limiteMascara(t, off);
          const delta = niveles[i] - lim;
          if (!peor || delta > peor.delta) peor = { delta, i, fHz: c.f(i), nivel: niveles[i], rel: niveles[i] - refDb };
        }
      });
      return { n: idx + 1, desdeHz: t[0] * MHZ, hastaHz: t[1] * MHZ, tramo: t, peor, pasa: !peor || peor.delta <= 0 };
    });
    const medidos = tramos.filter((t) => t.peor);
    return {
      tipo: 'Spectrum Emission Mask', refDb, txDbm, bwHz, fc, tramos,
      completo: medidos.length === tramos.length,
      pasa: medidos.every((t) => t.pasa)
    };
  }

  // ---------- Harmonic Distortion (manual 5.1.7) ----------
  // La fundamental es el pico mas alto de la traza. El nivel de cada armonico se lee del
  // modelo de señal con el RBW actual (como un marcador en esa frecuencia), aunque el armonico
  // quede fuera de la pantalla o entre dos pixeles de la traza.
  function nivelEn(estado, fHz) {
    if (!S() || fHz > 3.6e9 || fHz < 1e5) return null;
    const rbw = Math.max(1, U.parsearHz(estado.rbw, 30e3));
    const p = S().potenciaEnRbw(fHz, rbw, S().escenarioMedido(estado));
    const ruido = mw(S().danlDbmHz(estado, fHz) + 10 * Math.log10(rbw * S().ENBW_GAUSS));
    return dbm(p.cw + p.ruidosa + ruido);
  }

  function fundamental(estado, niveles) {
    const c = contexto(estado, niveles);
    let iMax = 0;
    for (let i = 1; i < c.n; i++) if (niveles[i] > niveles[iMax]) iMax = i;
    // Afinado: maximo del modelo alrededor del pixel del pico
    let mejor = { f: c.f(iMax), nivel: nivelEn(estado, c.f(iMax)) };
    for (let k = -20; k <= 20; k++) {
      const f = c.f(iMax) + (k / 20) * c.paso;
      const v = nivelEn(estado, f);
      if (v !== null && (mejor.nivel === null || v > mejor.nivel)) mejor = { f, nivel: v };
    }
    return mejor;
  }

  function calcularArmonicos(estado, niveles) {
    const n = acotar(Math.round(Number(estado.harmN) || 2), 2, 6);
    const f1 = fundamental(estado, niveles);
    if (!f1 || f1.nivel === null) return null;
    const armonicos = [];
    let suma = 0;
    for (let k = 1; k <= n; k++) {
      const f = f1.f * k;
      const nivel = k === 1 ? f1.nivel : nivelEn(estado, f);
      armonicos.push({ orden: k, fHz: f, nivel, dbc: nivel === null ? null : nivel - f1.nivel });
      if (k > 1 && nivel !== null) suma += mw(nivel);
    }
    const relacion = suma / mw(f1.nivel);
    return {
      tipo: 'Harmonic Distortion', n, armonicos,
      thdPct: Math.sqrt(relacion) * 100,
      thdDb: 10 * Math.log10(Math.max(relacion, 1e-30))
    };
  }

  // ---------- Resultado de la medida activa ----------
  function trazaActual() {
    return G() ? G().capturarTrazaActual() : null;
  }

  function resultado(estado, niveles) {
    const e = estado || E().obtener();
    if (e.spanCero || (e.modo && e.modo !== 'SPECTRUM')) return null;
    const t = niveles || trazaActual();
    if (!t || !t.length) return null;
    switch (e.modoOperacion) {
      case 'Occupied BW': return calcularObw(e, t);
      case 'ACLR': return calcularAclr(e, t);
      case 'Spectrum Emission Mask': return calcularSem(e, t);
      case 'Harmonic Distortion': return calcularArmonicos(e, t);
      default: return null;
    }
  }

  // ---------- Ajustes automaticos al entrar en cada medida ----------
  function ajustesDe(nombre, e) {
    const std = estandar(e);
    const bw = Number(e.anchoCanalMhz) || std.bw;
    const comunes = { rbwAuto: false, vbwAuto: false, detectorAuto: false, vistaFrecuencia: 'center', spanCero: false };
    switch (nombre) {
      case 'Occupied BW': {
        // span = 5 x Ch BW; RBW del 1 al 4 % del canal; RMS (manual 5.1.3.1 y 5.1.3.3)
        const rbw = rbwHasta(bw * MHZ * 0.04);
        return Object.assign(comunes, { spanMhz: Number((5 * bw).toFixed(4)), rbw, vbw: vbwPara(rbw), detector: 'RMS' });
      }
      case 'ACLR': {
        // RBW <= Ch BW / 40, VBW >= 3 x RBW, RMS (manual 5.1.5)
        const rbw = rbwHasta(bw * MHZ / 40);
        return Object.assign(comunes, { spanMhz: spanAclrMhz(e), rbw, vbw: vbwPara(rbw), detector: 'RMS' });
      }
      case 'Spectrum Emission Mask': {
        const max = Math.max(...std.mascara.map((t) => t[1]));
        return Object.assign(comunes, { spanMhz: Number((2 * max * 1.1).toFixed(4)), rbw: std.rbwSem, vbw: vbwPara(std.rbwSem), detector: 'RMS' });
      }
      case 'Harmonic Distortion':
        return Object.assign(comunes, { rbw: '300 kHz', vbw: '1 MHz', detector: 'Auto Peak' });
      default:
        return { spanCero: false };
    }
  }

  // Harmonic Distortion > Adjust Settings: eje para ver todos los armonicos y Ref Level
  function ajustarArmonicos(e) {
    const t = trazaActual();
    if (!t) return;
    const f1 = fundamental(e, t);
    if (!f1 || f1.nivel === null) return;
    const n = acotar(Math.round(Number(e.harmN) || 2), 2, 6);
    const inicio = Math.max(1e5, f1.f / 2);
    const fin = Math.min(3.6e9, f1.f * n + f1.f / 2);
    E().actualizar({
      frecuenciaCentroGhz: Number(((inicio + fin) / 2 / 1e9).toFixed(7)),
      spanMhz: Number(((fin - inicio) / MHZ).toFixed(4)),
      referenciaDbm: Math.min(30, Math.ceil((f1.nivel + 10) / 5) * 5),
      refPosicion: 10
    });
  }

  function refrescar() {
    if (G()) { G().reiniciarTrazas(); }
  }

  function elegirMedida(nombre, api) {
    const def = medida(nombre);
    if (!def) return;
    if (def.sinImplementar) { api.mensaje(`${nombre}: not implemented in simulator`); return; }
    const e = E().obtener();
    const cambios = { modoOperacion: nombre, mostrarLimitesCanal: nombre === 'Channel Power', estadoBarridoTexto: '' };
    if (def.conSpan && e.spanCero) cambios.spanCero = false;
    if (['Channel Power', 'Occupied BW', 'ACLR', 'Spectrum Emission Mask'].indexOf(nombre) >= 0) {
      if (!e.estandarActivo) Object.assign(cambios, { estandarActivo: '3GPP WCDMA', anchoCanalMhz: 3.84 });
    } else {
      cambios.estandarActivo = '';
    }
    if (nombre === 'ACLR') {
      const std = ESTANDARES[cambios.estandarActivo || e.estandarActivo];
      if (std) Object.assign(cambios, { anchoCanalMhz: std.bw, aclrEspMhz: std.esp });
    }
    E().actualizar(cambios);
    E().actualizar(ajustesDe(nombre, E().obtener()));
    if (nombre === 'Harmonic Distortion') { refrescar(); ajustarArmonicos(E().obtener()); }
    if (nombre === 'Spectrogram' && espectrograma()) espectrograma().limpiar();
    refrescar();
    api.aplicarMenu(def.menu);
  }

  function elegirEstandar(nombre, api) {
    const e = E().obtener();
    const std = ESTANDARES[nombre];
    const cambios = { estandarActivo: nombre };
    if (std) Object.assign(cambios, { anchoCanalMhz: std.bw, aclrEspMhz: std.esp });
    E().actualizar(cambios);
    E().actualizar(ajustesDe(e.modoOperacion, E().obtener()));
    refrescar();
    api.mensaje(`Standard: ${nombre}`);
  }

  // ---------- Espectrograma del modo Spectrum ----------
  let espSpectrum = null;
  function espectrograma() {
    if (!espSpectrum && global.FSH4Modos && global.FSH4Modos.crearEspectrograma) {
      espSpectrum = global.FSH4Modos.crearEspectrograma({ clave: () => 'SPECTRUM-spectrogram', hold: (e) => !!e.spgmHold });
    }
    return espSpectrum;
  }

  // ---------- Zero Span ----------
  function fmtTiempo(ms) {
    const v = Number(ms) || 0;
    if (v === 0) return '0 s';
    if (v < 1) return `${U.limpiarCeros(v * 1000, 1)} µs`;
    if (v < 1000) return `${U.limpiarCeros(v, 2)} ms`;
    return `${U.limpiarCeros(v / 1000, 3)} s`;
  }

  const fuenteZeroSpan = {
    clave: (e) => JSON.stringify(['zero-span', e.frecuenciaCentroGhz, e.tiempoBarridoMs]),
    niveles: (e, semilla, n) => S().barridoTiempo(e, (Number(e.frecuenciaCentroGhz) || 2.1) * 1e9, n, (semilla * 7919 + 104729) >>> 0),
    ejeX: (e) => ({ inicio: 0, fin: Math.max(0.001, Number(e.tiempoBarridoMs) || 100), fmt: fmtTiempo, unidad: 's' })
  };

  // Fuente de traza del modo Spectrum: Zero Span o espectrograma (null = traza normal)
  function fuente(estado) {
    if (estado.modo && estado.modo !== 'SPECTRUM') return null;
    if (estado.spanCero) return fuenteZeroSpan;
    if (estado.modoOperacion === 'Spectrogram' && espectrograma()) return espectrograma().fuente;
    return null;
  }

  function pie(estado) {
    if (!estado.spanCero) return null;
    return [`Center: ${U.frecuenciaHz((Number(estado.frecuenciaCentroGhz) || 2.1) * 1e9)}`, `SWT: ${fmtTiempo(estado.tiempoBarridoMs)}`];
  }

  // Al pasar a Zero Span, las medidas que necesitan un span vuelven a Spectrum
  function necesitaSpan(nombre) {
    const def = medida(nombre);
    return !!(def && def.conSpan);
  }

  // ---------- Formatos ----------
  function fmtAncho(hz) {
    if (hz >= 1e6) return { valor: (hz / 1e6).toFixed(3), unidad: 'MHz' };
    if (hz >= 1e3) return { valor: (hz / 1e3).toFixed(2), unidad: 'kHz' };
    return { valor: hz.toFixed(0), unidad: 'Hz' };
  }
  const fmtHz = (hz) => U.frecuenciaHz(hz);
  const fmtDb = (v, u) => (v === null || v === undefined ? '---' : `${v.toFixed(1)} ${u}`);

  // ---------- Barra de resultado (encima del diagrama) ----------
  function banner(estado) {
    if (estado.spanCero || (estado.modo && estado.modo !== 'SPECTRUM')) return null;
    const res = resultado(estado);
    const bw = U.frecuenciaMhz(Number(estado.anchoCanalMhz));
    switch (estado.modoOperacion) {
      case 'Occupied BW': {
        const a = res ? fmtAncho(res.obwHz) : { valor: '---', unidad: '' };
        return { etiqueta: 'Occ BW:', valor: a.valor, unidad: a.unidad, derecha: `Channel BW: ${bw} · ${U.limpiarCeros(Number(estado.obwPct) || 99, 1)} %` };
      }
      case 'ACLR':
        return { etiqueta: 'Tx Power:', valor: res ? res.totalDbm.toFixed(1) : '---', unidad: 'dBm', derecha: `Ch BW: ${bw} · Spacing: ${U.frecuenciaMhz(Number(estado.aclrEspMhz))}${res && res.comprobado ? (res.pasa ? ' · PASS' : ' · FAIL') : ''}` };
      case 'Spectrum Emission Mask':
        return { etiqueta: 'Tx Power:', valor: res && res.txDbm !== null ? res.txDbm.toFixed(1) : '---', unidad: 'dBm', derecha: res ? (res.completo ? (res.pasa ? 'SEM: PASS' : 'SEM: FAIL') : 'SEM: span too small') : 'SEM: ---', alerta: res && !res.pasa };
      case 'Harmonic Distortion':
        return { etiqueta: 'THD:', valor: res ? res.thdPct.toFixed(2) : '---', unidad: '%', derecha: res ? `THD: ${res.thdDb.toFixed(1)} dB · ${res.n} harmonics` : '' };
      default:
        return null;
    }
  }

  // ---------- Tabla y lineas sobre el diagrama ----------
  const FILA = 9;
  function filasTabla(estado) {
    if (estado.spanCero || (estado.modo && estado.modo !== 'SPECTRUM')) return 0;
    switch (estado.modoOperacion) {
      case 'ACLR': return 1 + acotar(Math.round(Number(estado.aclrTx) || 1), 1, 4) + acotar(Math.round(Number(estado.aclrAdj)), 0, 5);
      case 'Spectrum Emission Mask': return estado.semLista === false ? 0 : 1 + estandar(estado).mascara.length;
      case 'Harmonic Distortion': return Math.ceil(acotar(Math.round(Number(estado.harmN) || 2), 2, 6) / 2);
      default: return 0;
    }
  }
  function altoTabla(estado) {
    const f = filasTabla(estado);
    return f ? f * FILA + 4 : 0;
  }

  const FUENTE = '"Liberation Sans Narrow", "Arial Narrow", Arial, sans-serif';
  function texto(ctx, t, x, y, o) {
    ctx.fillStyle = (o && o.color) || '#e6edf7';
    ctx.font = `${(o && o.peso) || 600} ${(o && o.tam) || 7}px ${FUENTE}`;
    ctx.textAlign = (o && o.alin) || 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, x, y);
  }
  function lineaVertical(ctx, g, x, color, discontinua) {
    if (!(x >= g.padLeft && x <= g.padLeft + g.plotW)) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.9;
    if (discontinua) ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, g.padTop + 1);
    ctx.lineTo(Math.round(x) + 0.5, g.padTop + g.plotH - 1);
    ctx.stroke();
    ctx.restore();
  }
  // Columnas de una tabla: [texto, x, alineacion]
  function filaTabla(ctx, g, fila, celdas, color) {
    const y = g.tablaY + 2 + fila * FILA + FILA / 2;
    celdas.forEach(([t, x, alin]) => texto(ctx, t, x, y, { color, alin: alin || 'left' }));
  }

  function dibujar(ctx, g, estado, niveles) {
    if (estado.spanCero || (estado.modo && estado.modo !== 'SPECTRUM')) return;
    const res = resultado(estado, niveles);
    if (!res) return;
    if (g.tablaH) {
      ctx.save();
      ctx.fillStyle = '#0b2447';
      ctx.fillRect(1, g.tablaY, g.w - 2, g.tablaH);
      ctx.restore();
    }
    const W = g.w;
    if (res.tipo === 'Occupied BW') {
      lineaVertical(ctx, g, g.xDeHz(res.fInfHz), '#38bdf8');
      lineaVertical(ctx, g, g.xDeHz(res.fSupHz), '#38bdf8');
    } else if (res.tipo === 'ACLR') {
      const cfg = res.cfg;
      res.tx.forEach((t) => {
        lineaVertical(ctx, g, g.xDeHz(t.fHz - cfg.bwHz / 2), '#ef4444');
        lineaVertical(ctx, g, g.xDeHz(t.fHz + cfg.bwHz / 2), '#ef4444');
      });
      res.adj.forEach((a) => {
        [a.infHz, a.supHz].forEach((f) => {
          lineaVertical(ctx, g, g.xDeHz(f - cfg.bwHz / 2), '#22c55e');
          lineaVertical(ctx, g, g.xDeHz(f + cfg.bwHz / 2), '#22c55e');
        });
      });
      const rel = estado.aclrRelativo !== false;
      const cols = [[8, 'left'], [W * 0.27, 'right'], [W * 0.45, 'right'], [W * 0.70, 'right'], [W * 0.95, 'right']];
      filaTabla(ctx, g, 0, [['Channel', cols[0][0]], ['Bandwidth', cols[1][0], 'right'], ['Spacing', cols[2][0], 'right'], ['Lower', cols[3][0], 'right'], ['Upper', cols[4][0], 'right']], '#93c5fd');
      res.tx.forEach((t, i) => {
        filaTabla(ctx, g, 1 + i, [[`Tx${res.tx.length > 1 ? i + 1 : ''}`, cols[0][0]], [fmtHz(cfg.bwHz), cols[1][0], 'right'], ['', cols[2][0]], [fmtDb(t.dbm, 'dBm'), cols[3][0], 'right']], '#f8fafc');
      });
      res.adj.forEach((a, j) => {
        const celda = (l) => {
          if (!l) return '---';
          const v = rel ? `${l.dbc.toFixed(1)} dBc` : `${l.dbm.toFixed(1)} dBm`;
          return l.falla ? `*${v}` : v;
        };
        const falla = (a.inf && a.inf.falla) || (a.sup && a.sup.falla);
        filaTabla(ctx, g, 1 + res.tx.length + j, [[a.nombre, cols[0][0]], [fmtHz(cfg.bwHz), cols[1][0], 'right'], [fmtHz(a.espHz), cols[2][0], 'right'],
          [celda(a.inf), cols[3][0], 'right'], [celda(a.sup), cols[4][0], 'right']], falla ? '#fca5a5' : '#f8fafc');
      });
    } else if (res.tipo === 'Spectrum Emission Mask') {
      // Mascara: linea roja a ambos lados de la portadora
      ctx.save();
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.1;
      res.tramos.forEach((tr) => {
        [-1, 1].forEach((lado) => {
          ctx.beginPath();
          let primero = true;
          for (let s = 0; s <= 8; s++) {
            const off = tr.tramo[0] + (tr.tramo[1] - tr.tramo[0]) * s / 8;
            const x = g.xDeHz(res.fc + lado * off * MHZ);
            const y = g.yDeNivel(res.refDb + limiteMascara(tr.tramo, off), true);
            if (primero) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            primero = false;
          }
          ctx.stroke();
        });
      });
      ctx.restore();
      res.tramos.forEach((tr) => {
        if (!tr.peor) return;
        const x = g.xDeHz(tr.peor.fHz);
        const y = g.yDeNivel(tr.peor.nivel, true);
        texto(ctx, `P${tr.n}`, x, y - 6, { color: '#38bdf8', alin: 'center', tam: 6.8 });
      });
      if (g.tablaH) {
        const cols = [8, W * 0.27, W * 0.47, W * 0.62, W * 0.78, W * 0.95];
        filaTabla(ctx, g, 0, [['Range [Hz]', cols[0]], ['Peak', cols[1], 'right'], ['Freq [Hz]', cols[2], 'right'], ['Power Abs', cols[3], 'right'], ['Power Rel', cols[4], 'right'], ['Δ Limit', cols[5], 'right']], '#93c5fd');
        res.tramos.forEach((tr, i) => {
          const p = tr.peor;
          const rango = `±${U.frecuenciaHz(tr.desdeHz)} … ${U.frecuenciaHz(tr.hastaHz)}`;
          filaTabla(ctx, g, 1 + i, [[rango, cols[0]], [`P${tr.n}`, cols[1], 'right'], [p ? fmtHz(p.fHz) : '---', cols[2], 'right'],
            [p ? `${p.nivel.toFixed(1)} dBm` : '---', cols[3], 'right'], [p ? `${p.rel.toFixed(1)} dB` : '---', cols[4], 'right'],
            [p ? `${p.delta.toFixed(1)} dB` : '---', cols[5], 'right']], tr.pasa ? '#f8fafc' : '#fca5a5');
        });
      }
    } else if (res.tipo === 'Harmonic Distortion') {
      res.armonicos.forEach((a) => {
        const x = g.xDeHz(a.fHz);
        lineaVertical(ctx, g, x, '#38bdf8', a.orden > 1);
        if (x >= g.padLeft && x <= g.padLeft + g.plotW) texto(ctx, `H${a.orden}`, x + 2, g.padTop + 7, { color: '#38bdf8', tam: 6.8 });
      });
      res.armonicos.forEach((a, i) => {
        const x0 = 8 + (i % 2) * (W / 2);
        const nivel = a.nivel === null ? '--- (out of range)' : (a.orden === 1 ? `${a.nivel.toFixed(2)} dBm` : `${a.dbc.toFixed(2)} dBc`);
        filaTabla(ctx, g, Math.floor(i / 2), [[`H${a.orden}`, x0], [fmtHz(a.fHz), x0 + W * 0.22, 'right'], [nivel, x0 + W * 0.44, 'right']], '#f8fafc');
      });
    }
  }

  // ---------- Menus (se registran en FSH4Menus) ----------
  const MENUS = {
    OBW: { titulo: 'Occupied BW', softkeys: ['Meas\nMode', 'Standard', 'Level\nAdjust', 'Chan BW', '% Power\nBW', ''], activaIndice: 3 },
    ACLR: { titulo: 'ACLR', softkeys: ['Meas\nMode', 'Standard', 'Level\nAdjust', 'Channel\nSettings', 'Power\nDisplay', ''], activaIndice: 3 },
    SEM: { titulo: 'Spectrum Emission Mask', softkeys: ['Meas\nMode', 'Standard', 'Adjust\nSettings', 'View\nList', '', ''], activaIndice: 0 },
    HARM: { titulo: 'Harmonic Distortion', softkeys: ['Meas\nMode', 'Harmonics', 'Adjust\nSettings', '', '', ''], activaIndice: 1 },
    SPGM: { titulo: 'Spectrogram', softkeys: ['Meas\nMode', 'Hold', 'Clear', '', '', ''], activaIndice: 0 }
  };

  function opcionesMedida(estado) {
    return MEDIDAS.map((m) => `${marca(estado.modoOperacion === m.nombre || (m.nombre === 'Spectrum' && !medida(estado.modoOperacion)))} ${m.nombre}`);
  }
  function abrirMeasMode(estado, api) {
    api.abrirSub('MEAS_MODE', 'Meas Mode', opcionesMedida(estado), '');
  }
  function abrirEstandar(estado, api) {
    api.abrirSub('MED_STD', 'Standard', NOMBRES_ESTANDAR.map((n) => `${marca(estado.estandarActivo === n)} ${n}`), '');
  }
  function nivelAuto(estado, api) {
    api.actualizar(api.ajusteNivel(estado));
  }

  const SOFTKEYS = {
    OBW: (idx, e, api) => {
      if (idx === 0) abrirMeasMode(e, api);
      else if (idx === 1) abrirEstandar(e, api);
      else if (idx === 2) nivelAuto(e, api);
      else if (idx === 3) api.abrirCampo('medChBw');
      else if (idx === 4) api.abrirCampo('obwPct');
    },
    ACLR: (idx, e, api) => {
      if (idx === 0) abrirMeasMode(e, api);
      else if (idx === 1) abrirEstandar(e, api);
      else if (idx === 2) nivelAuto(e, api);
      else if (idx === 3) {
        api.abrirSub('ACLR_CFG', 'Channel Settings', [
          `Tx Channels: ${e.aclrTx}`, `Adj Channels: ${e.aclrAdj}`, `Channel BW: ${U.frecuenciaMhz(Number(e.anchoCanalMhz))}`,
          `Channel Spacing: ${U.frecuenciaMhz(Number(e.aclrEspMhz))}`, `${marca(e.aclrLimites)} Check Channel Limits`
        ], '');
      } else if (idx === 4) {
        api.abrirSub('ACLR_DISP', 'Power Display', [`${marca(e.aclrRelativo === false)} Absolute`, `${marca(e.aclrRelativo !== false)} Relative`], '');
      }
    },
    SEM: (idx, e, api) => {
      if (idx === 0) abrirMeasMode(e, api);
      else if (idx === 1) abrirEstandar(e, api);
      else if (idx === 2) {
        // Adjust Settings: Ref Level y span de la mascara (manual 5.1.6.2)
        api.actualizar(Object.assign(ajustesDe('Spectrum Emission Mask', e), api.ajusteNivel(e)));
        refrescar();
      } else if (idx === 3) api.actualizar({ semLista: e.semLista === false });
    },
    HARM: (idx, e, api) => {
      if (idx === 0) abrirMeasMode(e, api);
      else if (idx === 1) api.abrirCampo('harmN');
      else if (idx === 2) { ajustarArmonicos(e); refrescar(); api.mensaje('Settings Adjusted'); }
    },
    SPGM: (idx, e, api) => {
      if (idx === 0) abrirMeasMode(e, api);
      else if (idx === 1) { api.actualizar({ spgmHold: !e.spgmHold }); api.mensaje(e.spgmHold ? 'Spectrogram Hold' : 'Spectrogram Running'); }
      else if (idx === 2) { if (espectrograma()) espectrograma().limpiar(); api.mensaje('Spectrogram Cleared'); }
    }
  };

  const SUBMENUS = {
    MEAS_MODE: (op, sub, e, api) => elegirMedida(sinMarca(op), api),
    MED_STD: (op, sub, e, api) => elegirEstandar(sinMarca(op), api),
    ACLR_CFG: (op, sub, e, api) => {
      if (op.indexOf('Tx Channels') === 0) api.abrirCampo('aclrTx');
      else if (op.indexOf('Adj Channels') === 0) api.abrirCampo('aclrAdj');
      else if (op.indexOf('Channel BW') === 0) api.abrirCampo('medChBw');
      else if (op.indexOf('Channel Spacing') === 0) api.abrirCampo('aclrEsp');
      else { api.actualizar({ aclrLimites: !e.aclrLimites }); }
    },
    ACLR_DISP: (op, sub, e, api) => api.actualizar({ aclrRelativo: sinMarca(op) === 'Relative' })
  };

  // Campos numericos de la linea de entrada
  function campo(def) {
    const guardar = (e, v) => {
      if (!Number.isFinite(v)) return;
      const cambios = {};
      cambios[def.clave] = Number(acotar(v, def.min, def.max).toFixed(def.dec || 0));
      E().actualizar(cambios);
      if (def.despues) def.despues(E().obtener());
      refrescar();
    };
    return {
      etiqueta: def.etiqueta,
      valor: (e) => def.fmt(Number(e[def.clave])),
      confirmar: (raw, unidad, e) => guardar(e, def.conv ? def.conv(raw, unidad) : Number(raw)),
      paso: (dir, porCursor, e) => guardar(e, Number(e[def.clave]) + (dir > 0 ? 1 : -1) * (def.paso || 1))
    };
  }
  const reajustar = (e) => E().actualizar(ajustesDe(e.modoOperacion, e));
  const PARAMETROS = {
    obwPct: campo({ clave: 'obwPct', etiqueta: '% Power BW:', min: 10, max: 99.9, dec: 1, paso: 0.1, fmt: (v) => `${U.limpiarCeros(v, 1)} %` }),
    medChBw: campo({ clave: 'anchoCanalMhz', etiqueta: 'Channel BW:', min: 0.002, max: 1000, dec: 6, paso: 0.01, conv: U.teclaAMhz, fmt: (v) => U.frecuenciaMhz(v), despues: reajustar }),
    aclrEsp: campo({ clave: 'aclrEspMhz', etiqueta: 'Channel Spacing:', min: 0.001, max: 1000, dec: 6, paso: 0.1, conv: U.teclaAMhz, fmt: (v) => U.frecuenciaMhz(v), despues: reajustar }),
    aclrTx: campo({ clave: 'aclrTx', etiqueta: 'Tx Channels:', min: 1, max: 4, fmt: (v) => String(v), despues: reajustar }),
    aclrAdj: campo({ clave: 'aclrAdj', etiqueta: 'Adj Channels:', min: 0, max: 5, fmt: (v) => String(v), despues: reajustar }),
    harmN: campo({ clave: 'harmN', etiqueta: 'Harmonics:', min: 2, max: 6, fmt: (v) => String(v), despues: (e) => { refrescar(); ajustarArmonicos(e); } })
  };

  function registrar() {
    if (!global.FSH4Menus || !global.FSH4Menus.extender) return;
    global.FSH4Menus.extender({ menus: MENUS, softkeys: SOFTKEYS, submenus: SUBMENUS, parametros: PARAMETROS });
  }

  global.FSH4Medidas = {
    MEDIDAS: MEDIDAS.map((m) => m.nombre),
    registrar,
    menuDe: (nombre) => { const m = medida(nombre); return m && m.menu ? m.menu : null; },
    abrirMeasMode: (estado, api) => abrirMeasMode(estado, api),
    necesitaSpan,
    fuente,
    pie,
    banner,
    altoTabla,
    dibujar,
    resultado: (estado) => resultado(estado),
    espectrograma: () => espectrograma(),
    // Pruebas
    calcularObw, calcularAclr, calcularSem, calcularArmonicos, configAclr, estandar
  };
  // Se carga despues de menus.js: registra ya sus menus, desplegables y campos
  registrar();
})(window);
