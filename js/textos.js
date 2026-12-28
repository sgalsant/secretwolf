/* Nombres y textos del juego, separados de la lógica para poder retocarlos. */
(function () {
  'use strict';
  const BASE = {
    titulo: 'SecretWolf',
    lema: 'Hay lobos en el concejo de la aldea.',
    dibujo: 'Una aldea al anochecer y, delante, un lobo disfrazado de oveja',
    historia: 'En el concejo de la aldea se han colado lobos con piel de cordero. Los <b>Campesinos</b> son mayoría y no saben quién es quién. Los <b>Lobos</b> se conocen y protegen a su jefe, <b>el Lobo Alfa</b>.',
    equipo: { pueblo: 'Campesinos', banda: 'Lobos' },
    gana: { pueblo: 'Ganan los Campesinos', banda: 'Ganan los Lobos' },
    ganaCorto: { pueblo: 'ganan los Campesinos', banda: 'ganan los Lobos' },
    sois: 'Campesinos',
    orden: { pueblo: 'orden campesina', banda: 'orden lobuna' }, ordenes: { pueblo: 'órdenes campesinas', banda: 'órdenes lobunas' },
    papel: { pueblo: 'Campesinos', banda: 'Lobos', jefe: 'Lobo Alfa' }, tuEquipo: 'Tu equipo son los Lobos.',
    jefe: { el: 'el Lobo Alfa', El: 'El Lobo Alfa', al: 'al Lobo Alfa', del: 'del Lobo Alfa' }, comoBanda: 'el Lobo Alfa aparece como Lobos',
    a: { n: 'Alcalde', el: 'el Alcalde', El: 'El Alcalde', al: 'al Alcalde', como: 'como Alcalde' },
    c: { n: 'Alguacil', el: 'el Alguacil', El: 'El Alguacil', al: 'al Alguacil', como: 'como Alguacil' },
    contador: 'Luna', elContador: 'la Luna', caos: 'Luna llena', elCaos: 'la Luna llena',
    final: { pueblo: 'Cinco órdenes campesinas: la aldea duerme tranquila.', banda: 'Seis órdenes lobunas: el monte ha bajado a la aldea.' },
  };

  /* Tabla de poderes para las reglas: sale del motor, para que nunca diga otra cosa que la partida. */
  function tablaPoderes(poder, o) {
    const grupos = [[5, '5 o 6'], [7, '7 u 8'], [9, '9 o 10']];
    const filas = [0, 1, 2, 3, 4].map(k => `<tr><th scope="row">${k + 1}.ª</th>${grupos.map(([n]) => {
      const p = window.Motor.poderes(n)[k];
      return `<td>${p ? poder[p].nombre : '—'}</td>`;
    }).join('')}</tr>`).join('');
    return `<table><caption>Poder de cada una de las ${o.banda}, según cuántos empezasteis</caption>
<thead><tr><th scope="col">Orden</th>${grupos.map(([, t]) => `<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${filas}</tbody></table>`;
  }

  /* Quién conoce a quién, también según el motor. */
  function tablaSaber(t) {
    const filas = [[5, '5 o 6'], [7, '7 u 8'], [9, '9 o 10']].map(([n, cuantos]) => {
      const { jugadores } = window.Motor.crear(Array.from({ length: n }, (_, i) => String(i))), jefe = jugadores.findIndex(j => j.papel === 'jefe');
      return `<tr><th scope="row">${cuantos}</th><td>${jugadores.filter(j => j.papel === 'banda').length}</td><td>${window.Motor.conoce({ jugadores }, jefe).length ? 'Sí' : '<b>No</b>'}</td></tr>`;
    }).join('');
    return `<table class="saber"><caption>Según cuántos empezáis</caption>
<thead><tr><th scope="col">Sois</th><th scope="col">${t.equipo.banda}, además ${t.jefe.del}</th><th scope="col">¿${t.jefe.El} sabe quiénes son?</th></tr></thead><tbody>${filas}</tbody></table>`;
  }

  function completar(t) {
    const { a, c, jefe, ordenes: o } = t;
    const poder = {
      registrar: { nombre: 'Registrar', hace: 'mira en secreto de qué equipo es alguien', pregunta: '¿a quién registras?', boton: 'Registrar a', nota: `Verás su equipo, no su papel: ${t.comoBanda}.` },
      otear: { nombre: 'Otear', hace: 'mira en secreto las tres próximas órdenes' },
      ceder: { nombre: 'Ceder el mando', hace: 'elige quién preside la próxima ronda', pregunta: '¿a quién cedes el mando?', boton: 'Ceder a', nota: 'Presidirá la próxima ronda. Después, el turno sigue por donde iba.' },
      desterrar: { nombre: 'Desterrar', hace: 'expulsa a alguien del pueblo', pregunta: '¿a quién destierras?', boton: 'Desterrar a', nota: `No se sabrá su papel, salvo que sea ${jefe.el}. En ese caso, ${t.ganaCorto.pueblo}.` },
    };
    return Object.assign({}, t, {
      papel: {
        pueblo: { nombre: t.papel.pueblo, meta: `Aprobad 5 ${o.pueblo} o desterrad ${jefe.al}.` },
        banda: { nombre: t.papel.banda, meta: `Aprobad 6 ${o.banda} o haced que ${jefe.el} salga elegido ${c.como}.` },
        jefe: { nombre: t.papel.jefe, meta: `${t.tuEquipo} Gánate la confianza y que te elijan ${c.como}.` },
      },
      poder,
      motivo: { 'ordenes-pueblo': t.final.pueblo, 'ordenes-banda': t.final.banda, 'jefe-elegido': `${jefe.El} ha salido elegido ${c.como}.`, 'jefe-desterrado': `${jefe.El} ha sido desterrado.` },
      compartir: 'Escanéalo con la cámara de otro móvil para abrir allí el juego.',
      musica: 'Música: <i>Bella Ciao</i>, de <a href="https://www.fiftysounds.com" target="_blank" rel="noopener">FiftySounds</a>.',
      instalar: `
<p>En iPhone y iPad se hace desde el navegador:</p>
<ol><li>Toca <b>Compartir</b>, el cuadrado con una flecha hacia arriba. Si no lo ves, está en el menú <b>···</b>.</li><li>Elige <b>Añadir a pantalla de inicio</b>.</li><li>Toca <b>Añadir</b>.</li></ol>
<p>El juego se abrirá desde su icono, a pantalla completa. Con un solo móvil, también sin conexión.</p>
<p class="nota">Para entrar en una sala desde la aplicación, escribe el código: el QR se abre en el navegador.</p>`,
      reglas: `
<h2>De qué va</h2><p>${t.historia}</p>
<h2>Cómo se gana</h2>
<ul><li><b>${t.equipo.pueblo}:</b> 5 ${o.pueblo}, o desterrar ${jefe.al}.</li><li><b>${t.equipo.banda}:</b> 6 ${o.banda}, o que ${jefe.el} salga elegido ${c.como} cuando ya hay 3 o más ${o.banda}.</li></ul>
<h2>Quién conoce a quién</h2>
<ul><li><b>${t.equipo.pueblo}:</b> no saben quién es nadie.</li>
<li><b>${t.equipo.banda}:</b> se conocen entre ellos y saben quién es ${jefe.el}.</li>
<li><b>${t.papel.jefe}:</b> depende de cuántos seáis. Con 5 o 6 sabe quién es su compañero. Con 7 o más juega a ciegas: los suyos le conocen, pero no sabe quiénes son.</li></ul>
${tablaSaber(t)}
<p>Cada cual lee lo que le toca saber al mirar su papel.</p>
<h2>Las órdenes</h2>
<p>Son las cartas del juego: las leyes que aprueba el concejo. Hay dos clases, y <b>cada orden aprobada acerca a su equipo a la victoria</b>.</p>
<div class="mini">${['pueblo', 'banda'].map(e => `<div class="carta">${window.Dibujos[e]}${t.equipo[e]}<small>${{ pueblo: 6, banda: 11 }[e]} en el mazo</small></div>`).join('')}</div>
<p>Cuando la mesa elige un gobierno, la orden sale así:</p>
<ol><li>${a.El} recibe las <b>3</b> primeras del mazo, las mira en secreto y <b>descarta 1</b>.</li>
<li>${c.El} recibe las <b>2</b> que quedan y <b>aprueba 1</b>. La otra se descarta.</li>
<li>La aprobada se enseña a todos y se queda en el tablero hasta el final. Las descartadas no se enseñan nunca.</li></ol>
<p><b>Ahí está la sospecha.</b> Hay casi el doble de ${o.banda}, así que a veces tocan tres y no queda otra que aprobar una. Si sale una ${t.orden.banda}, ¿fue mala suerte, la coló ${a.el} o la eligió ${c.el}? Solo ellos lo saben, y cualquiera de los dos puede mentir.</p>
<p>Cuando quedan menos de 3 en el mazo, se barajan con las descartadas. Las aprobadas no vuelven.</p>
<h2>Cada ronda</h2>
<ol><li>Preside la siguiente persona de la mesa (${a.n}), que propone a otra (${c.n}). Las dos del último gobierno elegido no pueden ser propuestas; si quedáis 5 o menos, solo se excluye a la última persona elegida ${c.como}.</li>
<li>Votáis todos a la vez. Hace falta más de la mitad de síes.</li>
<li>Si sale que no, avanza ${t.elContador} y preside la siguiente persona. Si sale que sí, el gobierno aprueba una orden. Mientras lo hace, los dos callan y no hacen gestos; después pueden contar la verdad o mentir.</li>
<li>Algunas ${o.banda} dan un poder ${a.al}.</li></ol>
<h2>Los poderes</h2>
<p>Los gana ${a.el} de esa ronda, sea del equipo que sea, cuando se aprueba una ${t.orden.banda} con poder. <b>Hay que usarlos en el momento:</b> no se guardan ni se pueden rechazar, y la ronda siguiente no empieza hasta entonces. Puede pedir consejo, pero decide a solas.</p>
<ul><li><b>Registrar:</b> mira en secreto de qué equipo es alguien, y luego cuenta la verdad o miente. No se puede registrar dos veces a la misma persona, y ${t.comoBanda}.</li>
<li><b>Otear:</b> mira en secreto las tres próximas órdenes, sin cambiarlas de sitio.</li>
<li><b>Ceder el mando:</b> elige quién preside la próxima ronda. Después, el turno sigue por donde iba.</li>
<li><b>Desterrar:</b> expulsa a alguien, que ya no habla, vota ni gobierna. Si era ${jefe.el}, ${t.ganaCorto.pueblo}; si no, su papel sigue en secreto.</li></ul>
${tablaPoderes(poder, o)}
<p>Las órdenes que salen por ${t.caos} no dan poder. Con la 5.ª, además, se pueden rechazar las órdenes, como se explica más abajo.</p>
<h2>${t.contador}</h2>
<p>Cada gobierno rechazado hace avanzar ${t.elContador}. Al tercero seguido llega ${t.elCaos}: se aprueba la primera orden del mazo, sin poder, y desaparecen las exclusiones para la siguiente propuesta.</p>
<h2>Rechazar las órdenes</h2>
<p>Con 5 ${o.banda}, ${c.el} puede pedir que se descarten las dos que recibe. Si ${a.el} acepta, avanza ${t.elContador}.</p>
<h2>Los secretos</h2>
<p><b>Con un solo móvil,</b> cada cual protege los suyos con un código de cuatro cifras. Lo secreto se tapa solo al soltar, al salir de la aplicación o tras medio minuto sin tocar. Si alguien cambia un código, el tablero lo avisa.</p>
<p><b>Con un móvil por persona,</b> a cada móvil solo llega lo que su dueño puede saber. Si se pierde la conexión, el sitio se guarda. Si alguien se queda sin batería, el anfitrión puede dejar libre su sitio desde el menú para que lo ocupe otro móvil, y se avisa a toda la mesa.</p>
<h2>Consejos</h2>
<ul><li>Decid todos que sois ${t.sois}. Quien lo sea de verdad perjudica a su equipo si finge lo contrario.</li><li>Quien defiende al pueblo gana con calma: preguntad y comparad versiones. Al otro equipo le convienen las prisas.</li><li>Fijaos en quién presidirá cuando toque un poder.</li></ul>
<p class="nota">Mecánica basada en <i>Secret Hitler</i>, de Mike Boxleiter, Tommy Maranges y Mac Schubert (CC BY-NC-SA 4.0). Adaptación no oficial, con nombre, ambientación, textos y dibujos propios, bajo la misma licencia.</p>`,
    });
  }
  window.Textos = completar(BASE);
})();
