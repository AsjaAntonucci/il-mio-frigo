/* Catalogo delle categorie. Lo usa anche il server (supabase/functions): qui dentro nessuna libreria. */
import { aggiungiGiorni, type DataIso } from './date.ts'
import { REPARTI } from './elenco-categorie.ts'

export const POSTI = ['frigo', 'freezer', 'dispensa'] as const
export type Posto = (typeof POSTI)[number]
export const NOMI_POSTI: Record<Posto, string> = { frigo: 'Frigo', freezer: 'Freezer', dispensa: 'Dispensa' }

interface VoceBase {
  /** Da scaduto non si mangia. */
  deperibile?: true
  nonAlimentare?: true
  /** Categorie degli archivi Open Food Facts. */
  tag?: RegExp
  consiglio: string
}

/** Le 56 categorie della 3.1. Ricette, consigli e regole conoscono solo queste: ogni altra ne ha una come base. */
export const BASI = {
  latte: { deperibile: true, tag: /:milks$/, consiglio: 'Usalo per besciamella, purè, crêpes o budino.' },
  panna: { deperibile: true, tag: /:creams$/, consiglio: 'Basta un goccio per legare un sugo o una vellutata.' },
  yogurt: { deperibile: true, tag: /:yogurts$/, consiglio: 'Mettilo nella torta al posto del burro, o in una salsa con limone.' },
  mozzarella: { deperibile: true, tag: /:mozzarella|:fresh-cheeses/, consiglio: 'Se è un po\' asciutta è perfetta da fondere: pizza, toast, pasta al forno.' },
  ricotta: { deperibile: true, tag: /:ricotta/, consiglio: 'Condisce una pasta in due minuti, con pepe e scorza di limone.' },
  formaggio: { tag: /:cheeses$/, consiglio: 'Grattugialo o fondilo; le croste pulite insaporiscono il minestrone.' },
  burro: { tag: /:butters$/, consiglio: 'Si congela bene a cubetti.' },
  uova: { deperibile: true, tag: /:eggs$/, consiglio: 'Frittata o uova sode. Vicino alla scadenza cuocile sempre bene.' },
  pollo: { deperibile: true, tag: /:poultries|:chickens/, consiglio: 'Cuocilo oggi: da cotto dura altri due giorni.' },
  macinato: { deperibile: true, tag: /:ground-meat/, consiglio: 'Fai il ragù e congelalo a porzioni.' },
  carne: { deperibile: true, tag: /:meats$/, consiglio: 'Se non la cucini in tempo, congelala prima della scadenza.' },
  salumi: { deperibile: true, tag: /:hams|:prepared-meats|:cured-meats/, consiglio: 'Tagliali a dadini per una frittata, una torta salata o il riso.' },
  pesce: { deperibile: true, tag: /:seafood|:fishes/, consiglio: 'Cuocilo oggi stesso, anche solo al forno con limone.' },
  tonno: { tag: /:tunas|:canned-fishes/, consiglio: 'Con pasta, fagioli o pomodoro diventa un pasto in 10 minuti.' },
  insalata: { deperibile: true, tag: /:salads$/, consiglio: 'Se è un po\' molle, saltala in padella con aglio o frullala in un pesto.' },
  spinaci: { tag: /:spinachs/, consiglio: 'Sbollentali: cotti occupano poco e si congelano a palline.' },
  zucchine: { tag: /:zucchini/, consiglio: 'Grattugiate finiscono in frittata, polpette o impasti.' },
  carote: { tag: /:carrots$/, consiglio: 'Se sono morbide tornano croccanti in acqua fredda.' },
  pomodori: { tag: /:tomatoes$/, consiglio: 'I più maturi sono i migliori per un sugo veloce.' },
  peperoni: { tag: /:bell-peppers|:eggplants/, consiglio: 'In padella con cipolla e pomodoro diventano una peperonata.' },
  broccoli: { tag: /:broccoli|:cauliflowers/, consiglio: 'Usa anche il gambo: pelato e a dadini cuoce con la pasta.' },
  funghi: { tag: /:mushrooms/, consiglio: 'Trifolali in padella: durano altri due giorni.' },
  zucca: { tag: /:pumpkins/, consiglio: 'Al forno a cubetti serve per risotto, vellutata e contorno.' },
  patate: { tag: /:potatoes$/, consiglio: 'Togli i germogli; se sono verdi non usarle.' },
  cipolle: { tag: /:onions$/, consiglio: 'Affettale e congelale: pronte per il soffritto.' },
  verdura: { tag: /:vegetables$/, consiglio: 'Tutto quello che avanza va bene in un minestrone.' },
  banane: { tag: /:bananas$/, consiglio: 'Annerite sono ideali per dolci; a rondelle in freezer diventano gelato.' },
  mele: { tag: /:apples$|:pears$/, consiglio: 'Cotte con cannella, o in torta.' },
  frutta: { tag: /:fruits$/, consiglio: 'Macedonia, frullato o congelata a pezzi.' },
  pane: { tag: /:breads$/, consiglio: 'Raffermo diventa bruschetta, pangrattato o polpette. Con muffa, buttalo tutto.' },
  pasta: { tag: /:dry-pastas|:pastas$/, consiglio: 'Unisci i formati aperti in una minestra.' },
  pastafresca: { deperibile: true, tag: /:fresh-pastas|:stuffed-pastas/, consiglio: 'Si congela com\'è e si cuoce senza scongelare.' },
  riso: { tag: /:rices$/, consiglio: 'Assorbe qualsiasi verdura: fai un risotto.' },
  legumi: { tag: /:legumes|:pulses/, consiglio: 'Frullati con limone diventano una crema da spalmare.' },
  passata: { tag: /:tomato-purees|:tomato-sauces/, consiglio: 'Una volta aperta va in frigo e si usa in pochi giorni.' },
  sfoglia: { deperibile: true, tag: /:doughs|:pie-doughs|:pizzas$/, consiglio: 'Svuotafrigo perfetto: torta salata con quello che hai.' },
  salse: { tag: /:sauces$/, consiglio: 'Il pesto si congela a cubetti.' },
  bevande: { tag: /:beverages$/, consiglio: 'I succhi si possono congelare in stampini da ghiacciolo.' },
  dolci: { tag: /:snacks$|:desserts$|:biscuits/, consiglio: 'I biscotti spezzati fanno da base a una cheesecake.' },
  avanzi: { deperibile: true, consiglio: 'Scaldali una sola volta e finché fumano.' },
  pronti: { deperibile: true, tag: /:meals$/, consiglio: 'Una volta aperto, finiscilo entro il giorno dopo.' },
  olio: { tag: /:vegetable-oils|:olive-oils|:vinegars|:fats$/, consiglio: 'Tienilo al buio e lontano dai fornelli: dura di più.' },
  farina: { tag: /:flours|:sugars$|:salts$|:baking-powders/, consiglio: 'Chiudi bene il pacco: umidità e farfalline sono i veri nemici.' },
  caffe: { tag: /:coffees|:teas$|:herbal-teas/, consiglio: 'Aperto, tienilo in un barattolo chiuso: perde aroma, non sicurezza.' },
  spezie: { tag: /:spices|:bouillons|:condiments$/, consiglio: 'Dopo la data perdono profumo: usane un po\' di più.' },
  cereali: { tag: /:breakfast-cereals|:cereal-grains/, consiglio: 'Farro e couscous fanno un\'insalata fredda con le verdure da finire.' },
  snack: { tag: /:salty-snacks|:nuts$|:crackers|:crisps/, consiglio: 'I cracker molli tornano croccanti con 5 minuti di forno.' },
  conserve: { tag: /:olives|:pickles|:canned-vegetables|:canned-foods$/, consiglio: 'Una volta aperto va in frigo, coperto dal suo liquido.' },
  surgelati: { tag: /:frozen-foods$/, consiglio: 'Scongelato non si ricongela, a meno di averlo cotto.' },
  gelato: { tag: /:ice-creams/, consiglio: 'Con la brina sopra si può mangiare, ma è meno cremoso.' },
  bimbi: { tag: /:baby-foods$|:baby-milks/, consiglio: 'Il vasetto aperto va in frigo e finito entro 24 ore.' },
  animali: { nonAlimentare: true, tag: /:pet-foods?|:dog-|:cat-/, consiglio: 'L\'umido aperto va in frigo e dato entro due giorni.' },
  casa: { nonAlimentare: true, consiglio: 'Tienilo lontano dal cibo e dai bambini.' },
  igiene: { nonAlimentare: true, consiglio: 'Il simbolo del vasetto aperto dice quanti mesi dura dopo l\'apertura.' },
  integratori: { nonAlimentare: true, tag: /:dietary-supplements/, consiglio: 'I farmaci scaduti vanno nel contenitore della farmacia.' },
  altro: { consiglio: 'Controlla sulla confezione come conservarlo.' },} as const satisfies Record<string, VoceBase>

export type Base = keyof typeof BASI
/** Chiave di una categoria: una del catalogo, "mia" e dodici lettere se l'ha creata chi usa l'app, o una di un'app più nuova. */
export type Categoria = string

export interface VoceCategoria {
  chiave: Categoria
  nome: string
  reparto: string
  posto: Posto
  giorni: number
  freezer: number
  parole: readonly string[]
  /** Vuota se c'è un disegno con la stessa chiave; per una categoria propria è la categoria da cui prende il disegno. */
  icona: string
  base: Base
  mia: boolean
}
export interface CategoriaMia { chiave: Categoria; nome: string; icona: Categoria; posto: Posto; giorni: number }

export interface Catalogo {
  reparti: readonly string[]
  tutte: readonly VoceCategoria[]
  /** Se non la conosce risponde "Altro". */
  di: (c: Categoria) => VoceCategoria
  /** Dal nome, poi dai tag dell'archivio (il più specifico è l'ultimo). */
  indovina: (nome: string, tag?: readonly string[]) => Categoria
  /** Quelle che somigliano al nome, dalla più probabile. */
  simili: (nome: string) => VoceCategoria[]
  /** Mentre si scrive: nome, parole e reparto; prima chi comincia così. */
  cerca: (testo: string) => VoceCategoria[]
  /** Quella che si chiama proprio così. */
  conNome: (nome: string) => VoceCategoria | undefined
  postoPer: (nome: string, tag: readonly string[], c: Categoria) => Posto
  scadenzaTipica: (c: Categoria, posto: Posto, oggi: DataIso) => DataIso
  iconaPer: (nome: string, c: Categoria) => Categoria
}

const MIE = 'Le tue'
const SIGLE: Record<string, Posto> = { F: 'frigo', Z: 'freezer', D: 'dispensa' }
const VOCI_BASE = Object.entries(BASI) as [Base, VoceBase][]
const FRUTTA: readonly Base[] = ['banane', 'mele']
const VERDURA: readonly Base[] = ['insalata', 'spinaci', 'zucchine', 'carote', 'pomodori', 'peperoni', 'broccoli', 'funghi', 'zucca', 'patate', 'cipolle']
/** In questi reparti le parole valgono ovunque siano nel nome ("bocconcini di manzo per gatti"). */
const SICURI = /^(Bambini|Casa|Igiene|Freezer)/

const senzaAccenti = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’`]/g, "'")
/** Per confrontare due nomi: senza maiuscole, accenti e spazi in più. */
export const semplice = (s: string) => senzaAccenti(s).replace(/\s+/g, ' ').trim()
/** Che cosa farne. Da scaduto conta solo se si può ancora mangiare. */
export function consiglioPer(b: Base, scaduto: boolean): string {
  const voce: VoceBase = BASI[b]
  if (!scaduto || voce.nonAlimentare) return voce.consiglio
  return voce.deperibile ? 'Da scaduto non si mangia: buttalo.' : 'Controlla odore e aspetto prima di decidere.'
}
const baseValida = (b: string): b is Base => Object.hasOwn(BASI, b)

function leggi(reparto: string, riga: string): VoceCategoria {
  const [chiave = '', nome = '', posto = '', giorni, freezer, parole = '', icona = '', scritta = ''] = riga.split('|')
  const base = scritta || chiave
  return {
    chiave, nome, reparto, posto: SIGLE[posto] ?? 'frigo', giorni: Number(giorni), freezer: Number(freezer) || 90,
    parole: parole.split(',').filter(Boolean), icona, base: baseValida(base) ? base : 'altro', mia: false,
  }
}
const COMUNI: readonly VoceCategoria[] = Object.entries(REPARTI).flatMap(([reparto, righe]) => righe.trim().split('\n').map((r) => leggi(reparto, r)))
const PER_CHIAVE = new Map(COMUNI.map((v) => [v.chiave, v]))
const ALTRO = COMUNI.at(-1) ?? leggi('Altro', 'altro|Altro|F|7')

/** La forma che accetta il database: così una categoria di un'app più nuova si conserva. */
export const formaValida = (c: string): boolean => /^[a-z]{1,30}$/.test(c)
/** Una che si può scegliere: nel catalogo, o creata da chi usa l'app. */
export const categoriaValida = (c: string): boolean => PER_CHIAVE.has(c) || /^mia[a-z]{12}$/.test(c)

/** Dove comincia la parola nel testo, o -1. Vale solo a inizio parola. */
function trova(testo: string, parola: string): number {
  const intera = parola.endsWith('.'), p = intera ? parola.slice(0, -1) : parola
  for (let i = testo.indexOf(p); i >= 0; i = testo.indexOf(p, i + 1)) {
    if (/[a-z0-9]/.test(testo.charAt(i - 1))) continue
    if (!intera || !/[a-z0-9]/.test(testo.charAt(i + p.length))) return i
  }
  return -1
}

/** Un nome corto vale solo per intero: "Pan" non deve prendersi la panna. */
function parolaPropria(nome: string): string[] {
  const p = semplice(nome)
  return p === '' ? [] : [p.length < 4 ? `${p}.` : p]
}

export function creaCatalogo(mie: readonly CategoriaMia[]): Catalogo {
  const proprie = mie.map((m): VoceCategoria => ({
    chiave: m.chiave, nome: m.nome, reparto: MIE, posto: m.posto, giorni: m.giorni, freezer: m.posto === 'freezer' ? m.giorni : 90,
    parole: parolaPropria(m.nome), icona: m.icona, base: PER_CHIAVE.get(m.icona)?.base ?? 'altro', mia: true,
  }))
  const tutte = [...proprie, ...COMUNI]
  const perChiave = new Map(tutte.map((v) => [v.chiave, v]))
  const di = (c: Categoria) => perChiave.get(c) ?? ALTRO

  /** Prima le proprie, poi le sicure, poi chi compare prima nel nome, poi la parola più lunga. */
  function simili(nome: string): VoceCategoria[] {
    const testo = senzaAccenti(nome)
    const trovate: { v: VoceCategoria; dove: number; lunga: number; grado: number }[] = []
    for (const v of tutte) {
      let dove = Infinity, lunga = 0
      for (const p of v.parole) {
        const i = trova(testo, p)
        if (i >= 0 && (i < dove || (i === dove && p.length > lunga))) { dove = i; lunga = p.length }
      }
      // "Surgelati" da sola non è sicura: "Spinaci surgelati" restano spinaci, cambia solo il posto.
      if (lunga > 0) trovate.push({ v, dove, lunga, grado: v.mia ? 2 : SICURI.test(v.reparto) && v.chiave !== 'surgelati' && lunga > 6 ? 1 : 0 })
    }
    return trovate.sort((a, b) => b.grado - a.grado || a.dove - b.dove || b.lunga - a.lunga).map((t) => t.v)
  }

  function indovina(nome: string, tag: readonly string[] = []): Categoria {
    const dalNome = simili(nome)[0]
    if (dalNome) return dalNome.chiave
    for (let i = tag.length - 1; i >= 0; i--) {
      const trovata = VOCI_BASE.find(([, v]) => v.tag?.test(tag[i] ?? ''))
      if (trovata) return trovata[0]
    }
    return 'altro'
  }

  function cerca(scritto: string): VoceCategoria[] {
    const t = senzaAccenti(scritto.trim())
    if (t === '') return [...tutte]
    const grado = (v: VoceCategoria) => {
      const nome = senzaAccenti(v.nome)
      if (nome.startsWith(t)) return 0
      if (` ${nome}`.includes(` ${t}`)) return 1
      if (v.parole.some((p) => p.startsWith(t) || trova(t, p) === 0)) return 2
      return t.length > 2 && ` ${senzaAccenti(v.reparto)}`.includes(` ${t}`) ? 3 : 9
    }
    return tutte.map((v) => ({ v, g: grado(v) })).filter((x) => x.g < 9).sort((a, b) => a.g - b.g || a.v.nome.localeCompare(b.v.nome, 'it')).map((x) => x.v)
  }

  function icona(nome: string, c: Categoria): Categoria {
    const voce = di(c)
    if (voce.mia) return voce.icona
    const dalNome = di(indovina(nome)), chiave = dalNome.mia ? dalNome.icona : dalNome.chiave
    if (voce.chiave === 'altro' || dalNome.base === voce.chiave) return chiave
    if (voce.chiave === 'frutta' && FRUTTA.includes(dalNome.base)) return chiave
    if (voce.chiave === 'verdura' && VERDURA.includes(dalNome.base)) return chiave
    // Se una persona ha scelto "Latte", l'icona resta il latte.
    return voce.chiave
  }
  // Con 300 prodotti non si ricalcola a ogni disegno.
  const ricordate = new Map<string, Categoria>()

  return {
    reparti: [...(proprie.length > 0 ? [MIE] : []), ...Object.keys(REPARTI)],
    tutte, di, indovina, simili, cerca,
    conNome: (nome) => tutte.find((v) => semplice(v.nome) === semplice(nome)),
    // Ciò che è surgelato sta in freezer, qualunque cibo sia. "Decongelato" vuol dire il contrario.
    postoPer: (nome, tag, c) => (/surgelat|(?<![a-z])congelat[ioae](?![a-z])/i.test(nome) || tag.includes('en:frozen-foods') ? 'freezer' : di(c).posto),
    scadenzaTipica: (c, posto, oggi) => aggiungiGiorni(oggi, posto === 'freezer' ? di(c).freezer : di(c).giorni),
    iconaPer: (nome, c) => {
      const cosa = `${c}|${nome}`
      let k = ricordate.get(cosa)
      if (k === undefined) {
        if (ricordate.size >= 2000) ricordate.clear()
        k = icona(nome, c)
        ricordate.set(cosa, k)
      }
      return k
    },
  }
}

/** Senza categorie proprie: per il server, le prove e finché quelle del frigo non sono arrivate. */
export const CATALOGO = creaCatalogo([])
