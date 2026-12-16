/**
 * "Cervello" dimostrativo — RICONOSCIMENTO SIMULATO.
 *
 * Nessun modello linguistico e nessun codice generato a runtime: la richiesta in linguaggio naturale viene
 * riconosciuta con semplici regole su parole chiave, e l'esito sceglie quali componenti React — già scritti,
 * controllati e approvati — comporre sullo schermo. Nella versione reale il riconoscimento arriverà dal
 * motore conversazionale scelto dall'azienda e i permessi dal backend; l'interfaccia non cambia.
 */
import { CAREER, ORDER, SPECIALISTS, fmtDayLong, type Profile, type SpeakerId } from './data';

export type Intent =
  | 'order'
  | 'orderIssue'
  | 'product'
  | 'usage'
  | 'sources'
  | 'catalog'
  | 'advice'
  | 'health'
  | 'team'
  | 'career'
  | 'marketing'
  | 'earnings'
  | 'human'
  | 'language'
  | 'who'
  | 'hello'
  | 'thanks'
  | 'unknown';

export type BlockType =
  | 'order-track'
  | 'order-summary'
  | 'order-eta'
  | 'order-update'
  | 'contact'
  | 'handoff-summary'
  | 'product'
  | 'sources'
  | 'catalog'
  | 'health'
  | 'team-kpi'
  | 'team-chart'
  | 'team-members'
  | 'career-path'
  | 'career-goals'
  | 'official-doc'
  | 'permission'
  | 'backoffice'
  | 'languages'
  | 'about';

/** ampiezza relativa nella composizione: ogni proposta la interpreta a modo suo */
export type BlockSize = 'xl' | 'l' | 'm' | 's';

export interface Block {
  type: BlockType;
  size: BlockSize;
  props?: Record<string, unknown>;
}

export interface Segment {
  by: SpeakerId;
  text: string;
  blocks: Block[];
}

export interface Reply {
  intent: Intent;
  segments: Segment[];
  /** contesto della conversazione (breadcrumb, titoli) */
  topic: string[];
  /** CLAUD-IA non ha una risposta verificata */
  uncertain?: boolean;
}

export interface Context {
  profile: Profile;
  name: string;
  last?: Intent;
  trail: string[];
}

const RULES: [Intent, RegExp][] = [
  ['language', /\b(english|inglese|deutsch|tedesco|español|spagnolo|français|francese|rumen|român|bulgar|lingu|language|speak|where is|what is|how are you)\b/],
  ['human', /(persona vera|una persona|operator|umano|umana|parlare con|contattar|assistenza clienti|servizio clienti|richiam)/],
  ['earnings', /(guadagn|provvigion|compens|bonus|commission|quanto (ho )?(preso|incassat)|soldi|euro|€|fattur)/],
  ['marketing', /(piano marketing|marketing|piano compensi|strategi|promozion|campagn)/],
  ['career', /(carriera|qualific|livell|prossim[oa] (passo|traguardo|obiettiv)|obiettiv|percorso|avanzament|salire|crescere)/],
  ['team', /(team|squadra|downline|mia rete|la rete|miei clienti|i clienti|incaricat|gruppo|struttura|andamento|vendite|statistic)/],
  ['orderIssue', /(reso|restitu|rimbors|danneggiat|rott[oa]|sbagliat|cambiare (l')?indirizzo|non (è|e') arrivat|in ritardo|ritard|smarrit|problema con (l'|il )?(ordine|pacco|consegna))/],
  ['order', /(ordin|spedi|pacco|tracking|traccia|consegn|arriv|corriere|45821)/],
  ['health', /(pressione|colesterol|diabet|malatt|curar|guarisc|gravidanz|incinta|allatt|bambin|farmac|medicin|dimagr|fa bene|effett|controindic|salute|glicemi|interazion|patologi|sintom)/],
  ['usage', /(come si usa|come (lo |la )?uso|modalit|dose|dosi|dosaggio|assum|quanto (ne )?prend|quando (lo )?prend|utilizz|come si prende)/],
  ['sources', /(fonte|fonti|da dove|verific|attendibil|affidabil)/],
  ['advice', /(consigl|quale prodotto|cosa mi (serve|conviene)|differenz|approfond|specialist|fa per me)/],
  ['catalog', /(catalog|che prodotti|quali prodotti|linee|mediterranean|cosmetic|crem[ae]|cosa vendete|avete)/],
  ['product', /(olife|ingredient|contien|composizion|prodott|olivo|olivum|etichett|calendula|zuccher|fruttosio|conservant)/],
  ['who', /(chi sei|cosa sai|cosa puoi|cosa fai|sei (un|una) (robot|ia|intelligenza|persona)|sei vera|sei umana|intelligenza artificiale)/],
  ['thanks', /^(grazie|perfetto|ottimo|ok grazie|va bene)/],
  ['hello', /^(ciao|buongiorno|buonasera|salve|hey|eccomi)\b/],
];

export function recognize(raw: string, last?: Intent): Intent {
  const s = raw.toLowerCase().replace(/[’`]/g, "'").trim();
  for (const [intent, re] of RULES) if (re.test(s)) return intent;
  // seguiti brevi ("e quando?", "e la fonte?") ereditano il contesto della domanda precedente
  if (last && s.length < 32 && /^(e |ma |quindi|allora|dove|quando|come|perch)/.test(s)) {
    if (last === 'order' || last === 'orderIssue') return 'order';
    if (last === 'product' || last === 'usage' || last === 'catalog' || last === 'advice') return 'product';
    if (last === 'team' || last === 'career' || last === 'marketing') return last;
  }
  return 'unknown';
}

const B = (type: BlockType, size: BlockSize, props?: Record<string, unknown>): Block => ({ type, size, props });
const say = (text: string, ...blocks: Block[]): Segment => ({ by: 'claudia', text, blocks });
const by = (who: SpeakerId, text: string, ...blocks: Block[]): Segment => ({ by: who, text, blocks });

const ivOnly = (topic: string): Reply => ({
  intent: 'unknown',
  topic: ['Area riservata'],
  segments: [
    say(
      `${topic} fa parte dell’area riservata agli Incaricati di vendita. I permessi li stabilisce il sistema in base al tuo account, quindi da qui non posso mostrartela.`,
      B('permission', 'l', { need: 'iv' }),
      B('contact', 's', { team: 'cliente' }),
    ),
  ],
});

export function respond(q: string, ctx: Context): Reply {
  const intent = recognize(q, ctx.last);
  const { profile, name } = ctx;
  const iv = profile === 'iv';
  const you = name ? `, ${name}` : '';
  const eta = fmtDayLong(ORDER.eta);
  const contactTeam = iv ? 'iv' : 'cliente';

  switch (intent) {
    case 'order': {
      if (profile === 'pubblico')
        return {
          intent,
          topic: ['Ordini'],
          segments: [
            say(
              'Lo stato di un ordine è un dato personale: posso mostrartelo solo quando accedi con il tuo account.',
              B('permission', 'l', { need: 'login' }),
              B('contact', 's', { team: 'cliente' }),
            ),
          ],
        };
      const whose = iv ? `L’ordine ${ORDER.id} di ${ORDER.customer}` : `Il tuo ordine ${ORDER.id}`;
      const again = ctx.last === 'order' || ctx.last === 'orderIssue';
      return {
        intent,
        topic: ['Ordini', `#${ORDER.id}`],
        segments: [
          say(
            again
              ? `Nessuna novità dall’ultimo aggiornamento: l’arrivo resta previsto ${eta}, tra le 9 e le 13.`
              : `${whose} è in viaggio: è partito da ${ORDER.from} e ora è al centro di smistamento di ${ORDER.lastUpdate.place}. Arriva ${eta}, tra le 9 e le 13.`,
            B('order-track', 'xl'),
            B('order-summary', 's', { iv }),
            B('order-eta', 's'),
            B('order-update', 's'),
          ),
        ],
      };
    }

    case 'orderIssue': {
      if (profile === 'pubblico') return respond('dov’è il mio ordine', { ...ctx, last: undefined });
      const luca = SPECIALISTS.ordini;
      return {
        intent,
        topic: ['Ordini', `#${ORDER.id}`, 'Assistenza'],
        segments: [
          say(`Per questo ti affido a ${luca.name}, che segue ordini e spedizioni. ${luca.name}, tocca a te.`),
          by(
            'ordini',
            `Ciao${you}, ho davanti l’ordine ${ORDER.id}. Resi e rimborsi seguono le condizioni di vendita ufficiali, che non riassumo a memoria: eccole, insieme alla persona che può aprire la pratica per te.`,
            B('order-summary', 's', { iv }),
            B('official-doc', 'm', { doc: 'conditions' }),
            B('contact', 'm', { big: true, team: contactTeam }),
          ),
          say('Ti ho lasciato tutto qui. Quando l’operatore ti ricontatta, ha già il riepilogo: non dovrai ripetere nulla.'),
        ],
      };
    }

    case 'product':
      return {
        intent,
        topic: ['Prodotti', 'OLife', 'Ingredienti'],
        segments: [
          say(
            'OLife è l’infuso di foglie d’olivo di Evergreen Life. Ecco gli ingredienti come riportati in etichetta, con la fonte da cui li ho presi.',
            B('product', 'xl', { tab: 'ingredienti' }),
          ),
        ],
      };

    case 'usage':
      return {
        intent,
        topic: ['Prodotti', 'OLife', 'Modalità d’uso'],
        segments: [
          say(
            'Per la modalità d’uso riporto solo il testo ufficiale dell’etichetta. In questa demo la scheda non è ancora collegata, quindi non improvviso.',
            B('product', 'xl', { tab: 'uso' }),
          ),
        ],
      };

    case 'sources':
      return {
        intent,
        topic: ['Fonti'],
        segments: [
          say(
            'Rispondo solo partendo da contenuti approvati e ti dico sempre da dove arriva un’informazione. Ecco le fonti collegate a OLife.',
            B('sources', 'l'),
            B('about', 's', { compact: true }),
          ),
        ],
      };

    case 'catalog':
      return {
        intent,
        topic: ['Prodotti', 'Linee'],
        segments: [
          say(
            'Evergreen Life ha due linee principali: OLife, a base di foglie d’olivo, e la cosmetica Mediterranean Secret.',
            B('catalog', 'xl'),
          ),
        ],
      };

    case 'advice': {
      const elena = SPECIALISTS.prodotti;
      return {
        intent,
        topic: ['Prodotti', 'Specialista'],
        segments: [
          say(`Per approfondire i prodotti ti presento ${elena.name}, la nostra specialista. Prego, ${elena.name}.`),
          by(
            'prodotti',
            `Piacere${you}. Posso raccontarti le linee e aprirti le schede ufficiali, ma non scelgo un prodotto in base a esigenze di salute: per quello il riferimento è il medico o il farmacista.`,
            B('catalog', 'xl'),
            B('health', 's', { compact: true }),
          ),
          say(`Grazie ${elena.name}. Se vuoi, chiedimi pure gli ingredienti di OLife: te li mostro con la loro fonte.`),
        ],
      };
    }

    case 'health':
      return {
        intent,
        topic: ['Salute'],
        segments: [
          say(
            'Su effetti e indicazioni per la salute non posso risponderti: non è il mio ruolo e non voglio rischiare di dirti qualcosa di sbagliato. Il riferimento giusto è il tuo medico o il farmacista.',
            B('health', 'l'),
            B('contact', 's', { team: contactTeam }),
          ),
        ],
      };

    case 'team':
      if (!iv) return ivOnly('L’andamento del team');
      return {
        intent,
        topic: ['Area IV', 'Il mio team'],
        segments: [
          say(
            `Il tuo team cresce da quattro mesi di fila${you}. Ecco l’andamento, i clienti attivi e chi conviene seguire questa settimana.`,
            B('team-kpi', 'xl'),
            B('team-chart', 'l'),
            B('team-members', 'm'),
          ),
        ],
      };

    case 'career':
      if (!iv) return ivOnly('Il percorso di carriera');
      return {
        intent,
        topic: ['Area IV', 'Percorso'],
        segments: [
          say(
            `Sei al ${CAREER.levels[CAREER.current]} del percorso, al ${Math.round(CAREER.progress * 100)}% verso il ${CAREER.levels[CAREER.current + 1]}. Ti mancano tre traguardi: eccoli.`,
            B('career-path', 'xl'),
            B('career-goals', 'l'),
          ),
        ],
      };

    case 'marketing': {
      if (!iv) return ivOnly('Il piano marketing');
      const sofia = SPECIALISTS.crescita;
      return {
        intent,
        topic: ['Area IV', 'Piano marketing'],
        segments: [
          say(`Sul piano marketing la persona giusta è ${sofia.name}, la nostra specialista crescita. Ti lascio con lei.`),
          by(
            'crescita',
            `Ciao ${name || 'Marco'}. Il piano lo leggiamo sempre dal documento ufficiale approvato, che non riassumo a memoria. Intanto ti mostro dove sei oggi e cosa ti manca per il prossimo traguardo.`,
            B('official-doc', 'm', { doc: 'plan' }),
            B('career-path', 'l', { compact: true }),
          ),
          say(`Grazie ${sofia.name}. Quando vuoi rivedere i tuoi obiettivi, chiedimelo pure: riprendiamo da qui.`),
        ],
      };
    }

    case 'earnings':
      if (!iv) return ivOnly('Quest’informazione');
      return {
        intent,
        topic: ['Area IV', 'Dati economici'],
        segments: [
          say(
            'I dati economici restano nel backoffice ufficiale: qui non li mostro e non li stimo, per evitare cifre sbagliate. Posso mostrarti l’andamento dei volumi, se ti è utile.',
            B('backoffice', 'l'),
            B('contact', 's', { team: 'iv' }),
          ),
        ],
      };

    case 'human':
      return {
        intent,
        topic: ['Assistenza', 'Operatore'],
        segments: [
          say(
            `Certo${you}. Ti metto in contatto con ${iv ? 'il supporto Incaricati' : 'il servizio clienti'} e passo il riepilogo di quello che ci siamo detti.`,
            B('contact', 'm', { big: true, team: contactTeam }),
            B('handoff-summary', 'm', { trail: ctx.trail, profile }),
          ),
        ],
      };

    case 'language':
      return {
        intent,
        topic: ['Lingua'],
        segments: [
          say(
            'Per ora parlo italiano. Inglese, tedesco, rumeno e bulgaro arriveranno nelle prossime versioni, e varranno per me e per tutti gli specialisti.',
            B('languages', 'm'),
          ),
        ],
      };

    case 'who':
      return {
        intent,
        topic: ['CLAUD-IA'],
        segments: [
          say(
            'Sono CLAUD-IA, l’assistente virtuale di Evergreen Life, basata su intelligenza artificiale. Il mio aspetto è generato con IA e la voce, quando la attivi, è sintetica.',
            B('about', 'l'),
          ),
        ],
      };

    case 'hello':
      return { intent, topic: [], segments: [say(`Ciao${name ? ` ${name}` : ''}, eccomi. Dimmi pure.`)] };

    case 'thanks':
      return { intent, topic: [], segments: [say('Figurati. Se ti serve altro, sono qui.')] };

    default:
      return {
        intent,
        uncertain: true,
        topic: ['Fuori ambito'],
        segments: [
          say(
            `Su questo non ho un’informazione verificata, quindi preferisco non improvvisare. Ti lascio il contatto giusto: ${iv ? 'il supporto Incaricati' : 'il servizio clienti'}.`,
            B('contact', 'm', { team: contactTeam }),
          ),
        ],
      };
  }
}

export function greeting(name: string): string {
  const h = new Date().getHours();
  const w = h < 13 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera';
  return `${w}${name ? `, ${name}` : ''}. Sono CLAUD-IA. Chiedimi pure ciò che ti serve.`;
}
