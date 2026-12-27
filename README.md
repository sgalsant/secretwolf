# SecretWolf

Juego de papeles ocultos para 5 a 10 personas con **un solo móvil** que pasa de mano en mano.
Los Campesinos eligen cada ronda Alcalde y Alguacil mientras los Lobos infiltrados protegen al Lobo Alfa.

**Jugar:** https://sgalsant.github.io/secretwolf/

HTML, CSS y JavaScript sin dependencias ni compilación: también funciona abriendo `index.html`.

- `REGLAS.md`: reglas y decisiones de diseño.
- `CONEXION.md`: propuesta para jugar con un móvil por persona (sin implementar).
- `bocetos/`: bocetos de las pantallas, de un solo móvil y de un móvil por persona.
- `js/motor.js`: reglas del juego. `js/app.js`: interfaz. `js/textos.js` y `js/dibujos.js`: textos e ilustraciones.

## Pruebas

```
node --test pruebas/motor.test.js
node pruebas/secretos.js      # nadie ve lo que no le toca (necesita Playwright)
node pruebas/interfaz.js      # partidas completas (necesita Playwright)
```

## Publicar una versión

Los cambios en `main` no se publican. Al publicar una release, GitHub Actions pasa las pruebas y
despliega esa etiqueta en GitHub Pages. Solo hace falta una vez: *Settings → Pages → Source: GitHub Actions*.

## Licencia

Mecánica basada en *Secret Hitler*, de Mike Boxleiter, Tommy Maranges y Mac Schubert. Adaptación no
oficial, con nombre, textos y dibujos propios, bajo
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es), sin uso comercial.
Las tipografías Passion One, Figtree y Patrick Hand se distribuyen con la SIL Open Font License 1.1.
