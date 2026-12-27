# SecretWolf — reglas procesadas

Documento previo a la implementación. Resume con palabras propias el reglamento en PDF
aportado (*Secret Hitler*, traducción de la A. C. Minas Tirith) y lo traduce a ambientaciones
originales. Las secciones 2 a 9 son la especificación del motor (`js/motor.js`).

## 1. Ambientaciones y equivalencias

La ambientación se elige al preparar la partida y solo cambia nombres, textos, dibujos y colores.
El resto del documento usa los nombres de la primera.

| En el reglamento (PDF) | Campesinos y lobos | Faro y niebla | En el código |
|---|---|---|---|
| Liberales | **Campesinos** | Faro | `pueblo` |
| Fascistas | **Lobos** | Niebla | `banda` |
| Hitler | **Lobo Alfa** | el Kraken | `jefe` |
| Presidente | **Alcalde** | Alcaldía | `alcaldia` |
| Canciller | **Alguacil** | Capitanía | `capitania` |
| Política liberal / fascista | **Orden campesina / lobuna** | Orden de Faro / de Niebla | `pueblo` / `banda` |
| Contador de elecciones | **Luna** | Marejada | `marejada` |
| Aprobación por la población | **Luna llena** | Temporal | `temporal` |
| ¡Ja! / ¡Nein! | Sí / No | Sí / No | `true` / `false` |
| Investigar lealtad | Registrar | Registrar | `registrar` |
| Elecciones especiales | Ceder el mando | Ceder el mando | `ceder` |
| Prever políticas | Otear | Otear | `otear` |
| Ejecución | Desterrar | Desterrar | `desterrar` |
| Derecho a veto | Rechazar las órdenes | Rechazar las órdenes | `rechazo` |

## 2. Objetivo

| Ganan los Campesinos | Ganan los Lobos |
|---|---|
| Se aprueban 5 órdenes campesinas | Se aprueban 6 órdenes lobunas |
| Se destierra al Lobo Alfa | El Lobo Alfa sale elegido Alguacil con 3 o más órdenes lobunas ya aprobadas |

## 3. Preparación

- De 5 a 10 jugadores, anotados en el orden en que están sentados (sentido horario).
- Mazo: 6 órdenes campesinas + 11 lobunas = 17, barajadas.
- Primer Alcalde al azar.

| Jugadores | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|
| Campesinos | 3 | 4 | 4 | 5 | 5 | 6 |
| Lobos (además del Lobo Alfa) | 1 | 1 | 2 | 2 | 3 | 3 |

**Quién sabe qué**

| Papel | 5–6 jugadores | 7–10 jugadores |
|---|---|---|
| Campesinos | Nada | Nada |
| Lobos | Quién es el Lobo Alfa | Quién es el Lobo Alfa y sus compañeros |
| Lobo Alfa | Quién es su compañero | Nada |

La ronda de «cerrad los ojos» no hace falta: cada cual lo lee en el móvil al ver su papel.

## 4. La ronda

```
Alcalde propone Alguacil → votación
   ├─ rechazada → Luna +1 → (si llega a 3: Luna llena) → siguiente ronda
   └─ aprobada → Luna a 0 → ¿Lobo Alfa de Alguacil con ≥3 lobunas? → ganan los Lobos
         └─ sesión: Alcalde roba 3 y descarta 1 → Alguacil recibe 2 y aprueba 1
               ├─ ¿5 campesinas o 6 lobunas? → fin
               ├─ ¿la casilla da un poder? → el Alcalde lo usa
               └─ siguiente ronda
```

1. **Alcalde.** El cargo pasa al siguiente jugador en sentido horario, saltando a los desterrados.
2. **Propuesta.** El Alcalde propone a otra persona para el cargo de Alguacil. No pueden serlo las
   dos personas del último gobierno elegido. Con 5 jugadores solo queda excluido el último Alguacil.
3. **Votación.** Votan todos los no desterrados, candidatos incluidos, y se revela a la vez.
   Hace falta **más de la mitad** de síes; el empate es rechazo.

## 5. Luna y Luna llena

- Cada gobierno rechazado suma 1. Con 3 llega la **Luna llena**: se aprueba la primera orden del mazo.
- Esa orden **no** da poder, pero sí puede terminar la partida.
- Tras la Luna llena, cualquiera vuelve a poder ser Alguacil.
- La Luna vuelve a 0 tras la Luna llena o cuando se elige un gobierno.

## 6. Sesión de órdenes

- El Alcalde mira 3 órdenes en secreto y descarta 1; el Alguacil mira las otras 2, descarta 1 y aprueba la otra.
- Los descartes no se enseñan nunca. Alcalde y Alguacil callan durante la sesión; después pueden contar la verdad o mentir.
- Si al terminar quedan menos de 3 cartas, se barajan junto con los descartes.

## 7. Poderes del Alcalde

Se activan al aprobar una orden lobuna en sesión, según la casilla que ocupe:

| Orden lobuna | 5–6 jugadores | 7–8 jugadores | 9–10 jugadores |
|---|---|---|---|
| 1.ª | — | — | Registrar |
| 2.ª | — | Registrar | Registrar |
| 3.ª | Otear | Ceder el mando | Ceder el mando |
| 4.ª | Desterrar | Desterrar | Desterrar |
| 5.ª | Desterrar + se activa el rechazo | ídem | ídem |
| 6.ª | Ganan los Lobos | Ganan los Lobos | Ganan los Lobos |

- **Registrar.** Ve en secreto el **equipo** (no el papel) de alguien aún no registrado. El Lobo Alfa aparece como Lobos.
- **Ceder el mando.** Elige a cualquier otra persona como próximo Alcalde. Después el turno sigue donde iba.
- **Otear.** Ve en secreto las 3 primeras órdenes del mazo, sin cambiar el orden.
- **Desterrar.** Expulsa a alguien. Si es el Lobo Alfa, ganan los Campesinos. Si no, su papel **no** se revela; ya no habla, vota ni gobierna.

## 8. Rechazar las órdenes

Con 5 órdenes lobunas aprobadas, el Alguacil puede pedir el rechazo de las dos que recibe.

- Si el Alcalde acepta: se descartan ambas, la Luna sube 1 y pasa el turno.
- Si se niega: el Alguacil tiene que aprobar una de las dos.

## 9. Lo que el PDF no aclara y cómo se ha resuelto

| Punto | Decisión |
|---|---|
| **Qué poder hay en cada casilla** (está impreso en los tableros, no en el PDF) | La tabla de la sección 7, que es la de los tableros del juego de mesa |
| «Partida de 5 jugadores» al excluir para Alguacil | Se aplica también cuando **quedan** 5 o menos tras un destierro, como en el reglamento original |
| Cuándo vuelve a 0 la Luna | Como dice el PDF: al elegirse un gobierno. Por eso, un rechazo de órdenes la deja en 1 |
| Un gobierno que rechaza las órdenes, ¿cuenta para la exclusión? | Sí: cuenta el último gobierno **elegido** |
| Ceder el mando a alguien del último gobierno | Permitido: la exclusión solo afecta al cargo de Alguacil |
| Menos de 3 cartas tras una Luna llena o un rechazo | Se baraja igual, de modo que siempre hay 3 para robar u otear |

## 10. Adaptación a un solo móvil

- **Todo secreto va tras una cortina** («Pasa el móvil a X») y, salvo que se desactive, tras el
  **código personal** de cuatro cifras que cada cual elige al recibir su papel. Votar solo pide la cortina.
- **Código olvidado:** se puede cambiar, pero se avisa en el tablero y queda en la crónica.
- **Papel, registro y oteo** se ven al **mantener pulsado 3 segundos**, con cuenta atrás, y solo hasta que se suelta.
  Si se suelta antes de tiempo, no se ve nada.
- **Se tapa solo** al salir de la aplicación, al bloquear el móvil o tras 30 segundos sin tocar.
- **Un doble toque no abre la cortina**: el botón tarda 0,7 segundos en responder.
- La pantalla del papel tiene el **mismo formato para todos**, para no delatar a nadie por lo que tarda.
- **Votación**, a elegir al empezar: *con el pulgar* (cuenta atrás, todos a la vez, y se anota en
  el móvil) o *pasando el móvil* (cada voto en secreto y se revelan juntos).
- La partida se guarda en el móvil y se puede continuar tras cerrarla.

**Lo que no cubre:** la partida está en el almacenamiento del navegador sin cifrar. Quien conecte el
móvil a un ordenador y sepa usar las herramientas de desarrollo podría leerla.

## 11. Atribución

Mecánica basada en *Secret Hitler*, de Mike Boxleiter, Tommy Maranges y Mac Schubert,
publicado con licencia Creative Commons BY-NC-SA 4.0. Esta adaptación usa nombre, ambientación, textos
y dibujos propios, no es oficial y se comparte con la misma licencia (sin uso comercial).
