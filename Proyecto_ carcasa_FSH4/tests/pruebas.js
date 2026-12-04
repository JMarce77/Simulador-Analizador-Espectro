/* Marco minimo de pruebas automaticas del simulador.
 *
 * Las pruebas se ejecutan dentro de la pagina real (carcasa_fsh4.html), en orden,
 * y antes de cada una el simulador vuelve a un estado conocido:
 *   - PRESET, todos los escenarios del generador recreados, escenario 'wcdma-2100'
 *   - reloj de los emisores fijo en t = 0 s (FSH4Senal.fijarReloj)
 *   - barrido continuo detenido y semilla del ruido en 0 (FSH4Grafica)
 * Asi cada ejecucion da exactamente los mismos resultados.
 *
 * API:
 *   prueba(nombre, fn)                 prueba normal: falla si fn lanza una excepcion
 *   pendiente(nombre, motivo, fn)      fallo conocido: se informa pero no hace fallar la bateria;
 *                                      si empieza a pasar se avisa para quitar la marca
 *   esperar(cond, msg), igual(a, b, msg), cerca(a, b, tol, msg), entre(v, min, max, msg)
 *   nota(texto)                        linea informativa bajo la prueba en curso
 *   fijarTiempo(s)                     cambia el instante simulado de los emisores
 *
 * Resultado: <pre id="resultado"> con una linea por prueba y una ultima linea
 *   RESUMEN total=N ok=N fallos=N pendientes=N
 * (tests/ejecutar.ps1 la lee para decidir el codigo de salida).
 */
(function (global) {
  'use strict';

  const lista = [];
  let notas = [];

  function prueba(nombre, fn) {
    lista.push({ nombre, fn, pendiente: null });
  }

  function pendiente(nombre, motivo, fn) {
    lista.push({ nombre, fn, pendiente: motivo || 'fallo conocido' });
  }

  function texto(v) {
    if (typeof v === 'number') return String(Math.round(v * 1e4) / 1e4);
    try { return JSON.stringify(v); } catch (e) { return String(v); }
  }

  function esperar(cond, msg) {
    if (!cond) throw new Error(msg || 'condicion falsa');
  }

  function igual(a, b, msg) {
    if (a !== b) throw new Error(`${msg || 'igual'}: esperado ${texto(b)}, obtenido ${texto(a)}`);
  }

  function cerca(a, b, tol, msg) {
    if (!(typeof a === 'number' && Math.abs(a - b) <= tol)) {
      throw new Error(`${msg || 'cerca'}: esperado ${texto(b)} ± ${tol}, obtenido ${texto(a)}`);
    }
  }

  function entre(v, min, max, msg) {
    if (!(typeof v === 'number' && v >= min && v <= max)) {
      throw new Error(`${msg || 'entre'}: esperado en [${min}, ${max}], obtenido ${texto(v)}`);
    }
  }

  function nota(t) {
    notas.push(String(t));
  }

  function fijarTiempo(s) {
    global.FSH4Senal.fijarReloj(() => s);
  }

  // Estado conocido antes de cada prueba
  function reiniciar() {
    if (global.FSH4Estado.obtener().encendido === false) throw new Error('el equipo esta apagado (PRESET no responde)');
    if (global.FSH4Menus.cancelar) global.FSH4Menus.cancelar();
    // PRESET conserva el modo activo (manual 3.3): primero se vuelve a Spectrum
    if (global.FSH4Estado.obtener().modo !== 'SPECTRUM') global.FSH4Modos.activar('SPECTRUM');
    global.FSH4Menus.restablecerPreferencias();   // un Preset Mode "User Defined" cambiaria PRESET
    document.getElementById('btn-preset').click();
    global.FSH4Generador.restaurarTodo();
    global.FSH4Generador.seleccionar('wcdma-2100');
    fijarTiempo(0);
    global.FSH4Grafica.pausarBarrido(true);
    global.FSH4Grafica.fijarSemilla(0);
    global.FSH4Grafica.renderizar();
    global.FSH4Grafica.limpiarErrorDibujo();
  }

  // El dibujo protegido no lanza excepciones: se consulta el error que haya registrado
  function comprobarDibujo() {
    const err = global.FSH4Grafica.ultimoErrorDibujo();
    if (err) {
      const e = new Error('error al dibujar la pantalla: ' + err.mensaje);
      e.stack = err.pila;
      throw e;
    }
  }

  function ejecutar() {
    const lineas = [];
    const cuenta = { total: 0, ok: 0, fallos: 0, pendientes: 0 };
    lista.forEach((p) => {
      cuenta.total += 1;
      notas = [];
      let error = null;
      try {
        reiniciar();
        p.fn();
        global.FSH4Grafica.renderizar();   // un fallo al dibujar tambien cuenta
        comprobarDibujo();
      } catch (e) {
        error = e;
      }
      if (p.pendiente) {
        if (error) {
          cuenta.pendientes += 1;
          lineas.push(`PENDIENTE  ${p.nombre}  [${p.pendiente}] ${error.message}`);
        } else {
          cuenta.fallos += 1;
          lineas.push(`FALLO      ${p.nombre}  [ya funciona: quitar la marca de pendiente]`);
        }
      } else if (error) {
        cuenta.fallos += 1;
        const pila = (error.stack || '').split('\n').slice(1, 3).map((l) => '             ' + l.trim()).join('\n');
        lineas.push(`FALLO      ${p.nombre}: ${error.message}` + (pila ? '\n' + pila : ''));
      } else {
        cuenta.ok += 1;
        lineas.push(`OK         ${p.nombre}`);
      }
      notas.forEach((n) => lineas.push('             · ' + n));
    });
    lineas.push(`RESUMEN total=${cuenta.total} ok=${cuenta.ok} fallos=${cuenta.fallos} pendientes=${cuenta.pendientes}`);

    // Deja el simulador en marcha normal por si se mira la pagina en un navegador
    global.FSH4Senal.fijarReloj(null);
    global.FSH4Grafica.pausarBarrido(false);

    const pre = document.createElement('pre');
    pre.id = 'resultado';
    pre.style.cssText = 'position:fixed;left:0;bottom:0;max-height:45vh;overflow:auto;margin:0;padding:8px;' +
      'background:#111;color:#ddd;font:12px Consolas,monospace;z-index:99;width:100%;box-sizing:border-box';
    pre.textContent = lineas.join('\n');
    document.body.appendChild(pre);
    if (global.console) global.console.log(pre.textContent);
  }

  global.FSH4Pruebas = { prueba, pendiente, esperar, igual, cerca, entre, nota, fijarTiempo, ejecutar, reiniciar };

  // Despues de que el simulador termine su propia inicializacion
  global.addEventListener('load', () => setTimeout(ejecutar, 0));
})(window);
