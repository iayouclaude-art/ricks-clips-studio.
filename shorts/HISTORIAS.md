# Cola de historias: Clumsy Centuries

Cada día se hace la primera historia **pendiente**.

## Reglas
- Solo historias reales y documentadas. Las fuentes se comprueban con búsqueda web el día que se hace el vídeo.
  Si una fuente moderna contradice a otra antigua, gana la moderna y se dice así. Si no hay al menos dos fuentes
  serias, la historia se salta.
- El gancho es el dato absurdo en una frase, sin introducción. El vídeo termina en la última palabra.
- Nunca se copian guiones, personajes ni tomas de otro canal. Tampoco se repite un tema que ya haya hecho el canal
  de referencia (lista al final).
- Tragedias con muchos muertos: el humor va sobre la situación absurda, nunca sobre las víctimas. Si no se puede
  contar así, se salta.
- Lugares que ya existen en el motor: pueblo, campo, bosque, playa, casa, ciudad, desierto, montaña, espacio,
  castillo, París, salón, estación, celda, medieval, sala, ermita, isla, bahia, sanfran y muellesf. Para una historia que necesite otro lugar, primero se construye ese
  lugar con el mismo nivel de detalle que París (ver `src/motor/mundos/rico.ts`).

## Hechas
1. The Man Who Sold the Eiffel Tower (Victor Lustig, 1925). Carpeta `src/videos/lustig/`. Subido con vidIQ el
   13-12-2026 (https://www.youtube.com/shorts/uvl-N03dUSk) con tirones de cámara; rehecho sin tirones el 14-12-2026
   (`entregas/lustig/`) para que el usuario lo suba él mismo.
2. The Dancing Plague of 1518 (Estrasburgo). Carpeta `src/videos/baile/`. Entregado al usuario el 14-12-2026
   (`entregas/baile/`, con `SUBIR.txt`). Lugares nuevos: medieval, sala, ermita.
3. The Pig War (San Juan Island, 1859). Carpeta `src/videos/cerdo/`. Entregado al usuario el 14-12-2026
   (`entregas/cerdo/`). Lugares nuevos: isla (granja) y bahia (campamento y buques). Animal nuevo: cerdo.
4. Emperor Norton (San Francisco, 1859). Carpeta `src/videos/norton/`. Entregado al usuario el 14-12-2026
   (`entregas/norton/`). Lugares nuevos: sanfran (calle de 1860) y muellesf (muelle; variante 2 con el puente).
5. The Mechanical Turk (Viena, 1770). Carpeta `src/videos/turco/`. Entregado al usuario el 18-12-2026
   (`entregas/turco/`). Primer vídeo con lo aprendido en la auditoría del canal: gancho sin año delante, 39 s,
   voz Liam más enérgica y zooms de golpe en cada palabra clave. Lugar nuevo: turco (salón con el gabinete del
   autómata; variante %3 = cerrado, abierto con engranajes, en corte con el ajedrecista escondido).
6. Why Coins Have Ridges (Londres, 1690s: los limadores de monedas e Isaac Newton). Carpeta `src/videos/monedas/`.
   Entregado al usuario el 18-12-2026 (`entregas/monedas/`). Primer tema «por qué / cómo» de un objeto cotidiano.
   Lugares nuevos: ceca (taller; variante %3 = mesa del limador, la ceca con pilas y balanza, monedas gigantes de
   muestra), pizza (cocina con la pizza mordida) y hoy (casa con una moneda estriada y otra lisa de cobre). Animal
   nuevo: perro a cuatro patas (`animales.ts`).
7. The Fake Town That Became Real (Agloe, Nueva York, años 30). Carpeta `src/videos/agloe/`. Entregado al usuario el
   19-12-2026 (`entregas/agloe/`). Voz «curiosa» de Liam hecha con vidIQ (14 créditos, una línea por frase con
   etiquetas [curious]/[excited]/[whispers]/[sarcastic]/[sad]) y tiempos por palabra con `herramientas/alinear.py`.
   Lugares nuevos: mapas (oficina de cartógrafos con los dos mapas rivales) y agloe (cruce con la tienda; variante
   con la tienda cerrada).

Rechazadas por el usuario (no se hacen): The Great Emu War (Australia, 1932).

## Pendientes (en orden)
**Desde el 18-12-2026 (pedido del usuario: «temas llamativos, mira los vídeos de Ricks Clips»).** Sus Shorts más vistos
(medidos el 18-12-2026 en @RicksClips3000, pestaña «Popular») no son anécdotas con fecha: son «por qué / cómo
funciona» con un truco escondido detrás de algo conocido. Ejemplos y visitas: The Ancient Jar That Warned an Empire
36 M · Why Perfect Railroads Don't Work 34 M · The Job Nobody Wants in Japan 19 M · Why Sailors Carried Storm Oil
18 M · The Window That Breaks Japan's Gambling Law 16 M · This Shape Saved Roller Coasters 15 M · Why Cashiers Keep
Winning The Lottery 13 M · How One Cart Stopped an Entire Army 11 M. Sus anécdotas de historia rinden 0,5–2 M.
Reglas que salen de ahí (sus temas no se copian; ver la lista de abajo):
- Título de 3–7 palabras, sin año: «Why …», «How …», «The … That …».
- Un objeto o costumbre que todos conocen (monedas, dados, mapas, trenes, señales) y un truco o razón escondida.
- Temas que rinden: ejércitos y trucos de guerra, cárceles, apuestas y loterías, Japón, inventos, el cerebro.
- Cada dato con dos fuentes serias. Nada de leyendas contadas como hechos (p. ej. el bebé en la cuna colgada de un
  árbol en la batalla de Ransbeek, 1142: es un relato literario posterior).

| # | Historia | Gancho (idea) | Lugares |
|---|---|---|---|
| 21 | ~~Why Coins Have Ridges~~ (hecho, nº 6) | — | — |
| 22 | ~~The Fake Town That Became Real~~ (hecho, nº 7) | — | — |
| 31 | The Theft That Made the Mona Lisa Famous (París, 1911) | The Mona Lisa wasn't famous… until someone stole it. (Elegido por el usuario el 19-12-2026 como el siguiente. Datos a comprobar: Vincenzo Peruggia, trabajador del Louvre, se escondió y salió con el cuadro bajo la bata el 21-8-1911; la gente hacía cola para ver el hueco vacío; interrogaron a Picasso y detuvieron a Apollinaire; apareció en Florencia en 1913 cuando intentó venderlo.) | paris, salon (museo), carcel |
| 23 | Why Casino Dice Are See-Through | Casino dice are see-through for one reason: cheaters. (Datos buscados el 19-12-2026: dados transparentes para ver pesos escondidos y puntos taladrados y rellenos de un compuesto que pesa lo mismo que lo quitado — 58 Pa. Code § 603a.12 (law.cornell.edu) y casino.org/vitalvegas «11 casino dice security measures»; tolerancia ~0,0005 in; juegos con número de serie; se cancelan con un agujero; el seis, con más agujeros, pesa menos y sale algo más — aip.org Inside Science; dado romano con mercurio en Habay-la-Vieille, Bélgica — brusselstimes.com, archaeology.org) | casino nuevo (mesa de dados, noche con luces) |
| 24 | How Fake Tanks Fooled an Army (Ghost Army, 1944) | An army of balloons held back real tanks. | campo, bosque |
| 25 | The Corpse That Fooled Hitler (Operation Mincemeat, 1943) | A dead man with a fake letter changed the invasion of Europe. | playa, sala |
| 26 | The Weird Habit That Keeps Japan's Trains Safe (shisa kanko) | Japanese train drivers point at nothing… and it cuts mistakes by 85 %. | estacion |
| 27 | Why Stop Signs Have 8 Sides | The more sides a sign has, the more dangerous the road. | ciudad |
| 28 | The Bear Who Carried Artillery Shells (Wojtek, 1944) | A bear joined the army… and got promoted. | montana, campo |
| 29 | The Soldier Who Fought for 29 Years After the War (Hiroo Onoda) | He kept fighting World War II until 1974. | bosque |
| 30 | Why Surgeons Wear Green | Surgeons stopped wearing white because of a trick your eyes play. | casa |

**Borrador del siguiente vídeo (nº 23, pedido del usuario el 19-12-2026: «de why, un dato interesante como Ricks
Clips, con ganchos»).** ~122 palabras; ganchos en la 1.ª frase (la paradoja), la 3.ª (los romanos), la 8.ª (giro a
mitad: «even the dots cheat») y un final que enlaza con el principio:
1. Casino dice are see-through… 2. and it's all because of cheaters. 3. Even the Romans hid metal inside their dice.
4. On a solid die, nobody could tell. 5. So casinos made them clear: hold one to the light… and the weight shows.
6. Cheaters shaved the sides instead. 7. So the dice are cut square to less than a hair's width.
8. But here's the thing: even the dots cheat. 9. The six side has more holes, so it's lighter… and lands up slightly
more often. 10. So casinos fill every dot with paint that weighs exactly what was drilled out.
11. Luckily, a cheater can still swap in his own dice. 12. Unluckily, each set has a matching serial number.
13. When they leave the table, the casino drills a hole right through them.
Gráficos: dado transparente con la pesa dentro, regla «0.0005 in», sello «LOADED», número de serie, «CANCELLED».

Anécdotas que quedan (rinden menos; solo si falta un tema de arriba):

| # | Historia | Gancho (idea) | Lugares |
|---|---|---|---|
| 5 | Lord Byron's Bear (Cambridge, 1805) | His college banned dogs, so he brought a bear. | castillo, casa |
| 17 | The Cottingley Fairies (1917) | Two girls fooled Sherlock Holmes' creator with paper fairies. | bosque, casa |
| 18 | The Cadaver Synod (Rome, 897) | A pope put a dead pope on trial. | castillo |
| 6 | The War of the Bucket (Modena vs Bologna, 1325) | Two cities went to war over a stolen wooden bucket. | pueblo, castillo |
| 7 | The 1904 Olympic Marathon (St. Louis) | The "winner" rode most of the race in a car. | ciudad, campo |
| 8 | The Defenestration of Prague (1618) | Three men were thrown out of a castle window… and landed in a pile of manure. | castillo |
| 9 | Jack the Signalman Baboon (South Africa, 1880s) | A baboon ran a railway signal for nine years without a single mistake. | estación |
| 10 | The London Beer Flood (1814) | A wave of beer flooded a London street. | ciudad |
| 11 | The Great Moon Hoax (New York, 1835) | A newspaper convinced readers there were bat-people on the Moon. | ciudad, espacio |
| 13 | The Toledo War (Ohio vs Michigan, 1835) | Two US states went to war over one city; the loser got a better prize. | campo, ciudad |
| 14 | Tulip Mania (Netherlands, 1637) | A single tulip bulb cost as much as a house. | pueblo |
| 15 | The Kentucky Meat Shower (1876) | Chunks of meat fell from a clear sky. | campo |
| 16 | The Year Without a Summer (1816) | A volcano gave the world snow in July… and the bicycle. | montaña, pueblo |
| 19 | Charles Ponzi (Boston, 1920) | He promised 50 % profit in 45 days using postage coupons. | ciudad |
| 20 | The Boston Molasses Flood (1919) | A wave of syrup moved faster than a man could run. | ciudad |

Cuando queden menos de 5 pendientes, se añaden historias nuevas con las mismas reglas.

## Temas que no se usan (ya los hizo el canal de referencia; lista del 13-12-2026)
The Spike Effect · The Strangest Tree of World War I · Why Astronauts Can't Flush in Space · The Prisoner Who
Tunneled Into a Bank · Why Samurai Feared The Flying Thunder · The Instinct That Makes You Crash · How Mine Salting
Worked · How One Cart Stopped an Entire Army · Why Drivers Started Filming The Road · This Shape Saved Roller
Coasters · The Pink Prison Cell Experiment · Why Perfect Railroads Don't Work · Why Sailors Carried Storm Oil · How a
Mirror Rigged a Horse Race · The Town Built Around a Button · Why the Second Draw Always Wins · Every Memory Has a
Price · He Could Spot Winning Tickets Just by Looking · What the Grave Bell Really Meant · Why Cashiers Keep Winning
The Lottery · The Job Nobody Wants in Japan · The Burglar Who Only Moved Furniture · The Ancient Jar That Warned an
Empire · Levels of Pirate Cannonballs · This Knight Found the Ultimate Loophole · An Unstoppable Spear vs an
Unbreakable Shield · How Painkillers Actually Work · The Window That Breaks Japan's Gambling Law · The Science Behind
Slot Machines · The Scientist's Insane Time Test · Why Humans Can't Pick Random Numbers · Your Brain's Secret Idea
Zone · This Tree Hates You · Would You Upload Your Brain? · What If Humans Invented Teleportation? · The Royal Beds
