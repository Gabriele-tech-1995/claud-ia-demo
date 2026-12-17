/**
 * Risposte di Roots — RICONOSCIMENTO SIMULATO.
 * Aggiunge due temi propri (un cenno alle origini, il comitato scientifico) alle regole comuni di
 * ../shared-ui/brain.ts e stabilisce quale composizione editoriale mostrare per ogni risposta.
 * Nessun contenuto è inventato: dove manca una fonte collegata l'assistente lo dichiara e indirizza
 * al sito ufficiale o a una persona.
 */
import { respond, type Context, type Reply } from '../shared-ui/brain';
import type { Profile } from '../shared-ui/data';

const STORY = /(storia|origin|com'?è nat|come nasce|nasce|nata\b|fondat|livio|pesle|cipro|radici|friul|chi siete|l'azienda|la vostra azienda|identit)/;
const SCIENCE = /(comitato|scientific|ricerc|studi\b|studio\b|universit|laborator|pubblicazion|evidenz|brevett)/;

export function rootsRespond(q: string, ctx: Context): Reply {
  const s = q.toLowerCase().replace(/[’`]/g, "'");
  if (SCIENCE.test(s))
    return {
      intent: 'unknown',
      uncertain: true,
      topic: ['Comitato scientifico'],
      segments: [
        {
          by: 'claudia',
          text: 'Sul comitato scientifico e sulle ricerche voglio essere precisa: in questa demo non ho ancora collegata la fonte ufficiale, quindi non ti riassumo nomi, studi o risultati a memoria. Ti indico dove trovarli e, se vuoi, ti metto in contatto con una persona.',
          blocks: [],
        },
      ],
    };
  if (STORY.test(s))
    return {
      intent: 'who',
      topic: ['Evergreen Life'],
      segments: [
        {
          by: 'claudia',
          text: 'Tutto nasce da una foglia d’olivo, e da una famiglia friulana che ci ha creduto. La storia completa la trovi sul sito ufficiale; io sono qui per accompagnarti tra prodotti, ordini e attività.',
          blocks: [],
        },
      ],
    };
  return respond(q, ctx);
}

export type Kind = 'product' | 'catalog' | 'sources' | 'order' | 'orderHelp' | 'path' | 'science' | 'text';

/** quale composizione editoriale costruire per questa risposta */
export function kindOf(reply: Reply, profile: Profile): Kind {
  const t = reply.topic[0];
  if (t === 'Comitato scientifico') return 'science';
  switch (reply.intent) {
    case 'product':
    case 'usage':
      return 'product';
    case 'catalog':
    case 'advice':
      return 'catalog';
    case 'sources':
      return 'sources';
    case 'order':
      return profile === 'pubblico' ? 'text' : 'order';
    case 'orderIssue':
      return 'orderHelp';
    case 'team':
    case 'career':
    case 'marketing':
      return profile === 'iv' ? 'path' : 'text';
    default:
      return 'text';
  }
}
/** le composizioni "ricche" ricompongono la pagina; le altre restano una conversazione a due */
export const isRich = (k: Kind) => k !== 'text';
