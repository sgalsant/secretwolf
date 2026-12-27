# SecretWolf — reglas de conexión (un móvil por persona)

Propuesta previa a la implementación. Las reglas del juego no cambian: son las de `REGLAS.md`.
Aquí se define cómo se conectan los móviles, qué ve cada uno y qué pasa cuando algo falla.
Los bocetos están en `bocetos/bocetos-sala.png`.

## 1. Idea general

```
 móvil de Ana ──┐
 móvil de Bruno ─┼── sala (servidor) ── guarda la partida y decide qué ve cada cual
 móvil de Carla ─┘
```

- **El servidor manda.** Tiene la partida completa y usa el mismo motor (`js/motor.js`). Los móviles
  solo piden jugadas y pintan lo que reciben.
- **Cada móvil recibe solo lo suyo.** Lo que una persona no debe saber no se le envía: no está ni oculto en su móvil.
- **El modo de un solo móvil se mantiene** igual que ahora, y funciona sin servidor.

## 2. La sala

| Punto | Regla |
|---|---|
| Crear | Quien crea la sala es el **anfitrión**. Juega como los demás y no ve nada extra |
| Entrar | Con un **QR** que se lee con la cámara del móvil, o escribiendo un **código de 4 letras** (sin letras que se confundan) |
| Identificarse | Solo un nombre, distinto de los demás. Sin cuentas ni contraseñas |
| Jugadores | De 5 a 10. Con menos no se puede empezar |
| Orden de turno | El de la mesa. El anfitrión lo ajusta antes de empezar |
| Empezar | Lo pulsa el anfitrión. Desde ese momento **no entra nadie más** |
| Anfitrión | Puede ordenar, expulsar antes de empezar, cancelar la partida y dejar libre un sitio (sección 6) |
| Terminar | Al acabar se puede jugar otra con los mismos, o cerrar la sala |

## 3. Qué ve cada móvil

| Dato | Quién lo recibe |
|---|---|
| Tablero, Luna, turno, crónica, desterrados | Todos |
| Tu papel y lo que sabes de los demás | Solo tú |
| Quién ha votado ya | Todos |
| Qué ha votado cada uno | Todos, a la vez y solo cuando ha votado el último |
| Las 3 órdenes | Solo el Alcalde |
| Las 2 órdenes | Solo el Alguacil |
| La orden aprobada | Todos, a la vez |
| Las descartadas | Nadie más, ni siquiera al final |
| Equipo de la persona registrada, órdenes oteadas | Solo el Alcalde |
| Todos los papeles | Todos, al terminar. Si se cancela, no se revelan |

## 4. Cada fase

| Fase | Quién actúa | Qué ven los demás |
|---|---|---|
| Papeles | Todos a la vez | Quién falta por verlo |
| Propuesta | Alcalde | El tablero y «Ana está eligiendo Alguacil» |
| Votación | Todos los no desterrados, a la vez | Quién falta por votar |
| Sesión | Alcalde y luego Alguacil | «En sesión: silencio» |
| Rechazo | Alguacil lo pide, Alcalde responde | Que se ha pedido y la respuesta |
| Poder | Alcalde | Qué poder es y a quién se aplica, nunca el resultado secreto |

- **El voto se puede cambiar** mientras falte alguien por votar. Al votar, la pantalla deja de mostrar qué elegiste.
- **Los avisos** (resultado, orden aprobada, Luna llena) salen en todos los móviles. Cada cual cierra el suyo y nadie espera a los demás.
- **Quien es desterrado** sigue viendo lo público, pero no puede actuar. No recibe ningún secreto.

## 5. Secretos en el propio móvil

- El papel, un registro y un oteo se siguen viendo al **mantener pulsado 3 segundos**: los de al lado también miran.
- «Mi papel» está siempre a mano. Desaparecen la cortina, el código personal y el pasar el móvil.
- Todos los papeles tienen el mismo formato y color, como ahora.
- El servidor comprueba cada jugada: no se puede actuar fuera de turno ni en nombre de otra persona.

## 6. Cuando algo falla

| Qué pasa | Regla |
|---|---|
| Se bloquea el móvil, se recarga la página o se pierde la cobertura | Al volver, se reconecta solo a **su mismo sitio** |
| Alguien está desconectado | A los 10 segundos, los demás ven quién falta |
| Le tocaba actuar | **La partida le espera.** No hay límite de tiempo ni juega nadie por esa persona |
| Se queda sin batería o cambia de móvil | El anfitrión **deja libre su sitio** y se ocupa desde otro móvil con el código de la sala. Se avisa en todos los móviles y queda en la crónica, porque quien lo ocupe verá su papel |
| Se va y no vuelve | Su sitio lo ocupa otra persona, o el anfitrión cancela |
| Se va el anfitrión | Tras 1 minuto pasa a serlo la siguiente persona conectada. La partida no se para |
| Doble toque o mensaje repetido | Cuenta una vez: cada jugada lleva el número de la situación a la que responde |
| Hay versión nueva a mitad de partida | El móvil que tenga una versión distinta de la del servidor avisa de que hay que recargar |
| El servidor no responde | Se dice claramente y se ofrece el modo de un solo móvil |

## 7. Privacidad y duración

- Se guardan solo los nombres escritos y la partida. Ni cuentas, ni correos, ni estadísticas.
- La sala se borra al cerrarla, 30 minutos después de terminar la partida o tras 2 horas sin actividad.
- El dueño de la cuenta de Cloudflare podría, con conocimientos técnicos, mirar una partida en curso. No se
  escribirá ningún secreto en los registros del servidor, pero esa posibilidad no se puede eliminar del todo.
- En el móvil solo se guarda la llave de su sitio, que caduca con la sala.
- Los códigos se generan al azar y hay un límite de intentos, para que nadie entre probando.

## 8. Parte técnica

- **Servidor:** un Worker de Cloudflare con un Durable Object por sala y WebSocket con hibernación.
- **Reutiliza** `js/motor.js` sin cambios. Lo nuevo es una función que, dada la partida y una persona, devuelve solo lo que puede ver.
- **La web** sigue en GitHub Pages y se conecta al Worker. Solo se aceptan conexiones desde la web del juego.
- **Enlace del QR:** `https://sgalsant.github.io/secretwolf/#sala-ABCD`.
- **El QR** se dibuja en el propio móvil, sin pedirlo a otro servicio.
- **Despliegue:** el Worker se publicaría desde este repositorio. Hace falta conectarlo una vez en Cloudflare.
- **Pruebas:** la principal, revisar todos los mensajes que recibe cada móvil en partidas al azar y comprobar
  que ninguno contiene algo que esa persona no deba saber. Además, partidas con varios móviles emulados,
  desconexiones y jugadas fuera de turno.

## 9. Fases

1. Sala, entrada, partida completa y reconexión.
2. Dejar libre un sitio y relevo del anfitrión.
3. Opcional: dos personas en un mismo móvil, con cortina y código, para quien no tenga móvil.

## 10. Por decidir

1. **Desconectados:** ¿la partida espera siempre (propuesto) o se pone un límite de tiempo?
2. **Quien no tiene móvil:** ¿basta con el modo de un solo móvil o interesa la fase 3?
3. **Luna:** ¿vuelve a cero al elegirse un gobierno, como dice el PDF (ahora), o al aprobarse una orden?
