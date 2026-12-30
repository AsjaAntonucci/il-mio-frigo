import type { Articolo } from './articolo.ts'
import type { Base, Catalogo, Categoria } from './categorie.ts'
import { type DataIso, giorniTra } from './date.ts'

export interface Ricetta {
  /** Per l'indirizzo: il nome senza accenti e spazi. */
  id: string
  nome: string
  minuti: number
  /** Ciò che la fa: si cerca nel frigo. Il resto (olio, sale) si dà per presente. */
  basi: readonly Base[]
  ingredienti: readonly string[]
  passi: readonly string[]
}
export interface RicettaPossibile { ricetta: Ricetta; usa: Articolo[]; mancano: Base[] }

const chiave = (nome: string) => nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '-')
const r = (nome: string, minuti: number, basi: Base[], ingredienti: string[], passi: string[]): Ricetta => ({ id: chiave(nome), nome, minuti, basi, ingredienti, passi })

/** Quelle della 3.1, parola per parola. */
export const RICETTE: readonly Ricetta[] = [
  r('Frittata di zucchine', 20, ['uova', 'zucchine'], ['4 uova', '2 zucchine', 'formaggio grattugiato', 'olio, sale'], ['Affetta le zucchine e rosolale 8 minuti con olio.', 'Sbatti le uova con formaggio e sale, versale in padella.', 'Copri, cuoci 5 minuti, gira e completa finché l\'uovo è sodo.']),
  r('Frittata di spinaci', 20, ['uova', 'spinaci'], ['4 uova', '200 g di spinaci', 'formaggio grattugiato', 'olio, sale'], ['Appassisci gli spinaci in padella e strizzali.', 'Uniscili alle uova sbattute con formaggio e sale.', 'Cuoci 5 minuti per lato.']),
  r('Uova al pomodoro', 15, ['uova', 'passata'], ['4 uova', '300 g di passata', 'aglio, olio, sale', 'pane per accompagnare'], ['Scalda olio e aglio, versa la passata e cuoci 8 minuti.', 'Rompi le uova nel sugo.', 'Copri e cuoci finché l\'albume è bianco e il tuorlo rappreso.']),
  r('Carbonara', 20, ['uova', 'salumi', 'pasta'], ['320 g di pasta', '4 tuorli', '150 g di guanciale o pancetta', '80 g di pecorino', 'pepe'], ['Rosola il guanciale senza olio finché è croccante.', 'Mescola tuorli, pecorino e pepe.', 'Scola la pasta, uniscila al guanciale a fuoco spento, poi alla crema con un po\' d\'acqua di cottura.']),
  r('Petto di pollo al limone', 20, ['pollo'], ['500 g di petto di pollo', '1 limone', 'farina', 'olio o burro, sale'], ['Infarina le fettine e rosolale 4 minuti per lato.', 'Versa il succo di limone e poca acqua.', 'Fai addensare 2 minuti; dentro il pollo dev\'essere bianco.']),
  r('Pollo con peperoni', 40, ['pollo', 'peperoni'], ['600 g di pollo a pezzi', '3 peperoni', '1 cipolla', '200 g di passata', 'olio, sale'], ['Rosola bene il pollo e toglilo.', 'Cuoci cipolla e peperoni 10 minuti.', 'Rimetti il pollo, aggiungi la passata, copri per 25 minuti.']),
  r('Pollo e broccoli in padella', 25, ['pollo', 'broccoli'], ['400 g di pollo a dadini', '1 broccolo', 'aglio, olio', 'salsa di soia o sale'], ['Sbollenta le cimette 3 minuti.', 'Rosola il pollo 8 minuti con aglio.', 'Unisci i broccoli e la soia, salta altri 3 minuti.']),
  r('Ragù da congelare', 120, ['macinato', 'carote', 'passata'], ['500 g di macinato', '1 carota, 1 cipolla, sedano', '700 g di passata', 'olio, sale'], ['Soffriggi le verdure tritate.', 'Aggiungi la carne e rosolala bene.', 'Versa la passata e cuoci piano 1 ora e mezza. Congela a porzioni.']),
  r('Polpette al sugo', 45, ['macinato', 'pane', 'uova', 'passata'], ['400 g di macinato', '100 g di pane raffermo', '1 uovo', '500 g di passata', 'formaggio grattugiato'], ['Ammolla il pane e strizzalo.', 'Impasta con carne, uovo e formaggio; forma le polpette.', 'Cuocile nella passata 30 minuti, coperte.']),
  r('Straccetti con insalata', 15, ['carne', 'insalata'], ['400 g di carne a fettine sottili', '1 busta di insalata o rucola', 'olio, sale, limone'], ['Taglia la carne a strisce.', 'Saltala a fuoco vivo 3-4 minuti.', 'Servila sull\'insalata con olio e limone.']),
  r('Spezzatino con patate', 100, ['carne', 'patate', 'carote'], ['600 g di carne a cubi', '4 patate', '2 carote', '1 cipolla', 'brodo'], ['Rosola la carne con la cipolla.', 'Copri di brodo e cuoci 1 ora.', 'Aggiungi patate e carote, altri 30 minuti.']),
  r('Pesce al forno con patate', 40, ['pesce', 'patate'], ['600 g di pesce', '4 patate', 'olio, sale, prezzemolo', 'limone'], ['Affetta sottili le patate, condiscile e inforna 20 minuti a 200°.', 'Adagia sopra il pesce condito.', 'Cuoci altri 15 minuti: la carne deve sfaldarsi.']),
  r('Pasta con pesce e pomodorini', 25, ['pesce', 'pomodori', 'pasta'], ['320 g di pasta', '300 g di pesce', '250 g di pomodorini', 'aglio, olio'], ['Scalda aglio e pomodorini 5 minuti.', 'Aggiungi il pesce a cubetti e cuocilo del tutto.', 'Salta la pasta nel sugo.']),
  r('Pasta al tonno', 15, ['tonno', 'pasta', 'passata'], ['320 g di pasta', '2 scatolette di tonno', '300 g di passata', 'aglio, olio'], ['Scalda aglio e passata 8 minuti.', 'Unisci il tonno sgocciolato.', 'Condisci la pasta.']),
  r('Insalata di fagioli e tonno', 10, ['tonno', 'legumi', 'cipolle'], ['2 scatolette di tonno', '1 barattolo di fagioli', '1 cipolla', 'olio, aceto, sale'], ['Sciacqua i fagioli.', 'Affetta la cipolla e lasciala 5 minuti nell\'aceto.', 'Mescola tutto con olio.']),
  r('Risotto alla zucca', 35, ['zucca', 'riso'], ['320 g di riso', '400 g di zucca', '1 cipolla', 'brodo', 'formaggio grattugiato'], ['Soffriggi la cipolla, aggiungi la zucca a cubetti per 10 minuti.', 'Tosta il riso e bagna con brodo poco per volta.', 'Dopo 17 minuti manteca con il formaggio.']),
  r('Risotto ai funghi', 30, ['funghi', 'riso'], ['320 g di riso', '300 g di funghi', '1 cipolla', 'brodo', 'burro'], ['Rosola i funghi finché perdono l\'acqua.', 'Tosta il riso con la cipolla e bagna con brodo.', 'Unisci i funghi a metà cottura e manteca col burro.']),
  r('Scaloppine ai funghi', 25, ['carne', 'funghi', 'panna'], ['400 g di fettine', '250 g di funghi', '100 ml di panna', 'farina, burro'], ['Infarina e rosola la carne, poi toglila.', 'Cuoci i funghi 8 minuti e versa la panna.', 'Rimetti la carne per 3 minuti.']),
  r('Pasta panna e prosciutto', 15, ['panna', 'salumi', 'pasta'], ['320 g di pasta', '200 ml di panna', '120 g di prosciutto cotto', 'formaggio grattugiato'], ['Rosola il prosciutto a dadini.', 'Versa la panna e scalda 3 minuti.', 'Salta la pasta con il formaggio.']),
  r('Pasta ricotta e limone', 12, ['ricotta', 'pasta'], ['320 g di pasta', '250 g di ricotta', '1 limone', 'pepe, formaggio grattugiato'], ['Lavora la ricotta con scorza di limone, pepe e formaggio.', 'Allungala con acqua di cottura.', 'Unisci la pasta e mescola.']),
  r('Torta salata ricotta e spinaci', 50, ['ricotta', 'spinaci', 'sfoglia', 'uova'], ['1 rotolo di sfoglia', '250 g di ricotta', '300 g di spinaci', '2 uova', 'formaggio grattugiato'], ['Cuoci e strizza gli spinaci.', 'Mescolali con ricotta, uova e formaggio.', 'Riempi la sfoglia e inforna 35 minuti a 190°.']),
  r('Torta salata svuotafrigo', 50, ['sfoglia', 'uova', 'verdura'], ['1 rotolo di sfoglia', '2 uova', '400 g di verdure cotte', 'formaggio a pezzi'], ['Mescola verdure cotte, uova e formaggio.', 'Versa nella sfoglia e ripiega i bordi.', 'Inforna 35 minuti a 190°.']),
  r('Caprese', 8, ['mozzarella', 'pomodori'], ['1 mozzarella', '3 pomodori', 'basilico, olio, sale'], ['Affetta mozzarella e pomodori.', 'Alternali nel piatto.', 'Condisci all\'ultimo.']),
  r('Pasta al forno con mozzarella', 50, ['mozzarella', 'passata', 'pasta'], ['350 g di pasta', '500 g di passata', '1 mozzarella', 'formaggio grattugiato'], ['Scola la pasta a metà cottura e condiscila con la passata.', 'Alternala alla mozzarella strizzata.', 'Inforna 25 minuti a 200°.']),
  r('Toast filante', 8, ['pane', 'salumi', 'mozzarella'], ['4 fette di pane', '80 g di prosciutto cotto', 'mozzarella o altro formaggio'], ['Farcisci il pane.', 'Tosta in padella 3 minuti per lato, premendo.']),
  r('Bruschette al pomodoro', 10, ['pane', 'pomodori'], ['pane, anche raffermo', '3 pomodori', 'aglio, olio, sale, basilico'], ['Tosta il pane e strofina l\'aglio.', 'Copri con pomodoro a dadini condito.']),
  r('Crostoni gratinati', 15, ['pane', 'formaggio'], ['pane raffermo', 'formaggio misto', 'pepe o miele'], ['Copri il pane di formaggio.', 'Inforna a 200° finché è dorato.']),
  r('Pasta ai formaggi avanzati', 20, ['formaggio', 'latte', 'pasta'], ['320 g di pasta', '200 g di formaggi misti', '100 ml di latte', 'pepe'], ['Sciogli i formaggi a pezzetti nel latte, a fuoco basso.', 'Aggiungi la pasta e mescola con pepe.']),
  r('Crêpes', 25, ['latte', 'uova'], ['250 ml di latte', '2 uova', '125 g di farina', 'burro per la padella'], ['Sbatti uova, farina e latte senza grumi.', 'Versa un mestolino in padella calda.', 'Un minuto per lato, farcisci dolce o salato.']),
  r('Purè', 40, ['latte', 'patate', 'burro'], ['1 kg di patate', '200 ml di latte', '50 g di burro', 'sale, noce moscata'], ['Lessa le patate e schiacciale calde.', 'Unisci burro e latte bollente, mescolando.']),
  r('Budino al cioccolato', 20, ['latte', 'dolci'], ['500 ml di latte', '100 g di cioccolato', '40 g di amido di mais', '50 g di zucchero'], ['Mescola amido, zucchero e poco latte freddo.', 'Scalda il resto con il cioccolato, unisci tutto.', 'Mescola finché addensa e raffredda in frigo.']),
  r('Vellutata di carote', 35, ['carote', 'patate'], ['600 g di carote', '2 patate', '1 cipolla', 'brodo, olio'], ['Rosola la cipolla, aggiungi le verdure a pezzi.', 'Copri di brodo e cuoci 25 minuti.', 'Frulla.']),
  r('Minestrone svuotafrigo', 50, ['verdura', 'legumi', 'carote'], ['tutte le verdure da finire', '1 barattolo di legumi', 'olio, sale', 'crosta di formaggio'], ['Taglia tutto a dadini.', 'Copri d\'acqua e cuoci 35 minuti con la crosta.', 'Aggiungi i legumi per gli ultimi 10.']),
  r('Pasta e broccoli', 25, ['broccoli', 'pasta'], ['320 g di pasta', '1 broccolo', 'aglio, olio, peperoncino'], ['Lessa le cimette 6 minuti e nella stessa acqua cuoci la pasta.', 'Schiaccia i broccoli in padella con aglio e olio.', 'Salta la pasta.']),
  r('Pasta e zucchine', 20, ['zucchine', 'pasta'], ['320 g di pasta', '3 zucchine', 'aglio, olio', 'formaggio grattugiato'], ['Rosola le zucchine a rondelle 10 minuti.', 'Frullane metà con acqua di cottura.', 'Condisci la pasta con crema e rondelle.']),
  r('Peperonata', 40, ['peperoni', 'cipolle', 'passata'], ['4 peperoni', '2 cipolle', '200 g di passata', 'olio, sale'], ['Stufa le cipolle 10 minuti.', 'Aggiungi i peperoni a strisce e la passata.', 'Copri e cuoci 25 minuti.']),
  r('Pesto di insalata', 10, ['insalata', 'formaggio', 'pasta'], ['100 g di rucola o insalata', '40 g di formaggio grattugiato', '30 g di noci o mandorle', 'olio, sale', '320 g di pasta'], ['Frulla tutto con olio a filo.', 'Condisci la pasta con un po\' d\'acqua di cottura.']),
  r('Riso saltato con verdure', 20, ['riso', 'uova', 'carote'], ['250 g di riso', '2 uova', '2 carote e altre verdure', 'salsa di soia, olio'], ['Lessa il riso e scolalo.', 'Salta le verdure a dadini, aggiungi le uova e strapazzale.', 'Unisci riso e soia per 3 minuti.']),
  r('Gnocchi alla sorrentina', 25, ['pastafresca', 'mozzarella', 'passata'], ['500 g di gnocchi', '400 g di passata', '1 mozzarella', 'basilico'], ['Scalda la passata con olio e basilico.', 'Lessa gli gnocchi finché salgono e condiscili.', 'Copri di mozzarella e gratina 10 minuti.']),
  r('Hummus veloce', 10, ['legumi'], ['1 barattolo di ceci', '1 limone', 'olio, aglio, sale'], ['Sciacqua i ceci.', 'Frullali con limone, aglio, olio e poca acqua.']),
  r('Pane alle banane', 65, ['banane', 'uova'], ['3 banane mature', '2 uova', '200 g di farina', '100 g di zucchero', '80 ml di olio', '1 bustina di lievito'], ['Schiaccia le banane e mescola con uova, zucchero e olio.', 'Unisci farina e lievito.', 'Inforna 50 minuti a 175°.']),
  r('Torta di mele', 60, ['mele', 'uova', 'yogurt'], ['3 mele', '3 uova', '1 vasetto di yogurt', '250 g di farina', '150 g di zucchero', '1 bustina di lievito'], ['Monta uova e zucchero, unisci yogurt, farina e lievito.', 'Aggiungi le mele a pezzi.', 'Inforna 45 minuti a 180°.']),
  r('Frullato', 5, ['frutta', 'latte'], ['300 g di frutta', '250 ml di latte', 'miele se serve'], ['Taglia la frutta e frulla tutto. Bevilo subito.']),
  r('Coppa di yogurt e frutta', 5, ['yogurt', 'frutta'], ['2 vasetti di yogurt', 'frutta a pezzi', 'biscotti o cereali'], ['Alterna yogurt, frutta e biscotti sbriciolati.']),
]

/** Come si scrive nella lista della spesa ciò che nel catalogo ha un nome da cassetto. "Solo lui": un'altra cosa della stessa categoria non va bene. */
const DA_COMPRARE: Partial<Record<Base, { nome: string; categoria?: Categoria }>> = {
  verdura: { nome: 'Verdura' }, frutta: { nome: 'Frutta' }, formaggio: { nome: 'Formaggio' },
  dolci: { nome: 'Cioccolato', categoria: 'cioccolato' }, pastafresca: { nome: 'Gnocchi', categoria: 'gnocchi' },
}
export function daComprare(b: Base, catalogo: Catalogo): { nome: string; categoria: Categoria } {
  const suo = DA_COMPRARE[b]
  return { nome: suo?.nome ?? catalogo.di(b).nome, categoria: suo?.categoria ?? b }
}
/** Vero se questa voce della spesa è già ciò che manca: "Cipolle rosse" per le cipolle, ma non "Biscotti" per il cioccolato. */
export function serveA(categoria: Categoria, b: Base, catalogo: Catalogo): boolean {
  const solo = DA_COMPRARE[b]?.categoria
  return solo === undefined ? catalogo.di(categoria).base === b : categoria === solo
}

const punti = (giorni: number) => (giorni <= 1 ? 10 : giorni <= 3 ? 7 : giorni <= 7 ? 3 : 1)

/** Prima quelle che salvano ciò che scade. Ciò che è scaduto non conta; una ricetta di cui non c'è niente non si propone. */
export function classificaRicette(ricette: readonly Ricetta[], articoli: readonly Articolo[], oggi: DataIso, catalogo: Catalogo): RicettaPossibile[] {
  const migliore = new Map<Base, Articolo>()
  for (const a of articoli) {
    if (a.scadenza < oggi) continue
    const { base } = catalogo.di(a.categoria), gia = migliore.get(base)
    if (!gia || a.scadenza < gia.scadenza) migliore.set(base, a)
  }
  return ricette
    .map((ricetta) => {
      const usa = ricetta.basi.flatMap((b) => migliore.get(b) ?? []), mancano = ricetta.basi.filter((b) => !migliore.has(b))
      return { ricetta, usa, mancano, punti: usa.reduce((s, a) => s + punti(giorniTra(oggi, a.scadenza)), 0) - mancano.length * 3 }
    })
    .filter((x) => x.usa.length > 0)
    .sort((a, b) => b.punti - a.punti)
    .map(({ ricetta, usa, mancano }) => ({ ricetta, usa, mancano }))
}
