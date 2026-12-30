/* Le categorie, per reparto. Per aggiungerne una basta una riga:

   chiave | Nome | posto | giorni | giorni in freezer | parole | icona | base

   chiave   solo lettere minuscole, mai cambiata dopo: è quella salvata nei prodotti
   posto    F frigo, Z freezer, D dispensa
   giorni   durata tipica; in freezer 90 se manca
   parole   inizi di parola che la fanno riconoscere dal nome, senza accenti; con il punto finale la parola è intera
   icona    vuota se c'è un disegno con la stessa chiave, altrimenti: contenitore #colore[/#secondo] contenuto
   base     la categoria della 3.1 a cui somiglia, per ricette e consigli; vuota per quelle 56, che sono base di sé stesse */
export const REPARTI: Readonly<Record<string, string>> = {
  'Latte, formaggi e uova': `
latte|Latte|F|6|60|latte.||
lattelungo|Latte a lunga conservazione|D|90||latte uht,latte a lunga|cartone #5AA7D6 goccialatte|latte
vegetali|Bevande vegetali|D|180||latte di soia,latte di mandorl,latte di avena,latte d'avena,latte di riso,latte di cocco,bevanda vegetal,bevanda di,bevanda d',bevanda alla soia|cartone #7FA64C grano|bevande
panna|Panna|F|10|60|panna.||
pannamontata|Panna spray|F|60||panna spray,panna montata,spray panna|bomboletta #D9435E goccialatte|panna
besciamella|Besciamella|D|120|60|besciamell|cartone #C98F46 lasagne|salse
yogurt|Yogurt|F|20|60|yogurt,yoghurt,skyr||
kefir|Kefir e yogurt da bere|F|15|60|kefir,yogurt da bere,actimel,fermenti lattici|bottiglia #BFDCEC/#2F7FB8 goccialatte|yogurt
mozzarella|Mozzarella|F|8|60|mozzarell,fior di latte,bocconcini.||
burrata|Burrata e stracciatella|F|4|30|burrat,stracciatella.||mozzarella
stracchino|Stracchino e crescenza|F|8|60|stracchin,crescenza,squacqueron|vaschetta #5FA8A6/#CFE0E5 goccialatte|mozzarella
ricotta|Ricotta|F|7|60|ricott||
mascarpone|Mascarpone|F|12|60|mascarpon|vaschetta #C8791E/#C8791E tiramisu|ricotta
spalmabile|Formaggio spalmabile|F|25|60|philadelphia,formaggio spalmabil,robiol,formaggio fresco,fiocchi di latte|vaschetta #2F7FB8/#DCE5E9 burro|formaggio
fette|Formaggio a fette|F|30|90|sottilett,formaggio a fett,formaggio fus||formaggio
formaggio|Formaggio stagionato|F|30|120|formaggi,parmigian,grana.,pecorin,fontina,asiago,emmental,edamer,gouda,cheddar,caciott,toma.,montasio||
grattugiato|Formaggio grattugiato|F|20|120|formaggio grattugiat,parmigiano grattugiat,grana grattugiat,grattugiato.|busta #D9A62E formaggio|formaggio
gorgonzola|Gorgonzola ed erborinati|F|15|60|gorgonzol,roquefort,erborinat||formaggio
caprino|Caprino|F|15|60|caprin,formaggio di capra||formaggio
feta|Feta e greci|F|20|60|feta.,halloumi|vaschetta #2F7FB8/#A8D8F2 cubo|formaggio
provola|Provola e scamorza|F|20|90|provol,scamorz,caciocavall||mozzarella
burro|Burro|F|45|180|burro.||
margarina|Margarina|F|90|180|margarin|vaschetta #F2C230/#C92F1C foglia|burro
uova|Uova|F|21|90|uova.,uovo.||`,
  'Carne': `
carne|Carne|F|3|180|carne.,manzo,scottona||
bistecca|Bistecca|F|3|180|bistecc,fiorentin,tagliata,costata,filetto di manzo||carne
fettine|Fettine|F|3|180|fettin,scaloppin,carpaccio,straccett||carne
vitello|Vitello|F|3|180|vitell,ossobuc|vassoio #C9D6DC carne|carne
macinato|Carne macinata|F|1|90|macinat,carne trita,ragu fresco||
hamburger|Hamburger|F|2|90|hamburger,svizzer,burger.||macinato
polpette|Polpette|F|2|90|polpett||macinato
pollo|Pollo|F|2|180|pollo.,petto di poll,cosce di poll,fusi di poll||
pollointero|Pollo arrosto|F|2|120|pollo arrost,pollo alla brac,pollo intero,galletto||pollo
alette|Alette|F|2|180|alett,ali di poll||carne
tacchino|Tacchino|F|2|180|tacchin,fesa di tacch||pollo
coniglio|Coniglio|F|2|180|conigl|vassoio #C9D6DC alette|carne
maiale|Maiale|F|3|180|maial,braciol,lonza,arista,capocollo,suino||carne
costine|Costine|F|3|180|costin,puntin,ribs||carne
salsicce|Salsicce|F|3|90|salsicc,luganega,bratwurst||carne
spiedini|Spiedini|F|2|120|spiedin,arrosticin||carne
arrosto|Arrosto|F|3|120|arrost,roast beef,roastbeef,brasato||carne
agnello|Agnello|F|3|180|agnell,abbacchio,capretto||carne
fegato|Fegato e frattaglie|F|1|90|fegat,frattagli,trippa,rognon||carne
cotolette|Cotolette e impanati|F|3|120|cotolett,impanat,cordon bleu,nugget,crocchette di poll||carne`,
  'Salumi': `
salumi|Salumi|F|10|60|salumi,affettat,coppa.,culatello,lardo||
prosciuttocotto|Prosciutto cotto|F|6|60|prosciutto cott,cotto.||salumi
prosciuttocrudo|Prosciutto crudo|F|15|60|prosciutto,crudo.||salumi
salame|Salame|F|30|90|salam,soppress,ventricin,finocchion,spianata||salumi
mortadella|Mortadella|F|7|60|mortadell||salumi
bresaola|Bresaola|F|10|60|bresaol||salumi
speck|Speck|F|20|90|speck||salumi
pancetta|Pancetta e guanciale|F|20|90|pancett,guancial,bacon||salumi
wurstel|Würstel|F|25|90|wurstel,wuerstel,hot dog||salumi
nduja|Nduja|F|60|180|nduja,'nduja||salumi
cotechino|Cotechino e zampone|D|180||cotechin,zampon||salumi`,
  'Pesce': `
pesce|Pesce|F|1|90|pesce.,spigol,branzin,sogliol,platess,persico||
orata|Orata|F|1|90|orata||pesce
trota|Trota|F|1|90|trota||pesce
salmone|Salmone|F|1|90|salmon||pesce
salmoneaffumicato|Salmone affumicato|F|20|60|salmone affumic||pesce
tonnofresco|Tonno e pesce spada|F|1|90|tonno fresco,trancio di tonno,filetto di tonno fresc,pesce spada||pesce
merluzzo|Merluzzo e filetti|F|1|90|merluzz,nasell,filetti di pesc,filetto di pesc||pesce
baccala|Baccalà e stoccafisso|F|5|90|baccal,stoccafiss||pesce
alici|Alici e sarde|F|1|90|alici.,alici fresch,sarde.,acciughe fresch||pesce
gamberi|Gamberi|F|1|90|gamber,mazzancoll,scampi,scampo||pesce
calamari|Calamari|F|1|90|calamar,totan||pesce
seppie|Seppie|F|1|90|seppi||pesce
polpo|Polpo|F|2|90|polpo,polipo,moscardin||pesce
cozze|Cozze|F|1|60|cozz||pesce
vongole|Vongole|F|1|60|vongol,lupini di mare,capesant||pesce
granchio|Granchio e aragosta|F|1|60|granch,aragost,astice||pesce
surimi|Surimi|F|20|60|surimi||pesce
sushi|Sushi|F|1||sushi,sashimi,poke||pronti`,
  'Verdura': `
verdura|Altra verdura|F|6|180|verdur,ortaggi||
insalata|Insalata|F|4|30|insalat,valerian,songin,misticanz||
insalatabusta|Insalata in busta|F|4||insalata in busta,insalata lavata|busta #7FA64C insalata|insalata
lattuga|Lattuga|F|5||lattug,romana.||insalata
iceberg|Iceberg|F|8||iceberg||insalata
rucola|Rucola|F|4|30|rucol||insalata
radicchio|Radicchio|F|7|60|radicch,trevigian||insalata
spinaci|Spinaci|F|4|180|spinac||
bietole|Bietole|F|4|180|bietol,coste.||spinaci
cicoria|Cicoria e catalogna|F|4|180|cicori,catalogn,puntarell,cime di rap,friariell||spinaci
cavolonero|Cavolo nero|F|5|180|cavolo nero,kale||spinaci
cavolo|Verza e cavolo cappuccio|F|12|180|cavol,verza,cappuccio.,crauti fresch||broccoli
cavolorosso|Cavolo rosso|F|14|180|cavolo ross,cavolo viol||broccoli
cavoletti|Cavoletti di Bruxelles|F|7|180|cavolett,cavolini,broccoletti di brux||broccoli
broccoli|Broccoli|F|6|180|broccol||
cavolfiore|Cavolfiore|F|7|180|cavolfior||broccoli
zucchine|Zucchine|F|6|180|zucchin||
cetrioli|Cetrioli|F|7||cetriol.,cetrioli||verdura
carote|Carote|F|14|180|carot||
pomodori|Pomodori|F|6|120|pomodor||
ciliegini|Pomodorini|F|7|120|pomodorin,ciliegin,datterin,pachino||pomodori
peperoni|Peperoni|F|7|120|peperone.,peperoni.||
peperoncini|Peperoncini freschi|F|10|180|peperoncini fresch,peperoncino fresc,friggitell||verdura
melanzane|Melanzane|F|6|120|melanzan||peperoni
funghi|Funghi|F|4|120|fungh,champignon,pleurotus||
porcini|Porcini|F|3|180|porcin||funghi
tartufo|Tartufo|F|5|90|tartuf||verdura
zucca|Zucca|F|7|180|zucca.||
patate|Patate|D|25||patat||
patatedolci|Patate dolci|D|20||patate dolc,patata dolc,batat||patate
cipolle|Cipolle|D|30||cipoll||
cipollarossa|Cipolle rosse|D|30|180|cipolla ross,cipolle ross,cipolla di trop,cipolle di trop||cipolle
cipollotti|Cipollotti ed erba cipollina|F|7|180|cipollott,cipollin||cipolle
scalogno|Scalogno|D|30|180|scalogn||cipolle
aglio|Aglio|D|60|180|aglio.||verdura
porri|Porri|F|10|180|porro.,porri.||cipolle
sedano|Sedano|F|10|180|sedan||verdura
finocchi|Finocchi|F|7|120|finocch||verdura
asparagi|Asparagi|F|4|180|asparag||verdura
carciofi|Carciofi|F|5|180|carciof||verdura
fagiolini|Fagiolini|F|5|180|fagiolin,taccole||verdura
piselli|Piselli freschi|F|4|240|pisell||legumi
fave|Fave|F|4|180|fava.,fave.||verdura
mais|Pannocchie|F|5|180|pannocch||verdura
ravanelli|Ravanelli|F|7||ravanell||verdura
barbabietole|Barbabietole|F|14|180|barbabietol,rapa rossa,rape rosse||verdura
rape|Rape|F|10|180|rapa.,rape.||verdura
zenzero|Zenzero|F|20|180|zenzer||verdura
basilico|Basilico|F|5|120|basilic||verdura
prezzemolo|Prezzemolo|F|6|120|prezzemol,coriandol||verdura
rosmarino|Rosmarino e timo|F|14|180|rosmarin,timo.||verdura
salvia|Salvia|F|10|180|salvia||verdura
menta|Menta|F|6|120|menta.||verdura
germogli|Germogli|F|4||germogl||verdura
minestrone|Minestrone di verdure|F|4|180|minestron|ciotola #C98A3E verdura|verdura`,
  'Frutta': `
frutta|Altra frutta|F|6|180|frutta.,frutti.||
mele|Mele|F|20|180|mela.,mele.||
pere|Pere|F|10|180|pera.,pere.||mele
banane|Banane|D|5|90|banan||
arance|Arance|D|14|120|arancia.,arance.||frutta
mandarini|Mandarini e clementine|D|10|120|mandarin,clementin||frutta
limoni|Limoni|F|20|120|limone.,limoni.||frutta
lime|Lime|F|20|120|lime.||frutta
pompelmo|Pompelmo|F|15|120|pompelm||frutta
uva|Uva|F|7|180|uva.||frutta
uvabianca|Uva bianca|F|7|180|uva bianc||frutta
fragole|Fragole|F|3|180|fragol||frutta
lamponi|Lamponi|F|2|180|lampon||frutta
mirtilli|Mirtilli|F|6|180|mirtill||frutta
more|More|F|2|180|more.||frutta
ribes|Ribes|F|5|180|ribes||frutta
ciliegie|Ciliegie|F|5|180|ciliegi,amaren||frutta
pesche|Pesche|F|5|180|pesca.,pesche.,nettarin,percoc||frutta
albicocche|Albicocche|F|4|180|albicocc||frutta
prugne|Prugne|F|5|180|prugn,susin||frutta
kiwi|Kiwi|F|14|180|kiwi||frutta
ananas|Ananas|D|5|120|ananas||frutta
mango|Mango|D|5|180|mango||frutta
papaya|Papaya|D|4|120|papaya||frutta
avocado|Avocado|D|4|90|avocad||frutta
cocco|Cocco|F|7|120|cocco||frutta
melone|Melone|F|5|90|melone.,meloni.||frutta
anguria|Anguria|F|4|60|anguri,cocomer||frutta
melograno|Melograno|F|20|180|melogran||frutta
fichi|Fichi|F|3|180|fico.,fichi.||frutta
cachi|Cachi|D|5|120|cachi.,caco.,kaki||frutta
castagne|Castagne|F|15|180|castagn,marron||frutta
datteri|Datteri|D|180||datter||frutta
maracuja|Maracuja|F|7|120|maracuj,frutto della passion,passion fruit||frutta
uvetta|Uvetta|D|270||uvett,uva pass,uva secc|busta #8E5A2F uva|frutta
prugnesecche|Prugne secche|D|240||prugne secch|busta #5B2F72 prugne|frutta
macedonia|Macedonia|F|2|60|macedoni||frutta`,
  'Pane e forno': `
pane|Pane|D|3|90|pane.||
baguette|Baguette|D|2|90|baguett,sfilatin,filone||pane
panini|Panini|D|3|90|panin,rosett,michett,ciabatt,burger bun||pane
pancarre|Pane in cassetta|D|20|90|pancarr,pan carr,pane in cassett,pan bauletto,pane per toast,toast||pane
integrale|Pane integrale|D|4|90|pane integral,pane di segal,pane nero,pane ai cereal||pane
piadine|Piadine e tortillas|F|25|90|piadin,tortilla.,tortillas,wrap,pane arabo,pita.||pane
focaccia|Focaccia|D|2|90|focacc,schiacciat||pane
pizza|Pizza|F|3|90|pizza.,pizze.,pizzett||sfoglia
impastopizza|Impasto per pizza|F|10|60|pasta per pizz,pasta pizza,impasto,base per pizz,base pizz||sfoglia
sfoglia|Pasta sfoglia|F|25|90|pasta sfogl,sfoglia.,pasta fillo||
brisee|Pasta brisée e frolla|F|25|90|pasta bris,brise,pasta froll,frolla.|scatola #D9A06A crostata|sfoglia
cornetti|Cornetti e brioche|D|10|90|cornett,croissant,brioche||pane
grissini|Grissini|D|120||grissin||snack
crackers|Cracker|D|180||cracker||snack
gallette|Gallette|D|210||gallett||snack
fettebiscottate|Fette biscottate|D|210||fette biscott||dolci
taralli|Taralli|D|150||tarall||snack
crostini|Crostini|D|180||crostin,bruschett||pane
friselle|Friselle|D|180||frisell,freselle||pane
pangrattato|Pangrattato|D|240||pangrattat,pan grattat,panatura|sacco #D9A35A pane|farina
lievito|Lievito|D|180||lievit,bicarbonat|scatola #D9435E panini|farina`,
  'Pasta, riso e cereali': `
pasta|Pasta|D|700||pasta.,rigaton,fusill,orecchiett,paccheri,tortiglion||
spaghetti|Spaghetti|D|700||spaghett,linguin,bucatin,vermicell||pasta
penne|Penne|D|700||penne.,pennett,mezze manich||pasta
farfalle|Farfalle|D|700||farfall||pasta
pastaintegrale|Pasta integrale|D|540||pasta integral,pasta di farr,pasta di legum|busta #8A5A34 penne|pasta
pastina|Pastina|D|700||pastin,stelline.,ditalin|busta #2F7FB8 stella|pasta
tagliatelle|Tagliatelle all'uovo|D|300|60|tagliatell,pappardell,fettuccin,tagliolin,pasta all'uovo||pastafresca
pastafresca|Tortellini e pasta ripiena|F|12|60|pasta fresc,tortellin,cappellett,agnolott,tortellon||
ravioli|Ravioli|F|10|60|raviol||pastafresca
gnocchi|Gnocchi|F|20|60|gnocch||pastafresca
lasagne|Lasagne|F|4|60|lasagn,cannellon,pasta al forn||pastafresca
riso|Riso|D|500||riso.||
risointegrale|Riso integrale|D|360||riso integral,riso venere,riso nero|sacco #8A5A34 semi|riso
risotti|Risotti pronti|D|360||risott|scatola #D9A62E riso|riso
farro|Farro|D|360||farro|sacco #A87B45 grano|cereali
orzo|Orzo|D|360||orzo perl,orzo.|sacco #C9B27A grano|cereali
couscous|Couscous e bulgur|D|360||cous cous,couscous,bulgur|scatola #C98A3E pallini|cereali
quinoa|Quinoa|D|360||quinoa,miglio,amarant|busta #A8462F semi|cereali
polenta|Polenta|D|300||polent,farina di mais|sacco #F2C230 mais|farina
noodles|Noodles|D|300||noodle,ramen,spaghetti di ris,spaghetti di soia||pasta
cereali|Cereali da colazione|D|270||cereali,corn flakes,cornflakes||
muesli|Muesli e granola|D|240||muesli,granola|scatola #7FA64C nocciole|cereali
avena|Fiocchi d'avena|D|300||fiocchi d,avena,porridge|scatola #C9B27A/#8A5A34 grano|cereali`,
  'Legumi e conserve': `
legumi|Legumi|D|700||legumi||
ceci|Ceci|D|700||ceci.|barattolo #D9A35A pallini|legumi
fagioli|Fagioli|D|700||fagiol,borlott,cannellini.|barattolo #8E2F2F borlotti|legumi
lenticchie|Lenticchie|D|540||lenticch|barattolo #7A8A3E semi|legumi
pisellilatta|Piselli in scatola|D|700||piselli in scat,piselli in latt,piselli less|barattolo #4C9A3E piselli|legumi
maisscatola|Mais in scatola|D|700||mais.,mais dolc|barattolo #F2B01E mais|conserve
passata|Passata di pomodoro|D|600|90|passat,polpa di pomodor,pomarola||
pelati|Pelati|D|700||pelati,pomodori pelat|barattolo #C92F1C pomodori|passata
concentrato|Concentrato di pomodoro|D|500||concentrato,doppio concentr|tubetto #C92F1C/#D9B44A pomodori|passata
tonno|Tonno in scatola|D|900||tonno||
sgombro|Sgombro in scatola|D|900||sgombr|scatoletta #2F6E9A pesce|tonno
sardine|Sardine|D|900||sardin|scatoletta #E3A23A alici|tonno
acciughe|Acciughe sott'olio|F|180||acciug,alici sott,alici in ol,colatura|vasetto #D9B44A/#C92F1C alici|conserve
olive|Olive|D|500||oliv.,oliva.,olive.|vasetto #8FA85A/#3E5E2A oliva|conserve
sottoli|Sottoli|D|400||sott'ol,sottol,carciofini,funghetti|vasetto #D9B44A/#4C8C3B carciofi|conserve
sottaceti|Sottaceti|D|400||sott'acet,sottacet,giardinier,cetriolini,crauti|vasetto #B9CC7A/#C92F1C cetrioli|conserve
capperi|Capperi|D|400||capper|vasetto #7F9A5A/#6E8791 cavoletti|conserve
pomodorisecchi|Pomodori secchi|D|300||pomodori secch,pomodoro secc|vasetto #A8281C/#D9A62E pomodori|conserve
conserve|Altre conserve|D|500||conserv||
zuppa|Zuppe e vellutate|F|7|90|zupp,vellutat,crema di verdur,passato di verd||conserve
brodo|Brodo|D|300|90|brodo|cartone #D9A62E pollo|conserve`,
  'Condimenti e cucina': `
olio|Olio d'oliva|D|365||olio.||
oliosemi|Olio di semi|D|365||olio di sem,olio di giras,olio di arach,olio di mais|bottiglia #F2D25A/#2F7E3C sole|olio
aceto|Aceto|D|700||aceto.|bottiglia #C24A74/#5B2A5E uva|olio
balsamico|Aceto balsamico|D|900||aceto balsam,balsamico.,glassa|bottiglia #3B2420/#D9B44A uva|olio
sale|Sale|D|1500||sale.|scatola #5D7FC0 onde|farina
zucchero|Zucchero|D|1000||zuccher|sacco #EE7CA0 cubo|farina
dolcificante|Dolcificante|D|700||dolcificant,stevia,eritritol|barattolo #7CC0E8 foglia|farina
farina|Farina|D|270||farin,semola||
amido|Amido e fecola|D|500||amido,fecola,maizena|scatola #2F7FB8 mais|farina
salse|Altre salse|F|60||salsa.,salse.,tzatziki,guacamol||
sugo|Sugo pronto|F|60|90|sugo,sughi.,ragu|vasetto #C93A26/#3E8B3F basilico|salse
pesto|Pesto|F|20|90|pesto|vasetto #6FA84C/#2F6E3A basilico|salse
maionese|Maionese|F|90||maiones|tubetto #F6E08A/#2F7FB8 uova|salse
ketchup|Ketchup|F|180||ketchup|flacone #C92F1C/#fff pomodori|salse
senape|Senape|F|180||senap|vasetto #E3B01E/#8A5A1E sole|salse
barbecue|Salsa barbecue|F|180||salsa barbec,barbecue,bbq|bottiglia #6B2A1A/#2B2420 fiamma|salse
soia|Salsa di soia|F|365||salsa di soia,teriyaki,tamari|bottiglia #2B1A14/#C92F1C sushi|salse
piccante|Salsa piccante|F|365||salsa piccant,tabasco,sriracha,harissa|bottiglia #D9322B/#2F7E3C peperoncini|salse
spezie|Spezie|D|700||spezi,curcum,curry,paprik,zafferan,origan,noce moscat||
pepe|Pepe|D|900||pepe.|vasetto #4A4340/#2B2420 pallini|spezie
peperoncino|Peperoncino in polvere|D|700||peperoncin|vasetto #C92F1C/#2B2420 peperoncini|spezie
cannella|Cannella e vaniglia|D|700||cannell,vanigli,vanillin,chiodi di garof|vasetto #A8622E/#D9B44A stecche|spezie
dadi|Dadi e brodo granulare|D|500||dado.,dadi.,brodo granul|scatola #E3B01E/#C92F1C cubo|spezie`,
  'Colazione e dolci': `
dolci|Altri dolci|D|60||dolci.,dolce.,dessert||
biscotti|Biscotti|D|180||biscott,frollin,savoiard,wafer||dolci
merendine|Merendine|D|60||merendin,plumcake,muffin|busta #F2A33A cornetti|dolci
marmellata|Marmellata|D|500||marmellat,confettur,composta di frut|vasetto #C2304A/#C92F1C fragole|dolci
crema|Crema spalmabile|D|300||crema spalm,nutella,crema di nocc,crema alle nocc,crema al pist,burro di arach,burro d'arach|vasetto #5E331B/#E3C08C nocciole|dolci
miele|Miele|D|900||miele.|vasetto #E3A01E/#D9B44A arnia|dolci
cioccolato|Cioccolato|D|300||cioccolat,fondente.||dolci
cacao|Cacao|D|540||cacao,cioccolata calda|barattolo #6B3A1E cioccolato|dolci
barrette|Barrette|D|180||barrett||dolci
caramelle|Caramelle|D|365||caramell,liquirizi,confett||dolci
gomme|Gomme da masticare|D|365||gomma da mast,gomme da mast,chewing,cicche|scatola #36A36B menta|dolci
torta|Torte|F|3|90|torta.,torte.,cheesecake||dolci
crostata|Crostate|D|5|90|crostat||dolci
pasticcini|Pasticcini|F|2|60|pasticcin,bigne,cannoli,cannolo||dolci
ciambelle|Ciambelle|D|2|60|ciambell,donut,krapfen,bombolon||dolci
tiramisu|Tiramisù|F|2|60|tiramisu||dolci
budino|Budini e panna cotta|F|15||budin,panna cotta,creme caramel,crema catalana||dolci
panettone|Panettone e pandoro|D|90|120|panetton,pandoro||dolci
colomba|Colomba e uova di Pasqua|D|90|120|colomba.,uovo di pasqu,uova di pasqu||dolci
decorazioni|Decorazioni per dolci|D|700||decorazion,zuccherin,codett,coloranti aliment||dolci
gelatina|Gelatina e colla di pesce|D|700||gelatin,colla di pesc,agar|scatola #EE7CA0 lamponi|dolci`,
  'Snack e frutta secca': `
snack|Snack salati|D|90||snack,salatin||
patatine|Patatine|D|90||patatin,chips|busta #F2B01E/#C92F1C patate|snack
popcorn|Popcorn|D|240||popcorn,pop corn||snack
nachos|Nachos|D|120||nachos,tortilla chips,tacos|busta #C95F1C/#2F7E3C mais|snack
noci|Noci|D|180|365|noce.,noci.||snack
mandorle|Mandorle|D|240|365|mandorl||snack
nocciole|Nocciole|D|240|365|nocciol||snack
pistacchi|Pistacchi|D|240|365|pistacch||snack
arachidi|Arachidi|D|240||arachid,noccioline||snack
anacardi|Anacardi e misto frutta secca|D|240||anacard,frutta secca,mix di frutta|busta #7FA64C mandorle|snack
semi|Semi|D|300||semi.,pinoli||snack`,
  'Bevande': `
bevande|Altre bevande|F|120||bevand,bibit||
acqua|Acqua|D|365||acqua.||bevande
acquafrizzante|Acqua frizzante|D|365||acqua frizz,acqua gass,acqua tonic|bottiglia #7CC0A8/#2F7E3C bolle|bevande
succo|Succhi di frutta|D|180||succo,succhi|cartone #EE8A1D arance|bevande
frullato|Frullati e centrifugati|F|4|60|frullat,centrifug,smoothie,estratto di frut||bevande
cola|Cola|D|270||coca cola,coca-cola,cola.,pepsi|lattina #C92F1C bolle|bevande
aranciata|Aranciata e limonata|D|270||aranciat,limonat,cedrat,chinott,gassos|lattina #EE8A1D limoni|bevande
tefreddo|Tè freddo|D|270||te fredd,te al limon,te alla pesc,the fredd,the al limon,the alla pesc,estathe|cartone #C9822F/#F2CB24 limoni|bevande
energia|Bevande energetiche|D|365||energy drink,red bull,redbull,energetic,integratore salin,gatorade|lattina #34508E fulmine|bevande
birra|Birra|D|240||birra.,birre.||bevande
vinorosso|Vino rosso|D|1000||vino,chianti,barbera,montepulcian,primitivo||bevande
vinobianco|Vino bianco|D|600||vino bianc,vermentin,pinot grig,falanghin||bevande
spumante|Spumante e prosecco|D|700||spumant,prosecc,champagne||bevande
aperitivo|Aperitivi|D|600||aperitiv,spritz,aperol,campari,crodino,sanbitter||bevande
liquori|Liquori|D|1500||liquor,amaro.,grappa,limoncell,rum.,gin.,whisk,vodka,sambuca||bevande
sciroppo|Sciroppi per bibite|D|400||sciroppo di,sciroppo all,orzata,granatin|bottiglia #D9435E/#fff lamponi|bevande
caffe|Caffè|D|365||caffe||
capsule|Capsule e cialde|D|400||capsul,cialde.||caffe
caffeorzo|Caffè d'orzo e solubile|D|400||caffe d'orzo,orzo solub,caffe solub,nescafe,ginseng|barattolo #8A5A30 caffe|caffe
te|Tè|D|500||te.,te verd,te ner,the.||caffe
tisane|Tisane e camomilla|D|500||tisan,camomill,infus|scatola #7FA64C salvia|caffe`,
  'Freezer': `
surgelati|Altri surgelati|Z|2|240|surgelat,congelat||
verduresurgelate|Verdure surgelate|Z|2|300|verdure surgel,minestrone surgel|surgelato #4C9A3E broccoli|verdura
pisellisurgelati|Piselli surgelati|Z|2|300|pisellini,piselli finissim,piselli surgel|surgelato #7CC36A piselli|legumi
pescesurgelato|Pesce surgelato|Z|1|180|pesce surgel,merluzzo surgel,gamberi surgel,salmone surgel,filetti surgel|surgelato #2F6E9A pesce|pesce
bastoncini|Bastoncini di pesce|Z|1|240|bastoncin||surgelati
carnesurgelata|Carne surgelata|Z|2|240|carne surgel,hamburger surgel,pollo surgel|surgelato #B92F33 carne|carne
patatinefritte|Patatine fritte|Z|1|300|patatine fritt,patatine surgel,patate fritt,crocchette di pat,patate surgel||surgelati
pizzasurgelata|Pizza surgelata|Z|1|180|pizza surgel|surgelato #D9432F pizza|sfoglia
frutticongelati|Frutti di bosco surgelati|Z|2|300|frutti di bosc,frutta surgel,frutta congel,lamponi surgel,mirtilli surgel|surgelato #6A3E8E lamponi|surgelati
prontisurgelati|Piatti pronti surgelati|Z|1|180|sofficin,lasagne surgel,risotto surgel,4 salti|surgelato #C98A3E lasagne|surgelati
gelato|Gelato|Z|1|180|gelat,sorbett,semifredd||
ghiaccioli|Ghiaccioli|Z|1|300|ghiacciol||gelato
ghiaccio|Ghiaccio|Z|1|365|ghiaccio.||surgelati`,
  'Piatti pronti e vegetali': `
pronti|Piatti pronti|F|5|60|piatto pront,piatti pront,pronto da,pronta da||
avanzi|Avanzi cucinati|F|2|60|avanz||
hummus|Hummus e creme|F|10|60|hummus,babagan|vaschetta #C9A35A pallini|pronti
tofu|Tofu|F|20|90|tofu||pronti
seitan|Seitan e tempeh|F|20|90|seitan,tempeh|busta #8A5A34 tofu|pronti
burgervegetali|Burger vegetali|F|15|120|burger veg,burger di soia,burger di legum,cotolette veg,polpette veg|vassoio #7CB85E hamburger|pronti
insalatona|Insalatone pronte|F|3||insalaton,insalata di ris,insalata di past,insalata di farr||insalata
tramezzini|Tramezzini e panini farciti|F|3||tramezzin,panino farc,sandwich||pronti
tortasalata|Torte salate e quiche|F|3|60|torta salat,torte salat,quiche,sformat,parmigiana.||pronti
arancini|Arancini e supplì|F|3|60|arancin,suppli||pronti
gyoza|Gyoza e involtini|F|4|90|gyoza,involtin,dim sum,bao.||pronti`,
  'Bambini e animali': `
bimbi|Alimenti per bambini|D|180||pappa,svezzament,per bambin,primi mesi||
omogeneizzati|Omogeneizzati|D|360||omogeneizz|vasetto #F2B58E/#5FA8A6 mele|bimbi
lattepolvere|Latte in polvere|D|360||latte in polver,latte di cresc,latte di proseg,latte per neonat|barattolo #5FA8A6 bimbo|bimbi
biscottibimbi|Biscotti per bambini|D|240||biscotti per bamb,biscotto granul,biscotti prim|scatola #F7C325 bimbo|bimbi
pannolini|Pannolini|D|1500||pannolin||igiene
salviettebimbi|Salviette umidificate|D|700||salviett|busta #7CC0E8/#fff mano|igiene
animali|Cibo per animali|D|365||mangim,cibo per anim,per animal,per uccell,per pesci||
cani|Cibo per cani|D|365||per cane,per cani,crocchette can,cibo cane,cibo cani|sacco #C92F1C osso|animali
gatti|Cibo per gatti|D|365||per gatt,crocchett,croccantini,cibo gatt,whiskas|scatoletta #6A3E8E lisca|animali
lettiera|Lettiera|D|1500||lettier,sabbia per gat|sacco #5FA8A6 zampa|animali`,
  'Casa e pulizia': `
casa|Altro per la casa|D|730||casalingh||
piatti|Detersivo per piatti|D|900||detersivo piat,detersivo per piat,sapone per piat,svelto|flacone #4C9A3E/#fff piatto|casa
lavastoviglie|Pastiglie lavastoviglie|D|900||lavastov,brillantant|scatola #2F7FB8 piatto|casa
bucato|Detersivo per bucato|D|900||detersiv,detersivo lavatr,bucato|flacone #5D7FC0/#F2B01E maglia|casa
ammorbidente|Ammorbidente|D|900||ammorbident|flacone #EE7CA0/#fff maglia|casa
candeggina|Candeggina|D|365||candeggin,varechin|flacone #C9DCE6/#2F7FB8 maglia|casa
sgrassatore|Sgrassatore|D|900||sgrassator|spruzzino #F2B01E brillio|casa
vetri|Detergente vetri|D|900||vetri.,vetro.|spruzzino #5AA7D6/#34508E finestra|casa
pavimenti|Detergente pavimenti|D|900||paviment|flacone #D9A06A/#8A4B24 piastrelle|casa
anticalcare|Anticalcare|D|900||anticalcar,wc.|spruzzino #36A36B/#F2B01E rubinetto|casa
insetticida|Insetticida|D|1000||insetticid,zanzar,antitarm|bomboletta #C92F1C/#2B2420 zanzara|casa
spugne|Spugne e panni|D|1500||spugn,panni.,panno.,strofinacc||casa
guanti|Guanti|D|1500||guanti||casa
cartaigienica|Carta igienica|D|3000||carta igien||casa
cartacasa|Carta da cucina|D|3000||carta casa,carta da cucin,carta assorb,scottex,rotoloni||casa
tovaglioli|Tovaglioli|D|3000||tovagliol||casa
sacchispazzatura|Sacchi per i rifiuti|D|3000||sacchi,sacchetti per l'umid,sacchetti umid||casa
sacchettifreezer|Sacchetti per alimenti|D|3000||sacchett,sacchetti gel||casa
pellicola|Pellicola|D|3000||pellicol||casa
alluminio|Alluminio|D|3000||allumin,carta stagnol||casa
cartaforno|Carta forno|D|3000||carta forno,carta da forno||casa
monouso|Piatti e posate usa e getta|D|3000||usa e getta,monouso,piatti di carta,bicchieri||casa
lampadine|Lampadine|D|3000||lampadin||casa
pile|Pile|D|1500||pile.,pila.,batteri||casa
candele|Candele|D|3000||candel||casa
fiammiferi|Fiammiferi e accendifuoco|D|3000||fiammifer,accendin,accendifuoc,carbonell||casa`,
  'Igiene e salute': `
igiene|Altro per l'igiene|D|730||igiene||
sapone|Sapone|D|900||sapone.,saponett,sapone per man||igiene
bagnoschiuma|Bagnoschiuma|D|900||bagnoschium,docciaschium,bagnodocc|flacone #5FA8A6/#fff bolle|igiene
shampoo|Shampoo|D|900||shampoo|flacone #C98A3E/#6B3A1E capelli|igiene
balsamo|Balsamo|D|900||balsamo.,maschera per cap|tubetto #D9A06A/#6B3A1E capelli|igiene
dentifricio|Dentifricio|D|900||dentifric|tubetto #3E8FC4/#D9435E dente|igiene
spazzolini|Spazzolini|D|3000||spazzolin,filo interd||igiene
collutorio|Collutorio|D|900||collutor,colluttor|bottiglia #5CC7B4/#fff dente|igiene
deodorante|Deodorante|D|900||deodorant|bomboletta #34508E brillio|igiene
cremaviso|Creme viso e corpo|D|540||crema vis,crema man,crema corp,crema idrat|vaschetta #F0C6D4/#E3A0B8 mano|igiene
solare|Crema solare|D|365||crema solar,solare.,protezione sol|flacone #F7C325/#EE8A1D sole|igiene
rasoi|Rasoi e schiuma da barba|D|1500||rasoi,lamette,schiuma da barb||igiene
assorbenti|Assorbenti|D|3000||assorbent,salvaslip,tampon||igiene
cotone|Cotone e dischetti|D|3000||cotone.,dischetti||igiene
cottonfioc|Cotton fioc|D|3000||cotton fioc,cottonfioc,cotton-fioc||igiene
fazzoletti|Fazzoletti|D|3000||fazzolett,kleenex||igiene
trucchi|Trucchi|D|730||trucc,rossett,mascara,fondotint,struccant||igiene
profumo|Profumo|D|1200||profumo||igiene
integratori|Integratori|D|365||integrator,proteine in polv,melatonin||
vitamine|Vitamine|D|540||vitamin,magnesio,potassio||integratori
medicine|Medicine|D|540||medicin,compress,paracetamol,ibuprofen,tachipirin,aspirin,antibiotic||integratori
sciroppotosse|Sciroppo per la tosse|D|365||sciroppo per la toss,sciroppo toss|bottiglia #8A4B1E/#fff croce|integratori
disinfettante|Disinfettante|D|900||disinfettant,acqua ossigen,amuchina,alcol.|flacone #DDE9EC/#23783F croce|igiene
cerotti|Cerotti e garze|D|1500||cerott,garza,garze||integratori
termometro|Termometro e pronto soccorso|D|3000||termometr||integratori`,
  'Altro': `
altro|Altro|F|7||||`,
}
