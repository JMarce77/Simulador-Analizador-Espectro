/* Carta de Smith del analizador de redes (manual 9.5.1.1): solo en reflexion vectorial,
 * marcadores moviles con los formatos de Marker Mode, impedancia de referencia y zoom. */
(function () {
  'use strict';
  const { prueba, esperar, igual, cerca } = window.FSH4Pruebas;
  const A = window.FSH4Ayudas;
  const E = A.E;
  const M = () => window.FSH4Modos;
  const Est = () => window.FSH4Estado;
  const cfg = () => M().ajustes().NA.cfg;

  // NA vectorial, Reflection Port 1 y formato Smith Chart con las teclas
  function smith() {
    A.modo(1);
    A.sk(0); A.elegir('Vector');
    A.sk(2); A.elegir('Reflection Port 1');
    A.sk(3); A.elegir('Smith Chart');
    igual(cfg().formato, 'Smith Chart', 'formato Smith Chart');
  }

  // Γ medido (sistema de 50 Ω) de una impedancia Z
  function gamma(zr, zi) {
    const nr = zr - 50;
    const dr = zr + 50;
    const d = dr * dr + zi * zi;
    return { re: (nr * dr + zi * zi) / d, im: (zi * dr - nr * zi) / d };
  }

  prueba('Smith: solo para medidas vectoriales de reflexion (manual 9.5.1)', () => {
    smith();
    A.sk(2); A.elegir('Transmission Fwd');
    igual(cfg().formato, 'Magnitude', 'al pasar a transmision deja la carta de Smith');
    A.sk(3);
    esperar(A.opciones().every((o) => o.indexOf('Smith') < 0), 'en transmision no se ofrece: ' + A.opciones().join('|'));
    window.FSH4Menus.cancelar();
    A.sk(2); A.elegir('Reflection Port 2');
    A.sk(3);
    esperar(A.opciones().some((o) => o.indexOf('Smith Chart') >= 0), 'en reflexion (S22) si');
    window.FSH4Menus.cancelar();
    A.sk(0); A.elegir('Scalar');
    A.sk(3);
    esperar(A.opciones().every((o) => o.indexOf('Smith') < 0), 'en escalar no hay carta de Smith');
    window.FSH4Menus.cancelar();
  });

  prueba('Smith: el marcador sigue a la tecla MARKER y a su frecuencia', () => {
    smith();
    A.tecla('btn-marker');
    esperar(E().marcadores.length === 1, 'MARKER activa M1');
    Est().actualizar({ marcadores: [{ id: 1, tipo: 'M', indice: 100 }], marcadorActivoId: 1 });
    const a = M().lineasMkrSmith()[0];
    Est().actualizar({ marcadores: [{ id: 1, tipo: 'M', indice: 500 }], marcadorActivoId: 1 });
    const b = M().lineasMkrSmith()[0];
    esperar(/^M1: /.test(a) && a !== b, `el marcador se mueve: "${a}" -> "${b}"`);
    const r = window.FSH4Util.rangoFisicoHz(E());
    const f500 = r.inicio + 500 * (r.fin - r.inicio) / 630;
    esperar(b.indexOf(window.FSH4Util.frecuenciaHz(f500)) >= 0, `frecuencia del indice 500 en "${b}"`);
    esperar(/Ω/.test(b) && /[nµp]?[HF]$/.test(b), 'R + jX con inductancia o capacidad: ' + b);
    // Marcador delta: distancia en frecuencia al M1
    Est().actualizar({ marcadores: [{ id: 1, tipo: 'M', indice: 500 }, { id: 2, tipo: 'D', indice: 530 }] });
    esperar(/^D2: Δ/.test(M().lineasMkrSmith()[1]), 'delta: ' + M().lineasMkrSmith()[1]);
    A.traza();
  });

  prueba('Smith: Marker Mode con los 7 formatos del manual y R + jX por defecto', () => {
    smith();
    A.tecla('btn-marker');
    esperar(/Marker\s*Mode/.test(A.softkeys()[5]), 'softkey Marker Mode: ' + A.softkeys()[5]);
    A.sk(5);
    const ops = A.opciones();
    M().FORMATOS_MKR_SMITH.forEach((f) => esperar(ops.some((o) => o.indexOf(f) >= 0), 'falta ' + f));
    esperar(ops.some((o) => /^\[X\] R \+ jX/.test(o)), 'R + jX marcado por defecto: ' + ops.join('|'));
    esperar(ops.some((o) => /^Ref Impedance: 50/.test(o)), 'Ref Impedance 50 Ω por defecto');
    A.elegir('dB Mag + Phase');
    igual(cfg().smithMkr, 'dB Mag + Phase', 'formato elegido');
    esperar(/ dB .*°$/.test(M().lineasMkrSmith()[0]), 'dB y fase: ' + M().lineasMkrSmith()[0]);
    // Fuera de la carta de Smith la softkey vuelve a ser Marker Function
    A.modo(0);
    A.tecla('btn-marker');
    esperar(/Marker\s*Function/.test(A.softkeys()[5]), 'en Spectrum: ' + A.softkeys()[5]);
  });

  prueba('Smith: valores de los formatos de marcador y conversion a L o C', () => {
    const f = 1e9;
    const c50 = { zRefOhm: 50, smithMkr: 'R + jX' };
    const conFormato = (fmt, z0) => Object.assign({}, c50, { smithMkr: fmt, zRefOhm: z0 || 50 });
    // 50 + j31.42 Ω a 1 GHz: 5 nH
    let t = M().valorMkrSmith(c50, gamma(50, 2 * Math.PI * f * 5e-9), f);
    esperar(/50\.00 Ω \+ j31\.42 Ω\s+5\.00 nH/.test(t), 'inductancia: ' + t);
    // 50 - j31.83 Ω a 1 GHz: 5 pF
    t = M().valorMkrSmith(c50, gamma(50, -1 / (2 * Math.PI * f * 5e-12)), f);
    esperar(/50\.00 Ω - j31\.83 Ω\s+5\.00 pF/.test(t), 'capacidad: ' + t);
    // Γ = 0.5: -6.02 dB, 50 %, 0.5 + j0, Z = 150 Ω, normalizada 3
    const g = { re: 0.5, im: 0 };
    esperar(/^-6\.02 dB\s+0\.00°$/.test(M().valorMkrSmith(conFormato('dB Mag + Phase'), g, f)), 'dB Mag + Phase');
    esperar(/^50\.00 %/.test(M().valorMkrSmith(conFormato('Lin Mag + Phase'), g, f)), 'Lin Mag + Phase');
    esperar(/^0\.5000 \+ j0\.0000$/.test(M().valorMkrSmith(conFormato('Real + Imag'), g, f)), 'Real + Imag');
    esperar(/^3\.000 \+ j0\.000$/.test(M().valorMkrSmith(conFormato('(R + jX)/Z0'), g, f)), '(R + jX)/Z0');
    esperar(/^0\.333 \+ j0\.000$/.test(M().valorMkrSmith(conFormato('(G + jB)/Z0'), g, f)), '(G + jB)/Z0');
    esperar(/^6\.67 mS/.test(M().valorMkrSmith(conFormato('G + jB'), g, f)), 'G + jB en siemens: ' + M().valorMkrSmith(conFormato('G + jB'), g, f));
    // Con Z0 = 150 Ω esa carga queda adaptada (centro de la carta)
    const gr = M().gammaRef(g, 150);
    cerca(Math.hypot(gr.re, gr.im), 0, 1e-9, 'adaptada con la impedancia de referencia');
    esperar(/^1\.000 \+ j0\.000$/.test(M().valorMkrSmith(conFormato('(R + jX)/Z0', 150), g, f)), 'normalizada a 150 Ω');
  });

  prueba('Smith: Ref Impedance se teclea en Marker Mode (1 mΩ a 10 kΩ)', () => {
    smith();
    A.tecla('btn-marker');
    A.sk(5); A.elegir('Ref Impedance');
    A.teclear('75');
    igual(cfg().zRefOhm, 75, 'Z0 = 75 Ω');
    A.sk(5); A.elegir('Ref Impedance');
    A.teclear('99999');
    igual(cfg().zRefOhm, 10000, 'limitada a 10 kΩ');
    A.traza();
  });

  prueba('Smith: zoom 2x/4x/8x con Move X/Y y Zoom Active (TRACE > Zoom)', () => {
    smith();
    A.tecla('btn-trace');
    igual(A.softkeys()[1], 'Zoom', 'TRACE ofrece Zoom con la carta de Smith');
    A.sk(1);
    igual(E().menuActivo, 'Zoom', 'submenu de zoom');
    A.traza();   // dibuja el rectangulo de la ventana
    A.sk(0); A.elegir('4x');
    igual(cfg().zoomFactor, '4x', 'factor 4x');
    A.sk(1); A.teclear('30');
    igual(cfg().zoomX, 30, 'Move X 30 %');
    A.sk(2); A.teclear('80');
    igual(cfg().zoomY, 50, 'Move Y limitado a 50 %');
    A.sk(3);
    igual(cfg().zoomOn, true, 'Zoom Active');
    A.traza();
    A.sk(3);
    igual(cfg().zoomOn, false, 'Zoom Active otra vez lo desactiva');
    // En Spectrum, TRACE sigue con Detector
    A.modo(0);
    A.tecla('btn-trace');
    igual(A.softkeys()[1], 'Detector', 'Spectrum conserva Detector');
  });
})();
