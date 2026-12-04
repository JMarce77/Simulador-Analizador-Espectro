/* Perfil de rendimiento en un navegador real (Edge sin ventana):
 *   powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1 -Perfil
 * Mide, con la sugerencia de cada escenario del catalogo aplicada:
 *   - barrido: el modelo de señal solo (FSH4Senal.barrido / fuente del modo)
 *   - pantalla: un fotograma completo (barrido nuevo + dibujo)
 * y aparte los espectrogramas llenos (200 lineas) y Zero Span.
 * El resultado se escribe en <pre id="resultado">. */
(function (global) {
  'use strict';
  const A = global.FSH4Ayudas;
  const Gr = global.FSH4Grafica;
  const Gen = global.FSH4Generador;
  const Est = global.FSH4Estado;
  const lineas = [];
  let semilla = 1000;

  function tiempos(fn, n) {
    fn();                                           // calentamiento (JIT)
    const t = [];
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      fn();
      t.push(performance.now() - t0);
    }
    t.sort((a, b) => a - b);
    return { mediana: t[Math.floor(n / 2)], max: t[n - 1] };
  }
  const fmt = (x) => x.toFixed(1).padStart(7);
  const fotograma = () => { Gr.fijarSemilla(++semilla); Gr.renderizar(); };

  function fila(nombre, extra) {
    const p = tiempos(fotograma, 15);
    lineas.push(`${nombre.padEnd(34)} pantalla ${fmt(p.mediana)} ms (max ${fmt(p.max)})${extra || ''}`);
  }

  function ejecutar() {
    lineas.push('Navegador: ' + navigator.userAgent.replace(/^.*?(Edg\/[\d.]+|Chrome\/[\d.]+).*$/, '$1'));
    lineas.push('');
    Gen.catalogo().forEach((c) => {
      Gen.seleccionar(c.id);
      Gen.aplicarSugerencia(c.id);
      const e = Est.obtener();
      let extra = '';
      if (e.modo === 'SPECTRUM') {
        const r = global.FSH4Util.rangoFisicoHz(e);
        const ini = r.inicio;
        const fin = r.fin;
        const b = tiempos(() => global.FSH4Senal.barrido(e, ini, fin, Gr.PUNTOS_TRAZA, ++semilla), 15);
        extra = `   barrido ${fmt(b.mediana)} ms`;
      }
      fila(`${c.id} [${e.modo}]`, extra);
    });

    lineas.push('');
    // Espectrogramas llenos
    Gen.seleccionar('inhibidor');
    Gen.aplicarSugerencia('inhibidor');                 // Interference Analyzer
    for (let i = 0; i < 210; i++) fotograma();
    fila('IA espectrograma lleno');
    Gen.seleccionar('wcdma-2100');
    Gen.aplicarSugerencia('wcdma-2100');
    A.tecla('btn-meas'); A.sk(0); A.elegir('Spectrogram');
    for (let i = 0; i < 210; i++) fotograma();
    fila('Spectrum > Spectrogram lleno');
    A.tecla('btn-meas'); A.sk(0); A.elegir('Spectrum');
    // Zero span con un emisor variable (rafagas)
    Gen.seleccionar('laboratorio-libre');
    Gen.aplicarSugerencia('laboratorio-libre');
    Gen.escenario().emisores[0].intermitente = { periodoS: 2, ciclo: 0.5 };
    Gen.notificarCambio();
    A.tecla('btn-span'); A.sk(2);
    fila('Zero Span (rafagas)');
    // Span completo con todos los emisores del emplazamiento multibanda
    Gen.seleccionar('emplazamiento-multibanda');
    A.tecla('btn-span'); A.sk(1);
    fila('Full Span, emplazamiento multibanda');

    const pre = document.createElement('pre');
    pre.id = 'resultado';
    pre.textContent = lineas.join('\n');
    document.body.appendChild(pre);
  }

  try {
    ejecutar();
  } catch (err) {
    const pre = document.createElement('pre');
    pre.id = 'resultado';
    pre.textContent = lineas.join('\n') + '\nERROR: ' + (err && err.stack || err);
    document.body.appendChild(pre);
  }
})(window);
