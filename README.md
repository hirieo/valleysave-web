# ValleySave · Web

Web del proyecto ValleySave: portada, páginas legales (privacidad, términos y borrado de datos) y página 404.
ValleySave sincroniza partidas de Stardew Valley entre dispositivos con tu propio Google Drive.

Sitio: https://valleysave.hirieo.com

## Estructura

```
index.html            portada
privacy.html          política de privacidad (es y en en el propio HTML)
terms.html            términos de uso (es y en)
data-deletion.html    borrado de datos (es y en)
404.html              página de error (rutas absolutas desde la raíz)
css/fonts.css         @font-face de las fuentes autoalojadas
css/styles.css        tokens y estilos
js/valley.js          fondo estacional en canvas
js/season.js          estación y selector de puntos
js/i18n.js            motor de idiomas (14); carga js/i18n/<código>.js bajo demanda
js/i18n/              textos por idioma (es, en, de, eu, fr, it, ja, ko, pt, ru, th, uk, zh, zh-Hant)
js/langsel.js         selector de idioma (lista de cristal)
js/disclosure.js      desplegables accesibles y preguntas frecuentes con animación
js/demo.js            demo simulada (sin red ni inicio de sesión)
js/variants.js        variantes de diseño para revisión: solo con ?opciones en la URL
js/legal.js           oculta el idioma no elegido en las páginas legales
js/main.js            arranque, menú, entradas al hacer scroll
assets/               iconos, fuentes e imágenes
CNAME, .nojekyll, robots.txt, sitemap.xml
```

Idiomas: la portada y el menú están en 14 idiomas. Las páginas legales están en español e inglés; en los demás idiomas se muestra la versión inglesa con un aviso.

Sin frameworks, sin dependencias y sin paso de compilación: HTML, CSS y JavaScript.
Las páginas legales llevan todo el texto en el HTML; sin JavaScript se ven los dos idiomas, el español primero.

## Probar en local

Desde esta carpeta:

```
python -m http.server 8000
```

Abre http://localhost:8000. La página 404 usa rutas absolutas, así que solo se ve bien servida desde la raíz del sitio.

## Despliegue

GitHub Pages, desde la rama principal y la raíz del repositorio. `CNAME` fija el dominio `valleysave.hirieo.com`
y `.nojekyll` desactiva Jekyll.

## Licencias

- Código de esta web: MIT (ver `LICENSE`).
- La app (repositorio `valleysave-app`): Polyform Noncommercial 1.0.0.
- Fuentes: Bodoni Moda y Fira Code, bajo licencia SIL Open Font License 1.1. Los textos están en `assets/fonts/OFL-BodoniModa.txt` y `assets/fonts/OFL-FiraCode.txt`.
