# Pruebas automáticas

```
powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1          # resultado en la consola
powershell -ExecutionPolicy Bypass -File tests\ejecutar.ps1 -Abrir   # además abre la página de pruebas
```

Necesita Microsoft Edge. El script monta una copia de `carcasa_fsh4.html` con los
scripts de esta carpeta y la ejecuta sin ventana. Sale con código 0 si no hay fallos.

- `pruebas.js`: el marco de pruebas (`prueba`, `pendiente`, `esperar`, `igual`, `cerca`, `entre`, `nota`, `fijarTiempo`).
  Antes de cada prueba se hace PRESET, se recrean los escenarios del generador y se fijan
  el reloj de los emisores (t = 0 s) y la semilla del ruido, así que los resultados son siempre iguales.
- `ayudas.js`: atajos para pulsar softkeys y teclas, elegir opciones y leer la pantalla.
- `prueba_*.js`: las pruebas. Cualquier fichero nuevo con ese nombre se incluye solo.

`pendiente(...)` marca un fallo conocido: se informa pero no hace fallar la batería.
Cuando se corrige, la batería avisa ("ya funciona") para convertirlo en `prueba(...)`.
