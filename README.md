# SecretWolf

Juego de papeles ocultos para 5 a 10 personas, con **un solo móvil** que pasa de mano en mano o con **un móvil por persona**.
Los Campesinos eligen cada ronda Alcalde y Alguacil mientras los Lobos infiltrados protegen al Lobo Alfa.

**Jugar:** https://sgalsant.github.io/secretwolf/ (se puede instalar en el móvil con el botón «Instalar»; la luna
de la portada lleva un código QR para compartirlo)

HTML, CSS y JavaScript sin dependencias ni compilación: también funciona abriendo `index.html`.

- `REGLAS.md`: reglas y decisiones de diseño.
- `CONEXION.md`: cómo funciona el modo de un móvil por persona: conexión, privacidad y seguridad.
- `prueba/`: [banco de pruebas](https://sgalsant.github.io/secretwolf/prueba/) con todos los móviles de una sala en la misma página.
- `manifest.webmanifest`, `sw.js`, `js/instalar.js` e `iconos/`: instalación como aplicación y uso sin conexión. Un archivo nuevo del juego hay que añadirlo también a la lista de `sw.js`.
- `montar.sh`: prepara la web que se publica.
- `bocetos/`: bocetos de las pantallas, de un solo móvil y de un móvil por persona.
- `js/motor.js`: reglas del juego. `js/app.js`: interfaz. `js/textos.js` y `js/dibujos.js`: textos e ilustraciones.
- `js/sala.js` y `js/qr.js`: modo de un móvil por persona. `servidor/` y `wrangler.jsonc`: su servidor, en Cloudflare.

## Pruebas

```
node --test pruebas/motor.test.js pruebas/sala.test.mjs
node pruebas/secretos.js      # nadie ve lo que no le toca (necesita Playwright)
node pruebas/interfaz.js      # partidas completas (necesita Playwright)
node pruebas/salas.js         # un móvil por persona; dentro explica cómo arrancar el servidor local
node pruebas/banco.js         # el banco de pruebas
node pruebas/instalar.js      # instalación, uso sin conexión y cambio de versión
node pruebas/musica.js        # la canción de la victoria
```

## Publicar una versión

Los cambios en `main` no se publican. Al publicar una release, GitHub Actions pasa las pruebas y
despliega esa etiqueta en GitHub Pages. Solo hace falta una vez: *Settings → Pages → Source: GitHub Actions*.

## Servidor de las salas

La release también actualiza la rama `publicado`, que contiene solo el servidor. Para ponerlo en marcha, una vez:

1. En Cloudflare, *Workers & Pages → Create → Import a repository*: este repositorio, con el nombre `secretwolf`.
   Rama de producción `publicado`, orden de despliegue `npx wrangler deploy` y sin compilar otras ramas (*Settings → Build*, desmarcar *Enable Preview Builds*).
2. En el Worker, *Settings → Variables and Secrets*: añadir `CLAVE`, de tipo **Secret**, con 12 caracteres o más.
   Es la que se pide para crear salas. No se escribe nunca en el repositorio. Para cambiarla, basta con editarla ahí.

La dirección del servidor está en `js/sala.js` (`SERVIDOR_SALAS`).

## Licencia

Mecánica basada en *Secret Hitler*, de Mike Boxleiter, Tommy Maranges y Mac Schubert. Adaptación no
oficial, con nombre, textos y dibujos propios, bajo
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es), sin uso comercial.
La canción de la victoria (`audio/bella-ciao.mp3`) es *Bella Ciao*, de [FiftySounds](https://www.fiftysounds.com), con su
[licencia propia](https://www.fiftysounds.com/music-license.html): exige citarlos donde suene y no permite redistribuir la pista por separado.
Las tipografías Passion One, Figtree y Patrick Hand se distribuyen con la SIL Open Font License 1.1.
