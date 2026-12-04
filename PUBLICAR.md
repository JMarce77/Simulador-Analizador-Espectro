# Instalar el simulador en Android (app web instalable) y en Windows (Electron)

El simulador es una app web instalable (PWA): `manifest.webmanifest` le da nombre, icono y
pantalla completa, y `sw.js` guarda los ficheros en el dispositivo para usarlo sin conexión.

## 1. Publicarlo en una dirección https

Android solo instala apps web servidas por `https` (o desde `localhost`). Lo más sencillo es
GitHub Pages:

1. Crea un repositorio en GitHub y sube este proyecto (el manual PDF no se sube: está en
   `.gitignore` y es un documento de Rohde & Schwarz).
2. En el repositorio: *Settings › Pages › Build and deployment › Deploy from a branch*, rama
   `main`, carpeta `/ (root)`.
3. Al cabo de un minuto queda en `https://<usuario>.github.io/<repositorio>/` (la raíz abre el
   simulador).

Sirve igual cualquier hosting de páginas estáticas (Netlify, Cloudflare Pages...).

## 2. Instalarlo en el móvil o la tableta

1. Abre la dirección en Chrome para Android.
2. Menú ⋮ › **Instalar app** (o «Añadir a pantalla de inicio»).
3. Ábrelo una vez con conexión: a partir de ahí funciona también sin ella.

## Actualizaciones

Con conexión, la app siempre carga la versión publicada y actualiza su copia. Si añades o
quitas ficheros, añádelos a la lista `FICHEROS` de `sw.js` y sube `VERSION` (`fsh4-v2`...).
Las pruebas (`tests\ejecutar.ps1`) avisan si la página carga un fichero que `sw.js` no guarda.

## Limitaciones

- Los enlaces al manual (`Manual x.y · p. N`) apuntan al PDF local: en el sitio publicado no
  estará, salvo que lo sustituyas por la descarga oficial del fabricante.
- La interfaz está pensada para pantallas grandes: en tableta horizontal se ve bien; en un
  móvil la carcasa queda pequeña y los paneles laterales ocupan casi toda la pantalla.
- Por la wifi de casa (`http://IP-del-PC:8765`) se puede abrir, pero no instalar: no es https.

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

- `Simulador-FSH4-Setup-1.0.0.exe`: instalador (por usuario, sin permisos de administrador;
  crea accesos en el escritorio y en el menú Inicio, y se desinstala desde *Configuración ›
  Aplicaciones*).
- `Simulador-FSH4-Portable-1.0.0.exe`: un solo ejecutable que no se instala (para un USB).

`npm start` abre la app sin empaquetar (para probar cambios). Al cambiar el simulador hay que
volver a ejecutar `npm run dist`; para distinguir las versiones, sube `version` en
`package.json`.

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
