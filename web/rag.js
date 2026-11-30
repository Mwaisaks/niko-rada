// Deterministic keyword retrieval and the out-of-corpus gate. Pure JS, no model, no Firebase.
// Line-by-line port of lib/services/rag.dart (RagService). Behaviour is pinned by the shared fixture
// test/fixtures/gate_parity.json, checked here by web/test/rag.test.mjs and on the Dart side by
// test/gate_parity_test.dart. Do not change the constants below without changing rag.dart the same way.

export const MIN_DISTINCT_TERMS = 2; // rag.dart: minDistinctTerms
export const MIN_COVERAGE = 0.5; // rag.dart: minCoverage
const DOMAIN_BOOST = 0.5; // rag.dart: _domainBoost

// ---------------------------------------------------------------------------
// Constants copied from rag.dart (_domainKeywords, _synonyms, _shortTerms, _stopWords)
// ---------------------------------------------------------------------------
const DOMAIN_KEYWORDS = {
  first_aid: ['tear gas', 'machozi', 'eyes', 'macho', 'burn', 'burns', 'rubber bullet', 'baton', 'bleeding',
    'damu', 'shock', 'mshtuko', 'jeraha', 'injury', 'injured', 'first aid', 'fainted', 'breathing'],
  evasion_safety: ['followed', 'following me', 'ninafuatwa', 'checkpoint', 'kizuizi', 'escape', 'hide',
    'crowd', 'stampede', 'msongamano', 'curfew'],
  blackout_comms: ['network', 'mtandao', 'internet', 'offline', 'blackout', 'signal', 'briar', 'wifi',
    'vpn', 'radio', 'redio', 'sms'],
  documentation: ['witness', 'witnessed', 'shuhudia', 'nimeona', 'forced', 'forcefully', 'grabbed',
    'record what', 'abduction', 'utekaji', 'document',
    'evidence', 'ushahidi', 'metadata', 'photos', 'prepare my phone', 'simu yangu'],
  rights: ['rights', 'haki', 'arrested', 'detained', 'kukamatwa', 'constitution', 'katiba', 'legal', 'protest'],
  contacts: ['lawyer', 'wakili', 'emergency', 'dharura', 'number', 'numbers', 'nambari', 'hotline', 'call'],
};

const SYNONYMS = {
  police: '@police', polisi: '@police', officer: '@police', officers: '@police', cop: '@police',
  cops: '@police', askari: '@police',
  child: '@child', children: '@child', minors: '@child', son: '@child', daughter: '@child',
  kid: '@child', kids: '@child', boy: '@child', girl: '@child', teenager: '@child', teen: '@child',
  mtoto: '@child', watoto: '@child', binti: '@child',
  car: '@vehicle', cars: '@vehicle', vehicle: '@vehicle', vehicles: '@vehicle', gari: '@vehicle',
  magari: '@vehicle',
};

const SHORT_TERMS = new Set(['fm', 'oc', 'id']);

const STOP_WORDS = new Set([
  // English function words
  'the', 'and', 'are', 'was', 'were', 'been', 'being', 'have', 'has', 'had', 'does', 'did', 'will', 'would',
  'could', 'should', 'may', 'might', 'can', 'shall', 'for', 'with', 'about', 'from', 'that', 'this', 'its',
  'your', 'our', 'their', 'not', 'out', 'what', 'how', 'when', 'where', 'who', 'which', 'why', 'there', 'here',
  'them', 'they', 'him', 'her', 'his', 'she', 'you', 'yours', 'mine', 'into', 'onto', 'than', 'then', 'also',
  'any', 'all', 'some', 'very', 'just', 'too', 'now', 'right', 'still', 'but', 'yet', 'over', 'under',
  // English generic chat / request words
  'please', 'help', 'tell', 'give', 'need', 'want', 'get', 'got', 'make', 'know', 'write', 'show', 'like',
  'best', 'good', 'new', 'one', 'two', 'ten', 'today', 'yesterday', 'tomorrow', 'last', 'next', 'people',
  'someone', 'something', 'thing', 'things', 'way', 'hello', 'thanks', 'thank', 'okay',
  // Kiswahili function words
  'kwa', 'hii', 'hilo', 'hiyo', 'yake', 'wake', 'wao', 'mimi', 'wewe', 'sisi', 'nyinyi', 'ikiwa', 'yangu',
  'yako', 'yetu', 'yenu', 'zangu', 'zako', 'wangu', 'wako', 'nini', 'gani', 'zipi', 'kama', 'lakini', 'pia',
  'sana', 'hapa', 'pale', 'huko', 'leo', 'jana', 'kesho', 'sasa', 'kuna', 'ili', 'hadi', 'kwenye', 'katika',
  'kutoka', 'kuhusu', 'jinsi', 'nani', 'bila', 'baada', 'kabla', 'tena',
  // Kiswahili generic verbs / greetings
  'hitaji', 'taka', 'fanye', 'fanya', 'sema', 'pe', 'habari', 'jambo', 'mambo', 'asante', 'saidie', 'saidia',
]);

// ---------------------------------------------------------------------------
// Tokenising and stemming (rag.dart: _words, compoundsOf, tokenise, formsOf, enStem, swStems)
// ---------------------------------------------------------------------------
function words(text) {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter((w) => w.length > 0);
}

export function compoundsOf(text) {
  const w = words(text);
  const out = [];
  for (let i = 0; i + 1 < w.length; i++) {
    if (!STOP_WORDS.has(w[i]) && !STOP_WORDS.has(w[i + 1]) && (w[i] + w[i + 1]).length >= 4) out.push(w[i] + w[i + 1]);
  }
  return out;
}

export function tokenise(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => (t.length >= 3 || SHORT_TERMS.has(t)) && !isStop(t));
}

function isStop(t) {
  if (STOP_WORDS.has(t)) return true;
  const sw = swStripPrefixes(t);
  return sw !== t && STOP_WORDS.has(sw);
}

export function formsOf(t, { english, kiswahili }) {
  const forms = new Set([t]);
  const group = SYNONYMS[t];
  if (group !== undefined) forms.add(group);
  if (english) {
    const s = enStem(t);
    if (s.length >= 4) forms.add(s);
  }
  if (kiswahili) {
    for (const s of swStems(t)) if (s.length >= 4) forms.add(s);
  }
  return forms;
}

export function enStem(w) {
  if (w.length <= 3) return w;
  let s = w;
  if (s.endsWith('ies') && s.length > 4) {
    s = `${s.substring(0, s.length - 3)}y`;
  } else if (s.endsWith('sses')) {
    s = s.substring(0, s.length - 2);
  } else if (s.endsWith('ing') && s.length - 3 >= 3) {
    s = s.substring(0, s.length - 3);
  } else if (s.endsWith('ed') && s.length - 2 >= 3) {
    s = s.substring(0, s.length - 2);
  } else if (s.endsWith('es') && /(s|x|z|ch|sh)es$/.test(s)) {
    s = s.substring(0, s.length - 2);
  } else if (s.endsWith('s') && !s.endsWith('ss') && !s.endsWith('us') && !s.endsWith('is')) {
    s = s.substring(0, s.length - 1);
  }
  if (s.endsWith('ly') && s.length > 5) s = s.substring(0, s.length - 2);
  if (s.length > 3 && /([bcdfgkmnprt])\1$/.test(s)) s = s.substring(0, s.length - 1);
  if (s.length > 3 && s.endsWith('e')) s = s.substring(0, s.length - 1);
  return s;
}

const SW_INFINITIVE = /^(ku|hu)/;
const SW_PREFIX = /^(ni|u|a|tu|m|wa|i|li|ki|vi|zi)?(na|li|ta|me|ki|ka|nge)?/;
const SW_OBJECT = /^(ni|ku|mw|m|wa|tu|ki|vi|zi|li|ya|i|u)/;

function swStripPrefixes(w) {
  const m = SW_INFINITIVE.exec(w) ?? SW_PREFIX.exec(w);
  const stripped = m === null ? w : w.substring(m.index + m[0].length);
  return stripped.length >= 3 ? stripped : w;
}

export function swStems(w) {
  const out = [];
  if (/[aeiou]$/.test(w) && w.length > 4) out.push(w.substring(0, w.length - 1));
  const s = swStripPrefixes(w);
  if (s !== w) {
    out.push(...swSuffixVariants(s));
    const pm = SW_PREFIX.exec(w);
    const hadTenseOrInfinitive = SW_INFINITIVE.test(w) || (pm !== null && pm[2] !== undefined);
    const o = SW_OBJECT.exec(s);
    if (hadTenseOrInfinitive && o !== null && s.length - (o.index + o[0].length) >= 4) {
      out.push(...swSuffixVariants(s.substring(o.index + o[0].length)));
    }
  }
  return out;
}

function swSuffixVariants(s) {
  const out = [s];
  let t = s;
  if (t.endsWith('wa') && t.length > 5) {
    t = t.substring(0, t.length - 2);
    out.push(t);
  }
  if (/[aeiou]$/.test(t) && t.length > 4) out.push(t.substring(0, t.length - 1));
  return out;
}

// ---------------------------------------------------------------------------
// Cards
// ---------------------------------------------------------------------------
export function cardTitle(card, lang) {
  return lang === 'sw' || lang === 'sheng' ? card.title_sw : card.title_en;
}
export function cardContent(card, lang) {
  return lang === 'sw' || lang === 'sheng' ? card.content_sw : card.content_en;
}

export class Rag {
  /** @param {string} jsonl the corpus file (assets/corpus/cards.jsonl, synced to web/corpus/cards.jsonl) */
  constructor(jsonl) {
    this.cards = jsonl
      .split('\n')
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line))
      .filter((c) => c.verified === true); // exclude unverified contacts
    this.cardForms = this.cards.map((c) => {
      const forms = new Set();
      const en = `${c.title_en} ${c.content_en}`;
      const sw = `${c.title_sw} ${c.content_sw}`;
      for (const t of tokenise(en)) for (const f of formsOf(t, { english: true, kiswahili: false })) forms.add(f);
      for (const t of tokenise(sw)) for (const f of formsOf(t, { english: false, kiswahili: true })) forms.add(f);
      for (const t of compoundsOf(en)) for (const f of formsOf(t, { english: true, kiswahili: false })) forms.add(f);
      for (const t of compoundsOf(sw)) for (const f of formsOf(t, { english: false, kiswahili: true })) forms.add(f);
      return forms;
    });
    this.cardWords = new Set(
      this.cards.flatMap((c) => words(`${c.title_en} ${c.content_en} ${c.title_sw} ${c.content_sw}`)),
    );
    this.idfCache = new Map();
  }

  get cardCount() {
    return this.cards.length;
  }

  /** Top-k cards that pass the gate. Empty means "out of corpus": refuse before any model call. */
  retrieveTopK(query, k = 4) {
    return this.explain(query).slice(0, k).map((m) => m.card);
  }

  passesGate(query) {
    return this.retrieveTopK(query, 1).length > 0;
  }

  /** All cards that pass the gate, best first, with the query words that matched. */
  explain(query) {
    const terms = [...new Set(tokenise(this.#joinCorpusCompounds(query)))];
    if (terms.length === 0) return [];
    const termForms = new Map(terms.map((t) => [t, formsOf(t, { english: true, kiswahili: true })]));
    const domains = detectDomains(query);

    const matches = [];
    for (let i = 0; i < this.cards.length; i++) {
      const forms = this.cardForms[i];
      const matched = terms.filter((t) => [...termForms.get(t)].some((f) => forms.has(f)));
      if (matched.length === 0) continue;
      const coverage = matched.length / terms.length;
      if (matched.length < MIN_DISTINCT_TERMS && coverage < MIN_COVERAGE) continue; // the gate
      let score = 0;
      for (const t of matched) score += this.#idf(t, termForms.get(t));
      score += DOMAIN_BOOST * (domains[this.cards[i].domain] ?? 0);
      matches.push({ card: this.cards[i], matchedTerms: matched, score });
    }
    matches.sort((a, b) => b.score - a.score); // stable: ties keep corpus order
    return matches;
  }

  cardById(id) {
    return this.cards.find((c) => c.id === id) ?? null;
  }

  #joinCorpusCompounds(query) {
    const w = words(query);
    const out = [];
    for (let i = 0; i < w.length; i++) {
      if (i + 1 < w.length && this.cardWords.has(w[i] + w[i + 1]) && (w[i] + w[i + 1]).length >= 4) {
        out.push(w[i] + w[i + 1]);
        i++;
      } else {
        out.push(w[i]);
      }
    }
    return out.join(' ');
  }

  #idf(term, forms) {
    if (!this.idfCache.has(term)) {
      const df = this.cardForms.filter((cf) => [...forms].some((f) => cf.has(f))).length;
      this.idfCache.set(term, Math.log((this.cards.length + 1) / (df + 1)) + 1);
    }
    return this.idfCache.get(term);
  }
}

function detectDomains(query) {
  const q = ` ${query.toLowerCase().replace(/[^a-z0-9\s]/g, ' ')} `;
  const hits = {};
  for (const [domain, keywords] of Object.entries(DOMAIN_KEYWORDS)) {
    const n = keywords.filter((kw) => q.includes(` ${kw} `)).length;
    if (n > 0) hits[domain] = n;
  }
  return hits;
}
