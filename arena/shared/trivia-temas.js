// Más temas de trivia. Dos formatos:
// - ask + list: "cosa|respuesta"; las opciones falsas salen de las demás respuestas de la misma lista.
// - text: pregunta|respuesta correcta|tres incorrectas.
// En una lista ninguna otra respuesta puede ser también válida para la misma cosa.
export const TEMAS = {
  musica: [
    { ask: (x) => `¿Quién canta "${x}"?`, list: `
Ojos así|Shakira
Hips Don't Lie|Shakira
La camisa negra|Juanes
A Dios le pido|Juanes
La gota fría|Carlos Vives
Tití me preguntó|Bad Bunny
Gasolina|Daddy Yankee
Danza Kuduro|Don Omar
Provenza|Karol G
La incondicional|Luis Miguel
Vivir mi vida|Marc Anthony
La vida es un carnaval|Celia Cruz
Pedro Navaja|Rubén Blades
La bilirrubina|Juan Luis Guerra
Ojalá que llueva café|Juan Luis Guerra
Propuesta indecente|Romeo Santos
Bailando|Enrique Iglesias
Livin' la vida loca|Ricky Martin
Torero|Chayanne
Rayando el sol|Maná
De música ligera|Soda Stereo
Periódico de ayer|Héctor Lavoe
Volver, volver|Vicente Fernández
Querida|Juan Gabriel
El triste|José José
Amor prohibido|Selena
La rebelión|Joe Arroyo
Llorarás|Oscar D'León
Piel morena|Thalía
Corazón partío|Alejandro Sanz
Malamente|Rosalía
Limón y sal|Julieta Venegas
El baile de los que sobran|Los Prisioneros
Suavemente|Elvis Crespo
Feliz Navidad|José Feliciano
Todo de ti|Rauw Alejandro` },
    { ask: (x) => `¿Qué artista o grupo hizo famosa "${x}"?`, list: `
Billie Jean|Michael Jackson
Bohemian Rhapsody|Queen
Hey Jude|The Beatles
Dancing Queen|ABBA
Rolling in the Deep|Adele
Shape of You|Ed Sheeran
Bad Romance|Lady Gaga
Smells Like Teen Spirit|Nirvana
Hotel California|Eagles
Sweet Child o' Mine|Guns N' Roses
No Woman, No Cry|Bob Marley
Like a Prayer|Madonna
Livin' on a Prayer|Bon Jovi
Jailhouse Rock|Elvis Presley
Viva la vida|Coldplay
With or Without You|U2
Shake It Off|Taylor Swift
Umbrella|Rihanna
Halo|Beyoncé
Just the Way You Are|Bruno Mars
Blinding Lights|The Weeknd
Bad Guy|Billie Eilish
Levitating|Dua Lipa
Flowers|Miley Cyrus
Baby|Justin Bieber
Roar|Katy Perry
Toxic|Britney Spears
Gangnam Style|PSY
Lose Yourself|Eminem
In the End|Linkin Park
Enter Sandman|Metallica
Back in Black|AC/DC
Another Brick in the Wall|Pink Floyd
Every Breath You Take|The Police
Rocket Man|Elton John
My Heart Will Go On|Céline Dion
Girls Just Want to Have Fun|Cyndi Lauper` },
    { ask: (x) => `En música, ¿de qué país es ${x}?`, list: `
Maná|México
Karol G|Colombia
Rosalía|España
Adele|Reino Unido
ABBA|Suecia
Bob Marley|Jamaica
Rihanna|Barbados
Céline Dion|Canadá
BTS|Corea del Sur
Soda Stereo|Argentina
Rubén Blades|Panamá
Ricardo Arjona|Guatemala
Celia Cruz|Cuba
Juan Luis Guerra|República Dominicana
Daddy Yankee|Puerto Rico
Mon Laferte|Chile
Jorge Drexler|Uruguay
Oscar D'León|Venezuela
Julio Jaramillo|Ecuador
Gian Marco|Perú
Laura Pausini|Italia
U2|Irlanda
AC/DC|Australia
Édith Piaf|Francia
Rammstein|Alemania
a-ha|Noruega
Björk|Islandia` },
  ],
  deportes: [
    { ask: (x) => `¿Qué deporte hizo famoso a ${x}?`, list: `
Roger Federer|Tenis
Serena Williams|Tenis
Novak Djokovic|Tenis
LeBron James|Baloncesto
Stephen Curry|Baloncesto
Kobe Bryant|Baloncesto
Lewis Hamilton|Fórmula 1
Ayrton Senna|Fórmula 1
Max Verstappen|Fórmula 1
Muhammad Ali|Boxeo
Mike Tyson|Boxeo
Canelo Álvarez|Boxeo
Manny Pacquiao|Boxeo
Tiger Woods|Golf
Simone Biles|Gimnasia
Nadia Comaneci|Gimnasia
Yulimar Rojas|Atletismo
Jefferson Pérez|Atletismo
Carl Lewis|Atletismo
Babe Ruth|Béisbol
Roberto Clemente|Béisbol
Miguel Cabrera|Béisbol
Richard Carapaz|Ciclismo
Nairo Quintana|Ciclismo
Egan Bernal|Ciclismo
Tom Brady|Fútbol americano
Patrick Mahomes|Fútbol americano
Garry Kasparov|Ajedrez
Magnus Carlsen|Ajedrez
Tony Hawk|Skateboarding
Valentino Rossi|Motociclismo
Marc Márquez|Motociclismo
Katie Ledecky|Natación
Jonah Lomu|Rugby
Wayne Gretzky|Hockey sobre hielo
Kelly Slater|Surf
Diego Maradona|Fútbol
Kylian Mbappé|Fútbol
Ronaldinho|Fútbol` },
    { ask: (x) => `¿Qué país ganó el Mundial de fútbol de ${x}?`, list: `
1930|Uruguay
1934|Italia
1950|Uruguay
1954|Alemania
1958|Brasil
1966|Inglaterra
1970|Brasil
1978|Argentina
1982|Italia
1986|Argentina
1990|Alemania
1994|Brasil
1998|Francia
2002|Brasil
2006|Italia` },
    { ask: (x) => `¿Dónde se jugó el Mundial de fútbol de ${x}?`, list: `
1950|Brasil
1962|Chile
1970|México
1974|Alemania
1978|Argentina
1982|España
1986|México
1990|Italia
1994|Estados Unidos
1998|Francia
2006|Alemania
2010|Sudáfrica
2014|Brasil
2018|Rusia
2022|Catar` },
    { ask: (x) => `¿Qué ciudad organizó los Juegos Olímpicos de verano de ${x}?`, list: `
1968|Ciudad de México
1972|Múnich
1976|Montreal
1980|Moscú
1984|Los Ángeles
1988|Seúl
1992|Barcelona
1996|Atlanta
2000|Sídney
2004|Atenas
2008|Pekín
2012|Londres
2016|Río de Janeiro` },
    { ask: (x) => `¿En qué ciudad está el estadio ${x}?`, list: `
Camp Nou|Barcelona
Santiago Bernabéu|Madrid
Maracaná|Río de Janeiro
La Bombonera|Buenos Aires
Azteca|Ciudad de México
Centenario|Montevideo
Wembley|Londres
Old Trafford|Mánchester
San Siro|Milán
Anfield|Liverpool
Allianz Arena|Múnich
Parque de los Príncipes|París
Rodrigo Paz Delgado|Quito
Atanasio Girardot|Medellín
El Campín|Bogotá
Hernando Siles|La Paz` },
    { text: `
¿Cuántos puntos vale un touchdown?|6|3|7|10
¿Cuántos hoyos tiene un campo de golf completo?|18|9|12|20
¿Cuántos jugadores de un equipo de béisbol defienden a la vez?|9|8|10|11
¿Cuántos strikes hacen un ponche en béisbol?|3|2|4|5
¿Cuántas entradas tiene un partido normal de béisbol de Grandes Ligas?|9|7|8|10
¿Qué tarjeta expulsa a un jugador de fútbol?|Roja|Amarilla|Azul|Verde
¿Cuántos puntos vale en baloncesto un tiro desde detrás del arco?|3|2|1|4
¿Cuántos goles son un "hat-trick"?|3|2|4|5
¿Cuántos bolos hay que tirar para un "strike"?|10|8|9|12
¿Cuál de estos torneos de tenis se juega sobre césped?|Wimbledon|Roland Garros|US Open|Abierto de Australia
¿En qué país se corre el Giro ciclista que da el maillot rosa?|Italia|Francia|España|Bélgica
¿De qué color es el maillot del líder del Tour de France?|Amarillo|Rosa|Verde|Rojo
¿Qué arte marcial nació en Corea?|Taekwondo|Judo|Karate|Capoeira
¿Qué arte marcial nació en Brasil?|Capoeira|Judo|Karate|Taekwondo
¿De qué color es el cinturón del principiante en judo?|Blanco|Negro|Azul|Marrón
¿Cuántas pruebas tiene un triatlón?|3|2|4|5
¿Cuántas pruebas tiene un decatlón?|10|8|12|7
¿Cómo se llama ganar una pelea de boxeo dejando fuera de combate al rival?|Nocaut|Penalti|Tanda|Jaque
¿Cuánto mide una piscina olímpica de largo?|50 metros|25 metros|75 metros|100 metros
¿En qué estilo de natación se nada boca arriba?|Espalda|Mariposa|Pecho|Crol` },
  ],
  cine: [
    { ask: (x) => `¿Quién dirigió "${x}"?`, list: `
Avatar|James Cameron
E.T., el extraterrestre|Steven Spielberg
El padrino|Francis Ford Coppola
Pulp Fiction|Quentin Tarantino
Psicosis|Alfred Hitchcock
El laberinto del fauno|Guillermo del Toro
Roma|Alfonso Cuarón
Birdman|Alejandro González Iñárritu
Interestelar|Christopher Nolan
Gladiador|Ridley Scott
Forrest Gump|Robert Zemeckis
Taxi Driver|Martin Scorsese
El resplandor|Stanley Kubrick
Todo sobre mi madre|Pedro Almodóvar
El joven manos de tijera|Tim Burton
El viaje de Chihiro|Hayao Miyazaki
Parásitos|Bong Joon-ho
Barbie|Greta Gerwig
El club de la pelea|David Fincher
La La Land|Damien Chazelle` },
    { ask: (x) => `¿Qué actor interpretó a ${x}?`, list: `
Jack Sparrow|Johnny Depp
Iron Man en Los Vengadores|Robert Downey Jr.
Wolverine en X-Men|Hugh Jackman
Thor en Los Vengadores|Chris Hemsworth
Deadpool|Ryan Reynolds
Neo en Matrix|Keanu Reeves
Forrest Gump|Tom Hanks
Terminator|Arnold Schwarzenegger
Rocky Balboa|Sylvester Stallone
Ethan Hunt en Misión imposible|Tom Cruise
Indiana Jones|Harrison Ford
Harry Potter en el cine|Daniel Radcliffe
Jack en Titanic|Leonardo DiCaprio
Dominic Toretto|Vin Diesel
Pantera Negra en Marvel|Chadwick Boseman
Mr. Bean|Rowan Atkinson
El Chavo del 8|Roberto Gómez Bolaños
Don Ramón|Ramón Valdés
Quico|Carlos Villagrán
el Profesor Jirafales|Rubén Aguirre
La Máscara en 1994|Jim Carrey
Vito Corleone en El padrino|Marlon Brando
Kevin en Mi pobre angelito|Macaulay Culkin
Walter White|Bryan Cranston
Will en El príncipe del rap|Will Smith` },
    { ask: (x) => `¿En qué serie sale ${x}?`, list: `
Eleven|Stranger Things
Jon Snow|Juego de tronos
Sheldon Cooper|The Big Bang Theory
Rachel Green|Friends
Berlín|La casa de papel
Seong Gi-hun|El juego del calamar
Michael Scott|The Office
Michael Scofield|Prison Break
Rick Grimes|The Walking Dead
Tommy Shelby|Peaky Blinders
Jack Shephard|Lost
Armando Mendoza|Yo soy Betty, la fea
Jesse Pinkman|Breaking Bad
La Chilindrina|El Chavo del 8
Merlina Addams|Los locos Addams
Grogu|The Mandalorian
Vegeta|Dragon Ball
Monkey D. Luffy|One Piece
Sasuke Uchiha|Naruto
Light Yagami|Death Note
Eren Jaeger|Ataque a los titanes
Tanjiro Kamado|Kimetsu no Yaiba
Seiya de Pegaso|Los Caballeros del Zodiaco
Edward Elric|Fullmetal Alchemist
Serena Tsukino|Sailor Moon
Stewie Griffin|Padre de familia
Eric Cartman|South Park
Patricio Estrella|Bob Esponja
Bart|Los Simpson
Phoebe Buffay|Friends` },
    { ask: (x) => `¿En qué película animada sale ${x}?`, list: `
Elsa|Frozen
Mufasa|El rey león
Dory|Buscando a Nemo
Buzz Lightyear|Toy Story
Chimuelo|Cómo entrenar a tu dragón
Miguel Rivera|Coco
Mirabel Madrigal|Encanto
Rayo McQueen|Cars
Remy, la rata cocinera|Ratatouille
Sulley|Monsters, Inc.
Gru|Mi villano favorito
el semidiós Maui|Moana
Po|Kung Fu Panda
Judy Hopps|Zootopia
el mamut Manny|La era de hielo
el león Alex|Madagascar
la princesa Fiona|Shrek
el Genio de la lámpara|Aladdín
Tristeza|Intensamente
el señor Increíble|Los Increíbles
Úrsula|La sirenita
el dragón Mushu|Mulán
Baloo|El libro de la selva
Lumière, el candelabro|La bella y la bestia
Gepetto|Pinocho` },
  ],
  latino: [
    { ask: (x) => `¿De qué país es típico este plato: ${x}?`, list: `
lomo saltado|Perú
ají de gallina|Perú
causa limeña|Perú
bolón de verde|Ecuador
encebollado de pescado|Ecuador
fanesca|Ecuador
llapingachos|Ecuador
ajiaco santafereño|Colombia
lechona tolimense|Colombia
pabellón criollo|Venezuela
hallaca|Venezuela
mole poblano|México
pozole|México
chiles en nogada|México
baleada|Honduras
chivito al pan|Uruguay
ropa vieja con moros y cristianos|Cuba
pão de queijo|Brasil
silpancho|Bolivia
sopa paraguaya|Paraguay
chorrillana|Chile
mangú|República Dominicana
indio viejo|Nicaragua
locro patrio|Argentina` },
    { ask: (x) => `¿De qué ciudad es una persona a la que llaman "${x}"?`, list: `
quiteña|Quito
guayaquileña|Guayaquil
limeña|Lima
bogotana|Bogotá
caraqueña|Caracas
porteña, en Argentina|Buenos Aires
habanera|La Habana
tapatía|Guadalajara
chilanga|Ciudad de México
josefina|San José
paceña|La Paz
carioca|Río de Janeiro
regiomontana|Monterrey
caleña|Cali
montevideana|Montevideo
santiaguina|Santiago de Chile
asuncena|Asunción
cuzqueña|Cuzco` },
    { ask: (x) => `¿En qué país se celebra ${x}?`, list: `
el Inti Raymi de Cuzco|Perú
el Carnaval de Barranquilla|Colombia
el Carnaval de Oruro|Bolivia
el Festival de Viña del Mar|Chile
la Mama Negra de Latacunga|Ecuador
el famoso Carnaval de Río|Brasil
la Guelaguetza de Oaxaca|México
la Fiesta de la Vendimia de Mendoza|Argentina
la Feria de la Chinita de Maracaibo|Venezuela
el Festival de Barriletes de Sumpango|Guatemala
los Sanfermines de Pamplona|España` },
    { ask: (x) => `¿En qué país nació ${x}?`, list: `
Simón Bolívar|Venezuela
José Martí|Cuba
Frida Kahlo|México
Gabriel García Márquez|Colombia
Pablo Neruda|Chile
Mario Vargas Llosa|Perú
el Che Guevara|Argentina
Eloy Alfaro|Ecuador
Rubén Darío|Nicaragua
Mario Benedetti|Uruguay
Rigoberta Menchú|Guatemala
Francisco Morazán|Honduras
Óscar Arnulfo Romero|El Salvador
Paulo Coelho|Brasil
Juan Pablo Duarte|República Dominicana
Augusto Roa Bastos|Paraguay` },
    { text: `
¿Cuál de estos países no tiene salida al mar?|Paraguay|Ecuador|Uruguay|Guatemala
¿Cuál de estos países usa el dólar como moneda oficial?|Ecuador|Perú|Colombia|Chile
¿Cómo se llaman los dibujos gigantes del desierto de Perú?|Líneas de Nazca|Líneas del Sol|Líneas de Cuzco|Líneas del Inca
¿Qué ave aparece en el escudo de Ecuador?|Cóndor|Águila|Quetzal|Colibrí
¿Qué ave aparece en la bandera de Guatemala?|Quetzal|Cóndor|Águila|Tucán
¿Qué animal aparece en la bandera de México comiendo una serpiente?|Águila|Cóndor|Jaguar|Halcón
¿Qué bebida se toma con bombilla?|Mate|Café|Pisco|Horchata
¿Con qué se hace una arepa?|Maíz|Trigo|Arroz|Avena
¿Qué lengua indígena es la más hablada en los Andes?|Quechua|Náhuatl|Maya|Guaraní
¿Qué lengua indígena es oficial en Paraguay junto al español?|Guaraní|Quechua|Aimara|Náhuatl
¿Qué lengua hablaban los aztecas?|Náhuatl|Quechua|Maya|Guaraní
¿Qué se rompe en las fiestas para que caigan dulces?|La piñata|El tambor|La cometa|El globo terráqueo
¿Qué edad se celebra con una fiesta de quinceañera?|15|16|18|14
¿Con cuántas uvas se recibe el Año Nuevo según la tradición?|12|7|10|24
¿Qué se quema en Ecuador a medianoche del 31 de diciembre?|El año viejo|La piñata|El pesebre|La cometa
¿Qué flor es típica del Día de Muertos en México?|Cempasúchil|Orquídea|Girasol|Tulipán
¿Qué país latinoamericano no tiene ejército desde 1948?|Costa Rica|Panamá|Uruguay|Honduras
¿Qué imperio tuvo su capital en Cuzco?|Inca|Azteca|Maya|Olmeca` },
  ],
  historia: [
    { ask: (x) => `¿En qué año ocurrió esto? ${x}`, list: `
Hundimiento del Titanic|1912
Atentados contra las Torres Gemelas|2001
Declaración de Independencia de Estados Unidos|1776
Accidente nuclear de Chernóbil|1986
Fin de la Primera Guerra Mundial|1918
Inicio de la Segunda Guerra Mundial|1939
Revolución rusa|1917
Inicio de la Revolución mexicana|1910
Triunfo de la Revolución cubana|1959
Asesinato de John F. Kennedy|1963
Mandela asume la presidencia de Sudáfrica|1994
Disolución de la Unión Soviética|1991
Batalla de Waterloo|1815
Batalla de Pichincha|1822
Batalla de Ayacucho|1824
Batalla de Boyacá|1819
Lanzamiento del Sputnik, primer satélite artificial|1957
Declaración de la pandemia de covid-19|2020
Rescate de los 33 mineros en Chile|2010` },
    { ask: (x) => `¿Quién inventó o creó ${x}?`, list: `
la dinamita|Alfred Nobel
la imprenta de tipos móviles en Europa|Johannes Gutenberg
el teléfono que patentó en 1876|Alexander Graham Bell
el fonógrafo|Thomas Edison
la primera vacuna contra la viruela|Edward Jenner
el sistema de lectura para ciegos|Louis Braille
la World Wide Web|Tim Berners-Lee
la pila eléctrica|Alessandro Volta
el dirigible que lleva su apellido|Ferdinand von Zeppelin
el pararrayos|Benjamin Franklin
el avión que voló en 1903|Los hermanos Wright
el cubo de colores de rompecabezas|Ernő Rubik
el psicoanálisis|Sigmund Freud
la tabla periódica|Dmitri Mendeléyev
la vacuna contra la rabia|Louis Pasteur` },
    { text: `
¿Quién fue el primer emperador de Roma?|Augusto|Julio César|Nerón|Trajano
¿Qué ciudad romana fue sepultada por el Vesubio?|Pompeya|Atenas|Cartago|Troya
¿Con qué engañaron los griegos a los troyanos?|Un caballo de madera|Un barco de oro|Una estatua de león|Un carro de fuego
¿Cómo se llamaban los reyes del antiguo Egipto?|Faraones|Zares|Sultanes|Káiseres
¿Cómo se llamaban los emperadores de Rusia?|Zares|Faraones|Sultanes|Shogunes
¿Cómo se llama la escritura del antiguo Egipto?|Jeroglífica|Cuneiforme|Rúnica|Cirílica
¿Qué pueblo navegante venía de Escandinavia?|Vikingos|Fenicios|Persas|Hunos
¿Quién lideró a los hunos?|Atila|Gengis Kan|Aníbal|Espartaco
¿Quién fundó el Imperio mongol?|Gengis Kan|Atila|Marco Polo|Saladino
¿Quién cruzó los Alpes con elefantes?|Aníbal|Alejandro Magno|Julio César|Atila
¿Quién fue maestro de Alejandro Magno?|Aristóteles|Sócrates|Platón|Pitágoras
¿Qué enfermedad fue la peste negra?|Peste bubónica|Viruela|Cólera|Gripe
¿Qué expedición dio la primera vuelta al mundo?|Magallanes y Elcano|Colón|Vasco da Gama|James Cook
¿Quién conquistó el Imperio inca?|Francisco Pizarro|Hernán Cortés|Pedro de Valdivia|Américo Vespucio
¿Quién conquistó el Imperio azteca?|Hernán Cortés|Francisco Pizarro|Cristóbal Colón|Vasco Núñez de Balboa
¿De quién viene el nombre de América?|Américo Vespucio|Cristóbal Colón|Fernando de Magallanes|Hernán Cortés
¿Qué inca fue capturado y ejecutado por orden de Pizarro en Cajamarca?|Atahualpa|Moctezuma|Cuauhtémoc|Pachacútec
¿Quién escribió un diario escondida de los nazis en Ámsterdam?|Ana Frank|Marie Curie|Juana de Arco|Virginia Woolf
¿Qué heroína francesa murió en la hoguera en 1431?|Juana de Arco|María Antonieta|Marie Curie|Catalina de Médici
¿Quién pronunció el discurso "Tengo un sueño"?|Martin Luther King|Malcolm X|Barack Obama|Nelson Mandela
¿Qué presidente abolió la esclavitud en Estados Unidos en la guerra civil?|Abraham Lincoln|George Washington|Thomas Jefferson|John F. Kennedy
¿Sobre qué ciudad cayó la primera bomba atómica?|Hiroshima|Nagasaki|Tokio|Osaka
¿En qué país nació la Revolución Industrial?|Reino Unido|Francia|Alemania|Estados Unidos
¿Qué pueblo creó la democracia de Atenas?|Griegos|Romanos|Egipcios|Persas` },
  ],
  comida: [
    { ask: (x) => `¿De qué país viene este plato: ${x}?`, list: `
kimchi|Corea del Sur
pho|Vietnam
pad thai|Tailandia
borsch|Ucrania
poutine|Canadá
fish and chips|Reino Unido
ramen|Japón
rösti|Suiza
gazpacho andaluz|España
lasaña a la boloñesa|Italia
pastel de nata|Portugal
stroopwafel|Países Bajos
tajín|Marruecos
ratatouille|Francia
moussaka|Grecia
pretzel bávaro|Alemania
pato laqueado|China
döner kebab|Turquía
nasi goreng|Indonesia
pierogi|Polonia
tiramisú|Italia
tempura|Japón
samosa|India` },
    { ask: (x) => `¿Cuál es el ingrediente principal de ${x}?`, list: `
las papas fritas|Papa
el patacón|Plátano verde
las palomitas|Maíz
el ketchup|Tomate
el queso|Leche
la tortilla francesa|Huevo
el risotto|Arroz
la sidra|Manzana
el tahini|Sésamo
la limonada|Limón
el mazapán|Almendra
el paté de foie|Hígado
el chucrut|Repollo` },
    { text: `
¿Qué fruta tiene las semillas por fuera?|Fresa|Mora|Kiwi|Higo
¿Qué fruta tiene fama por su potasio?|Banano|Sandía|Uva|Limón
¿Qué vitamina abunda en los cítricos?|Vitamina C|Vitamina D|Vitamina K|Vitamina B12
¿Qué hace llorar cuando la cortas?|Cebolla|Zanahoria|Pepino|Lechuga
¿Qué hace que el ají pique?|Capsaicina|Cafeína|Glucosa|Mentol
¿Qué parte de la planta es la zanahoria?|Raíz|Hoja|Fruto|Flor
¿Qué parte de la planta es la espinaca que comemos?|Hoja|Raíz|Flor|Semilla
¿Qué alimento nunca caduca si se guarda bien?|Miel|Leche|Pan|Pescado
¿De qué animal sale la leche del queso manchego?|Oveja|Vaca|Cabra|Búfala
¿Qué animal da el jamón?|Cerdo|Vaca|Pollo|Cordero
¿Qué licor es típico de Rusia y se hace con cereales o papa?|Vodka|Ron|Tequila|Sake
¿De qué se obtiene el ron?|Caña de azúcar|Uva|Cebada|Agave
¿Qué cereal se usa sobre todo para la cerveza?|Cebada|Arroz|Avena|Quinua
¿Qué salsa verde italiana lleva albahaca y piñones?|Pesto|Carbonara|Boloñesa|Alfredo
¿Qué pasta tiene forma de tubo cortado en diagonal?|Penne|Espagueti|Farfalle|Fetuccine
¿Qué significa cocinar "al dente"?|Firme al morder|Muy blando|Crudo|Quemado
¿Qué pescado se suele usar en el sushi de color naranja?|Salmón|Bacalao|Sardina|Trucha blanca
¿Qué especia sale de la corteza de un árbol?|Canela|Pimienta|Comino|Clavo de olor
¿Con qué se hace el pan para que suba?|Levadura|Sal|Gelatina|Vinagre
¿Cómo se llama quien no come ningún producto animal?|Vegano|Carnívoro|Celíaco|Omnívoro
¿Qué no puede comer una persona celíaca?|Gluten|Azúcar|Sal|Lactosa` },
  ],
  tecnologia: [
    { ask: (x) => `¿De qué videojuego o saga es ${x}?`, list: `
Kratos|God of War
Lara Croft|Tomb Raider
Master Chief|Halo
Ellie|The Last of Us
Ryu|Street Fighter
Scorpion|Mortal Kombat
Steve|Minecraft
Pikachu|Pokémon
Cloud Strife|Final Fantasy
Leon S. Kennedy|Resident Evil
Ezio Auditore|Assassin's Creed
Arthur Morgan|Red Dead Redemption
CJ|Grand Theft Auto
Geralt de Rivia|The Witcher
Freddy Fazbear|Five Nights at Freddy's
el impostor de la nave|Among Us
Tails|Sonic
Bowser|Super Mario
Ganondorf|The Legend of Zelda
Blinky, el fantasma rojo|Pac-Man
Solid Snake|Metal Gear
Jinx|League of Legends` },
    { ask: (x) => `¿Qué significa la sigla ${x}?`, list: `
USB|Bus universal en serie
PDF|Formato de documento portátil
GPS|Sistema de posicionamiento global
CPU|Unidad central de procesamiento
RAM|Memoria de acceso aleatorio
URL|Localizador uniforme de recursos
IA|Inteligencia artificial
VPN|Red privada virtual
ATM|Cajero automático
SMS|Servicio de mensajes cortos` },
    { ask: (x) => `¿Qué empresa hace ${x}?`, list: `
la consola Switch|Nintendo
los celulares Galaxy|Samsung
el iPad|Apple
Windows|Microsoft
Gmail|Google
Photoshop|Adobe
TikTok|ByteDance
Instagram y WhatsApp|Meta
el auto Model 3|Tesla
el auto Mustang|Ford
el auto Corolla|Toyota
el auto Civic|Honda
el avión 747|Boeing
el avión A380|Airbus
Fortnite|Epic Games
las tarjetas gráficas GeForce|Nvidia
los procesadores Core i7|Intel
las zapatillas Air Jordan|Nike` },
    { text: `
¿Cuántos megabytes tiene un gigabyte, en cifra redonda?|1000|100|10|10000
¿Qué tecla borra hacia atrás?|Retroceso|Enter|Tabulador|Escape
¿Qué combinación copia en Windows?|Ctrl + C|Ctrl + V|Ctrl + X|Ctrl + Z
¿Qué combinación deshace el último cambio en Windows?|Ctrl + Z|Ctrl + C|Ctrl + P|Ctrl + S
¿Qué sistema numérico usan las computadoras?|Binario|Decimal|Romano|Vigesimal
¿Qué lenguaje de programación tiene nombre de serpiente?|Python|Java|Ruby|Swift
¿Qué símbolo lleva siempre una dirección de correo?|@|#|&|%
¿Qué red social tenía un pajarito azul como logo?|Twitter|Facebook|Snapchat|Pinterest
¿Qué red social tiene un fantasma como logo?|Snapchat|TikTok|Discord|Reddit
¿Quién fundó Facebook?|Mark Zuckerberg|Elon Musk|Bill Gates|Steve Jobs
¿Quién fundó SpaceX?|Elon Musk|Jeff Bezos|Richard Branson|Mark Zuckerberg
¿Qué estudia la robótica?|Los robots|Las rocas|Los ríos|Las redes de pesca
¿Qué conexión inalámbrica usan los audífonos sin cable?|Bluetooth|HDMI|Ethernet|USB
¿Qué se escanea con la cámara para abrir un enlace o un menú?|Código QR|Código morse|Código postal|Código penal` },
  ],
  animales: [
    { ask: (x) => `¿Qué animal ${x}?`, list: `
relincha|Caballo
maúlla|Gato
ladra|Perro
muge|Vaca
rebuzna|Burro
croa|Rana
cacarea|Gallina
grazna y nada en la laguna|Pato
bala y da lana|Oveja
barrita y tiene trompa|Elefante
gruñe y se revuelca en el barro|Cerdo
ulula de noche|Búho
aúlla a la luna|Lobo
zumba y hace miel|Abeja
tiene rayas blancas y negras|Cebra
lleva su casa en la espalda y es muy lento|Caracol
teje telarañas|Araña
construye diques en los ríos|Castor
tiene joroba y vive en el desierto|Camello
vuela de noche y duerme boca abajo|Murciélago
abre su cola de plumas de colores|Pavo real
puede repetir palabras|Loro
salta y lleva a su cría en una bolsa|Canguro
tiene púas en todo el cuerpo|Erizo
suelta un olor horrible para defenderse|Zorrillo
suelta tinta para escapar|Pulpo
tiene un cuerno en la nariz|Rinoceronte
se mueve muy lento colgado de los árboles|Perezoso` },
    { ask: (x) => `¿Cómo se llama un grupo de ${x}?`, list: `
leones|Manada
peces|Cardumen
abejas|Enjambre
pájaros volando|Bandada
ovejas|Rebaño
perros de caza|Jauría
cerdos|Piara` },
    { text: `
¿Cuántas jorobas tiene un dromedario?|1|2|3|0
¿Cuántos brazos tiene un pulpo?|8|6|10|12
¿Cuál es el pez más grande del mundo?|Tiburón ballena|Tiburón blanco|Atún|Manta raya
¿Cuál es el felino más grande?|Tigre|León|Jaguar|Leopardo
¿Cuál es el primate más grande?|Gorila|Chimpancé|Orangután|Babuino
¿Qué ave no puede volar?|Pingüino|Águila|Gaviota|Cóndor
¿Qué ave es símbolo de la paz?|Paloma|Águila|Cuervo|Cisne
¿Qué animal es el pariente vivo más cercano al ser humano, junto al bonobo?|Chimpancé|Gorila|Orangután|Mono araña
¿Qué padre lleva las crías en su bolsa?|Caballito de mar|Canguro|Delfín|Pingüino
¿Cómo respiran los peces?|Por branquias|Por pulmones|Por la piel seca|Por la cola
¿Qué animal vive más años?|Tortuga gigante|Perro|Caballo|Conejo
¿Qué come un animal herbívoro?|Plantas|Carne|Insectos|Peces
¿Qué come un animal omnívoro?|De todo|Solo carne|Solo plantas|Solo insectos
¿Qué insecto transmite el dengue?|Mosquito|Mosca|Pulga|Hormiga
¿Qué insecto brilla de noche?|Luciérnaga|Grillo|Mariposa|Escarabajo
¿Qué raza de perro es originaria de México y muy pequeña?|Chihuahua|Pug|Beagle|Caniche
¿Qué raza de perro es blanca con manchas negras?|Dálmata|Labrador|Rottweiler|Bulldog
¿Cómo se llama la cría del perro?|Cachorro|Potro|Ternero|Polluelo
¿Cómo se llama la cría de la gallina?|Pollito|Cachorro|Lechón|Cervatillo
¿Cómo se llama la cría del cerdo?|Lechón|Cordero|Cachorro|Potro
¿Qué animal extinguido era un elefante lanudo?|Mamut|Dodo|Tigre dientes de sable|Megalodón
¿Qué dinosaurio tenía tres cuernos?|Triceratops|Velociraptor|Estegosaurio|Diplodocus
¿Qué ave extinta vivía en la isla Mauricio?|Dodo|Moa|Pelícano|Kiwi
¿Qué animal tiene huellas propias en la nariz, como dactilares?|Perro|Pez|Serpiente|Gallina` },
  ],
  refranes: [
    { ask: (x) => `Completa el refrán: "${x}..."`, list: `
Más vale tarde|que nunca
Más vale pájaro en mano|que ciento volando
A caballo regalado|no se le mira el diente
Camarón que se duerme|se lo lleva la corriente
Ojos que no ven|corazón que no siente
Perro que ladra|no muerde
En boca cerrada|no entran moscas
Al que madruga|Dios lo ayuda
Dime con quién andas|y te diré quién eres
Árbol que nace torcido|jamás su tronco endereza
El que mucho abarca|poco aprieta
De tal palo|tal astilla
Aunque la mona se vista de seda|mona se queda
A mal tiempo|buena cara
Cría cuervos|y te sacarán los ojos
En casa de herrero|cuchillo de palo
No por mucho madrugar|amanece más temprano
Quien mal anda|mal acaba
Barriga llena|corazón contento
El que ríe último|ríe mejor
A lo hecho|pecho
A palabras necias|oídos sordos
Del dicho al hecho|hay mucho trecho
Más sabe el diablo por viejo|que por diablo
Cuando el río suena|agua lleva
Agua que no has de beber|déjala correr
En tierra de ciegos|el tuerto es rey
Quien siembra vientos|recoge tempestades
Haz bien|y no mires a quién
Zapatero|a tus zapatos
Al mal paso|darle prisa
El que busca|encuentra
Candil de la calle|oscuridad de su casa
Matar dos pájaros|de un tiro
Una golondrina|no hace verano` },
  ],
  ingles: [
    { ask: (x) => `¿Qué significa en español la palabra inglesa "${x}"?`, list: `
butterfly|Mariposa
bread|Pan
window|Ventana
kitchen|Cocina
rain|Lluvia
shoe|Zapato
horse|Caballo
chair|Silla
spoon|Cuchara
knife|Cuchillo
fork|Tenedor
snow|Nieve
moon|Luna
heart|Corazón
key|Llave
bridge|Puente
bird|Pájaro
apple|Manzana
strawberry|Fresa
pineapple|Piña
onion|Cebolla
cheese|Queso
chicken|Pollo
fish|Pescado
turtle|Tortuga
spider|Araña
teacher|Profesor
nurse|Enfermera
lawyer|Abogado
firefighter|Bombero
brother|Hermano
daughter|Hija
grandmother|Abuela
husband|Esposo
cousin|Primo
Monday|Lunes
Wednesday|Miércoles
Thursday|Jueves
yesterday|Ayer
tomorrow|Mañana
always|Siempre
never|Nunca
happy|Feliz
hungry|Hambriento
tired|Cansado
thirsty|Sediento
purple|Morado
yellow|Amarillo
expensive|Caro
cheap|Barato
pillow|Almohada
blanket|Cobija
mirror|Espejo
ceiling|Techo
hammer|Martillo
beach|Playa
library|Biblioteca
church|Iglesia
airport|Aeropuerto
luggage|Equipaje
to swim|Nadar
to sleep|Dormir
to write|Escribir
to run|Correr
to laugh|Reír
to forget|Olvidar
to buy|Comprar
to win|Ganar
to dream|Soñar
shoulder|Hombro
knee|Rodilla
finger|Dedo
mouth|Boca
ear|Oreja` },
  ],
};
