// Países: [código ISO, nombre, capital, continente, otras formas de escribirlo separadas por comas].
// Los usan Adivina la bandera y Trivia. Capital vacía: hay más de una o está en disputa, y Trivia no la pregunta.
const RAW = `
AF|Afganistán|Kabul|Asia
AL|Albania|Tirana|Europa
DE|Alemania|Berlín|Europa
AD|Andorra|Andorra la Vella|Europa
AO|Angola|Luanda|África
AG|Antigua y Barbuda|Saint John's|América|antigua
SA|Arabia Saudita|Riad|Asia|arabia saudi,arabia
DZ|Argelia|Argel|África
AR|Argentina|Buenos Aires|América
AM|Armenia|Ereván|Asia
AU|Australia|Canberra|Oceanía
AT|Austria|Viena|Europa
AZ|Azerbaiyán|Bakú|Asia|azerbaijan
BS|Bahamas|Nasáu|América|las bahamas
BD|Bangladés|Daca|Asia|bangladesh
BB|Barbados|Bridgetown|América
BH|Baréin|Manama|Asia|bahrein,bahrain
BE|Bélgica|Bruselas|Europa
BZ|Belice|Belmopán|América
BJ|Benín||África
BY|Bielorrusia|Minsk|Europa|belarus
BO|Bolivia||América
BA|Bosnia y Herzegovina|Sarajevo|Europa|bosnia,bosnia herzegovina
BW|Botsuana|Gaborone|África|botswana
BR|Brasil|Brasilia|América|brazil
BN|Brunéi|Bandar Seri Begawan|Asia
BG|Bulgaria|Sofía|Europa
BF|Burkina Faso|Uagadugú|África
BI|Burundi||África
BT|Bután|Timbu|Asia|butan
CV|Cabo Verde|Praia|África
KH|Camboya|Nom Pen|Asia
CM|Camerún|Yaundé|África
CA|Canadá|Ottawa|América
QA|Catar|Doha|Asia|qatar
TD|Chad|Yamena|África
CL|Chile|Santiago|América
CN|China|Pekín|Asia
CY|Chipre|Nicosia|Europa
VA|Ciudad del Vaticano||Europa|vaticano
CO|Colombia|Bogotá|América
KM|Comoras|Moroni|África|comores
KP|Corea del Norte|Pionyang|Asia
KR|Corea del Sur|Seúl|Asia|corea
CI|Costa de Marfil||África
CR|Costa Rica|San José|América
HR|Croacia|Zagreb|Europa
CU|Cuba|La Habana|América
DK|Dinamarca|Copenhague|Europa
DM|Dominica|Roseau|América
EC|Ecuador|Quito|América
EG|Egipto|El Cairo|África
SV|El Salvador|San Salvador|América|salvador
AE|Emiratos Árabes Unidos|Abu Dabi|Asia|emiratos,emiratos arabes,eau
ER|Eritrea|Asmara|África
SK|Eslovaquia|Bratislava|Europa
SI|Eslovenia|Liubliana|Europa
ES|España|Madrid|Europa
US|Estados Unidos|Washington D. C.|América|usa,eeuu,ee uu,eua
EE|Estonia|Tallin|Europa
SZ|Esuatini||África|suazilandia,eswatini
ET|Etiopía|Adís Abeba|África
PH|Filipinas|Manila|Asia
FI|Finlandia|Helsinki|Europa
FJ|Fiyi|Suva|Oceanía|fiji,fiyi
FR|Francia|París|Europa
GA|Gabón|Libreville|África
GM|Gambia|Banjul|África
GE|Georgia|Tiflis|Asia
GH|Ghana|Acra|África
GD|Granada|Saint George|América|grenada
GR|Grecia|Atenas|Europa
GT|Guatemala|Ciudad de Guatemala|América
GN|Guinea|Conakri|África
GW|Guinea Bisáu|Bisáu|África|guinea bissau
GQ|Guinea Ecuatorial||África
GY|Guyana|Georgetown|América
HT|Haití|Puerto Príncipe|América
HN|Honduras|Tegucigalpa|América
HU|Hungría|Budapest|Europa
IN|India|Nueva Delhi|Asia
ID|Indonesia||Asia
IQ|Irak|Bagdad|Asia|iraq
IR|Irán|Teherán|Asia
IE|Irlanda|Dublín|Europa
IS|Islandia|Reikiavik|Europa
MH|Islas Marshall|Majuro|Oceanía|marshall
SB|Islas Salomón|Honiara|Oceanía|salomon
IL|Israel||Asia
IT|Italia|Roma|Europa
JM|Jamaica|Kingston|América
JP|Japón|Tokio|Asia
JO|Jordania|Amán|Asia
KZ|Kazajistán|Astaná|Asia|kazajstan,kazakhstan,kazakistan
KE|Kenia|Nairobi|África|kenya
KG|Kirguistán|Biskek|Asia|kirguizistan
KI|Kiribati||Oceanía
XK|Kosovo|Pristina|Europa
KW|Kuwait|Ciudad de Kuwait|Asia
LA|Laos|Vientián|Asia
LS|Lesoto|Maseru|África|lesotho
LV|Letonia|Riga|Europa
LB|Líbano|Beirut|Asia
LR|Liberia|Monrovia|África
LY|Libia|Trípoli|África
LI|Liechtenstein|Vaduz|Europa
LT|Lituania|Vilna|Europa
LU|Luxemburgo||Europa
MK|Macedonia del Norte|Skopie|Europa|macedonia
MG|Madagascar|Antananarivo|África
MY|Malasia||Asia
MW|Malaui|Lilongüe|África|malawi
MV|Maldivas|Malé|Asia
ML|Malí|Bamako|África
MT|Malta|La Valeta|Europa
MA|Marruecos|Rabat|África
MU|Mauricio|Port Louis|África
MR|Mauritania|Nuakchot|África
MX|México|Ciudad de México|América|mejico
FM|Micronesia|Palikir|Oceanía
MD|Moldavia|Chisináu|Europa|moldova
MC|Mónaco||Europa
MN|Mongolia|Ulán Bator|Asia
ME|Montenegro|Podgorica|Europa
MZ|Mozambique|Maputo|África
MM|Myanmar|Naipyidó|Asia|birmania
NA|Namibia|Windhoek|África
NR|Nauru||Oceanía
NP|Nepal|Katmandú|Asia
NI|Nicaragua|Managua|América
NE|Níger|Niamey|África
NG|Nigeria|Abuya|África
NO|Noruega|Oslo|Europa
NZ|Nueva Zelanda|Wellington|Oceanía|nueva zelandia
OM|Omán|Mascate|Asia
NL|Países Bajos||Europa|holanda
PK|Pakistán|Islamabad|Asia
PW|Palaos|Ngerulmud|Oceanía|palau
PS|Palestina||Asia
PA|Panamá|Ciudad de Panamá|América
PG|Papúa Nueva Guinea|Puerto Moresby|Oceanía
PY|Paraguay|Asunción|América
PE|Perú|Lima|América
PL|Polonia|Varsovia|Europa
PT|Portugal|Lisboa|Europa
PR|Puerto Rico|San Juan|América
GB|Reino Unido|Londres|Europa|inglaterra,gran bretaña
CF|República Centroafricana|Bangui|África|centroafrica
CZ|República Checa|Praga|Europa|chequia
CG|República del Congo|Brazzaville|África|congo
CD|República Democrática del Congo|Kinsasa|África|rd congo,rdc,congo democratico
DO|República Dominicana|Santo Domingo|América|rd,dominicana
RW|Ruanda|Kigali|África|rwanda
RO|Rumania|Bucarest|Europa
RU|Rusia|Moscú|Europa
WS|Samoa|Apia|Oceanía
KN|San Cristóbal y Nieves|Basseterre|América|san cristobal
SM|San Marino||Europa
VC|San Vicente y las Granadinas|Kingstown|América|san vicente
LC|Santa Lucía|Castries|América
ST|Santo Tomé y Príncipe||África|santo tome
SN|Senegal|Dakar|África
RS|Serbia|Belgrado|Europa
SC|Seychelles|Victoria|África
SL|Sierra Leona|Freetown|África
SG|Singapur||Asia
SY|Siria|Damasco|Asia
SO|Somalia|Mogadiscio|África
LK|Sri Lanka||Asia
ZA|Sudáfrica||África|surafrica
SD|Sudán|Jartum|África
SS|Sudán del Sur|Yuba|África
SE|Suecia|Estocolmo|Europa
CH|Suiza|Berna|Europa
SR|Surinam|Paramaribo|América|suriname
TH|Tailandia|Bangkok|Asia
TW|Taiwán|Taipéi|Asia
TZ|Tanzania||África
TJ|Tayikistán|Dusambé|Asia
TL|Timor Oriental|Dili|Asia|timor,timor leste
TG|Togo|Lomé|África
TO|Tonga|Nukualofa|Oceanía
TT|Trinidad y Tobago|Puerto España|América|trinidad
TN|Túnez||África|tunez,tunisia
TM|Turkmenistán|Asjabad|Asia
TR|Turquía|Ankara|Asia
TV|Tuvalu||Oceanía
UA|Ucrania|Kiev|Europa
UG|Uganda|Kampala|África
UY|Uruguay|Montevideo|América
UZ|Uzbekistán|Taskent|Asia
VU|Vanuatu|Port Vila|Oceanía
VE|Venezuela|Caracas|América
VN|Vietnam|Hanói|Asia
YE|Yemen||Asia
DJ|Yibuti||África|djibouti
ZM|Zambia|Lusaka|África
ZW|Zimbabue|Harare|África|zimbabwe
`;

export const COUNTRIES = RAW.trim().split('\n').map((line) => {
  const [code, name, capital, continent, alias = ''] = line.split('|');
  return { code, name, capital, continent, alias: alias ? alias.split(',') : [] };
});
