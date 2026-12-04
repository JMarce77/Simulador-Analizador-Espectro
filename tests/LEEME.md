# Pruebas automáticas

```
powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1          # resultado en la consola
npm test                                                            # lo mismo, con Node.js instalado
powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1 -Abrir   # además abre la página de pruebas
```

Necesita Microsoft Edge. El script monta una copia de `app/carcasa_fsh4.html` con los
scripts de esta carpeta y la ejecuta sin ventana. Sale con código 0 si no hay fallos.

- `pruebas.js`: el marco de pruebas (`prueba`, `pendiente`, `esperar`, `igual`, `cerca`, `entre`, `nota`, `fijarTiempo`).
  Antes de cada prueba se hace PRESET, se recrean los escenarios del generador y se fijan
  el reloj de los emisores (t = 0 s) y la semilla del ruido, así que los resultados son siempre iguales.
- `ayudas.js`: atajos para pulsar softkeys y teclas, elegir opciones y leer la pantalla.
- `prueba_*.js`: las pruebas. Cualquier fichero nuevo con ese nombre se incluye solo.

`pendiente(...)` marca un fallo conocido: se informa pero no hace fallar la batería.
Cuando se corrige, la batería avisa ("ya funciona") para convertirlo en `prueba(...)`.

## Perfil de rendimiento

```
powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1 -Perfil          # tiempos en la consola
powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1 -Perfil -Abrir   # y en el navegador con ventana
```

Carga `perfil.js` en lugar de las pruebas. Con la sugerencia de cada escenario del catálogo aplicada, mide:
- la mediana y el máximo de 15 fotogramas completos (barrido nuevo y dibujo);
- el barrido solo, en el modo Spectrum;
- los espectrogramas llenos, Zero Span con ráfagas y el Full Span del emplazamiento multibanda.

Referencia en Edge sin ventana (paso 10 del plan):

| Caso | Antes | Ahora |
|---|---|---|
| Barrido del emplazamiento multibanda | 17 ms | 1 ms |
| Full Span | 27 ms | 1.5 ms |
| Espectrograma lleno del Interference Analyzer | 11 ms (picos de 125 ms) | 1 ms |
| Spectrum > Spectrogram | 6 ms | 0.7 ms |

El máximo de los espectrogramas llenos puede salir de 100 a 370 ms. No es el simulador: `perfil.js` dibuja
cientos de fotogramas seguidos sin dejar que el navegador los muestre, y el canvas acumula operaciones hasta
vaciarlas de golpe. Con un fotograma de pantalla entre barrido y barrido, como en el uso real, el máximo
queda en unos 3.5 ms (auditoría del 3/12/2026).

## Sesión guardada

La pagina de pruebas define `window.FSH4_PRUEBAS = true`: asi el simulador no recupera la sesion guardada en el navegador ni guarda nada (`app/js/persistencia.js`). Las pruebas de persistencia usan un almacen en memoria (`FSH4Persistencia.usarAlmacen`).
