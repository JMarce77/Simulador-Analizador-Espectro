(function (global) {
  'use strict';

  // =====================================================================
  // Modelo de señal RF: lo que "hay" en la entrada del analizador.
  //
  // Un escenario describe:
  //  - emisores: portadoras moduladas, tonos CW o ruido de banda ancha
  //  - cable:    linea de alimentacion con sus puntos de reflexion (DTF)
  //  - dut:      dispositivo bajo prueba para el analizador de redes
  //
  // Todos los modos de medida leen de aqui. Para simular una causistica
  // (interferencia externa o propia del emplazamiento) basta con registrar
  // un escenario nuevo con FSH4Senal.registrarEscenario(id, definicion).
  // =====================================================================

  const C_LUZ = 299792458;
  const ENBW_GAUSS = 1.0645; // ancho de banda equivalente de ruido / RBW de un filtro gaussiano

  // ---------- Matematicas ----------
  function erf(x) {
    // Abramowitz-Stegun 7.1.26 (error < 1.5e-7)
    const s = x < 0 ? -1 : 1;
    const a = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * a);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a);
    return s * y;
  }

  function phi(x) {
    return 0.5 * (1 + erf(x / Math.SQRT2));
  }

  const U = global.FSH4Util;   // formatos y conversiones comunes (js/utilidades.js)
  const dbmAMw = U.dbmAMw;
  const mwADbm = U.mwADbm;

  // Generador pseudoaleatorio reproducible (LCG)
  function crearAleatorio(semilla) {
    let s = (semilla >>> 0) || 1;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return (s + 0.5) / 4294967296;
    };
  }

  // ---------- Escenarios ----------
  // Emisor: { nombre, tipo: 'banda' | 'cw' | 'ruido', fcHz, anchoHz, potenciaDbm,
  //           aclrDbc (fuga al canal adyacente, solo 'banda'), estandar, evmPct }
  const escenarios = {
    'wcdma-2100': {
      nombre: 'Estacion WCDMA 2.1 GHz',
      emisores: [
        { nombre: 'Portadora WCDMA', tipo: 'banda', estandar: '3GPP WCDMA', fcHz: 2.1e9, anchoHz: 3.84e6, potenciaDbm: -3.7, aclrDbc: -45, evmPct: 3.2 }
      ],
      // Cable de alimentacion: modelo, longitud y reflexiones (perdida de retorno en dB)
      cable: {
        modelo: 'LCF12-50J',
        longitudM: 35,
        reflexiones: [
          { nombre: 'Conector equipo', distM: 0.3, rlDb: 32 },
          { nombre: 'Latiguillo / conector', distM: 3.2, rlDb: 30 },
          { nombre: 'Antena', distM: 35, rlDb: 19 }
        ]
      },
      // DUT para el analizador de redes: filtro paso banda de la estacion
      dut: { nombre: 'Filtro TX 2.1 GHz', fcHz: 2.14e9, anchoHz: 60e6, orden: 5, perdidaDb: 0.8, rlBandaDb: 20 }
    }
  };

  let idActual = 'wcdma-2100';
  let version = 0; // cambia cada vez que se modifica el escenario (invalida barridos en cache)

  function escenario() {
    return escenarios[idActual];
  }

  // ---------- Variacion temporal de los emisores ----------
  // Propiedades opcionales de un emisor:
  //   intermitente: { periodoS, ciclo, desfaseS }  encendido durante 'ciclo' (0..1) de cada periodo
  //   deriva:       { amplitudHz, periodoS }      la frecuencia oscila (p. ej. repetidor que oscila)
  //   fluctuacionDb: n                             la potencia varia +-n dB lentamente
  //   pim: { a, b, m, n, baseDbm, refA, refB }     producto de intermodulacion m*fa - n*fb de los
  //        emisores llamados a y b: sigue su frecuencia, sube m*dPa + n*dPb dB y desaparece si
  //        cualquiera de los dos se apaga
  const relojInicio = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
  // Reloj sustituible (pruebas): fijarReloj(() => segundos) o fijarReloj(null) para volver al real
  let relojFijo = null;
  function fijarReloj(fn) {
    relojFijo = typeof fn === 'function' ? fn : null;
    version += 1;
  }
  function tiempoS() {
    if (relojFijo) return relojFijo();
    const ahora = (global.performance && global.performance.now) ? global.performance.now() : Date.now();
    return (ahora - relojInicio) / 1000;
  }

  function esVariable(em) {
    return !!(em.intermitente || em.deriva || em.fluctuacionDb || em.pim);
  }

  //   armonicosDbc: [d2, d3, ...]                   armonicos en 2·f, 3·f... con d2, d3... dBc
  //        respecto a la portadora (distorsion del transmisor). Se generan como emisores extra
  //        que siguen a la portadora: si esta se apaga o cambia, sus armonicos tambien.
  function conArmonicos(emisores) {
    if (!emisores.some((em) => Array.isArray(em.armonicosDbc) && em.armonicosDbc.length)) return emisores;
    const lista = emisores.slice();
    emisores.forEach((em) => {
      if (!Array.isArray(em.armonicosDbc)) return;
      em.armonicosDbc.forEach((dbc, k) => {
        const orden = k + 2;
        if (!Number.isFinite(Number(dbc))) return;
        lista.push({
          nombre: `${em.nombre} (H${orden})`, tipo: em.tipo === 'cw' ? 'cw' : 'ruido', origen: em.origen,
          fcHz: em.fcHz * orden, anchoHz: (em.anchoHz || 0) * orden,
          potenciaDbm: em.potenciaDbm + Number(dbc), apagado: em.apagado, armonicoDe: em.nombre
        });
      });
    });
    return lista;
  }

  // Escenario con el estado de cada emisor en el instante t (por defecto, ahora)
  // (primero la variacion en el tiempo y despues los armonicos, que siguen a su portadora)
  function escenarioEfectivo(esc, t) {
    const e = esc || escenario();
    const variados = variarEmisores(e, t);
    const finales = conArmonicos(variados);
    return finales === e.emisores ? e : Object.assign({}, e, { emisores: finales });
  }

  function variarEmisores(e, t) {
    if (!e.emisores.some(esVariable)) return e.emisores;
    if (typeof t !== 'number') t = tiempoS();
    return e.emisores.map((em) => {
        if (!esVariable(em)) return em;
        const c = Object.assign({}, em);
        if (em.pim) {
          const a = e.emisores.find((x) => x.nombre === em.pim.a);
          const b = e.emisores.find((x) => x.nombre === em.pim.b);
          if (!a || !b || a.apagado || b.apagado) {
            c.apagado = true;
          } else {
            c.fcHz = em.pim.m * a.fcHz - em.pim.n * b.fcHz;
            c.potenciaDbm = em.pim.baseDbm + em.pim.m * (a.potenciaDbm - em.pim.refA) + em.pim.n * (b.potenciaDbm - em.pim.refB);
          }
        }
        if (em.intermitente) {
          const per = Math.max(0.05, em.intermitente.periodoS);
          const fase = (((t + (em.intermitente.desfaseS || 0)) % per) + per) % per / per;
          if (fase >= em.intermitente.ciclo) c.apagado = true;
        }
        if (em.deriva) c.fcHz = em.fcHz + em.deriva.amplitudHz * Math.sin((2 * Math.PI * t) / Math.max(0.1, em.deriva.periodoS));
        if (em.fluctuacionDb) c.potenciaDbm = c.potenciaDbm + em.fluctuacionDb * Math.sin((2 * Math.PI * t) / 5.3 + (em.fcHz % 7));
        return c;
    });
  }

  // Un cambio en el escenario (generador) invalida los barridos guardados
  function notificarCambio() {
    version += 1;
  }

  function registrarEscenario(id, def) {
    escenarios[id] = def;
    version += 1;
  }

  function seleccionarEscenario(id) {
    if (!escenarios[id]) return false;
    idActual = id;
    version += 1;
    return true;
  }

  // Segmentos de densidad espectral plana [a, b] Hz con densidad p (mW/Hz)
  function segmentosEmisor(e) {
    const pTotal = dbmAMw(e.potenciaDbm);
    if (e.tipo === 'cw') return [];
    const w = Math.max(1, e.anchoHz);
    const p = pTotal / w;
    const a = e.fcHz - w / 2;
    const b = e.fcHz + w / 2;
    const segs = [{ a, b, p }];
    if (e.tipo === 'banda' && typeof e.aclrDbc === 'number') {
      // Fuga a 1.er y 2.o canal adyacente (regeneracion espectral del amplificador)
      const p1 = p * Math.pow(10, e.aclrDbc / 10);
      const p2 = p * Math.pow(10, (e.aclrDbc - 15) / 10);
      segs.push({ a: b, b: b + w, p: p1 }, { a: a - w, b: a, p: p1 });
      segs.push({ a: b + w, b: b + 2 * w, p: p2 }, { a: a - 2 * w, b: a - w, p: p2 });
    }
    return segs;
  }

  // Potencia (mW) que capta un filtro RBW gaussiano centrado en fHz.
  // Devuelve por separado la de tonos (determinista) y la de señales tipo ruido.
  function potenciaEnRbw(fHz, rbwHz, esc) {
    const e = esc || escenarioEfectivo();
    const sigma = rbwHz / (2 * Math.sqrt(2 * Math.LN2));
    let cw = 0;
    let ruidosa = 0;
    e.emisores.forEach((em) => {
      if (em.apagado) return;
      if (em.tipo === 'cw') {
        const d = fHz - em.fcHz;
        if (Math.abs(d) < 8 * sigma) cw += dbmAMw(em.potenciaDbm) * Math.exp(-(d * d) / (2 * sigma * sigma));
        return;
      }
      segmentosEmisor(em).forEach((s) => {
        if (fHz < s.a - 8 * sigma || fHz > s.b + 8 * sigma) return;
        const frac = phi((s.b - fHz) / sigma) - phi((s.a - fHz) / sigma);
        ruidosa += s.p * sigma * Math.sqrt(2 * Math.PI) * frac;
      });
    });
    return { cw, ruidosa };
  }

  // Potencia total (mW) de los emisores dentro de [f1, f2] Hz (integral exacta)
  function potenciaBanda(f1Hz, f2Hz, esc) {
    const e = esc || escenarioEfectivo();
    let total = 0;
    e.emisores.forEach((em) => {
      if (em.apagado) return;
      if (em.tipo === 'cw') {
        if (em.fcHz >= f1Hz && em.fcHz <= f2Hz) total += dbmAMw(em.potenciaDbm);
        return;
      }
      segmentosEmisor(em).forEach((s) => {
        const a = Math.max(s.a, f1Hz);
        const b = Math.min(s.b, f2Hz);
        if (b > a) total += s.p * (b - a);
      });
    });
    return total;
  }

  // Potencia total de todos los emisores (mW): lo que ve un sensor de banda ancha
  function potenciaTotal(esc) {
    return potenciaBanda(0, 1e12, esc);
  }

  // Ruido propio del analizador (DANL) en dBm/Hz, segun atenuador y preamplificador.
  // -141.8 dBm/Hz sin preamplificador es un valor tipico; la mejora de 16 dB del preamplificador
  // es una aproximacion (el manual no da cifras).
  function danlDbmHz(estado) {
    const att = Math.max(0, Number(estado.atenuacionDb) || 0);
    return -141.8 + att - (estado.preamp ? 16 : 0);
  }

  const parsearHz = U.parsearHz;

  // Barrido de espectro: n puntos entre inicioHz y finHz (dBm por punto)
  // Simula filtro RBW, ruido, filtro de video (VBW) y detector.
  function barrido(estado, inicioHz, finHz, n, semilla) {
    const esc = escenarioEfectivo();
    const rnd = crearAleatorio(semilla);
    const rbw = Math.max(1, parsearHz(estado.rbw, 30e3));
    const vbw = Math.max(1, parsearHz(estado.vbw, 300e3));
    const ruidoMw = dbmAMw(danlDbmHz(estado) + 10 * Math.log10(rbw * ENBW_GAUSS));
    const detector = estado.detector || 'Auto Peak';
    const paso = n > 1 ? (finHz - inicioHz) / (n - 1) : 0;
    // Submuestras por pixel para no perder señales estrechas entre pixeles
    const nSub = Math.max(1, Math.min(12, Math.ceil(Math.abs(paso) / (rbw / 2))));
    const nMuestras = Math.max(nSub, 4);
    // Filtro de video: VBW < RBW promedia el ruido
    const mVideo = Math.max(1, Math.min(20, Math.round(rbw / vbw)));
    // La entrada siempre ve el escenario activo; para "desconectar" se usa un escenario sin emisores
    const sinSenal = false;

    function exponencialPromediada() {
      let s = 0;
      for (let k = 0; k < mVideo; k++) s += -Math.log(rnd());
      return s / mVideo;
    }

    const salida = new Array(n);
    for (let i = 0; i < n; i++) {
      const f0 = inicioHz + i * paso;
      let max = -Infinity;
      let min = Infinity;
      let suma = 0;
      let muestraCentral = 0;
      for (let k = 0; k < nMuestras; k++) {
        const fk = nMuestras === 1 ? f0 : f0 + paso * ((k + 0.5) / nMuestras - 0.5);
        const p = sinSenal ? { cw: 0, ruidosa: 0 } : potenciaEnRbw(fk, rbw, esc);
        const v = p.cw + (p.ruidosa + ruidoMw) * exponencialPromediada();
        if (v > max) max = v;
        if (v < min) min = v;
        suma += v;
        if (k === Math.floor(nMuestras / 2)) muestraCentral = v;
      }
      let valor;
      if (detector === 'Max Peak' || detector === 'Auto Peak' || detector === 'Quasi Peak') valor = max;
      else if (detector === 'Min Peak') valor = min;
      else if (detector === 'Sample') valor = muestraCentral;
      else valor = suma / nMuestras; // RMS y Average
      salida[i] = mwADbm(valor);
    }
    return salida;
  }

  // Zero span (manual 5.2.1.5): potencia en la frecuencia central a lo largo del tiempo.
  // n puntos repartidos en el sweep time que termina en el instante actual; cada punto ve
  // los emisores tal como estan en su instante (rafagas, deriva, fluctuacion).
  function barridoTiempo(estado, fHz, n, semilla) {
    const rnd = crearAleatorio(semilla);
    const rbw = Math.max(1, parsearHz(estado.rbw, 30e3));
    const vbw = Math.max(1, parsearHz(estado.vbw, 300e3));
    const ruidoMw = dbmAMw(danlDbmHz(estado) + 10 * Math.log10(rbw * ENBW_GAUSS));
    const mVideo = Math.max(1, Math.min(20, Math.round(rbw / vbw)));
    const swtS = Math.max(1e-6, (Number(estado.tiempoBarridoMs) || 100) / 1000);
    const fin = tiempoS();
    const inicio = fin - swtS;
    const salida = new Array(n);
    for (let i = 0; i < n; i++) {
      const t = inicio + (n > 1 ? (swtS * i) / (n - 1) : 0);
      const p = potenciaEnRbw(fHz, rbw, escenarioEfectivo(null, t));
      let s = 0;
      for (let k = 0; k < mVideo; k++) s += -Math.log(rnd());
      salida[i] = mwADbm(p.cw + (p.ruidosa + ruidoMw) * (s / mVideo));
    }
    return salida;
  }

  // ---------- Analizador de redes: DUT (filtro paso banda tipo Butterworth) ----------
  function s21Db(fHz, esc) {
    const d = (esc || escenario()).dut;
    if (!d) return -100;
    const x = (2 * (fHz - d.fcHz)) / d.anchoHz;
    return -d.perdidaDb - 10 * Math.log10(1 + Math.pow(x * x, d.orden));
  }

  function s11Db(fHz, esc) {
    const d = (esc || escenario()).dut;
    if (!d) return 0;
    // Reflexion: lo que el filtro sin perdidas no deja pasar, mas un minimo de adaptacion en banda.
    // La perdida de insercion es disipativa: no se refleja.
    const t = Math.pow(10, (s21Db(fHz, esc) + d.perdidaDb) / 10);
    const gBanda = Math.pow(10, -d.rlBandaDb / 10);
    const g = Math.min(1, Math.max(gBanda, 1 - t) + gBanda * 0.3 * Math.sin(fHz / 7e6) ** 2);
    return 10 * Math.log10(g);
  }

  // Respuesta compleja del DUT (analizador de redes vectorial).
  // Butterworth de orden n llevado a paso banda: x = 2(f - fc)/BW, H(jx) = 1 / prod(jx - p_k),
  // con los polos p_k en el semicirculo izquierdo. |H|^2 = 1/(1 + x^2n), igual que s21Db.
  // Se suma el retardo de las lineas de entrada/salida del filtro (retardoNs, por defecto 1.5 ns).
  function dutComplejo(fHz, esc) {
    const d = (esc || escenario()).dut;
    if (!d) return { s21: { re: 0, im: 0 }, s11: { re: 1, im: 0 } };
    const n = d.orden;
    const x = (2 * (fHz - d.fcHz)) / d.anchoHz;
    let re = 1;
    let im = 0;
    for (let k = 1; k <= n; k++) {
      const ang = (Math.PI * (2 * k + n - 1)) / (2 * n);
      const pr = Math.cos(ang);
      const pi = Math.sin(ang);
      const fr = -pr;
      const fi = x - pi;
      // factor (jx - p_k) = fr + j fi; se multiplica el denominador acumulado
      const nr = re * fr - im * fi;
      const ni = re * fi + im * fr;
      re = nr;
      im = ni;
    }
    const mod2 = re * re + im * im;
    const il = Math.pow(10, -d.perdidaDb / 20);
    const tau = ((d.retardoNs || 1.5) * 1e-9);
    const fl = -2 * Math.PI * fHz * tau;
    // H = 1/den
    const hr = re / mod2;
    const hi = -im / mod2;
    const s21 = {
      re: il * (hr * Math.cos(fl) - hi * Math.sin(fl)),
      im: il * (hr * Math.sin(fl) + hi * Math.cos(fl))
    };
    // Reflexion: magnitud de s11Db y fase girada 90 grados respecto a la transmision (red sin perdidas)
    const gMag = Math.pow(10, s11Db(fHz, esc) / 20);
    const faseT = Math.atan2(s21.im, s21.re);
    const faseR = faseT + Math.PI / 2 + fl;
    const s11 = { re: gMag * Math.cos(faseR), im: gMag * Math.sin(faseR) };
    return { s21, s11 };
  }

  // ---------- Cable y antena: reflexion y DTF ----------
  // Modelos de cable (velocidad de propagacion y perdida a 1 GHz en dB/100 m; perdida ~ sqrt(f))
  const modelosCable = {
    'LCF12-50J': { nombre: 'LCF12-50J (1/2")', velocidad: 0.88, perdida1GHz: 10.9 },
    'LCF78-50JA': { nombre: 'LCF78-50JA (7/8")', velocidad: 0.89, perdida1GHz: 4.1 },
    'RG213': { nombre: 'RG-213', velocidad: 0.66, perdida1GHz: 26.0 },
    'Usuario': { nombre: 'Modelo de usuario', velocidad: 0.85, perdida1GHz: 10.0 }
  };

  function perdidaCableDbPorM(modeloId, fHz) {
    const m = modelosCable[modeloId] || modelosCable['LCF12-50J'];
    return (m.perdida1GHz / 100) * Math.sqrt(Math.max(fHz, 1e6) / 1e9);
  }

  // Coeficiente de reflexion complejo visto en el puerto a la frecuencia fHz
  function gammaCable(fHz, modeloId, esc) {
    const cab = (esc || escenario()).cable;
    const m = modelosCable[modeloId || cab.modelo] || modelosCable['LCF12-50J'];
    const alfa = perdidaCableDbPorM(modeloId || cab.modelo, fHz);
    let re = 0;
    let im = 0;
    cab.reflexiones.forEach((r) => {
      const mag = Math.pow(10, -r.rlDb / 20) * Math.pow(10, -(2 * alfa * r.distM) / 20);
      const fase = (-4 * Math.PI * fHz * r.distM) / (C_LUZ * m.velocidad);
      re += mag * Math.cos(fase);
      im += mag * Math.sin(fase);
    });
    return { re, im };
  }

  // Perdida de retorno (dB, positiva) frente a la frecuencia
  function perdidaRetornoDb(fHz, modeloId, esc) {
    const g = gammaCable(fHz, modeloId, esc);
    const mag = Math.max(1e-5, Math.hypot(g.re, g.im));
    return -20 * Math.log10(mag);
  }

  // DTF: |Gamma| frente a la distancia, con la resolucion que da el span de barrido.
  // Cada reflexion aparece como un pico de anchura c*v/(2*span) (ventana tipo sinc^2).
  function dtfGamma(distanciasM, spanHz, fCentroHz, modeloId, esc) {
    const cab = (esc || escenario()).cable;
    const m = modelosCable[modeloId || cab.modelo] || modelosCable['LCF12-50J'];
    const res = (C_LUZ * m.velocidad) / (2 * Math.max(spanHz, 1e6));
    const alfa = perdidaCableDbPorM(modeloId || cab.modelo, fCentroHz);
    return distanciasM.map((x) => {
      let suma = 0;
      cab.reflexiones.forEach((r) => {
        const mag = Math.pow(10, -r.rlDb / 20) * Math.pow(10, -(2 * alfa * r.distM) / 20);
        const u = (x - r.distM) / res;
        const s = Math.abs(u) < 1e-9 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u);
        suma += mag * s * s;
      });
      return Math.max(suma, 1e-4);
    });
  }

  global.FSH4Senal = {
    // escenario
    escenario,
    escenarioEfectivo,
    notificarCambio,
    tiempoS,
    fijarReloj,
    escenarios: () => escenarios,
    idEscenario: () => idActual,
    version: () => version,
    registrarEscenario,
    seleccionarEscenario,
    // espectro
    barrido,
    barridoTiempo,
    potenciaEnRbw,
    potenciaBanda,
    potenciaTotal,
    danlDbmHz,
    parsearHz,
    ENBW_GAUSS,
    // redes y cable
    s21Db,
    s11Db,
    dutComplejo,
    gammaCable,
    modelosCable,
    perdidaCableDbPorM,
    perdidaRetornoDb,
    dtfGamma,
    // utilidades
    dbmAMw,
    mwADbm,
    crearAleatorio,
    C_LUZ
  };
})(window);
