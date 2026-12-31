import { COUNTRIES } from './countries.js';
import { TEMAS } from './trivia-temas.js';

// Preguntas escritas a mano: pregunta|respuesta correcta|tres incorrectas. El orden se mezcla en cada ronda.
const GENERAL = `
¿Cuántos planetas tiene el sistema solar?|8|7|9|10
¿Qué océano es el más grande?|Pacífico|Atlántico|Índico|Ártico
¿Qué animal es el más grande del mundo?|Ballena azul|Elefante|Tiburón blanco|Jirafa
¿Cuántos colores tiene el arcoíris?|7|5|6|8
¿En qué continente está Egipto?|África|Asia|Europa|Oceanía
¿Qué gas necesitamos para respirar?|Oxígeno|Helio|Nitrógeno|Hidrógeno
¿Quién pintó la Mona Lisa?|Leonardo da Vinci|Picasso|Van Gogh|Dalí
¿Cuál es el río más largo de Sudamérica?|Amazonas|Orinoco|Paraná|Magdalena
¿Cuántos jugadores hay en un equipo de fútbol en cancha?|11|9|10|12
¿Qué planeta es conocido como el planeta rojo?|Marte|Venus|Júpiter|Mercurio
¿Cuál es el país más grande del mundo?|Rusia|China|Canadá|Estados Unidos
¿Cuántos lados tiene un hexágono?|6|5|7|8
¿Qué instrumento tiene teclas blancas y negras?|Piano|Guitarra|Violín|Flauta
¿Qué país ganó el Mundial de fútbol de 2022?|Argentina|Francia|Brasil|Croacia
¿Cuál es el metal líquido a temperatura ambiente?|Mercurio|Hierro|Plomo|Cobre
¿Cuántos huesos tiene un adulto aproximadamente?|206|150|300|412
¿Qué fruta es la base del guacamole?|Aguacate|Mango|Piña|Papaya
¿Cuántos minutos tiene una hora?|60|30|90|100
¿Qué animal pone huevos y es mamífero?|Ornitorrinco|Murciélago|Delfín|Canguro
¿Cuál es el planeta más grande del sistema solar?|Júpiter|Saturno|Neptuno|La Tierra
¿Cuál es el planeta más cercano al Sol?|Mercurio|Venus|Marte|La Tierra
¿Qué planeta es famoso por sus anillos?|Saturno|Marte|Venus|Mercurio
¿Cuál es el planeta más caliente del sistema solar?|Venus|Mercurio|Marte|Júpiter
¿Cómo se llama nuestra galaxia?|Vía Láctea|Andrómeda|Sombrero|Triángulo
¿Quién fue la primera persona en pisar la Luna?|Neil Armstrong|Buzz Aldrin|Yuri Gagarin|Michael Collins
¿En qué año llegó el ser humano a la Luna?|1969|1959|1972|1981
¿Quién fue el primer ser humano en viajar al espacio?|Yuri Gagarin|Neil Armstrong|John Glenn|Alan Shepard
¿Qué estrella está más cerca de la Tierra?|El Sol|Sirio|Próxima Centauri|Betelgeuse
¿Cuánto tarda la Tierra en dar una vuelta al Sol?|Un año|Un mes|Un día|Una semana
¿Qué planeta gira tumbado sobre su costado?|Urano|Neptuno|Marte|Venus
¿Cuál es el hueso más largo del cuerpo humano?|Fémur|Húmero|Tibia|Radio
¿Dónde está el hueso más pequeño del cuerpo?|En el oído|En la mano|En el pie|En la nariz
¿Cuál es el órgano más grande del cuerpo humano?|La piel|El hígado|El corazón|El cerebro
¿Qué órgano bombea la sangre?|El corazón|El pulmón|El hígado|El riñón
¿Cuántos dientes tiene normalmente un adulto, con las muelas del juicio?|32|28|30|36
¿Cuántos pulmones tiene una persona?|2|1|3|4
¿Qué órgano filtra la sangre y produce la orina?|El riñón|El estómago|El bazo|El páncreas
¿Dónde se produce la insulina?|En el páncreas|En el hígado|En el riñón|En el bazo
¿Qué células de la sangre transportan el oxígeno?|Glóbulos rojos|Glóbulos blancos|Plaquetas|Neuronas
¿Qué vitamina produce la piel con el sol?|Vitamina D|Vitamina C|Vitamina A|Vitamina K
¿Qué grupo sanguíneo es donante universal?|O negativo|AB positivo|A positivo|B negativo
¿Cómo se llama la parte de color del ojo?|Iris|Pupila|Córnea|Retina
¿Cuántas cámaras tiene el corazón humano?|4|2|3|6
¿Cuántos cromosomas tiene una célula humana?|46|23|48|44
¿Qué parte de la planta hace la fotosíntesis principalmente?|Las hojas|Las raíces|Las flores|Las semillas
¿Qué gas toman las plantas para la fotosíntesis?|Dióxido de carbono|Oxígeno|Helio|Nitrógeno
¿Cuál es el gas más abundante de la atmósfera?|Nitrógeno|Oxígeno|Argón|Dióxido de carbono
¿Cuál es la fórmula química del agua?|H2O|CO2|O2|NaCl
¿Qué es el NaCl?|Sal común|Azúcar|Agua|Vinagre
¿A cuántos grados Celsius hierve el agua al nivel del mar?|100|90|80|120
¿A cuántos grados Celsius se congela el agua?|0|10|-10|4
¿Cuál es el mineral natural más duro?|Diamante|Cuarzo|Topacio|Rubí
¿De qué está hecho el diamante?|Carbono|Silicio|Hierro|Calcio
¿Quién formuló la teoría de la relatividad?|Albert Einstein|Isaac Newton|Galileo Galilei|Nikola Tesla
¿Quién formuló la ley de la gravitación universal?|Isaac Newton|Albert Einstein|Charles Darwin|Louis Pasteur
¿Quién propuso la evolución por selección natural?|Charles Darwin|Gregor Mendel|Isaac Newton|Louis Pasteur
¿Quién descubrió la penicilina?|Alexander Fleming|Louis Pasteur|Marie Curie|Robert Koch
¿Quién ganó dos premios Nobel, en Física y en Química?|Marie Curie|Albert Einstein|Niels Bohr|Max Planck
¿Qué aparato mide los terremotos?|Sismógrafo|Barómetro|Termómetro|Anemómetro
¿Qué aparato mide la presión atmosférica?|Barómetro|Sismógrafo|Higrómetro|Altímetro
¿Qué aparato mide la velocidad del viento?|Anemómetro|Barómetro|Velocímetro|Termómetro
¿Qué viaja más rápido?|La luz|El sonido|Un avión|Una bala
¿Qué ciencia estudia los animales?|Zoología|Botánica|Geología|Ecología
¿Qué ciencia estudia las plantas?|Botánica|Zoología|Geología|Astronomía
¿Qué ciencia estudia los fósiles?|Paleontología|Arqueología|Sismología|Antropología
¿Cuál es el animal terrestre más rápido?|Guepardo|León|Caballo|Antílope
¿Cuál es el animal terrestre más grande?|Elefante africano|Rinoceronte|Hipopótamo|Jirafa
¿Cuál es el animal más alto?|Jirafa|Elefante|Avestruz|Camello
¿Cuál es el ave más grande del mundo?|Avestruz|Águila|Cóndor|Pingüino
¿Cuál es el ave más pequeña del mundo?|Colibrí|Gorrión|Canario|Golondrina
¿Cuántas patas tiene una araña?|8|6|10|12
¿Cuántas patas tiene un insecto?|6|8|4|10
¿Cuántos corazones tiene un pulpo?|3|1|2|4
¿Qué animal cambia de color para camuflarse?|Camaleón|Iguana|Tortuga|Serpiente
¿Cuál es el único mamífero que vuela de verdad?|Murciélago|Ardilla voladora|Colugo|Zarigüeya
¿Qué come principalmente el oso panda?|Bambú|Pescado|Miel|Carne
¿Qué come principalmente el koala?|Hojas de eucalipto|Bambú|Frutas|Insectos
¿En qué país viven los canguros en libertad?|Australia|Sudáfrica|India|Brasil
¿Qué insecto produce la miel?|Abeja|Avispa|Hormiga|Mosca
¿En qué se convierte una oruga?|En mariposa|En abeja|En libélula|En escarabajo
¿Cómo se llama la cría de la vaca?|Ternero|Potro|Cordero|Lechón
¿Cómo se llama la cría del caballo?|Potro|Ternero|Cordero|Cachorro
¿Cómo se llama la cría de la oveja?|Cordero|Cabrito|Ternero|Potro
¿Cómo se llama la cría de la rana?|Renacuajo|Alevín|Larva|Polluelo
¿Cómo se llama la hembra del caballo?|Yegua|Burra|Mula|Vaca
¿Qué animal es resultado de cruzar un burro y una yegua?|Mula|Cebra|Poni|Potro
¿Qué tipo de animal es la ballena?|Mamífero|Pez|Reptil|Anfibio
¿Qué tipo de animal es la rana?|Anfibio|Reptil|Mamífero|Pez
¿Qué tipo de animal es el cocodrilo?|Reptil|Anfibio|Mamífero|Pez
¿Qué animal se conoce como el rey de la selva?|León|Tigre|Gorila|Elefante
¿Dónde viven los pingüinos emperador?|Antártida|Polo Norte|Groenlandia|Alaska
¿Dónde viven los osos polares?|En el Ártico|En la Antártida|En los Andes|En Australia
¿Qué animal tiene la gestación más larga entre los terrestres?|Elefante|Caballo|Jirafa|Vaca
¿Cuál es la montaña más alta del mundo sobre el nivel del mar?|Everest|K2|Aconcagua|Kilimanjaro
¿Cuál es la montaña más alta de América?|Aconcagua|Chimborazo|Denali|Huascarán
¿Cuál es la montaña más alta de África?|Kilimanjaro|Monte Kenia|Toubkal|Everest
¿Cuál es el país más pequeño del mundo?|Ciudad del Vaticano|Mónaco|San Marino|Malta
¿Cuál es el océano más pequeño?|Ártico|Índico|Atlántico|Antártico
¿Cuál es el continente más grande?|Asia|África|América|Europa
¿Cuál es la isla más grande del mundo?|Groenlandia|Madagascar|Borneo|Nueva Guinea
¿Cuál es el desierto cálido más grande del mundo?|Sahara|Kalahari|Gobi|Atacama
¿Cuál es el desierto no polar más seco del mundo?|Atacama|Sahara|Gobi|Kalahari
¿En qué país está el desierto de Atacama?|Chile|Perú|México|Argentina
¿Cuál es la cascada más alta del mundo?|Salto Ángel|Niágara|Iguazú|Victoria
¿Qué cordillera recorre Sudamérica de norte a sur?|Los Andes|Los Alpes|Las Rocosas|El Himalaya
¿Qué río pasa por El Cairo?|Nilo|Congo|Níger|Éufrates
¿Qué río pasa por París?|Sena|Támesis|Rin|Danubio
¿Qué río pasa por Londres?|Támesis|Sena|Rin|Tíber
¿Qué río pasa por Roma?|Tíber|Po|Arno|Danubio
¿Qué lago comparten Perú y Bolivia?|Titicaca|Maracaibo|Nicaragua|Poopó
¿Qué canal une los océanos Atlántico y Pacífico?|Canal de Panamá|Canal de Suez|Canal de la Mancha|Canal de Corinto
¿Qué canal une el mar Rojo con el Mediterráneo?|Canal de Suez|Canal de Panamá|Canal de Corinto|Canal de Kiel
¿Qué estrecho separa España de Marruecos?|Gibraltar|Bósforo|Magallanes|Bering
¿Qué país tiene forma de bota?|Italia|Grecia|Portugal|Croacia
¿A qué país pertenecen las islas Galápagos?|Ecuador|Perú|Chile|Colombia
¿A qué país pertenece la isla de Pascua?|Chile|Perú|Ecuador|Australia
¿A qué país pertenecen las islas Canarias?|España|Portugal|Marruecos|Italia
¿Qué país cruza la línea ecuatorial y lleva su nombre?|Ecuador|Colombia|Perú|Bolivia
¿Cuál es el idioma oficial de Brasil?|Portugués|Español|Brasileño|Inglés
¿Qué idioma se habla en Austria?|Alemán|Austriaco|Francés|Húngaro
¿Qué idioma tiene más hablantes nativos?|Chino mandarín|Inglés|Español|Hindi
¿Cuántos estados tiene Estados Unidos?|50|48|51|52
¿Qué país regaló la Estatua de la Libertad a Estados Unidos?|Francia|Inglaterra|España|Italia
¿En qué ciudad está la Estatua de la Libertad?|Nueva York|Washington|Boston|Filadelfia
¿En qué ciudad está la Sagrada Familia?|Barcelona|Madrid|Sevilla|Valencia
¿En qué ciudad está el Coliseo?|Roma|Atenas|Milán|Nápoles
¿En qué ciudad está el Cristo Redentor?|Río de Janeiro|São Paulo|Brasilia|Lisboa
¿En qué ciudad está la Torre Eiffel?|París|Lyon|Bruselas|Marsella
¿En qué ciudad está el Obelisco de la avenida 9 de Julio?|Buenos Aires|Montevideo|Santiago|Asunción
¿Qué civilización construyó Machu Picchu?|Los incas|Los mayas|Los aztecas|Los olmecas
¿Qué civilización construyó Chichén Itzá?|Los mayas|Los incas|Los aztecas|Los romanos
¿Cuál era la capital del Imperio azteca?|Tenochtitlan|Cusco|Tikal|Palenque
¿En qué año llegó Colón a América?|1492|1500|1482|1521
¿De qué país salió la expedición de Colón de 1492?|España|Portugal|Italia|Inglaterra
¿Cómo se llamaba una de las tres embarcaciones de Colón?|La Pinta|La Victoria|La Perla|La Trinidad
¿En qué año empezó la Primera Guerra Mundial?|1914|1918|1939|1905
¿En qué año terminó la Segunda Guerra Mundial?|1945|1939|1918|1950
¿En qué año cayó el Muro de Berlín?|1989|1979|1991|1961
¿En qué año empezó la Revolución francesa?|1789|1776|1810|1848
¿Quién fue el primer presidente de Estados Unidos?|George Washington|Abraham Lincoln|Thomas Jefferson|John Adams
¿Qué libertador nació en Caracas?|Simón Bolívar|José de San Martín|Miguel Hidalgo|Bernardo O'Higgins
¿Quién lideró el cruce de los Andes en 1817?|José de San Martín|Simón Bolívar|Antonio José de Sucre|Francisco de Miranda
¿Qué emperador francés perdió en Waterloo?|Napoleón Bonaparte|Luis XVI|Carlomagno|Luis XIV
¿Qué reina egipcia tuvo relación con Julio César y Marco Antonio?|Cleopatra|Nefertiti|Hatshepsut|Isis
¿Qué barco se hundió en 1912 tras chocar con un iceberg?|Titanic|Lusitania|Britannic|Bismarck
¿Quién luchó contra el apartheid y fue presidente de Sudáfrica?|Nelson Mandela|Desmond Tutu|Kofi Annan|Martin Luther King
¿Qué líder promovió la independencia de India con la no violencia?|Mahatma Gandhi|Jawaharlal Nehru|Indira Gandhi|Buda
¿Cuántos años tiene un siglo?|100|10|50|1000
¿Cuántos años tiene una década?|10|5|100|20
¿Cuántos años tiene un milenio?|1000|100|10 000|500
¿Cuántos años tiene un lustro?|5|10|15|50
¿Cuántos días tiene un año bisiesto?|366|365|364|360
¿Cada cuántos años suele haber un año bisiesto?|4|2|5|10
¿Cuántos días tiene febrero en un año normal?|28|29|30|31
¿Cuántos segundos tiene un minuto?|60|100|30|90
¿Cuántas horas tiene un día?|24|12|20|48
¿Cuántos metros tiene un kilómetro?|1000|100|10 000|500
¿Cuántos gramos tiene un kilo?|1000|100|500|10 000
¿Cuántos centímetros tiene un metro?|100|10|1000|50
¿Cuántas unidades tiene una docena?|12|10|6|20
¿Cuántos lados tiene un triángulo?|3|4|5|6
¿Cuántos lados tiene un pentágono?|5|6|7|8
¿Cuántos lados tiene un octágono?|8|6|7|10
¿Cuántas caras tiene un cubo?|6|4|8|12
¿Cuántos grados tiene un ángulo recto?|90|45|180|60
¿Cuánto suman los ángulos de un triángulo?|180 grados|90 grados|360 grados|270 grados
¿Cuánto vale aproximadamente el número pi?|3,14|2,71|1,61|4,13
¿Cuál es el único número primo par?|2|4|6|8
¿Cuál es la raíz cuadrada de 81?|9|8|7|11
¿Cuál es la raíz cuadrada de 144?|12|14|11|16
¿Qué número romano es la L?|50|100|500|10
¿Qué número romano es la C?|100|50|500|1000
¿Qué número romano es la D?|500|50|100|1000
¿Qué número romano es la M?|1000|100|500|50
¿Cuántas letras tiene el alfabeto español?|27|26|28|29
¿Qué letra no suena en español?|H|J|S|K
¿Qué es un palíndromo?|Se lee igual al revés|Una palabra muy larga|Un poema corto|Un sinónimo
¿Cuál es el sinónimo de "veloz"?|Rápido|Lento|Fuerte|Alto
¿Cuál es el antónimo de "efímero"?|Duradero|Breve|Pequeño|Frágil
¿Cuántos versos tiene un soneto?|14|10|12|16
¿Cuántas cuerdas tiene una guitarra clásica?|6|4|5|8
¿Cuántas cuerdas tiene un violín?|4|5|6|3
¿Cuántas teclas tiene un piano estándar?|88|66|72|100
¿A qué familia pertenece la trompeta?|Viento metal|Viento madera|Cuerda|Percusión
¿A qué familia pertenece el tambor?|Percusión|Cuerda|Viento metal|Viento madera
¿Qué compositor siguió creando música tras quedarse sordo?|Beethoven|Mozart|Bach|Vivaldi
¿Quién compuso "Las cuatro estaciones"?|Vivaldi|Beethoven|Chopin|Bach
¿Quién es conocido como el rey del pop?|Michael Jackson|Elvis Presley|Prince|Freddie Mercury
¿Quién era el cantante de Queen?|Freddie Mercury|Mick Jagger|David Bowie|Elton John
¿De qué ciudad eran los Beatles?|Liverpool|Londres|Mánchester|Birmingham
¿De qué país es Shakira?|Colombia|Venezuela|México|Argentina
¿De qué país es Bad Bunny?|Puerto Rico|República Dominicana|Cuba|Colombia
¿Quién canta "Despacito" con Daddy Yankee?|Luis Fonsi|Maluma|J Balvin|Ricky Martin
¿De qué país es originario el tango?|Argentina y Uruguay|España|Cuba|México
¿De qué país es originario el flamenco?|España|Portugal|México|Argentina
¿De qué país es originaria la samba?|Brasil|Cuba|Colombia|Portugal
¿De qué país es originario el merengue?|República Dominicana|Puerto Rico|Cuba|Panamá
¿De qué país es originaria la cumbia?|Colombia|Perú|México|Argentina
¿Cada cuántos años se juega el Mundial de fútbol?|4|2|3|5
¿Qué selección tiene más Mundiales de fútbol masculinos?|Brasil|Alemania|Italia|Argentina
¿Qué país ganó el Mundial de fútbol de 2010?|España|Países Bajos|Alemania|Brasil
¿Qué país ganó el Mundial de fútbol de 2014?|Alemania|Argentina|Brasil|España
¿Qué país ganó el Mundial de fútbol de 2018?|Francia|Croacia|Bélgica|Brasil
¿Dónde se jugó el primer Mundial de fútbol, en 1930?|Uruguay|Brasil|Italia|Argentina
¿De qué país es Lionel Messi?|Argentina|España|Uruguay|Brasil
¿De qué país es Cristiano Ronaldo?|Portugal|España|Brasil|Italia
¿De qué país era Pelé?|Brasil|Argentina|Uruguay|Portugal
¿Cuánto dura un partido de fútbol sin prórroga?|90 minutos|80 minutos|100 minutos|60 minutos
¿Cuántos jugadores de un equipo de baloncesto hay en cancha?|5|6|7|11
¿Cuántos jugadores de un equipo de voleibol hay en cancha?|6|5|7|9
¿Cuántos puntos vale un tiro libre en baloncesto?|1|2|3|4
¿En qué deporte se usa un puck?|Hockey sobre hielo|Béisbol|Golf|Críquet
¿En qué deporte se hace un home run?|Béisbol|Fútbol|Tenis|Golf
¿En qué deporte destacó Rafael Nadal?|Tenis|Fútbol|Golf|Ciclismo
¿En qué deporte destacó Michael Jordan?|Baloncesto|Béisbol|Boxeo|Atletismo
¿En qué deporte destacó Michael Phelps?|Natación|Atletismo|Remo|Ciclismo
¿Quién tiene el récord de los 100 metros lisos masculinos?|Usain Bolt|Carl Lewis|Tyson Gay|Yohan Blake
¿Cuántos anillos tiene la bandera olímpica?|5|4|6|7
¿Dónde nacieron los Juegos Olímpicos antiguos?|Grecia|Italia|Egipto|Turquía
¿Dónde se celebraron los Juegos Olímpicos de 2024?|París|Tokio|Londres|Los Ángeles
¿Qué distancia tiene un maratón?|42,195 km|40 km|45 km|21 km
¿Qué pieza del ajedrez se mueve en L?|Caballo|Alfil|Torre|Peón
¿Qué pieza del ajedrez hay que proteger para no perder?|Rey|Dama|Torre|Alfil
¿Cuántas casillas tiene un tablero de ajedrez?|64|32|100|81
¿Cuántas cartas tiene una baraja francesa sin comodines?|52|40|48|54
¿Cuántos puntos suman las caras opuestas de un dado?|7|6|8|5
¿Qué superhéroe es Peter Parker?|Spider-Man|Batman|Iron Man|Superman
¿Qué superhéroe es Bruce Wayne?|Batman|Superman|Flash|Robin
¿Qué superhéroe es Clark Kent?|Superman|Batman|Aquaman|Flash
¿Qué superhéroe es Tony Stark?|Iron Man|Thor|Hulk|Capitán América
¿De qué planeta viene Superman?|Krypton|Marte|Tatooine|Namek
¿Qué debilita a Superman?|La kryptonita|El fuego|El agua|El oro
¿Cómo se llama el martillo de Thor?|Mjolnir|Excalibur|Gungnir|Stormbreaker
¿Quién es el padre de Luke Skywalker?|Darth Vader|Yoda|Obi-Wan Kenobi|Han Solo
¿Cómo se llama el colegio de Harry Potter?|Hogwarts|Durmstrang|Beauxbatons|Ilvermorny
¿Cuál es la casa de Harry Potter?|Gryffindor|Slytherin|Ravenclaw|Hufflepuff
¿Cómo se llama el muñeco vaquero de Toy Story?|Woody|Buzz|Andy|Rex
¿Cómo se llama el león protagonista de "El rey león"?|Simba|Mufasa|Scar|Nala
¿Qué tipo de pez es Nemo?|Pez payaso|Pez globo|Pez espada|Pez ángel
¿Cómo se llama el muñeco de nieve de Frozen?|Olaf|Sven|Kristoff|Hans
¿Qué princesa pierde un zapato de cristal?|Cenicienta|Blancanieves|Rapunzel|Aurora
¿Cuántos enanitos acompañan a Blancanieves?|7|5|6|8
¿Qué le crece a Pinocho cuando miente?|La nariz|Las orejas|Los pies|El pelo
¿Dónde vive Bob Esponja?|En una piña|En una roca|En una cueva|En un barco
¿Cómo se llama la mascota de Bob Esponja?|Gary|Patricio|Plankton|Perla
¿De qué color es Homero Simpson?|Amarillo|Azul|Verde|Rojo
¿En qué ciudad viven los Simpson?|Springfield|Quahog|South Park|Shelbyville
¿Qué Pokémon acompaña a Ash?|Pikachu|Charizard|Eevee|Mewtwo
¿Cuántas esferas del dragón hay que reunir en Dragon Ball?|7|5|6|9
¿Quién dirigió la película Titanic?|James Cameron|Steven Spielberg|George Lucas|Ridley Scott
¿Quién dirigió Jurassic Park?|Steven Spielberg|James Cameron|Tim Burton|Peter Jackson
¿De qué color es la pastilla que toma Neo en Matrix?|Roja|Azul|Verde|Blanca
¿Cómo se llama el hermano de Mario en los videojuegos?|Luigi|Wario|Toad|Yoshi
¿A quién suele rescatar Mario?|La princesa Peach|Zelda|Samus|Daisy
¿De qué color es Sonic?|Azul|Rojo|Verde|Amarillo
¿Qué juego consiste en encajar piezas que caen?|Tetris|Pac-Man|Pong|Snake
¿Cómo se llama el protagonista de The Legend of Zelda?|Link|Zelda|Ganon|Epona
¿Qué criatura verde explota en Minecraft?|Creeper|Zombi|Enderman|Esqueleto
¿Qué empresa creó la PlayStation?|Sony|Nintendo|Microsoft|Sega
¿Qué empresa creó la Xbox?|Microsoft|Sony|Nintendo|Atari
¿Qué empresa creó el iPhone?|Apple|Samsung|Google|Nokia
¿Quién cofundó Microsoft con Paul Allen?|Bill Gates|Steve Jobs|Elon Musk|Mark Zuckerberg
¿Quién cofundó Apple con Steve Wozniak?|Steve Jobs|Bill Gates|Jeff Bezos|Tim Cook
¿Quién fundó Amazon?|Jeff Bezos|Elon Musk|Bill Gates|Larry Page
¿Qué empresa creó el sistema Android que usan muchos móviles hoy?|Google|Apple|Microsoft|Samsung
¿Qué significa WWW?|World Wide Web|World Web Work|Wide World Web|Web World Wide
¿Cuántos bits tiene un byte?|8|4|16|10
¿Cuál de estos es un navegador web?|Firefox|Excel|Android|Photoshop
¿De qué país es originaria la pizza napolitana?|Italia|Grecia|Estados Unidos|Francia
¿De qué país es originario el sushi que conocemos hoy?|Japón|China|Corea del Sur|Tailandia
¿De qué país es típica la paella?|España|Italia|Portugal|México
¿De qué país es típico el croissant?|Francia|Italia|Suiza|Bélgica
¿De qué país es típico el taco?|México|España|Perú|Cuba
¿De qué país es típico el mofongo?|Puerto Rico|México|Chile|Ecuador
¿De qué país es típico el gallo pinto?|Costa Rica|Chile|Uruguay|España
¿De qué país es típica la pupusa?|El Salvador|Perú|Argentina|Chile
¿De qué país es típica la bandeja paisa?|Colombia|Venezuela|Ecuador|México
¿De qué país es típico el goulash?|Hungría|Polonia|Rusia|Grecia
¿De qué se hace el vino?|Uvas|Manzanas|Cebada|Arroz
¿De qué se hace el chocolate?|Cacao|Café|Vainilla|Canela
¿De qué se hace el pan normalmente?|Trigo|Papa|Arroz|Soya
¿De qué se hace el tofu?|Soya|Leche|Arroz|Maíz
¿De qué se hace el hummus?|Garbanzos|Lentejas|Frijoles|Berenjena
¿De qué se hace el tequila?|Agave|Caña de azúcar|Maíz|Uva
¿Qué especia da color amarillo y es una de las más caras?|Azafrán|Canela|Pimentón|Comino
¿Qué fruta seca es una uva?|Pasa|Ciruela|Dátil|Orejón
¿Qué color sale al mezclar azul y amarillo?|Verde|Morado|Naranja|Marrón
¿Qué color sale al mezclar rojo y amarillo?|Naranja|Verde|Morado|Rosa
¿Qué color sale al mezclar rojo y azul?|Morado|Verde|Naranja|Gris
¿Qué color sale al mezclar blanco y negro?|Gris|Marrón|Azul|Beige
¿Qué color sale al mezclar rojo y blanco?|Rosa|Naranja|Morado|Marrón
¿Quién es el dios griego del rayo?|Zeus|Poseidón|Hades|Ares
¿Quién es el dios griego del mar?|Poseidón|Zeus|Apolo|Hermes
¿Quién es el dios griego del inframundo?|Hades|Ares|Zeus|Dioniso
¿Quién es la diosa griega de la sabiduría?|Atenea|Afrodita|Hera|Artemisa
¿Quién es la diosa griega del amor?|Afrodita|Atenea|Hera|Deméter
¿Qué criatura mitológica tenía serpientes por cabello?|Medusa|Hidra|Esfinge|Sirena
¿Cuál era el punto débil de Aquiles?|El talón|La rodilla|El pecho|El codo
¿Qué criatura renace de sus cenizas?|Fénix|Dragón|Grifo|Unicornio
¿Cuántos signos tiene el zodiaco?|12|10|8|13
¿Cuál es el metal más usado para los cables eléctricos?|Cobre|Oro|Hierro|Plomo
¿De qué color es una esmeralda?|Verde|Azul|Roja|Amarilla
¿De qué color es un rubí?|Rojo|Azul|Verde|Negro
¿Qué se celebra el 25 de diciembre?|Navidad|Año Nuevo|Halloween|Reyes Magos
¿Qué noche se celebra Halloween?|31 de octubre|1 de noviembre|30 de septiembre|24 de diciembre
¿En qué mes empieza el verano en el hemisferio norte?|Junio|Marzo|Septiembre|Diciembre
¿En qué mes empieza el verano en el hemisferio sur?|Diciembre|Junio|Marzo|Septiembre
`;

// Parejas de las que se saca la pregunta y las opciones falsas (respuestas de otras parejas)
const pairs = (raw) => raw.trim().split('\n').map((line) => line.split('|'));

const BOOKS = pairs(`
Don Quijote de la Mancha|Miguel de Cervantes
Cien años de soledad|Gabriel García Márquez
Romeo y Julieta|William Shakespeare
La casa de los espíritus|Isabel Allende
La ciudad y los perros|Mario Vargas Llosa
Rayuela|Julio Cortázar
Ficciones|Jorge Luis Borges
Pedro Páramo|Juan Rulfo
Veinte poemas de amor y una canción desesperada|Pablo Neruda
El laberinto de la soledad|Octavio Paz
La casa de Bernarda Alba|Federico García Lorca
El principito|Antoine de Saint-Exupéry
Los miserables|Victor Hugo
La vuelta al mundo en ochenta días|Julio Verne
La divina comedia|Dante Alighieri
Orgullo y prejuicio|Jane Austen
Frankenstein|Mary Shelley
Drácula|Bram Stoker
1984|George Orwell
El señor de los anillos|J. R. R. Tolkien
Harry Potter y la piedra filosofal|J. K. Rowling
It (Eso)|Stephen King
Crimen y castigo|Fiódor Dostoyevski
Guerra y paz|León Tolstói
La metamorfosis|Franz Kafka
El viejo y el mar|Ernest Hemingway
Las aventuras de Tom Sawyer|Mark Twain
Alicia en el país de las maravillas|Lewis Carroll
El retrato de Dorian Gray|Oscar Wilde
Oliver Twist|Charles Dickens
Asesinato en el Orient Express|Agatha Christie
Estudio en escarlata|Arthur Conan Doyle
La Odisea|Homero
Moby Dick|Herman Melville
Los juegos del hambre|Suzanne Collins
Juego de tronos|George R. R. Martin
Como agua para chocolate|Laura Esquivel
Doña Bárbara|Rómulo Gallegos
La sombra del viento|Carlos Ruiz Zafón
El alquimista|Paulo Coelho
`);

const PAINTINGS = pairs(`
La noche estrellada|Vincent van Gogh
Guernica|Pablo Picasso
La persistencia de la memoria|Salvador Dalí
Las meninas|Diego Velázquez
Las dos Fridas|Frida Kahlo
El grito|Edvard Munch
El nacimiento de Venus|Sandro Botticelli
La última cena|Leonardo da Vinci
La joven de la perla|Johannes Vermeer
El beso|Gustav Klimt
La ronda de noche|Rembrandt
El 3 de mayo en Madrid|Francisco de Goya
La escuela de Atenas|Rafael
El hijo del hombre|René Magritte
Impresión, sol naciente|Claude Monet
El jardín de las delicias|El Bosco
`);

const PLACES = pairs(`
el Taj Mahal|India
Machu Picchu|Perú
Chichén Itzá|México
las pirámides de Guiza|Egipto
Petra|Jordania
Angkor Wat|Camboya
la Acrópolis|Grecia
la Torre de Pisa|Italia
el Big Ben|Reino Unido
Stonehenge|Reino Unido
la Alhambra|España
la Torre de Belém|Portugal
el Kremlin|Rusia
el castillo de Neuschwanstein|Alemania
el Atomium|Bélgica
La Sirenita de Copenhague|Dinamarca
el monte Fuji|Japón
el Burj Khalifa|Emiratos Árabes Unidos
la Ópera de Sídney|Australia
el Gran Cañón|Estados Unidos
las Torres del Paine|Chile
el glaciar Perito Moreno|Argentina
el Salto Ángel|Venezuela
el Pan de Azúcar|Brasil
Cartagena de Indias|Colombia
Tikal|Guatemala
las ruinas de Copán|Honduras
el volcán Arenal|Costa Rica
el Malecón de La Habana|Cuba
Punta Cana|República Dominicana
el volcán Cotopaxi|Ecuador
la mezquita de Santa Sofía|Turquía
la bahía de Ha Long|Vietnam
la Gran Muralla|China
las Torres Petronas|Malasia
el templo de Borobudur|Indonesia
el lago Ness|Reino Unido
la isla de Santorini|Grecia
Transilvania|Rumania
Dubrovnik|Croacia
la ciudad de Marrakech|Marruecos
el Serengueti|Tanzania
la montaña de la Mesa|Sudáfrica
Venecia|Italia
Ámsterdam|Países Bajos
Zúrich|Suiza
Punta del Este|Uruguay
Hobbiton|Nueva Zelanda
`);

const CURRENCIES = pairs(`
Japón|Yen
Reino Unido|Libra esterlina
China|Yuan
India|Rupia
Rusia|Rublo
Brasil|Real
Perú|Sol
Venezuela|Bolívar
Bolivia|Boliviano
Paraguay|Guaraní
Guatemala|Quetzal
Honduras|Lempira
Nicaragua|Córdoba
Costa Rica|Colón
Panamá|Balboa
Haití|Gourde
Suiza|Franco suizo
Polonia|Esloti
Hungría|Forinto
Corea del Sur|Won
Tailandia|Baht
Turquía|Lira
Sudáfrica|Rand
Vietnam|Dong
Israel|Séquel
Ucrania|Grivna
República Checa|Corona checa
Marruecos|Dírham
Francia|Euro
`);

const ELEMENTS = pairs(`
Hidrógeno|H
Helio|He
Litio|Li
Carbono|C
Nitrógeno|N
Oxígeno|O
Flúor|F
Neón|Ne
Sodio|Na
Magnesio|Mg
Aluminio|Al
Silicio|Si
Fósforo|P
Azufre|S
Cloro|Cl
Argón|Ar
Potasio|K
Calcio|Ca
Titanio|Ti
Cromo|Cr
Manganeso|Mn
Hierro|Fe
Cobalto|Co
Níquel|Ni
Cobre|Cu
Zinc|Zn
Arsénico|As
Bromo|Br
Plata|Ag
Estaño|Sn
Yodo|I
Bario|Ba
Tungsteno|W
Platino|Pt
Oro|Au
Mercurio|Hg
Plomo|Pb
Radio|Ra
Uranio|U
Plutonio|Pu
`);

/** Una pregunta por pareja; las falsas salen al azar de `pool` (por defecto, el resto de respuestas). */
const quiz = (list, ask, poolOf = () => list.map(([, answer]) => answer)) =>
  list.map(([thing, answer]) => ({ question: ask(thing), answer, pool: () => [...new Set(poolOf(thing))].filter((text) => text !== answer) }));

// "Ciudad de México" ya trae la respuesta en la pregunta
const written = (raw) => pairs(raw).map(([question, answer, ...wrong]) => ({ question, answer, pool: () => wrong }));

const withCapital = COUNTRIES.filter(({ name, capital }) => capital && !capital.includes(name));
const nearby = (key) => (thing) => {
  const { continent } = COUNTRIES.find((country) => country.name === thing || country.capital === thing);
  return withCapital.filter((country) => country.continent === continent).map((country) => country[key]);
};
// Entre dos continentes según a quién se pregunte
const BETWEEN = new Set(['RU', 'TR', 'EG', 'KZ', 'GE', 'AM', 'AZ', 'CY', 'ID', 'TL']);

/** Grupos de preguntas. Cada una: { question, answer, pool() -> respuestas falsas posibles }. */
export const TRIVIA = {
  general: written(GENERAL),
  capitales: [
    ...quiz(withCapital.map((c) => [c.name, c.capital]), (name) => `¿Cuál es la capital de ${name}?`, nearby('capital')),
    ...quiz(withCapital.map((c) => [c.capital, c.name]), (capital) => `¿De qué país es capital ${capital}?`, nearby('name')),
  ],
  continentes: quiz(COUNTRIES.filter((c) => !BETWEEN.has(c.code)).map((c) => [c.name, c.continent]), (name) => `¿En qué continente está ${name}?`),
  cultura: [
    ...quiz(BOOKS, (title) => `¿Quién escribió "${title}"?`),
    ...quiz(PAINTINGS, (title) => `¿Quién pintó "${title}"?`),
  ],
  lugares: [
    ...quiz(PLACES, (place) => `¿En qué país está ${place}?`),
    ...quiz(CURRENCIES, (country) => `¿Cuál es la moneda de ${country}?`),
  ],
  elementos: quiz(ELEMENTS, (name) => `¿Cuál es el símbolo químico de ${name.toLowerCase()}?`),
  ...Object.fromEntries(Object.entries(TEMAS).map(([name, parts]) => [name, parts.flatMap((part) => (part.text ? written(part.text) : quiz(pairs(part.list), part.ask)))])),
};
