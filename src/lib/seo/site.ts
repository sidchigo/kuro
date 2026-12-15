/**
 * Shared SEO configuration: site identity, vibe landing pages and world-horror landing pages.
 * Safe to import from both server and client code.
 */

export const SITE_URL = 'https://kuro.siddheshnaik.dev';
export const SITE_NAME = 'kuro.';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/og-image.png`;
export const TMDB_ATTRIBUTION =
  'This product uses the TMDB API but is not endorsed or certified by TMDB.';

export function absoluteUrl(path: string): string {
  return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/** Link into the app with a seed film and sentence prefilled; `run` starts the search immediately. */
export function appLink(seedId: number, sentence?: string, run = false): string {
  const params = new URLSearchParams({ seed: String(seedId) });
  if (sentence) params.set('sentence', sentence);
  if (run) params.set('run', '1');
  return `/?${params.toString()}`;
}

export interface VibePage {
  /** Matches HORROR_VIBE_ANCHORS[].anchorId */
  anchorId: string;
  slug: string;
  /** Plural noun phrase used in headings, e.g. "folk horror movies" */
  name: string;
  /** A "what stayed with you" sentence used to generate recommendations (no language/country words). */
  sentence: string;
  /** Short section heading on movies-like pages, completes "If what stayed with you was…" */
  angle: string;
  intro: string;
}

export const VIBE_PAGES: VibePage[] = [
  {
    anchorId: 'folk_occult',
    slug: 'folk-horror',
    name: 'folk horror movies',
    sentence: 'The pagan ritual in a remote village and the slow dread of an ancient sacrifice',
    angle: 'the ritual and the village closing in',
    intro:
      'Isolated communities, old customs and sacrifices nobody talks about. These are films where the horror lives in tradition itself.',
  },
  {
    anchorId: 'slow_burn',
    slug: 'slow-burn-horror',
    name: 'slow-burn horror movies',
    sentence: 'The patient, creeping tension that builds and builds before anything happens',
    angle: 'the slow, creeping tension',
    intro:
      'Horror that takes its time. Long silences, mounting unease and a payoff that lands because you waited for it.',
  },
  {
    anchorId: 'possession_exorcism',
    slug: 'possession-horror',
    name: 'demonic possession movies',
    sentence: 'A demon taking hold of someone and the desperate exorcism to drive it out',
    angle: 'the possession and the exorcism',
    intro:
      'Bodies that are no longer their own, priests out of their depth and faith tested against something older.',
  },
  {
    anchorId: 'claustrophobic_survival',
    slug: 'claustrophobic-horror',
    name: 'claustrophobic survival horror movies',
    sentence: 'Being trapped with no way out while something keeps closing in',
    angle: 'being trapped with no way out',
    intro: 'Tight spaces, no exits and a threat that keeps getting closer. Hold your breath.',
  },
  {
    anchorId: 'visceral_body_horror',
    slug: 'body-horror',
    name: 'body horror movies',
    sentence: 'The grotesque way the body twisted and transformed into something else',
    angle: 'the body twisting into something else',
    intro:
      'Flesh that mutates, parasites that take over and transformations you cannot look away from.',
  },
  {
    anchorId: 'found_footage',
    slug: 'found-footage-horror',
    name: 'found footage horror movies',
    sentence: 'The raw camera footage that felt too real, like a tape nobody should have found',
    angle: 'the footage that felt too real',
    intro:
      'Lost tapes, shaky cameras and recordings that feel like evidence. Analog dread at its most convincing.',
  },
  {
    anchorId: 'grief_haunting',
    slug: 'grief-horror',
    name: 'grief horror movies',
    sentence: 'A grieving family slowly haunted by the loss they cannot let go of',
    angle: 'the grief and the family coming apart',
    intro:
      'Ghosts that feel like mourning made physical. Films where loss is the real monster.',
  },
  {
    anchorId: 'cosmic_dread',
    slug: 'cosmic-horror',
    name: 'cosmic horror movies',
    sentence: 'The sense of something vast and incomprehensible beyond human understanding',
    angle: 'something vast and incomprehensible',
    intro:
      'Entities beyond comprehension and the creeping realisation that humanity does not matter.',
  },
  {
    anchorId: 'taboo_investigation',
    slug: 'mystery-horror',
    name: 'investigative mystery horror movies',
    sentence: 'Digging into an urban legend and spiralling deeper into forbidden knowledge',
    angle: 'the investigation spiralling into madness',
    intro:
      'Curses, cursed media and urban legends. Someone starts digging and cannot stop.',
  },
  {
    anchorId: 'psychological_paranoia',
    slug: 'psychological-horror',
    name: 'psychological horror movies',
    sentence: 'Not knowing what was real as paranoia slowly broke someone apart',
    angle: 'not knowing what was real',
    intro:
      'Unreliable minds, hallucinations and reality coming loose at the seams.',
  },
  {
    anchorId: 'slasher_stalker',
    slug: 'slasher-movies',
    name: 'slasher movies',
    sentence: 'A masked killer stalking victims one by one in a brutal chase',
    angle: 'the masked killer and the chase',
    intro: 'Masks, blades and final survivors. The stalk-and-chase thrill done right.',
  },
  {
    anchorId: 'monstrous_creature',
    slug: 'creature-features',
    name: 'creature feature horror movies',
    sentence: 'A monstrous creature hunting people in the dark',
    angle: 'the creature hunting in the dark',
    intro: 'Beasts, cryptids and predators from the deep. Monster movies with real teeth.',
  },
  {
    anchorId: 'witchcraft_coven',
    slug: 'witch-horror',
    name: 'witch horror movies',
    sentence: 'A secret coven and the black magic pact that sealed everyone’s fate',
    angle: 'the coven and the black magic',
    intro: 'Covens, pacts and old sorcery. Witchcraft at its most sinister.',
  },
  {
    anchorId: 'isolation_quarantine',
    slug: 'isolation-horror',
    name: 'isolation horror movies',
    sentence: 'Being cut off in a frozen, remote place with nobody coming to help',
    angle: 'being cut off with nobody coming',
    intro: 'Snowbound outposts, remote cabins and the terror of being completely alone.',
  },
];

export const VIBE_BY_ANCHOR = new Map(VIBE_PAGES.map((v) => [v.anchorId, v]));
export const VIBE_BY_SLUG = new Map(VIBE_PAGES.map((v) => [v.slug, v]));

export interface WorldPage {
  slug: string;
  /** ISO-639-1 original language code as used by TMDB */
  code: string;
  adjective: string;
  intro: string;
}

export const WORLD_PAGES: WorldPage[] = [
  { slug: 'korean', code: 'ko', adjective: 'Korean', intro: 'Grief, revenge and shamanism from one of the most consistent horror industries in the world.' },
  { slug: 'japanese', code: 'ja', adjective: 'Japanese', intro: 'Vengeful spirits, cursed media and the quiet dread that defined J-horror.' },
  { slug: 'spanish-language', code: 'es', adjective: 'Spanish-language', intro: 'Gothic haunts, religious terror and fairy-tale darkness from Spain and Latin America.' },
  { slug: 'french', code: 'fr', adjective: 'French', intro: 'New French Extremity, art-house nightmares and unflinching body horror.' },
  { slug: 'indonesian', code: 'id', adjective: 'Indonesian', intro: 'Black magic, possession and folklore from one of horror’s busiest scenes.' },
  { slug: 'thai', code: 'th', adjective: 'Thai', intro: 'Ghosts, curses and shamanic rituals rooted in Thai folklore.' },
  { slug: 'chinese-language', code: 'zh', adjective: 'Chinese-language', intro: 'Taiwanese, Hong Kong and mainland horror, from cursed rituals to found footage.' },
  { slug: 'italian', code: 'it', adjective: 'Italian', intro: 'Giallo, gothic and gore from the country that shaped modern horror style.' },
  { slug: 'german', code: 'de', adjective: 'German-language', intro: 'Austrian and German horror: cold, precise and deeply unsettling.' },
  { slug: 'scandinavian-swedish', code: 'sv', adjective: 'Swedish', intro: 'Bleak, beautiful Nordic horror from Sweden.' },
  { slug: 'norwegian', code: 'no', adjective: 'Norwegian', intro: 'Trolls, isolation and slow Nordic dread.' },
  { slug: 'danish', code: 'da', adjective: 'Danish', intro: 'Uncomfortable, quietly brutal horror from Denmark.' },
];

export const WORLD_BY_SLUG = new Map(WORLD_PAGES.map((w) => [w.slug, w]));
