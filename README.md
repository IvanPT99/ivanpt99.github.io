# ivanpt99.github.io

Portfolio personal. HTML, CSS y JavaScript nativo, sin dependencias externas ni CDNs: todo (fuentes incluidas) se sirve desde el propio repositorio.

## Estructura

```
index.html            Estructura de la página
styles/main.css       Estilos (tema oscuro y claro con variables CSS)
js/content.js         TODO el contenido: textos ES/EN, proyectos, experiencia, stack
js/main.js            Render, i18n, modal de proyecto, visor, tema y formulario
js/carousel.js        Carrusel ligero (scroll-snap, swipe, arrastre, teclado)
vendor/fonts/         Archivo variable, peso y anchura (woff2, licencia OFL)
media/projects/<id>/  Capturas de cada proyecto en WebP
```

## Editar contenido

Todo se edita en `js/content.js`:

- **Nuevo proyecto**: añade un objeto a `projects` con `type: "personal"` o `"work"`.
  Guarda las capturas en `media/projects/<id>/` (WebP, ~1600 px de ancho) y lístalas en `gallery`.
  Si no hay capturas, deja `gallery: []` y define `cover` (logo o texto).
- **Nuevo puesto**: añade un objeto al principio de `experience`. En `projects` puedes enlazar ids de proyectos.
- **Textos de la interfaz**: objeto `ui`, con versión `es` y `en`.

Enlace directo a un proyecto: `https://ivanpt99.github.io/#project-<id>`.

## Probar en local

Los módulos ES necesitan un servidor (no funcionan abriendo el archivo directamente):

```
python -m http.server 5510
```
