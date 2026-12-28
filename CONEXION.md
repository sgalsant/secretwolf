# SecretWolf — reglas de conexión (un móvil por persona)

Las reglas del juego no cambian: son las de `REGLAS.md`.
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
| Crear | Solo quien tiene la **clave para crear salas** (sección 8). Quien crea la sala es el **anfitrión**: juega como los demás y no ve nada extra |
| Entrar | Con un **QR** que se lee con la cámara del móvil, o escribiendo un **código de 4 letras** (sin letras que se confundan) |
| Identificarse | Solo un nombre, distinto de los demás. Sin cuentas ni contraseñas |
| Jugadores | De 5 a 10. Con menos no se puede empezar |
| Orden de turno | El de la mesa. El anfitrión lo ajusta antes de empezar y entre partidas: toca a alguien y luego el puesto al que pasa |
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
- Las órdenes no aparecen solas: quien gobierna pulsa «Ver mis órdenes», y se tapan al salir de la aplicación o tras medio minuto sin tocar.
- «Mi papel» está siempre a mano. Desaparecen la cortina, el código personal y el pasar el móvil.
- Todos los papeles tienen el mismo formato y color, como ahora.
- El servidor comprueba cada jugada: no se puede actuar fuera de turno ni en nombre de otra persona.

## 6. Cuando algo falla

| Qué pasa | Regla |
|---|---|
| Se bloquea el móvil, se recarga la página o se pierde la cobertura | Al volver, se reconecta solo a **su mismo sitio** |
| Alguien está desconectado | Si la partida le espera, a los 10 segundos los demás ven quién es. Si el móvil se apaga de golpe, el servidor tarda hasta un minuto en notarlo |
| Le tocaba actuar | **La partida le espera.** No hay límite de tiempo ni juega nadie por esa persona |
| Se queda sin batería o cambia de móvil | El anfitrión **deja libre su sitio** y se ocupa desde otro móvil con el código de la sala. Se avisa en todos los móviles y queda en la crónica, porque quien lo ocupe verá su papel |
| Se va y no vuelve | «Dejar mi sitio», en el menú, lo deja libre. Lo ocupa otra persona, o el anfitrión cancela |
| Se va el anfitrión | Tras 1 minuto pasa a serlo la siguiente persona conectada. La partida no se para. Quien creó la sala recupera el mando en cuanto vuelve, salvo que haya dejado su sitio |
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

## 8. Seguridad del servidor

| Riesgo | Protección |
|---|---|
| Que cualquiera cree salas | Hace falta el secreto `CLAVE` del Worker (12 caracteres o más). Sin él configurado **no puede crear nadie**. Se compara sin dar pistas por el tiempo de respuesta, y solo lo recuerda el móvil de quien lo escribió |
| Entrar en salas ajenas probando códigos | 30 intentos por minuto desde cada conexión a Internet, y no se entra con la partida empezada |
| Conectarse sin tener sitio | Se rechaza antes de abrir la conexión con la sala: no guarda nada ni ocupa hueco. Una sala que no existe y una llave falsa responden igual |
| Llenar una sala de conexiones | Una por sitio: la nueva sustituye a la anterior. 120 conexiones por minuto desde cada Internet |
| Bombardear desde un sitio válido | Más de 40 mensajes en 10 segundos cortan la conexión. Los mensajes de más de 400 caracteres, también |
| Peticiones enormes | Se deja de leer a los 400 caracteres |
| Usarlo desde otra web | Solo se atiende a `sgalsant.github.io` |
| Salas olvidadas | Se borran solas (sección 7) |

**Lo que queda fuera de nuestro control.** Lo que rechaza **nuestro servidor** ya ha contado como uso; lo que bloquea
**Cloudflare** antes de llegar a él, [no cuenta](https://developers.cloudflare.com/workers/observability/metrics-and-analytics/).

- Con la dirección `workers.dev` actúa la protección automática de Cloudflare contra ataques masivos, pero no se pueden añadir reglas propias.
  Un ataque más lento podría agotar las 100.000 peticiones diarias del [plan gratuito](https://developers.cloudflare.com/workers/platform/limits/),
  que son **de toda la cuenta**. Las salas dejarían de funcionar hasta las 00:00 UTC, sin coste. El modo de un solo móvil seguiría funcionando.
- Con un **dominio propio** en Cloudflare se puede añadir una regla de límite por dirección IP, que bloquea antes de que cuente. El plan
  gratuito incluye [una, con periodos de 10 segundos](https://developers.cloudflare.com/learning-paths/application-security/rate-limiting/features/).
  Habría que desactivar entonces la dirección `workers.dev`, que se saltaría la regla.
- Para que un ataque no afecte a otros proyectos, una cuenta de Cloudflare aparte.

## 9. Parte técnica

- **Servidor:** un Worker de Cloudflare con un Durable Object por sala y WebSocket con hibernación.
- **Reutiliza** `js/motor.js` sin cambios. Lo nuevo es una función que, dada la partida y una persona, devuelve solo lo que puede ver.
- **La web** sigue en GitHub Pages y se conecta al Worker. Solo se aceptan conexiones desde la web del juego.
- **Enlace del QR:** `https://sgalsant.github.io/secretwolf/#sala-ABCD`.
- **El QR** se dibuja en el propio móvil, sin pedirlo a otro servicio.
- **Despliegue:** al publicar una release, el servidor pasa a la rama `publicado`, que despliega Cloudflare. Los pasos están en `README.md`.
- **Pruebas:** la principal cambia, en partidas al azar, todo lo que una persona no puede saber y comprueba que
  su móvil recibe exactamente lo mismo. Además, partidas con varios móviles emulados,
  desconexiones y jugadas fuera de turno.

## 10. Decisiones

- La partida **espera siempre** a quien está desconectado, sin límite de tiempo (27-12-2026).
- Si alguien no tiene móvil, se usa el modo de un solo móvil. Compartir uno entre dos queda para más adelante.
- La Luna vuelve a cero al elegirse un gobierno, como dice el reglamento de partida.
- Por ahora, las salas solo las crea el dueño del juego.
