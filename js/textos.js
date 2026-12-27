/* Ambientaciones. Para añadir otra: copia un bloque de TEMAS, cambia sus textos,
   dale dibujos en dibujos.js y colores en estilos.css (data-tema). La lógica no se toca. */
(function () {
  'use strict';
  const TEMAS = {
    aldea: {
      titulo: 'SecretWolf', opcion: 'Campesinos y lobos', color: '#3a1726',
      lema: 'Hay lobos en el concejo de la aldea.',
      dibujo: 'Una aldea al anochecer y, delante, un lobo disfrazado de oveja',
      historia: 'En el concejo de la aldea se han colado lobos con piel de cordero. Los <b>Campesinos</b> son mayoría y no saben quién es quién. Los <b>Lobos</b> se conocen y protegen a su jefe, <b>el Lobo Alfa</b>.',
      equipo: { pueblo: 'Campesinos', banda: 'Lobos' },
      gana: { pueblo: 'Ganan los Campesinos', banda: 'Ganan los Lobos' },
      ganaCorto: { pueblo: 'ganan los Campesinos', banda: 'ganan los Lobos' },
      sois: 'Campesinos',
      orden: { pueblo: 'orden campesina', banda: 'orden lobuna' }, ordenes: { pueblo: 'órdenes campesinas', banda: 'órdenes lobunas' },
      papel: { pueblo: 'Campesinos', banda: 'Lobos', jefe: 'Lobo Alfa' }, tuEquipo: 'Tu equipo son los Lobos.',
      jefe: { el: 'el Lobo Alfa', El: 'El Lobo Alfa', al: 'al Lobo Alfa' }, comoBanda: 'el Lobo Alfa aparece como Lobos',
      a: { n: 'Alcalde', el: 'el Alcalde', El: 'El Alcalde', al: 'al Alcalde', como: 'como Alcalde' },
      c: { n: 'Alguacil', el: 'el Alguacil', El: 'El Alguacil', al: 'al Alguacil', como: 'como Alguacil' },
      contador: 'Luna', elContador: 'la Luna', caos: 'Luna llena', elCaos: 'la Luna llena',
      final: { pueblo: 'Cinco órdenes campesinas: la aldea duerme tranquila.', banda: 'Seis órdenes lobunas: el monte ha bajado a la aldea.' },
    },
    faro: {
      titulo: 'Luz Falsa', opcion: 'Faro y niebla', color: '#0d3b41',
      lema: 'Alguien del pueblo quiere hundir los barcos.',
      dibujo: 'Un faro, un barco y alguien con un farol en el acantilado',
      historia: 'Puerto Bruma vive de su faro, pero en el concejo se esconde una banda que enciende luces falsas para hundir barcos. La gente del <b>Faro</b> es mayoría y no sabe quién es quién. La banda de la <b>Niebla</b> se conoce y protege a su jefe, <b>el Kraken</b>.',
      equipo: { pueblo: 'Faro', banda: 'Niebla' },
      gana: { pueblo: 'Gana el Faro', banda: 'Gana la Niebla' },
      ganaCorto: { pueblo: 'gana el Faro', banda: 'gana la Niebla' },
      sois: 'del Faro',
      orden: { pueblo: 'orden de Faro', banda: 'orden de Niebla' }, ordenes: { pueblo: 'órdenes de Faro', banda: 'órdenes de Niebla' },
      papel: { pueblo: 'Gente del Faro', banda: 'Banda de la Niebla', jefe: 'El Kraken' }, tuEquipo: 'Tu equipo es la Niebla.',
      jefe: { el: 'el Kraken', El: 'El Kraken', al: 'al Kraken' }, comoBanda: 'el Kraken aparece como Niebla',
      a: { n: 'Alcaldía', el: 'la Alcaldía', El: 'La Alcaldía', al: 'a la Alcaldía', como: 'para la Alcaldía' },
      c: { n: 'Capitanía', el: 'la Capitanía', El: 'La Capitanía', al: 'a la Capitanía', como: 'para la Capitanía' },
      contador: 'Marejada', elContador: 'la Marejada', caos: 'Temporal', elCaos: 'el Temporal',
      final: { pueblo: 'Cinco órdenes de Faro: la luz guía a todos los barcos a puerto.', banda: 'Seis órdenes de Niebla: ya nadie distingue la costa.' },
    },
  };

  function completar(t) {
    const { a, c, jefe, ordenes: o } = t;
    return Object.assign({}, t, {
      papel: {
        pueblo: { nombre: t.papel.pueblo, meta: `Aprobad 5 ${o.pueblo} o desterrad ${jefe.al}.` },
        banda: { nombre: t.papel.banda, meta: `Aprobad 6 ${o.banda} o haced que ${jefe.el} salga elegido ${c.como}.` },
        jefe: { nombre: t.papel.jefe, meta: `${t.tuEquipo} Gánate la confianza y que te elijan ${c.como}.` },
      },
      poder: {
        registrar: { nombre: 'Registrar', hace: 'mira en secreto de qué equipo es alguien', pregunta: '¿a quién registras?', boton: 'Registrar a', nota: `Verás su equipo, no su papel: ${t.comoBanda}.` },
        otear: { nombre: 'Otear', hace: 'mira en secreto las tres próximas órdenes' },
        ceder: { nombre: 'Ceder el mando', hace: 'elige quién preside la próxima ronda', pregunta: '¿a quién cedes el mando?', boton: 'Ceder a', nota: 'Presidirá la próxima ronda. Después, el turno sigue por donde iba.' },
        desterrar: { nombre: 'Desterrar', hace: 'expulsa a alguien del pueblo', pregunta: '¿a quién destierras?', boton: 'Desterrar a', nota: `No se sabrá su papel, salvo que sea ${jefe.el}. En ese caso, ${t.ganaCorto.pueblo}.` },
      },
      motivo: { 'ordenes-pueblo': t.final.pueblo, 'ordenes-banda': t.final.banda, 'jefe-elegido': `${jefe.El} ha salido elegido ${c.como}.`, 'jefe-desterrado': `${jefe.El} ha sido desterrado.` },
      reglas: `
<h2>De qué va</h2><p>${t.historia}</p>
<h2>Cómo se gana</h2>
<ul><li><b>${t.equipo.pueblo}:</b> 5 ${o.pueblo}, o desterrar ${jefe.al}.</li><li><b>${t.equipo.banda}:</b> 6 ${o.banda}, o que ${jefe.el} salga elegido ${c.como} cuando ya hay 3 o más ${o.banda}.</li></ul>
<h2>Cada ronda</h2>
<ol><li>Preside la siguiente persona de la mesa (${a.n}), que propone a otra (${c.n}). Las dos del último gobierno elegido no pueden ser propuestas; si quedáis 5 o menos, solo se excluye a la última persona elegida ${c.como}.</li>
<li>Votáis todos a la vez. Hace falta más de la mitad de síes.</li>
<li>${a.El} recibe 3 órdenes en secreto y descarta una. ${c.El} recibe las otras dos y aprueba una. Durante la sesión no se habla; después se puede contar la verdad o mentir.</li>
<li>Algunas ${o.banda} dan un poder ${a.al}.</li></ol>
<h2>${t.contador}</h2>
<p>Cada gobierno rechazado hace avanzar ${t.elContador}. Al tercero seguido llega ${t.elCaos}: se aprueba la primera orden del mazo, sin poder, y desaparecen las exclusiones para la siguiente propuesta.</p>
<h2>Rechazar las órdenes</h2>
<p>Con 5 ${o.banda}, ${c.el} puede pedir que se descarten las dos que recibe. Si ${a.el} acepta, avanza ${t.elContador}.</p>
<h2>El mazo</h2>
<p>6 ${o.pueblo} y 11 ${o.banda}. Cuando quedan menos de 3, se barajan con los descartes.</p>
<h2>Los secretos</h2>
<p>Cada cual protege los suyos con un código de cuatro cifras. Lo secreto se tapa solo al soltar, al salir de la aplicación o tras medio minuto sin tocar. Si alguien cambia un código, el tablero lo avisa.</p>
<h2>Consejos</h2>
<ul><li>Decid todos que sois ${t.sois}. Quien lo sea de verdad perjudica a su equipo si finge lo contrario.</li><li>Quien defiende al pueblo gana con calma: preguntad y comparad versiones. Al otro equipo le convienen las prisas.</li><li>Fijaos en quién presidirá cuando toque un poder.</li></ul>
<p class="nota">Mecánica basada en <i>Secret Hitler</i>, de Mike Boxleiter, Tommy Maranges y Mac Schubert (CC BY-NC-SA 4.0). Adaptación no oficial, con nombre, ambientación, textos y dibujos propios, bajo la misma licencia.</p>`,
    });
  }
  window.Temas = Object.fromEntries(Object.entries(TEMAS).map(([k, t]) => [k, completar(t)]));
})();
