# Instalar el simulador en Android (app web instalable)

El simulador es una app web instalable (PWA): `app/manifest.webmanifest` le da nombre, icono y
pantalla completa, y `app/sw.js` guarda los ficheros en el dispositivo para usarlo sin conexión.

## 1. Publicarlo en una dirección https

Android solo instala apps web servidas por `https` (o desde `localhost`). Lo más sencillo es
GitHub Pages:

1. Crea un repositorio en GitHub y sube este proyecto (el manual PDF no se sube: está en
   `.gitignore` y es un documento de Rohde & Schwarz).
2. En el repositorio: *Settings › Pages › Build and deployment › Source: GitHub Actions*. El
   flujo `.github/workflows/pages.yml` publica la carpeta `app/` en cada push a `main` que la
   cambie (o a mano desde la pestaña *Actions*).
3. Al cabo de un minuto queda en `https://<usuario>.github.io/<repositorio>/` (la raíz abre el
   simulador).

Sirve igual cualquier hosting de páginas estáticas (Netlify, Cloudflare Pages...): se publica
solo el contenido de `app/`.

## 2. Instalarlo en el móvil o la tableta

1. Abre la dirección en Chrome para Android.
2. Menú ⋮ › **Instalar app** (o «Añadir a pantalla de inicio»).
3. Ábrelo una vez con conexión: a partir de ahí funciona también sin ella.

## Actualizaciones

Con conexión, la app siempre carga la versión publicada y actualiza su copia. Si añades o
quitas ficheros, añádelos a la lista `FICHEROS` de `app/sw.js` y sube `VERSION` (`fsh4-v2`...).
Las pruebas (`tests\ejecutar.ps1`) avisan si la página carga un fichero que `sw.js` no guarda.

## Limitaciones

- Los enlaces al manual (`Manual x.y · p. N`) abren el PDF oficial en la web de Rohde & Schwarz
  (el sitio publicado no incluye el PDF local). Hace falta conexión, y Chrome para Android
  descarga los PDF en lugar de mostrarlos, así que no salta a la página citada: está indicada
  en el propio enlace (`p. N`).
- **En vertical** (móvil o tableta) la carcasa ocupa el ancho de la pantalla y abajo hay una
  barra con «Ayuda · Práctica» y «Generador RF». Cada panel se abre como hoja inferior, debajo de
  la carcasa, para poder pulsar las teclas mientras se lee la guía (uno cada vez).
- **En horizontal** se usan los paneles laterales, como en el PC. En un móvil en horizontal la
  carcasa queda pequeña: es más cómodo en vertical.
- En un móvil las teclas son pequeñas (el frontal es el del equipo real, a escala). Si hace
  falta, se puede ampliar con dos dedos.
- Por la wifi de casa (`http://IP-del-PC:8765`) se puede abrir, pero no instalar: no es https.
