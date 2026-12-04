# App de escritorio para Windows (Electron)

`package.json` y `escritorio/main.js` empaquetan el mismo simulador como programa de Windows,
sin navegador ni servidor y sin conexión. Incluye el manual PDF: los enlaces `Manual x.y · p. N`
lo abren en su página, en una ventana propia.

## Generar el instalador

Hace falta [Node.js](https://nodejs.org) (versión LTS). En la carpeta del proyecto:

```powershell
npm install
npm run dist
```

En `dist\` quedan:

- `Simulador-FSH4-Setup-<versión>.exe`: instalador (por usuario, sin permisos de administrador;
  crea accesos en el escritorio y en el menú Inicio, y se desinstala desde *Configuración ›
  Aplicaciones*).
- `Simulador-FSH4-Portable-<versión>.exe`: un solo ejecutable que no se instala (para un USB).

`npm start` abre la app sin empaquetar (para probar cambios). Al cambiar el simulador hay que
volver a ejecutar `npm run dist`; para distinguir las versiones, sube `version` en
`package.json` y en `app/js/utilidades.js` (`VERSION`; las pruebas avisan si no coinciden).

## Uso

- **F11**: pantalla completa. **Ctrl+R**: recargar. **Ctrl+Shift+I**: herramientas de desarrollo.
- La sesión (ajustes del analizador y del generador) se guarda en
  `%APPDATA%\Simulador FSH4`, como en el navegador.
- Las capturas y los escenarios exportados preguntan dónde guardarlos.

## Notas

- Windows SmartScreen avisa la primera vez («Windows protegió su PC») porque el ejecutable no
  está firmado con un certificado: *Más información › Ejecutar de todas formas*.
- `node_modules\` (≈ 400 MB) y `dist\` no van al control de versiones (`.gitignore`). Como la
  carpeta está en OneDrive, conviene marcarlas como «Liberar espacio» o generar el instalador en
  una copia fuera de OneDrive.
- Si `npm install` deja `node_modules\electron\dist` vacío (falla al descomprimir dentro de
  OneDrive), descomprime a mano el zip de
  `%LOCALAPPDATA%\electron\Cache` en esa carpeta y crea `node_modules\electron\path.txt` con el
  texto `electron.exe`.
