/* Le categorie. Per aggiungerne una basta una riga nel suo reparto:

   chiave | Nome | posto | giorni | giorni in freezer | parole | icona

   chiave   solo lettere minuscole, mai cambiata dopo: è quella salvata nei prodotti (le 56 della 3.1 restano uguali)
   posto    F frigo, Z freezer, D dispensa
   giorni   durata tipica, usata solo da "Usa la data tipica"
   parole   inizi di parola che la fanno riconoscere dal nome, separati da virgola; con il punto finale la parola è intera
   icona    vuota se c'è un disegno con la stessa chiave in disegni.js, altrimenti: contenitore #colore[/#secondo] contenuto */
(function (radice) {
  'use strict';
  const REPARTI = {
    'Latte, formaggi e uova': `
latte|Latte|F|6|60|latte.
lattelungo|Latte a lunga conservazione|D|90||latte uht,latte a lunga|cartone #5AA7D6 goccialatte
vegetali|Bevande vegetali|D|180||latte di soia,latte di mandorl,latte di avena,latte d'avena,latte di riso,latte di cocco,bevanda vegetal,bevanda di,bevanda d',bevanda alla soia|cartone #7FA64C grano
panna|Panna|F|10|60|panna.
pannamontata|Panna spray|F|60||panna spray,panna montata,spray panna|bomboletta #D9435E goccialatte
besciamella|Besciamella|D|120|60|besciamell|cartone #C98F46 lasagne
yogurt|Yogurt|F|20|60|yogurt,yoghurt,skyr
kefir|Kefir e yogurt da bere|F|15|60|kefir,yogurt da bere,actimel,fermenti lattici|bottiglia #BFDCEC/#2F7FB8 goccialatte
mozzarella|Mozzarella|F|8|60|mozzarell,fior di latte,bocconcini.
burrata|Burrata e stracciatella|F|4|30|burrat,stracciatella.
stracchino|Stracchino e crescenza|F|8|60|stracchin,crescenza,squacqueron|vaschetta #5FA8A6/#CFE0E5 goccialatte
ricotta|Ricotta|F|7|60|ricott
mascarpone|Mascarpone|F|12|60|mascarpon|vaschetta #C8791E/#C8791E tiramisu
spalmabile|Formaggio spalmabile|F|25|60|philadelphia,formaggio spalmabil,robiol,formaggio fresco,fiocchi di latte|vaschetta #2F7FB8/#DCE5E9 burro
fette|Formaggio a fette|F|30|90|sottilett,formaggio a fett,formaggio fus
formaggio|Formaggio stagionato|F|30|120|formaggi,parmigian,grana.,pecorin,fontina,asiago,emmental,edamer,gouda,cheddar,caciott,toma.,montasio
grattugiato|Formaggio grattugiato|F|20|120|formaggio grattugiat,parmigiano grattugiat,grana grattugiat,grattugiato.|busta #D9A62E formaggio
gorgonzola|Gorgonzola ed erborinati|F|15|60|gorgonzol,roquefort,erborinat
caprino|Caprino|F|15|60|caprin,formaggio di capra
feta|Feta e greci|F|20|60|feta.,halloumi|vaschetta #2F7FB8/#A8D8F2 cubo
provola|Provola e scamorza|F|20|90|provol,scamorz,caciocavall
burro|Burro|F|45|180|burro.
margarina|Margarina|F|90|180|margarin|vaschetta #F2C230/#C92F1C foglia
uova|Uova|F|21|90|uova.,uovo.`,
    'Carne': `
carne|Carne|F|3|180|carne.,manzo,scottona
bistecca|Bistecca|F|3|180|bistecc,fiorentin,tagliata,costata,filetto di manzo
fettine|Fettine|F|3|180|fettin,scaloppin,carpaccio,straccett
vitello|Vitello|F|3|180|vitell,ossobuc|vassoio #C9D6DC carne
macinato|Carne macinata|F|1|90|macinat,carne trita,ragu fresco
hamburger|Hamburger|F|2|90|hamburger,svizzer,burger.
polpette|Polpette|F|2|90|polpett
pollo|Pollo|F|2|180|pollo.,petto di poll,cosce di poll,fusi di poll
pollointero|Pollo arrosto|F|2|120|pollo arrost,pollo alla brac,pollo intero,galletto
alette|Alette|F|2|180|alett,ali di poll
tacchino|Tacchino|F|2|180|tacchin,fesa di tacch
coniglio|Coniglio|F|2|180|conigl|vassoio #C9D6DC alette
maiale|Maiale|F|3|180|maial,braciol,lonza,arista,capocollo,suino
costine|Costine|F|3|180|costin,puntin,ribs
salsicce|Salsicce|F|3|90|salsicc,luganega,bratwurst
spiedini|Spiedini|F|2|120|spiedin,arrosticin
arrosto|Arrosto|F|3|120|arrost,roast beef,roastbeef,brasato
agnello|Agnello|F|3|180|agnell,abbacchio,capretto
fegato|Fegato e frattaglie|F|1|90|fegat,frattagli,trippa,rognon
cotolette|Cotolette e impanati|F|3|120|cotolett,impanat,cordon bleu,nugget,crocchette di poll`,
    'Salumi': `
salumi|Salumi|F|10|60|salumi,affettat,coppa.,culatello,lardo
prosciuttocotto|Prosciutto cotto|F|6|60|prosciutto cott,cotto.
prosciuttocrudo|Prosciutto crudo|F|15|60|prosciutto,crudo.
salame|Salame|F|30|90|salam,soppress,ventricin,finocchion,spianata
mortadella|Mortadella|F|7|60|mortadell
bresaola|Bresaola|F|10|60|bresaol
speck|Speck|F|20|90|speck
pancetta|Pancetta e guanciale|F|20|90|pancett,guancial,bacon
wurstel|Würstel|F|25|90|wurstel,wuerstel,hot dog
nduja|Nduja|F|60|180|nduja,'nduja
cotechino|Cotechino e zampone|D|180||cotechin,zampon|`,
    'Pesce': `
pesce|Pesce|F|1|90|pesce.,spigol,branzin,sogliol,platess,persico
orata|Orata|F|1|90|orata
trota|Trota|F|1|90|trota
salmone|Salmone|F|1|90|salmon
salmoneaffumicato|Salmone affumicato|F|20|60|salmone affumic
tonnofresco|Tonno e pesce spada|F|1|90|tonno fresco,trancio di tonno,filetto di tonno fresc,pesce spada
merluzzo|Merluzzo e filetti|F|1|90|merluzz,nasell,filetti di pesc,filetto di pesc
baccala|Baccalà e stoccafisso|F|5|90|baccal,stoccafiss
alici|Alici e sarde|F|1|90|alici.,alici fresch,sarde.,acciughe fresch
gamberi|Gamberi|F|1|90|gamber,mazzancoll,scampi,scampo
calamari|Calamari|F|1|90|calamar,totan
seppie|Seppie|F|1|90|seppi
polpo|Polpo|F|2|90|polpo,polipo,moscardin
cozze|Cozze|F|1|60|cozz
vongole|Vongole|F|1|60|vongol,lupini di mare,capesant
granchio|Granchio e aragosta|F|1|60|granch,aragost,astice
surimi|Surimi|F|20|60|surimi
sushi|Sushi|F|1||sushi,sashimi,poke`,
    'Verdura': `
verdura|Altra verdura|F|6|180|verdur,ortaggi
insalata|Insalata|F|4|30|insalat,valerian,songin,misticanz
insalatabusta|Insalata in busta|F|4||insalata in busta,insalata lavata|busta #7FA64C insalata
lattuga|Lattuga|F|5||lattug,romana.
iceberg|Iceberg|F|8||iceberg
rucola|Rucola|F|4|30|rucol
radicchio|Radicchio|F|7|60|radicch,trevigian
spinaci|Spinaci|F|4|180|spinac
bietole|Bietole|F|4|180|bietol,coste.
cicoria|Cicoria e catalogna|F|4|180|cicori,catalogn,puntarell,cime di rap,friariell
cavolonero|Cavolo nero|F|5|180|cavolo nero,kale
cavolo|Verza e cavolo cappuccio|F|12|180|cavol,verza,cappuccio.,crauti fresch
cavolorosso|Cavolo rosso|F|14|180|cavolo ross,cavolo viol
cavoletti|Cavoletti di Bruxelles|F|7|180|cavolett,cavolini,broccoletti di brux
broccoli|Broccoli|F|6|180|broccol
cavolfiore|Cavolfiore|F|7|180|cavolfior
zucchine|Zucchine|F|6|180|zucchin
cetrioli|Cetrioli|F|7||cetriol.,cetrioli
carote|Carote|F|14|180|carot
pomodori|Pomodori|F|6|120|pomodor
ciliegini|Pomodorini|F|7|120|pomodorin,ciliegin,datterin,pachino
peperoni|Peperoni|F|7|120|peperone.,peperoni.
peperoncini|Peperoncini freschi|F|10|180|peperoncini fresch,peperoncino fresc,friggitell
melanzane|Melanzane|F|6|120|melanzan
funghi|Funghi|F|4|120|fungh,champignon,pleurotus
porcini|Porcini|F|3|180|porcin
tartufo|Tartufo|F|5|90|tartuf
zucca|Zucca|F|7|180|zucca.
patate|Patate|D|25||patat
patatedolci|Patate dolci|D|20||patate dolc,patata dolc,batat
cipolle|Cipolle|D|30||cipoll
cipollarossa|Cipolle rosse|D|30|180|cipolla ross,cipolle ross,cipolla di trop,cipolle di trop
cipollotti|Cipollotti ed erba cipollina|F|7|180|cipollott,cipollin
scalogno|Scalogno|D|30|180|scalogn
aglio|Aglio|D|60|180|aglio.
porri|Porri|F|10|180|porro.,porri.
sedano|Sedano|F|10|180|sedan
finocchi|Finocchi|F|7|120|finocch
asparagi|Asparagi|F|4|180|asparag
carciofi|Carciofi|F|5|180|carciof
fagiolini|Fagiolini|F|5|180|fagiolin,taccole
piselli|Piselli freschi|F|4|240|pisell
fave|Fave|F|4|180|fava.,fave.
mais|Pannocchie|F|5|180|pannocch
ravanelli|Ravanelli|F|7||ravanell
barbabietole|Barbabietole|F|14|180|barbabietol,rapa rossa,rape rosse
rape|Rape|F|10|180|rapa.,rape.
zenzero|Zenzero|F|20|180|zenzer
basilico|Basilico|F|5|120|basilic
prezzemolo|Prezzemolo|F|6|120|prezzemol,coriandol
rosmarino|Rosmarino e timo|F|14|180|rosmarin,timo.
salvia|Salvia|F|10|180|salvia
menta|Menta|F|6|120|menta.
germogli|Germogli|F|4||germogl
minestrone|Minestrone di verdure|F|4|180|minestron|ciotola #C98A3E verdura`,
    'Frutta': `
frutta|Altra frutta|F|6|180|frutta.,frutti.
mele|Mele|F|20|180|mela.,mele.
pere|Pere|F|10|180|pera.,pere.
banane|Banane|D|5|90|banan
arance|Arance|D|14|120|arancia.,arance.
mandarini|Mandarini e clementine|D|10|120|mandarin,clementin
limoni|Limoni|F|20|120|limone.,limoni.
lime|Lime|F|20|120|lime.
pompelmo|Pompelmo|F|15|120|pompelm
uva|Uva|F|7|180|uva.
uvabianca|Uva bianca|F|7|180|uva bianc
fragole|Fragole|F|3|180|fragol
lamponi|Lamponi|F|2|180|lampon
mirtilli|Mirtilli|F|6|180|mirtill
more|More|F|2|180|more.
ribes|Ribes|F|5|180|ribes
ciliegie|Ciliegie|F|5|180|ciliegi,amaren
pesche|Pesche|F|5|180|pesca.,pesche.,nettarin,percoc
albicocche|Albicocche|F|4|180|albicocc
prugne|Prugne|F|5|180|prugn,susin
kiwi|Kiwi|F|14|180|kiwi
ananas|Ananas|D|5|120|ananas
mango|Mango|D|5|180|mango
papaya|Papaya|D|4|120|papaya
avocado|Avocado|D|4|90|avocad
cocco|Cocco|F|7|120|cocco
melone|Melone|F|5|90|melone.,meloni.
anguria|Anguria|F|4|60|anguri,cocomer
melograno|Melograno|F|20|180|melogran
fichi|Fichi|F|3|180|fico.,fichi.
cachi|Cachi|D|5|120|cachi.,caco.,kaki
castagne|Castagne|F|15|180|castagn,marron
datteri|Datteri|D|180||datter
maracuja|Maracuja|F|7|120|maracuj,frutto della passion,passion fruit
uvetta|Uvetta|D|270||uvett,uva pass,uva secc|busta #8E5A2F uva
prugnesecche|Prugne secche|D|240||prugne secch|busta #5B2F72 prugne
macedonia|Macedonia|F|2|60|macedoni`,
    'Pane e forno': `
pane|Pane|D|3|90|pane.
baguette|Baguette|D|2|90|baguett,sfilatin,filone
panini|Panini|D|3|90|panin,rosett,michett,ciabatt,burger bun
pancarre|Pane in cassetta|D|20|90|pancarr,pan carr,pane in cassett,pan bauletto,pane per toast,toast
integrale|Pane integrale|D|4|90|pane integral,pane di segal,pane nero,pane ai cereal
piadine|Piadine e tortillas|F|25|90|piadin,tortilla.,tortillas,wrap,pane arabo,pita.
focaccia|Focaccia|D|2|90|focacc,schiacciat
pizza|Pizza|F|3|90|pizza.,pizze.,pizzett
impastopizza|Impasto per pizza|F|10|60|pasta per pizz,pasta pizza,impasto,base per pizz,base pizz
sfoglia|Pasta sfoglia|F|25|90|pasta sfogl,sfoglia.,pasta fillo
brisee|Pasta brisée e frolla|F|25|90|pasta bris,brise,pasta froll,frolla.|scatola #D9A06A crostata
cornetti|Cornetti e brioche|D|10|90|cornett,croissant,brioche
grissini|Grissini|D|120||grissin
crackers|Cracker|D|180||cracker
gallette|Gallette|D|210||gallett
fettebiscottate|Fette biscottate|D|210||fette biscott
taralli|Taralli|D|150||tarall
crostini|Crostini|D|180||crostin,bruschett
friselle|Friselle|D|180||frisell,freselle
pangrattato|Pangrattato|D|240||pangrattat,pan grattat,panatura|sacco #D9A35A pane
lievito|Lievito|D|180||lievit,bicarbonat|scatola #D9435E panini`,
    'Pasta, riso e cereali': `
pasta|Pasta|D|700||pasta.,rigaton,fusill,orecchiett,paccheri,tortiglion
spaghetti|Spaghetti|D|700||spaghett,linguin,bucatin,vermicell
penne|Penne|D|700||penne.,pennett,mezze manich
farfalle|Farfalle|D|700||farfall
pastaintegrale|Pasta integrale|D|540||pasta integral,pasta di farr,pasta di legum|busta #8A5A34 penne
pastina|Pastina|D|700||pastin,stelline.,ditalin|busta #2F7FB8 stella
tagliatelle|Tagliatelle all'uovo|D|300|60|tagliatell,pappardell,fettuccin,tagliolin,pasta all'uovo
pastafresca|Tortellini e pasta ripiena|F|12|60|pasta fresc,tortellin,cappellett,agnolott,tortellon
ravioli|Ravioli|F|10|60|raviol
gnocchi|Gnocchi|F|20|60|gnocch
lasagne|Lasagne|F|4|60|lasagn,cannellon,pasta al forn
riso|Riso|D|500||riso.
risointegrale|Riso integrale|D|360||riso integral,riso venere,riso nero|sacco #8A5A34 semi
risotti|Risotti pronti|D|360||risott|scatola #D9A62E riso
farro|Farro|D|360||farro|sacco #A87B45 grano
orzo|Orzo|D|360||orzo perl,orzo.|sacco #C9B27A grano
couscous|Couscous e bulgur|D|360||cous cous,couscous,bulgur|scatola #C98A3E pallini
quinoa|Quinoa|D|360||quinoa,miglio,amarant|busta #A8462F semi
polenta|Polenta|D|300||polent,farina di mais|sacco #F2C230 mais
noodles|Noodles|D|300||noodle,ramen,spaghetti di ris,spaghetti di soia
cereali|Cereali da colazione|D|270||cereali,corn flakes,cornflakes
muesli|Muesli e granola|D|240||muesli,granola|scatola #7FA64C nocciole
avena|Fiocchi d'avena|D|300||fiocchi d,avena,porridge|scatola #C9B27A/#8A5A34 grano`,
    'Legumi e conserve': `
legumi|Legumi|D|700||legumi
ceci|Ceci|D|700||ceci.|barattolo #D9A35A pallini
fagioli|Fagioli|D|700||fagiol,borlott,cannellini.|barattolo #8E2F2F borlotti
lenticchie|Lenticchie|D|540||lenticch|barattolo #7A8A3E semi
pisellilatta|Piselli in scatola|D|700||piselli in scat,piselli in latt,piselli less|barattolo #4C9A3E piselli
maisscatola|Mais in scatola|D|700||mais.,mais dolc|barattolo #F2B01E mais
passata|Passata di pomodoro|D|600|90|passat,polpa di pomodor,pomarola
pelati|Pelati|D|700||pelati,pomodori pelat|barattolo #C92F1C pomodori
concentrato|Concentrato di pomodoro|D|500||concentrato,doppio concentr|tubetto #C92F1C/#D9B44A pomodori
tonno|Tonno in scatola|D|900||tonno
sgombro|Sgombro in scatola|D|900||sgombr|scatoletta #2F6E9A pesce
sardine|Sardine|D|900||sardin|scatoletta #E3A23A alici
acciughe|Acciughe sott'olio|F|180||acciug,alici sott,alici in ol,colatura|vasetto #D9B44A/#C92F1C alici
olive|Olive|D|500||oliv.,oliva.,olive.|vasetto #8FA85A/#3E5E2A oliva
sottoli|Sottoli|D|400||sott'ol,sottol,carciofini,funghetti|vasetto #D9B44A/#4C8C3B carciofi
sottaceti|Sottaceti|D|400||sott'acet,sottacet,giardinier,cetriolini,crauti|vasetto #B9CC7A/#C92F1C cetrioli
capperi|Capperi|D|400||capper|vasetto #7F9A5A/#6E8791 cavoletti
pomodorisecchi|Pomodori secchi|D|300||pomodori secch,pomodoro secc|vasetto #A8281C/#D9A62E pomodori
conserve|Altre conserve|D|500||conserv
zuppa|Zuppe e vellutate|F|7|90|zupp,vellutat,crema di verdur,passato di verd
brodo|Brodo|D|300|90|brodo|cartone #D9A62E pollo`,
    'Condimenti e cucina': `
olio|Olio d'oliva|D|365||olio.
oliosemi|Olio di semi|D|365||olio di sem,olio di giras,olio di arach,olio di mais|bottiglia #F2D25A/#2F7E3C sole
aceto|Aceto|D|700||aceto.|bottiglia #C24A74/#5B2A5E uva
balsamico|Aceto balsamico|D|900||aceto balsam,balsamico.,glassa|bottiglia #3B2420/#D9B44A uva
sale|Sale|D|1500||sale.|scatola #5D7FC0 onde
zucchero|Zucchero|D|1000||zuccher|sacco #EE7CA0 cubo
dolcificante|Dolcificante|D|700||dolcificant,stevia,eritritol|barattolo #7CC0E8 foglia
farina|Farina|D|270||farin,semola
amido|Amido e fecola|D|500||amido,fecola,maizena|scatola #2F7FB8 mais
salse|Altre salse|F|60||salsa.,salse.,tzatziki,guacamol
sugo|Sugo pronto|F|60|90|sugo,sughi.,ragu|vasetto #C93A26/#3E8B3F basilico
pesto|Pesto|F|20|90|pesto|vasetto #6FA84C/#2F6E3A basilico
maionese|Maionese|F|90||maiones|tubetto #F6E08A/#2F7FB8 uova
ketchup|Ketchup|F|180||ketchup|flacone #C92F1C/#fff pomodori
senape|Senape|F|180||senap|vasetto #E3B01E/#8A5A1E sole
barbecue|Salsa barbecue|F|180||salsa barbec,barbecue,bbq|bottiglia #6B2A1A/#2B2420 fiamma
soia|Salsa di soia|F|365||salsa di soia,teriyaki,tamari|bottiglia #2B1A14/#C92F1C sushi
piccante|Salsa piccante|F|365||salsa piccant,tabasco,sriracha,harissa|bottiglia #D9322B/#2F7E3C peperoncini
spezie|Spezie|D|700||spezi,curcum,curry,paprik,zafferan,origan,noce moscat
pepe|Pepe|D|900||pepe.|vasetto #4A4340/#2B2420 pallini
peperoncino|Peperoncino in polvere|D|700||peperoncin|vasetto #C92F1C/#2B2420 peperoncini
cannella|Cannella e vaniglia|D|700||cannell,vanigli,vanillin,chiodi di garof|vasetto #A8622E/#D9B44A stecche
dadi|Dadi e brodo granulare|D|500||dado.,dadi.,brodo granul|scatola #E3B01E/#C92F1C cubo`,
    'Colazione e dolci': `
dolci|Altri dolci|D|60||dolci.,dolce.,dessert
biscotti|Biscotti|D|180||biscott,frollin,savoiard,wafer
merendine|Merendine|D|60||merendin,plumcake,muffin|busta #F2A33A cornetti
marmellata|Marmellata|D|500||marmellat,confettur,composta di frut|vasetto #C2304A/#C92F1C fragole
crema|Crema spalmabile|D|300||crema spalm,nutella,crema di nocc,crema alle nocc,crema al pist,burro di arach,burro d'arach|vasetto #5E331B/#E3C08C nocciole
miele|Miele|D|900||miele.|vasetto #E3A01E/#D9B44A arnia
cioccolato|Cioccolato|D|300||cioccolat,fondente.
cacao|Cacao|D|540||cacao,cioccolata calda|barattolo #6B3A1E cioccolato
barrette|Barrette|D|180||barrett
caramelle|Caramelle|D|365||caramell,liquirizi,confett
gomme|Gomme da masticare|D|365||gomma da mast,gomme da mast,chewing,cicche|scatola #36A36B menta
torta|Torte|F|3|90|torta.,torte.,cheesecake
crostata|Crostate|D|5|90|crostat
pasticcini|Pasticcini|F|2|60|pasticcin,bigne,cannoli,cannolo
ciambelle|Ciambelle|D|2|60|ciambell,donut,krapfen,bombolon
tiramisu|Tiramisù|F|2|60|tiramisu
budino|Budini e panna cotta|F|15||budin,panna cotta,creme caramel,crema catalana
panettone|Panettone e pandoro|D|90|120|panetton,pandoro
colomba|Colomba e uova di Pasqua|D|90|120|colomba.,uovo di pasqu,uova di pasqu
decorazioni|Decorazioni per dolci|D|700||decorazion,zuccherin,codett,coloranti aliment
gelatina|Gelatina e colla di pesce|D|700||gelatin,colla di pesc,agar|scatola #EE7CA0 lamponi`,
    'Snack e frutta secca': `
snack|Snack salati|D|90||snack,salatin
patatine|Patatine|D|90||patatin,chips|busta #F2B01E/#C92F1C patate
popcorn|Popcorn|D|240||popcorn,pop corn
nachos|Nachos|D|120||nachos,tortilla chips,tacos|busta #C95F1C/#2F7E3C mais
noci|Noci|D|180|365|noce.,noci.
mandorle|Mandorle|D|240|365|mandorl
nocciole|Nocciole|D|240|365|nocciol
pistacchi|Pistacchi|D|240|365|pistacch
arachidi|Arachidi|D|240||arachid,noccioline
anacardi|Anacardi e misto frutta secca|D|240||anacard,frutta secca,mix di frutta|busta #7FA64C mandorle
semi|Semi|D|300||semi.,pinoli`,
    'Bevande': `
bevande|Altre bevande|F|120||bevand,bibit
acqua|Acqua|D|365||acqua.
acquafrizzante|Acqua frizzante|D|365||acqua frizz,acqua gass,acqua tonic|bottiglia #7CC0A8/#2F7E3C bolle
succo|Succhi di frutta|D|180||succo,succhi|cartone #EE8A1D arance
frullato|Frullati e centrifugati|F|4|60|frullat,centrifug,smoothie,estratto di frut
cola|Cola|D|270||coca cola,coca-cola,cola.,pepsi|lattina #C92F1C bolle
aranciata|Aranciata e limonata|D|270||aranciat,limonat,cedrat,chinott,gassos|lattina #EE8A1D limoni
tefreddo|Tè freddo|D|270||te fredd,te al limon,te alla pesc,the fredd,the al limon,the alla pesc,estathe|cartone #C9822F/#F2CB24 limoni
energia|Bevande energetiche|D|365||energy drink,red bull,redbull,energetic,integratore salin,gatorade|lattina #34508E fulmine
birra|Birra|D|240||birra.,birre.
vinorosso|Vino rosso|D|1000||vino,chianti,barbera,montepulcian,primitivo
vinobianco|Vino bianco|D|600||vino bianc,vermentin,pinot grig,falanghin
spumante|Spumante e prosecco|D|700||spumant,prosecc,champagne
aperitivo|Aperitivi|D|600||aperitiv,spritz,aperol,campari,crodino,sanbitter
liquori|Liquori|D|1500||liquor,amaro.,grappa,limoncell,rum.,gin.,whisk,vodka,sambuca
sciroppo|Sciroppi per bibite|D|400||sciroppo di,sciroppo all,orzata,granatin|bottiglia #D9435E/#fff lamponi
caffe|Caffè|D|365||caffe
capsule|Capsule e cialde|D|400||capsul,cialde.
caffeorzo|Caffè d'orzo e solubile|D|400||caffe d'orzo,orzo solub,caffe solub,nescafe,ginseng|barattolo #8A5A30 caffe
te|Tè|D|500||te.,te verd,te ner,the.
tisane|Tisane e camomilla|D|500||tisan,camomill,infus|scatola #7FA64C salvia`,
    'Freezer': `
surgelati|Altri surgelati|Z|2|240|surgelat,congelat
verduresurgelate|Verdure surgelate|Z|2|300|verdure surgel,minestrone surgel|surgelato #4C9A3E broccoli
pisellisurgelati|Piselli surgelati|Z|2|300|pisellini,piselli finissim,piselli surgel|surgelato #7CC36A piselli
pescesurgelato|Pesce surgelato|Z|1|180|pesce surgel,merluzzo surgel,gamberi surgel,salmone surgel,filetti surgel|surgelato #2F6E9A pesce
bastoncini|Bastoncini di pesce|Z|1|240|bastoncin
carnesurgelata|Carne surgelata|Z|2|240|carne surgel,hamburger surgel,pollo surgel|surgelato #B92F33 carne
patatinefritte|Patatine fritte|Z|1|300|patatine fritt,patatine surgel,patate fritt,crocchette di pat,patate surgel
pizzasurgelata|Pizza surgelata|Z|1|180|pizza surgel|surgelato #D9432F pizza
frutticongelati|Frutti di bosco surgelati|Z|2|300|frutti di bosc,frutta surgel,frutta congel,lamponi surgel,mirtilli surgel|surgelato #6A3E8E lamponi
prontisurgelati|Piatti pronti surgelati|Z|1|180|sofficin,lasagne surgel,risotto surgel,4 salti|surgelato #C98A3E lasagne
gelato|Gelato|Z|1|180|gelat,sorbett,semifredd
ghiaccioli|Ghiaccioli|Z|1|300|ghiacciol
ghiaccio|Ghiaccio|Z|1|365|ghiaccio.`,
    'Piatti pronti e vegetali': `
pronti|Piatti pronti|F|5|60|piatto pront,piatti pront,pronto da,pronta da
avanzi|Avanzi cucinati|F|2|60|avanz
hummus|Hummus e creme|F|10|60|hummus,babagan|vaschetta #C9A35A pallini
tofu|Tofu|F|20|90|tofu
seitan|Seitan e tempeh|F|20|90|seitan,tempeh|busta #8A5A34 tofu
burgervegetali|Burger vegetali|F|15|120|burger veg,burger di soia,burger di legum,cotolette veg,polpette veg|vassoio #7CB85E hamburger
insalatona|Insalatone pronte|F|3||insalaton,insalata di ris,insalata di past,insalata di farr
tramezzini|Tramezzini e panini farciti|F|3||tramezzin,panino farc,sandwich
tortasalata|Torte salate e quiche|F|3|60|torta salat,torte salat,quiche,sformat,parmigiana.
arancini|Arancini e supplì|F|3|60|arancin,suppli
gyoza|Gyoza e involtini|F|4|90|gyoza,involtin,dim sum,bao.`,
    'Bambini e animali': `
bimbi|Alimenti per bambini|D|180||pappa,svezzament,per bambin,primi mesi
omogeneizzati|Omogeneizzati|D|360||omogeneizz|vasetto #F2B58E/#5FA8A6 mele
lattepolvere|Latte in polvere|D|360||latte in polver,latte di cresc,latte di proseg,latte per neonat|barattolo #5FA8A6 bimbo
biscottibimbi|Biscotti per bambini|D|240||biscotti per bamb,biscotto granul,biscotti prim|scatola #F7C325 bimbo
pannolini|Pannolini|D|1500||pannolin
salviettebimbi|Salviette umidificate|D|700||salviett|busta #7CC0E8/#fff mano
animali|Cibo per animali|D|365||mangim,cibo per anim,per animal,per uccell,per pesci
cani|Cibo per cani|D|365||per cane,per cani,crocchette can,cibo cane,cibo cani|sacco #C92F1C osso
gatti|Cibo per gatti|D|365||per gatt,crocchett,croccantini,cibo gatt,whiskas|scatoletta #6A3E8E lisca
lettiera|Lettiera|D|1500||lettier,sabbia per gat|sacco #5FA8A6 zampa`,
    'Casa e pulizia': `
casa|Altro per la casa|D|730||casalingh
piatti|Detersivo per piatti|D|900||detersivo piat,detersivo per piat,sapone per piat,svelto|flacone #4C9A3E/#fff piatto
lavastoviglie|Pastiglie lavastoviglie|D|900||lavastov,brillantant|scatola #2F7FB8 piatto
bucato|Detersivo per bucato|D|900||detersiv,detersivo lavatr,bucato|flacone #5D7FC0/#F2B01E maglia
ammorbidente|Ammorbidente|D|900||ammorbident|flacone #EE7CA0/#fff maglia
candeggina|Candeggina|D|365||candeggin,varechin|flacone #C9DCE6/#2F7FB8 maglia
sgrassatore|Sgrassatore|D|900||sgrassator|spruzzino #F2B01E brillio
vetri|Detergente vetri|D|900||vetri.,vetro.|spruzzino #5AA7D6/#34508E finestra
pavimenti|Detergente pavimenti|D|900||paviment|flacone #D9A06A/#8A4B24 piastrelle
anticalcare|Anticalcare|D|900||anticalcar,wc.|spruzzino #36A36B/#F2B01E rubinetto
insetticida|Insetticida|D|1000||insetticid,zanzar,antitarm|bomboletta #C92F1C/#2B2420 zanzara
spugne|Spugne e panni|D|1500||spugn,panni.,panno.,strofinacc
guanti|Guanti|D|1500||guanti
cartaigienica|Carta igienica|D|3000||carta igien
cartacasa|Carta da cucina|D|3000||carta casa,carta da cucin,carta assorb,scottex,rotoloni
tovaglioli|Tovaglioli|D|3000||tovagliol
sacchispazzatura|Sacchi per i rifiuti|D|3000||sacchi,sacchetti per l'umid,sacchetti umid
sacchettifreezer|Sacchetti per alimenti|D|3000||sacchett,sacchetti gel
pellicola|Pellicola|D|3000||pellicol
alluminio|Alluminio|D|3000||allumin,carta stagnol
cartaforno|Carta forno|D|3000||carta forno,carta da forno
monouso|Piatti e posate usa e getta|D|3000||usa e getta,monouso,piatti di carta,bicchieri
lampadine|Lampadine|D|3000||lampadin
pile|Pile|D|1500||pile.,pila.,batteri
candele|Candele|D|3000||candel
fiammiferi|Fiammiferi e accendifuoco|D|3000||fiammifer,accendin,accendifuoc,carbonell`,
    'Igiene e salute': `
igiene|Altro per l'igiene|D|730||igiene
sapone|Sapone|D|900||sapone.,saponett,sapone per man
bagnoschiuma|Bagnoschiuma|D|900||bagnoschium,docciaschium,bagnodocc|flacone #5FA8A6/#fff bolle
shampoo|Shampoo|D|900||shampoo|flacone #C98A3E/#6B3A1E capelli
balsamo|Balsamo|D|900||balsamo.,maschera per cap|tubetto #D9A06A/#6B3A1E capelli
dentifricio|Dentifricio|D|900||dentifric|tubetto #3E8FC4/#D9435E dente
spazzolini|Spazzolini|D|3000||spazzolin,filo interd
collutorio|Collutorio|D|900||collutor,colluttor|bottiglia #5CC7B4/#fff dente
deodorante|Deodorante|D|900||deodorant|bomboletta #34508E brillio
cremaviso|Creme viso e corpo|D|540||crema vis,crema man,crema corp,crema idrat|vaschetta #F0C6D4/#E3A0B8 mano
solare|Crema solare|D|365||crema solar,solare.,protezione sol|flacone #F7C325/#EE8A1D sole
rasoi|Rasoi e schiuma da barba|D|1500||rasoi,lamette,schiuma da barb
assorbenti|Assorbenti|D|3000||assorbent,salvaslip,tampon
cotone|Cotone e dischetti|D|3000||cotone.,dischetti
cottonfioc|Cotton fioc|D|3000||cotton fioc,cottonfioc,cotton-fioc
fazzoletti|Fazzoletti|D|3000||fazzolett,kleenex
trucchi|Trucchi|D|730||trucc,rossett,mascara,fondotint,struccant
profumo|Profumo|D|1200||profumo
integratori|Integratori|D|365||integrator,proteine in polv,melatonin
vitamine|Vitamine|D|540||vitamin,magnesio,potassio
medicine|Medicine|D|540||medicin,compress,paracetamol,ibuprofen,tachipirin,aspirin,antibiotic
sciroppotosse|Sciroppo per la tosse|D|365||sciroppo per la toss,sciroppo toss|bottiglia #8A4B1E/#fff croce
disinfettante|Disinfettante|D|900||disinfettant,acqua ossigen,amuchina,alcol.|flacone #DDE9EC/#23783F croce
cerotti|Cerotti e garze|D|1500||cerott,garza,garze
termometro|Termometro e pronto soccorso|D|3000||termometr`,
    'Altro': `
altro|Altro|F|7||`
  };

  const normale = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, '\'');
  const POSTI = { F: 'Frigo', Z: 'Freezer', D: 'Dispensa' };
  const tutte = {};
  for (const [reparto, righe] of Object.entries(REPARTI)) for (const riga of righe.trim().split('\n')) {
    const [chiave, nome, posto, giorni, freezer, parole, icona] = riga.split('|');
    if (tutte[chiave]) throw new Error('Categoria doppia: ' + chiave);
    tutte[chiave] = { chiave, nome, reparto, posto: POSTI[posto], giorni: +giorni, freezer: +freezer || 90, parole: (parole || '').split(',').filter(Boolean), icona: icona || '' };
  }

  /** Dove comincia la parola nel testo, o -1. Vale solo a inizio parola. */
  function trova(testo, parola) {
    const intera = parola.endsWith('.'), p = intera ? parola.slice(0, -1) : parola;
    for (let i = testo.indexOf(p); i >= 0; i = testo.indexOf(p, i + 1)) {
      if (/[a-z0-9]/.test(testo[i - 1] || ' ')) continue;
      if (!intera || !/[a-z0-9]/.test(testo[i + p.length] || ' ')) return i;
    }
    return -1;
  }
  /** Le categorie che somigliano al nome, dalla più probabile: vince chi compare prima, poi la parola più lunga. Le tue vengono prima. */
  function simili(nome) {
    const t = normale(nome), l = [];
    for (const v of Object.values(tutte)) {
      let m = null;
      for (const p of v.parole) { const i = trova(t, p); if (i >= 0 && (!m || i < m.i || (i === m.i && p.length > m.n))) m = { i, n: p.length }; }
      if (m) l.push({ v, ...m });
    }
    // "Sicure": bambini, animali, casa, igiene e freezer valgono ovunque siano nel nome ("bocconcini di manzo per gatti").
    // "Surgelati" da sola no: "Spinaci surgelati" restano spinaci, cambia solo il posto.
    const sicura = x => /^(Bambini|Casa|Igiene|Freezer)/.test(x.v.reparto) && x.v.chiave !== 'surgelati' && x.n > 6 ? 1 : 0;
    return l.sort((a, b) => !!b.v.mia - !!a.v.mia || sicura(b) - sicura(a) || a.i - b.i || b.n - a.n).map(x => x.v);
  }
  const MIE = 'Le tue';
  /** Una categoria creata da chi usa l'app: prende un disegno che c'è già, e il suo nome la fa riconoscere. Restituisce la chiave. */
  function aggiungi({ nome, posto, giorni, icona }) {
    let chiave; do chiave = 'mia' + Array.from({ length: 12 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join(''); while (tutte[chiave]);
    tutte[chiave] = { chiave, nome, reparto: MIE, posto, giorni, freezer: posto === 'Freezer' ? giorni : 90, parole: [normale(nome)], icona, mia: true };
    if (radice.Disegni) radice.Disegni.copia(chiave, icona);
    return chiave;
  }
  radice.Categorie = {
    tutte, normale, simili, aggiungi, reparti: [MIE, ...Object.keys(REPARTI)], indovina: nome => (simili(nome)[0] || tutte.altro).chiave,
    /** Ricerca mentre si scrive: nome, reparto e parole; prima chi comincia così. */
    cerca(testo) {
      const t = normale(testo.trim()); if (!t) return Object.values(tutte);
      return Object.values(tutte).map(v => {
        const n = normale(v.nome);
        return [v, n.startsWith(t) ? 0 : (' ' + n).includes(' ' + t) ? 1 : v.parole.some(p => p.startsWith(t) || (t.startsWith(p.replace('.', '')) && trova(t, p) === 0)) ? 2 : t.length > 2 && (' ' + normale(v.reparto)).includes(' ' + t) ? 3 : 9];
      }).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1] || a[0].nome.localeCompare(b[0].nome, 'it')).map(x => x[0]);
    }
  };
  if (radice.Disegni) for (const v of Object.values(tutte)) if (v.icona) radice.Disegni.registra(v.chiave, v.icona);
})(typeof window === 'undefined' ? globalThis : window);
