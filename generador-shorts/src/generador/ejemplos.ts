// Historias de ejemplo (originales, con la fórmula de la skill y hechos reales con su fuente). Sirven para probar
// la app sin clave de IA y como modelo de cómo escribir un guion. Las cifras dudosas se dicen como tales.
export interface Ejemplo {
  id: string;
  titulo: string;
  guion: string;
  fuentes: string[];
}

export const EJEMPLOS: Ejemplo[] = [
  {
    id: 'emus',
    titulo: 'La guerra que ganaron los emús',
    guion: `Personajes: Meredith (soldado), Jack (granjero), Emú (pájaro marrón), Vecino (hombre)
En 1932, Australia mandó soldados con ametralladoras a pelear contra unos pájaros, y los pájaros ganaron.
Es noviembre en los campos de trigo del oeste de Australia, y 20.000 emús se están comiendo la cosecha de Jack.
Jack pide ayuda al ejército y llega el mayor Meredith, con dos soldados y dos ametralladoras.
Los vecinos se ríen: «¿Una guerra contra pájaros?».
El primer día, los soldados disparan y los emús salen corriendo en todas direcciones.
El segundo día, Meredith prepara una emboscada junto a una presa a la que se acercan más de 1.000 emús.
La ametralladora derriba a doce y se atasca.
Espera… ¿qué? ¿Un ejército no puede con unos pájaros?
Fíjate: un emú corre a cincuenta kilómetros por hora y la bandada se separa en grupitos, así que nunca está donde apuntas.
Es como intentar atrapar confeti con un tenedor.
Por suerte, ningún soldado salió herido.
Por desgracia, según su propio informe, gastaron 9.860 balas para derribar a unos 986 emús.
Meredith dijo que, con soldados tan duros como esos pájaros, podría enfrentarse a cualquier ejército del mundo.`,
    fuentes: [
      'Murray Johnson, «“Feathered foes”: soldier settlers and Western Australia’s “Emu War” of 1932», Journal of Australian Studies, 2006.',
      'Artículo «Guerra del Emú» en Wikipedia (informe de Meredith: 986 emús con 9.860 balas; la ametralladora se atascó tras doce).',
    ],
  },
  {
    id: 'baile',
    titulo: 'La epidemia de baile de 1518',
    guion: `Personajes: Troffea (mujer), Doctor (cientifico)
En 1518, una ciudad entera intentó curar una epidemia de baile contratando a más músicos.
Es julio en Estrasburgo y una mujer, Troffea, sale a la plaza y empieza a bailar sin música.
Baila todo el día, y al día siguiente, y al otro.
Los vecinos se ríen, hasta que a la semana ya son 34 los que bailan en la plaza.
Al mes, según los cronistas de la época, unas 400 personas no pueden parar.
El doctor da su diagnóstico: «Es sangre caliente, hay que bailar hasta que se enfríe».
Así que la ciudad construye un escenario y contrata músicos para que nadie deje de bailar.
Espera… ¿qué? ¿Más música para curar el baile?
Fíjate: la ciudad venía de años de hambre y enfermedades, y todos creían en una maldición de San Vito que obligaba a bailar.
Es como un bostezo: basta con ver a alguien hacerlo para que tu cuerpo te pida lo mismo.
Por suerte, al final llevaron a los bailarines a un santuario en las montañas y el baile se apagó.
Por desgracia, algunos cronistas cuentan que hubo quien murió de agotamiento.
Quizá sea la única epidemia que una ciudad intentó curar con una orquesta.`,
    fuentes: [
      'John Waller, «A Time to Dance, a Time to Die: The Extraordinary Story of the Dancing Plague of 1518», 2008.',
      'John Waller, «A forgotten plague: making sense of dancing mania», The Lancet, 2009 (las cifras de bailarines y muertes varían según la crónica).',
    ],
  },
  {
    id: 'tulipanes',
    titulo: 'La flor que costaba una casa',
    guion: `Personajes: Pieter (hombre), Vecina (mujer)
En 1637, en Holanda, una sola flor llegó a costar lo mismo que una casa.
Es invierno en Haarlem y Pieter, un comerciante, paga una fortuna por un tulipán que ni siquiera ha visto.
Los bulbos están bajo tierra, así que nadie compra flores: compran papeles que prometen flores.
Pieter revende su papel al doble en una taberna, y el nuevo dueño lo revende otra vez.
Se cuenta que por un solo bulbo de Semper Augustus llegaron a pedir 10.000 florines, el precio de una casa en Ámsterdam.
Su vecina se burla de él: «¡Todos se hacen ricos menos tú!».
Un día de febrero, en una subasta de Haarlem, nadie levanta la mano.
Espera… ¿qué? ¿Nadie?
Fíjate: cuando un precio sube solo porque otro pagará más mañana, basta un día sin compradores para que todo se caiga.
Es como el juego de las sillas: todos bailan felices hasta que se para la música.
Por suerte, los historiadores de hoy creen que la ruina fue mucho más pequeña de lo que cuenta la leyenda.
Por desgracia, Pieter seguía teniendo un papel que prometía un tulipán.
Al menos, en primavera, le salió una flor preciosa.`,
    fuentes: [
      'Anne Goldgar, «Tulipmania: Money, Honor, and Knowledge in the Dutch Golden Age», 2007 (la estimación moderna: la crisis fue menor que la leyenda).',
      'Mike Dash, «Tulipomania», 1999 (precios citados del Semper Augustus). Pieter es un personaje ilustrativo.',
    ],
  },
];
