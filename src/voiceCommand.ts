export interface Contact {
  id: string;
  name: string;
  number: string;
  label?: string;
  favorite?: boolean;
}

export type CallType = 'outgoing' | 'incoming' | 'missed';

export interface RecentCall {
  id: string;
  name: string | null;
  number: string;
  type: CallType;
  dateMillis: number;
}

export type VoiceResult =
  | { kind: 'number'; number: string; spokenText: string }
  | { kind: 'matches'; contacts: Contact[]; spokenText: string }
  | { kind: 'no_match'; spokenText: string };

const FILLER_WORDS = new Set([
  'call', 'karo', 'kar', 'karna', 'kardo', 'do', 'de', 'dena',
  'ko', 'phone', 'fone', 'lagao', 'laga', 'lagado', 'dial',
  'mujhe', 'please', 'pls', 'baat', 'bat', 'hai', 'ka', 'ki', 'ke',
  'se', 'bhai', 'ji', 'sir', 'number', 'pe', 'par', 'mein', 'me',
  'to', 'a', 'the', 'my',
  'कॉल', 'काल', 'करो', 'कर', 'करना', 'करदो', 'दो', 'दे', 'देना',
  'को', 'फोन', 'फ़ोन', 'लगाओ', 'लगा', 'लगादो', 'डायल',
  'मुझे', 'प्लीज', 'प्लीज़', 'बात', 'है', 'का', 'की', 'के',
  'से', 'भाई', 'जी', 'सर', 'नंबर', 'पे', 'पर', 'में',
]);

const WORD_SPLIT_REGEX = /[\s,.;:!?"'()[\]{}/\\-]+/;

const DEV_INDEPENDENT_VOWELS: Record<string, string> = {
  अ: 'a',
  आ: 'a',
  इ: 'i',
  ई: 'i',
  उ: 'u',
  ऊ: 'u',
  ऋ: 'ri',
  ए: 'e',
  ऐ: 'ai',
  ऍ: 'e',
  ओ: 'o',
  औ: 'au',
  ऑ: 'o',
};

const DEV_MATRAS: Record<string, string> = {
  '\u093E': 'a',
  '\u093F': 'i',
  '\u0940': 'i',
  '\u0941': 'u',
  '\u0942': 'u',
  '\u0943': 'ri',
  '\u0945': 'e',
  '\u0947': 'e',
  '\u0948': 'ai',
  '\u0949': 'o',
  '\u094B': 'o',
  '\u094C': 'au',
};

const DEV_CONSONANTS: Record<string, string> = {
  क: 'k',
  ख: 'kh',
  ग: 'g',
  घ: 'gh',
  ङ: 'n',
  च: 'ch',
  छ: 'chh',
  ज: 'j',
  झ: 'jh',
  ञ: 'n',
  ट: 't',
  ठ: 'th',
  ड: 'd',
  ढ: 'dh',
  ण: 'n',
  त: 't',
  थ: 'th',
  द: 'd',
  ध: 'dh',
  न: 'n',
  प: 'p',
  फ: 'ph',
  ब: 'b',
  भ: 'bh',
  म: 'm',
  य: 'y',
  र: 'r',
  ल: 'l',
  ळ: 'l',
  व: 'v',
  श: 'sh',
  ष: 'sh',
  स: 's',
  ह: 'h',
};

const DEV_NUKTA_CONSONANTS: Record<string, string> = {
  क: 'k',
  ख: 'kh',
  ग: 'g',
  ज: 'z',
  ड: 'r',
  ढ: 'rh',
  फ: 'f',
};

const DEV_VIRAMA = '\u094D';
const DEV_NUKTA = '\u093C';

function numericDigitValue(ch: string): number {
  const code = ch.charCodeAt(0);
  if (code >= 0x30 && code <= 0x39) return code - 0x30;
  // Devanagari digits ०-९
  if (code >= 0x0966 && code <= 0x096f) return code - 0x0966;
  return -1;
}

function isDevanagariChar(ch: string): boolean {
  const code = ch.charCodeAt(0);
  return code >= 0x0900 && code <= 0x097f;
}

export function extractPhoneNumber(text: string): string | null {
  let digits = '';
  let hasLeadingPlus = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '+' && digits.length === 0) {
      hasLeadingPlus = true;
    } else {
      const val = numericDigitValue(ch);
      if (val >= 0) {
        digits += String(val);
      }
    }
  }

  if (digits.length >= 5) {
    return hasLeadingPlus ? `+${digits}` : digits;
  }
  return null;
}

export function transliterateWordToLatin(word: string): string {
  let out = '';
  let i = 0;

  while (i < word.length) {
    const ch = word[i];

    if (/[a-zA-Z0-9]/.test(ch)) {
      out += ch.toLowerCase();
      i++;
      continue;
    }

    if (DEV_INDEPENDENT_VOWELS[ch]) {
      out += DEV_INDEPENDENT_VOWELS[ch];
      i++;
      continue;
    }

    if (ch === '\u0902' || ch === '\u0901') {
      out += 'n';
      i++;
      continue;
    }
    if (ch === '\u0903') {
      out += 'h';
      i++;
      continue;
    }

    if (DEV_CONSONANTS[ch]) {
      let nextIdx = i + 1;
      let consonant = DEV_CONSONANTS[ch];

      if (nextIdx < word.length && word[nextIdx] === DEV_NUKTA) {
        consonant = DEV_NUKTA_CONSONANTS[ch] ?? consonant;
        nextIdx++;
      }
      out += consonant;

      if (nextIdx < word.length) {
        const nextChar = word[nextIdx];
        if (nextChar === DEV_VIRAMA) {
          i = nextIdx + 1;
        } else if (DEV_MATRAS[nextChar]) {
          out += DEV_MATRAS[nextChar];
          i = nextIdx + 1;
        } else {
          if (isDevanagariChar(nextChar)) {
            out += 'a';
          }
          i = nextIdx;
        }
      } else {
        i = nextIdx;
      }
      continue;
    }

    if (DEV_MATRAS[ch]) {
      out += DEV_MATRAS[ch];
    }
    i++;
  }

  return out;
}

function consonantSkeleton(latin: string): string {
  return latin.replace(/[^a-z]|[aeioyhu]/g, '');
}

function normalizedLevenshtein(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 0;

  let prev = Array.from({ length: b.length + 1 }, (_, idx) => idx);
  let curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[b.length] / maxLen;
}

function scoreSingleToken(query: string, target: string): number {
  if (!query || !target) return 1;
  if (query === target) return 0;

  if (
    (query.length >= 3 && target.includes(query)) ||
    (target.length >= 3 && query.includes(target))
  ) {
    return 0;
  }

  const latinScore = normalizedLevenshtein(query, target);
  const qSkel = consonantSkeleton(query);
  const tSkel = consonantSkeleton(target);
  const skelScore =
    qSkel.length > 0 && tSkel.length > 0
      ? normalizedLevenshtein(qSkel, tSkel) + 0.2
      : 1;

  return Math.min(latinScore, skelScore);
}

function scoreQueryAgainstContact(
  queryTokens: string[],
  contactTokens: string[],
  contactFull: string
): number {
  if (queryTokens.length === 1) {
    const q = queryTokens[0];
    let best = Number.POSITIVE_INFINITY;
    for (const token of contactTokens) {
      const s = scoreSingleToken(q, token);
      if (s < best) best = s;
    }
    return best;
  }

  const queryFull = queryTokens.join(' ');
  const fullScore = scoreSingleToken(queryFull, contactFull);

  let sumBest = 0;
  for (const q of queryTokens) {
    let bestForToken = Number.POSITIVE_INFINITY;
    for (const c of contactTokens) {
      const s = scoreSingleToken(q, c);
      if (s < bestForToken) bestForToken = s;
    }
    sumBest += bestForToken;
  }
  const avgTokenScore = sumBest / queryTokens.length;

  return Math.min(fullScore, avgTokenScore);
}

export function parseVoiceCommand(
  alternatives: string[],
  contacts: Contact[]
): VoiceResult {
  const cleanAlts = alternatives.map((s) => s.trim()).filter(Boolean);
  const primarySpoken = cleanAlts[0] ?? '';

  if (cleanAlts.length === 0) {
    return { kind: 'no_match', spokenText: '' };
  }

  for (const alt of cleanAlts) {
    const num = extractPhoneNumber(alt);
    if (num) {
      return { kind: 'number', number: num, spokenText: alt };
    }
  }

  const candidateQueries = cleanAlts
    .map((alt) => {
      const kept = alt
        .split(WORD_SPLIT_REGEX)
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && !FILLER_WORDS.has(t.toLowerCase()));
      return kept.map((w) => transliterateWordToLatin(w)).filter(Boolean);
    })
    .filter((q) => q.length > 0);

  if (candidateQueries.length === 0 || contacts.length === 0) {
    return { kind: 'no_match', spokenText: primarySpoken };
  }

  const scored: Array<{ contact: Contact; score: number }> = [];

  for (const contact of contacts) {
    const contactTokens = contact.name
      .split(WORD_SPLIT_REGEX)
      .map((w) => transliterateWordToLatin(w))
      .filter(Boolean);

    if (contactTokens.length === 0) continue;
    const contactFull = contactTokens.join(' ');

    let bestForContact = Number.POSITIVE_INFINITY;
    for (const qTokens of candidateQueries) {
      const score = scoreQueryAgainstContact(qTokens, contactTokens, contactFull);
      if (score < bestForContact) {
        bestForContact = score;
      }
    }

    if (bestForContact <= 0.34) {
      scored.push({ contact, score: bestForContact });
    }
  }

  if (scored.length === 0) {
    return { kind: 'no_match', spokenText: primarySpoken };
  }

  scored.sort(
    (a, b) =>
      a.score - b.score || a.contact.name.toLowerCase().localeCompare(b.contact.name.toLowerCase())
  );

  const bestScore = scored[0].score;
  const topContacts = scored
    .filter((item) => item.score <= bestScore + 0.15)
    .slice(0, 5)
    .map((item) => item.contact);

  return { kind: 'matches', contacts: topContacts, spokenText: primarySpoken };
}

const COMMON_HINDI_TO_ENGLISH: Record<string, string> = {
  कॉल: 'call',
  काल: 'call',
  फोन: 'phone',
  फ़ोन: 'phone',
  डायल: 'dial',
  करो: 'karo',
  कर: 'kar',
  करदो: 'kardo',
  लगाओ: 'lagao',
  लगा: 'laga',
  को: 'ko',
  मुझे: 'mujhe',
  नंबर: 'number',
  हाँ: 'haan',
  हां: 'haan',
  हा: 'haa',
  नहीं: 'nahi',
  ना: 'naa',
  जी: 'ji',
  कैंसल: 'cancel',
  एक: 'ek',
  दो: 'do',
  तीन: 'teen',
  चार: 'char',
  पांच: 'paanch',
  पाँच: 'paanch',
  पहला: 'pehla',
  दूसरा: 'doosra',
  तीसरा: 'teesra',
  चौथा: 'chautha',
  पांचवा: 'panchwa',
  भाई: 'bhai',
  पापा: 'papa',
  मम्मी: 'mummy',
};

// Converts Hindi/Devanagari speech or names into clean English (Roman) script
export function toEnglishScript(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';

  const convertedWords = trimmed.split(/\s+/).map((rawWord) => {
    const mapped = COMMON_HINDI_TO_ENGLISH[rawWord];
    if (mapped) return mapped;

    // Convert Devanagari digits to ASCII digits
    let digitConverted = '';
    let allDigits = true;
    for (let i = 0; i < rawWord.length; i++) {
      const ch = rawWord[i];
      if (ch === '+' && i === 0) {
        digitConverted += '+';
        continue;
      }
      const val = numericDigitValue(ch);
      if (val >= 0) {
        digitConverted += String(val);
      } else {
        allDigits = false;
        break;
      }
    }
    if (allDigits && digitConverted.length > 0) return digitConverted;

    // If word already has only ASCII letters/symbols, keep its casing
    if (/^[\x20-\x7E]+$/.test(rawWord)) {
      return rawWord;
    }

    const latin = transliterateWordToLatin(rawWord);
    if (!latin) return '';
    return latin.charAt(0).toUpperCase() + latin.slice(1);
  });

  const joined = convertedWords.filter(Boolean).join(' ');
  if (!joined) return '';
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

export type VoiceConfirmOutcome =
  | { kind: 'call'; number: string; name: string | null; matchedIndex: number; heardEnglish: string }
  | { kind: 'cancel'; heardEnglish: string }
  | { kind: 'unclear'; heardEnglish: string };

const YES_WORDS = new Set([
  'yes', 'yeah', 'yep', 'haan', 'han', 'ha', 'haa', 'ji', 'ok', 'okay',
  'karo', 'kardo', 'call', 'lagao', 'laga', 'confirm', 'sure', 'bilkul', 'thik', 'theek',
  'हाँ', 'हां', 'हा', 'जी', 'करो', 'करदो', 'लगाओ', 'कॉल', 'ठीक',
]);

const NO_WORDS = new Set([
  'no', 'nope', 'na', 'naa', 'nahi', 'nahin', 'cancel', 'mat', 'stop', 'band', 'ruko',
  'नहीं', 'ना', 'मत', 'कैंसल', 'रुक', 'बंद',
]);

const CHOICE_MAP: Array<{ index: number; words: Set<string> }> = [
  { index: 0, words: new Set(['1', 'one', 'first', '1st', 'ek', 'pehla', 'pahla', 'pehli', 'pehle', '१', 'एक', 'पहला', 'पहली']) },
  { index: 1, words: new Set(['2', 'two', 'second', '2nd', 'do', 'dusra', 'doosra', 'dusri', 'doosri', '२', 'दो', 'दूसरा', 'दूसरी']) },
  { index: 2, words: new Set(['3', 'three', 'third', '3rd', 'teen', 'tisra', 'teesra', 'tisri', 'teesri', '३', 'तीन', 'तीसरा', 'तीसरी']) },
  { index: 3, words: new Set(['4', 'four', 'fourth', '4th', 'char', 'chaar', 'chautha', 'chauthi', '४', 'चार', 'चौथा', 'चौथी']) },
  { index: 4, words: new Set(['5', 'five', 'fifth', '5th', 'paanch', 'panch', 'panchwa', 'panchva', '५', 'पांच', 'पाँच', 'पांचवा']) },
];

const LAST_WORDS = new Set(['last', 'aakhiri', 'akhiri', 'aakhri', 'akhri', 'आखिरी', 'लास्ट']);

function pickBestContactByName(
  cleanAlts: string[],
  candidates: Contact[]
): { contact: Contact; index: number } | null {
  const queries = cleanAlts
    .map((alt) =>
      alt
        .split(WORD_SPLIT_REGEX)
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && !FILLER_WORDS.has(t.toLowerCase()))
        .map((w) => transliterateWordToLatin(w))
        .filter(Boolean)
    )
    .filter((q) => q.length > 0);

  if (queries.length === 0) return null;

  const ranked = candidates
    .map((contact, index) => {
      const cTokens = contact.name
        .split(WORD_SPLIT_REGEX)
        .map((w) => transliterateWordToLatin(w))
        .filter(Boolean);
      const cFull = cTokens.join(' ');
      let best = Number.POSITIVE_INFINITY;
      let bestFullDist = Number.POSITIVE_INFINITY;
      for (const q of queries) {
        const score = scoreQueryAgainstContact(q, cTokens, cFull);
        if (score < best) best = score;
        const fd = normalizedLevenshtein(q.join(' '), cFull);
        if (fd < bestFullDist) bestFullDist = fd;
      }
      return { contact, index, score: best, fullDist: bestFullDist };
    })
    .filter((item) => item.score <= 0.34)
    .sort((a, b) => a.score - b.score || a.fullDist - b.fullDist);

  if (ranked.length === 0) return null;
  if (ranked.length === 1) return { contact: ranked[0].contact, index: ranked[0].index };
  if (ranked[0].score + 0.08 < ranked[1].score || ranked[0].fullDist + 0.12 < ranked[1].fullDist) {
    return { contact: ranked[0].contact, index: ranked[0].index };
  }
  return null;
}

export function hasExplicitBargeInCue(alternatives: string[]): boolean {
  const tokens = alternatives.flatMap((alt) =>
    alt
      .split(WORD_SPLIT_REGEX)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
  );
  const latinTokens = tokens.map((t) => transliterateWordToLatin(t));
  const check = (t: string) =>
    YES_WORDS.has(t) ||
    NO_WORDS.has(t) ||
    LAST_WORDS.has(t) ||
    CHOICE_MAP.some((c) => c.words.has(t));
  return tokens.some(check) || latinTokens.some(check);
}

export function formatNumberForSpeech(rawNumber: string): string {
  const cleaned = rawNumber.trim();
  const hasPlus = cleaned.startsWith('+');
  const digits = cleaned.replace(/\D/g, '');
  if (!digits) return cleaned;

  // Group digits cleanly (e.g. 9 8 7 6, 5 4 3, 2 1 0) so TTS reads naturally instead of billions
  const groups: string[] = [];
  if (digits.length === 10) {
    groups.push(digits.slice(0, 4).split('').join(' '));
    groups.push(digits.slice(4, 7).split('').join(' '));
    groups.push(digits.slice(7).split('').join(' '));
  } else if (digits.length === 12 && digits.startsWith('91')) {
    groups.push('9 1');
    groups.push(digits.slice(2, 6).split('').join(' '));
    groups.push(digits.slice(6, 9).split('').join(' '));
    groups.push(digits.slice(9).split('').join(' '));
  } else {
    for (let i = 0; i < digits.length; i += 3) {
      groups.push(digits.slice(i, i + 3).split('').join(' '));
    }
  }
  return `${hasPlus ? 'plus ' : ''}${groups.join(', ')}`;
}

export function extractClipboardPhoneNumber(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 160) return null;

  // Match a phone-like sequence (optional +, digits separated by spaces/dashes/parens/dots)
  const matches = text.match(/\+?\d[\d\s\-().]{5,20}\d/g);
  if (!matches) return null;

  for (const candidate of matches) {
    const trimmed = candidate.trim();
    const hasPlus = trimmed.startsWith('+');
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 6 && digits.length <= 15) {
      return hasPlus ? `+${digits}` : digits;
    }
  }
  return null;
}

export function isLikelyTtsPromptEcho(
  alternatives: string[],
  pending: VoiceResult,
  activeSpokenIndex: number,
  activeChunkAgeMs: number,
  matchedIndex: number
): boolean {
  const lowerCombined = alternatives.join(' ').toLowerCase();
  if (
    lowerCombined.includes('who would you like') ||
    lowerCombined.includes('would you like to call') ||
    lowerCombined.includes('would you like me to call') ||
    lowerCombined.includes('should i call') ||
    lowerCombined.includes('should i dial') ||
    lowerCombined.includes('i found') ||
    lowerCombined.includes('kisko call karna') ||
    lowerCombined.includes('call this number')
  ) {
    return true;
  }

  // Explicit intent words (yes/haan/call/1/2/cancel) are never spoken by TTS name chunks -> allow immediate barge-in
  if (hasExplicitBargeInCue(alternatives)) {
    return false;
  }

  // If TTS is currently pronouncing this exact contact name, guard against speaker bleed
  if (activeSpokenIndex >= 0 && matchedIndex === activeSpokenIndex && activeChunkAgeMs < 1600) {
    return true;
  }

  // If mic captured multiple distinct names concatenated together from speaker TTS, ignore as echo
  if (pending.kind === 'matches' && pending.contacts.length > 1) {
    const primaryLatin = alternatives[0]
      ? alternatives[0]
          .split(WORD_SPLIT_REGEX)
          .map((w) => transliterateWordToLatin(w))
          .filter(Boolean)
          .join(' ')
      : '';
    if (primaryLatin) {
      let fullHits = 0;
      for (const c of pending.contacts) {
        const cLatin = c.name
          .split(WORD_SPLIT_REGEX)
          .map((w) => transliterateWordToLatin(w))
          .filter(Boolean)
          .join(' ');
        if (cLatin.length >= 3 && primaryLatin.includes(cLatin)) {
          fullHits += 1;
        }
      }
      if (fullHits >= 2) return true;
    }
  }

  return false;
}

export function parseVoiceConfirmation(
  alternatives: string[],
  pending: VoiceResult
): VoiceConfirmOutcome {
  const cleanAlts = alternatives.map((s) => s.trim()).filter(Boolean);
  const heardEnglish = toEnglishScript(cleanAlts[0] ?? '');

  if (cleanAlts.length === 0) {
    return { kind: 'unclear', heardEnglish: '' };
  }

  const allTokens = cleanAlts.flatMap((alt) =>
    alt
      .split(WORD_SPLIT_REGEX)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
  );
  const latinTokens = allTokens.map((t) => transliterateWordToLatin(t));

  // Cancel check first so "nahi call karo" never calls
  if (allTokens.some((t) => NO_WORDS.has(t)) || latinTokens.some((t) => NO_WORDS.has(t))) {
    return { kind: 'cancel', heardEnglish };
  }

  if (pending.kind === 'number') {
    if (
      allTokens.some((t) => YES_WORDS.has(t) || CHOICE_MAP[0].words.has(t)) ||
      latinTokens.some((t) => YES_WORDS.has(t) || CHOICE_MAP[0].words.has(t))
    ) {
      return { kind: 'call', number: pending.number, name: null, matchedIndex: 0, heardEnglish };
    }
    return { kind: 'unclear', heardEnglish };
  }

  if (pending.kind === 'matches' && pending.contacts.length === 1) {
    const only = pending.contacts[0];
    if (
      allTokens.some((t) => YES_WORDS.has(t) || CHOICE_MAP[0].words.has(t)) ||
      latinTokens.some((t) => YES_WORDS.has(t) || CHOICE_MAP[0].words.has(t))
    ) {
      return { kind: 'call', number: only.number, name: only.name, matchedIndex: 0, heardEnglish };
    }
    const matched = pickBestContactByName(cleanAlts, [only]);
    if (matched) {
      return { kind: 'call', number: only.number, name: only.name, matchedIndex: 0, heardEnglish };
    }
    return { kind: 'unclear', heardEnglish };
  }

  if (pending.kind === 'matches' && pending.contacts.length > 1) {
    // 1) Check spoken position number (1-5 / ek, do, pehla, doosra...)
    for (const entry of CHOICE_MAP) {
      if (
        entry.index < pending.contacts.length &&
        (allTokens.some((t) => entry.words.has(t)) || latinTokens.some((t) => entry.words.has(t)))
      ) {
        const chosen = pending.contacts[entry.index];
        return {
          kind: 'call',
          number: chosen.number,
          name: chosen.name,
          matchedIndex: entry.index,
          heardEnglish,
        };
      }
    }

    // 2) Check "last" / "aakhiri"
    if (allTokens.some((t) => LAST_WORDS.has(t)) || latinTokens.some((t) => LAST_WORDS.has(t))) {
      const lastIdx = pending.contacts.length - 1;
      const chosen = pending.contacts[lastIdx];
      return {
        kind: 'call',
        number: chosen.number,
        name: chosen.name,
        matchedIndex: lastIdx,
        heardEnglish,
      };
    }

    // 3) Check spoken name / surname against the candidate list
    const chosen = pickBestContactByName(cleanAlts, pending.contacts);
    if (chosen) {
      return {
        kind: 'call',
        number: chosen.contact.number,
        name: chosen.contact.name,
        matchedIndex: chosen.index,
        heardEnglish,
      };
    }
  }

  return { kind: 'unclear', heardEnglish };
}

export function formatRelativeTime(dateMillis: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - dateMillis) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(dateMillis).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}
