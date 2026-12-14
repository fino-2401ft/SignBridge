export type SignTone = 'statement' | 'question' | 'negative';

const GREETINGS = new Set(['hello', 'hi']);
const FAREWELLS = new Set(['goodbye', 'bye']);
const POLITE_MARKERS = new Set(['please', 'thankyou', 'sorry']);
const TIME_MARKERS = new Set(['tomorrow', 'today', 'tonight', 'morning', 'night', 'now', 'yesterday']);
const WH_WORDS = new Set(['where', 'who', 'what', 'why', 'when', 'how']);
const NEG_WORDS = new Set(['no', 'not', 'dont', 'never']);
const SUBJECT_MAP: Record<string, string> = {
  i: 'I',
  me: 'I',
  you: 'you',
  he: 'he',
  she: 'she',
  we: 'we',
  they: 'they',
  my: 'I',
};
const VERB_WORDS = new Set([
  'go',
  'come',
  'want',
  'need',
  'like',
  'love',
  'drink',
  'eat',
  'sleep',
  'read',
  'play',
  'study',
  'watch',
  'work',
  'help',
  'buy',
  'give',
  'look',
  'see',
  'wake',
  'understand',
  'know',
  'have',
  'find',
  'make',
  'wait',
]);
const PLACE_PREPOSITIONS: Record<string, string> = {
  home: 'home',
  school: 'to school',
  work: 'to work',
  store: 'to the store',
  market: 'to the market',
  hospital: 'to the hospital',
  bathroom: 'to the bathroom',
};
const CONSUMABLES = new Set(['water', 'coffee', 'milk', 'tea', 'juice', 'food', 'apple', 'bread']);
const STATE_ADJECTIVES = new Set(['hungry', 'thirsty', 'tired', 'sick', 'happy', 'sad']);
const DISPLAY_WORD: Record<string, string> = {
  thankyou: 'thank you',
  tv: 'TV',
};

function normalizeWord(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatToken(token: string): string {
  return DISPLAY_WORD[token] ?? token;
}

function capitalize(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function finalizeSentence(text: string, question = false): string {
  const clean = text.trim().replace(/[.?!]+$/, '');
  if (!clean) return '';
  return capitalize(clean) + (question ? '?' : '.');
}

function collapseDuplicates(words: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of words) {
    const token = normalizeWord(raw);
    if (!token) continue;
    if (out[out.length - 1] !== token) {
      out.push(token);
    }
  }
  return out;
}

function formatObjectPhrase(tokens: readonly string[]): string {
  if (!tokens.length) return '';
  return tokens
    .map((t, idx) => {
      if (t in PLACE_PREPOSITIONS) {
        return idx === 0 ? PLACE_PREPOSITIONS[t] : formatToken(t);
      }
      return formatToken(t);
    })
    .join(' ');
}

function buildClauseWords(core: readonly string[], isFuture: boolean): { subject: string; verb: string; rest: string } {
  const working = [...core];

  // Extract explicit subject pronoun if present anywhere at start or right after time marker.
  let subject = 'I';
  const subjIdx = working.findIndex((w) => w in SUBJECT_MAP);
  if (subjIdx >= 0) {
    subject = SUBJECT_MAP[working[subjIdx]];
    working.splice(subjIdx, 1);
  }

  // Reorder Topic-Comment pairs such as ['red', 'like'] -> ['like', 'red'] or ['home', 'go'] -> ['go', 'home'].
  if (working.length >= 2 && !VERB_WORDS.has(working[0])) {
    const verbPos = working.findIndex((w) => VERB_WORDS.has(w));
    if (verbPos > 0) {
      const [verb] = working.splice(verbPos, 1);
      working.unshift(verb);
    }
  }

  if (!working.length) {
    return { subject, verb: '', rest: '' };
  }

  const first = working[0];
  if (VERB_WORDS.has(first)) {
    const verb = first;
    const obj = working.slice(1);
    const objPhrase = obj.map((w) => (verb === 'go' || verb === 'come' ? PLACE_PREPOSITIONS[w] ?? formatToken(w) : formatToken(w))).join(' ');
    if (verb === 'go' && !isFuture && subject === 'I') {
      return { subject, verb: 'am going', rest: objPhrase };
    }
    if ((verb === 'drink' || verb === 'eat') && !isFuture && objPhrase && subject === 'I') {
      return { subject, verb: `want to ${verb}`, rest: objPhrase };
    }
    return { subject, verb, rest: objPhrase };
  }

  return { subject, verb: '', rest: formatObjectPhrase(working) };
}

/**
 * Convert an ASL gloss sequence into a natural, grammatically complete English
 * sentence without network access, handling Time-First, Topic-Comment, WH/Yes-No
 * questions, polite requests, and choice-declining responses.
 */
export function glossToOfflineEnglish(
  words: readonly string[],
  tone: SignTone = 'statement',
  recentTurns?: readonly { role: string; text: string }[],
): string {
  const tokens = collapseDuplicates(words);
  if (!tokens.length) return '';

  // Extract leading greeting(s) cleanly.
  const leadGreetings: string[] = [];
  let cursor = 0;
  while (cursor < tokens.length && (GREETINGS.has(tokens[cursor]) || FAREWELLS.has(tokens[cursor]))) {
    leadGreetings.push(tokens[cursor]);
    cursor++;
  }

  // Special case: standalone morning greeting (or hello + morning / morning + hello).
  if (tokens.length === 1 && tokens[0] === 'morning') {
    return tone === 'question' ? 'Good morning?' : 'Good morning.';
  }
  if (
    tokens.length === 2 &&
    tokens.includes('morning') &&
    tokens.some((t) => GREETINGS.has(t))
  ) {
    return finalizeSentence('Hello, good morning', tone === 'question');
  }

  // Remaining tokens after greeting prefix.
  const remaining = tokens.slice(cursor);
  if (!remaining.length) {
    const greetText = leadGreetings
      .map((g) => (g === 'hi' ? 'Hi' : g === 'goodbye' || g === 'bye' ? 'Goodbye' : 'Hello'))
      .join(', ');
    return finalizeSentence(greetText, tone === 'question');
  }

  const greetingPrefix =
    leadGreetings.length > 0
      ? `${leadGreetings.map((g) => (g === 'goodbye' || g === 'bye' ? 'goodbye' : g)).join(', ')}, `
      : '';

  // Collect leading time markers only when followed by more tokens (Time-First rule).
  const timeMarkers: string[] = [];
  let timeEnd = 0;
  while (
    timeEnd < remaining.length &&
    TIME_MARKERS.has(remaining[timeEnd]) &&
    timeEnd < remaining.length - 1
  ) {
    timeMarkers.push(remaining[timeEnd]);
    timeEnd++;
  }
  const hasFutureTime = timeMarkers.includes('tomorrow') || timeMarkers.includes('tonight');
  const timePrefix =
    timeMarkers.length > 0 ? `${timeMarkers.map(formatToken).join(' ')}, ` : '';
  const body = remaining.slice(timeEnd);

  // Detect polite markers, negation markers, and WH words inside the body.
  const hasPlease = body.includes('please');
  const hasThankYou = body.includes('thankyou');
  const hasSorry = body.includes('sorry');
  const hasNegWord = body.some((t) => NEG_WORDS.has(t));
  const whWord = body.find((t) => WH_WORDS.has(t));
  const isNegative = tone === 'negative' || hasNegWord;

  // Handle pure polite responses like ['no', 'thankyou'] or ['thankyou'] or ['sorry'].
  const content = body.filter(
    (t) => !POLITE_MARKERS.has(t) && !NEG_WORDS.has(t) && !WH_WORDS.has(t),
  );

  if (!content.length && !whWord) {
    if (hasThankYou) {
      return finalizeSentence(
        `${greetingPrefix}${hasNegWord ? 'no, ' : ''}thank you`,
        tone === 'question',
      );
    }
    if (hasSorry) {
      return finalizeSentence(`${greetingPrefix}I am sorry`, false);
    }
    if (hasPlease) {
      return finalizeSentence(`${greetingPrefix}please`, tone === 'question');
    }
    if (hasNegWord) {
      return finalizeSentence(`${greetingPrefix}no`, false);
    }
  }

  // 1. WH-Questions (where, who, what, why, when, how)
  if (whWord) {
    if (whWord === 'where') {
      if (!content.length) return finalizeSentence(`${greetingPrefix}where is it`, true);
      if (content.length === 1 && content[0] in SUBJECT_MAP) {
        const s = SUBJECT_MAP[content[0]];
        const aux = s === 'I' ? 'am I' : s === 'you' || s === 'we' || s === 'they' ? `are ${s}` : `is ${s}`;
        return finalizeSentence(`${greetingPrefix}where ${aux}`, true);
      }
      return finalizeSentence(
        `${greetingPrefix}where is the ${content.map(formatToken).join(' ')}`,
        true,
      );
    }
    if (whWord === 'who') {
      if (content.includes('you')) return finalizeSentence(`${greetingPrefix}who are you`, true);
      if (!content.length) return finalizeSentence(`${greetingPrefix}who is that`, true);
      return finalizeSentence(`${greetingPrefix}who ${content.map(formatToken).join(' ')}`, true);
    }
    if (whWord === 'what') {
      if (!content.length) return finalizeSentence(`${greetingPrefix}what is that`, true);
      if (content.length === 1 && VERB_WORDS.has(content[0])) {
        return finalizeSentence(`${greetingPrefix}what do you ${formatToken(content[0])}`, true);
      }
      return finalizeSentence(`${greetingPrefix}what is ${content.map(formatToken).join(' ')}`, true);
    }
    const whRest = content.map(formatToken).join(' ');
    return finalizeSentence(
      `${greetingPrefix}${whWord}${whRest ? ` ${whRest}` : ''}`,
      true,
    );
  }

  // 2. Polite Requests (`please` + content)
  if (hasPlease && !isNegative) {
    if (content.includes('help')) {
      return finalizeSentence(`${greetingPrefix}${timePrefix}could you please help me`, true);
    }
    const { verb, rest } = buildClauseWords(content, hasFutureTime);
    if (verb && verb !== 'am going') {
      const phrase = rest ? `${verb} ${rest}` : verb;
      return finalizeSentence(`${greetingPrefix}${timePrefix}could I please ${phrase}`, true);
    }
    const item = content.map(formatToken).join(' ');
    const quantifier = content.length === 1 && CONSUMABLES.has(content[0]) ? 'some ' : '';
    return finalizeSentence(
      `${greetingPrefix}${timePrefix}could I please have ${quantifier}${item}`,
      true,
    );
  }

  // 3. Choice-declining preference ('NO WATER' right after an offer/or-question -> 'No, just some water, please.')
  const lastPartner = [...(recentTurns ?? [])]
    .reverse()
    .find((t) => t.role === 'partner' && t.text.trim().length > 0)?.text.toLowerCase() ?? '';
  const partnerOfferedChoice =
    lastPartner.includes('?') || lastPartner.includes(' or ') || lastPartner.includes('want');
  if (
    tone === 'statement' &&
    tokens[0] === 'no' &&
    content.length >= 1 &&
    !whWord &&
    partnerOfferedChoice
  ) {
    const item = content.map(formatToken).join(' ');
    const quantifier = content.length === 1 && CONSUMABLES.has(content[0]) ? 'some ' : '';
    return finalizeSentence(`${greetingPrefix}no thanks, just ${quantifier}${item}, please`, false);
  }

  // 4. Negation (`tone === 'negative'` or explicit `no`/`not`)
  if (isNegative) {
    const { subject, verb, rest } = buildClauseWords(content, hasFutureTime);
    const aux = hasFutureTime
      ? 'will not'
      : subject === 'he' || subject === 'she'
        ? "doesn't"
        : "don't";
    if (verb) {
      const cleanVerb = verb === 'am going' ? 'going' : verb.replace(/^want to /, '');
      if (verb === 'am going') {
        const beNeg = subject === 'I' ? 'am not' : subject === 'he' || subject === 'she' ? 'is not' : 'are not';
        return finalizeSentence(`${greetingPrefix}${timePrefix}${subject} ${beNeg} going${rest ? ` ${rest}` : ''}`);
      }
      return finalizeSentence(`${greetingPrefix}${timePrefix}${subject} ${aux} ${cleanVerb}${rest ? ` ${rest}` : ''}`);
    }
    const noun = content.map(formatToken).join(' ');
    return finalizeSentence(`${greetingPrefix}${timePrefix}${subject} ${aux} want ${noun}`);
  }

  // 4. Yes/No Questions (`tone === 'question'`)
  if (tone === 'question') {
    const { subject, verb, rest } = buildClauseWords(content, hasFutureTime);
    const qSubj = subject === 'I' && !tokens.includes('i') && !tokens.includes('me') ? 'you' : subject;
    const doAux = qSubj === 'he' || qSubj === 'she' ? 'does' : 'do';
    if (verb === 'am going') {
      const be = qSubj === 'he' || qSubj === 'she' ? 'is' : qSubj === 'I' ? 'am' : 'are';
      return finalizeSentence(`${greetingPrefix}${timePrefix}${be} ${qSubj} going${rest ? ` ${rest}` : ''}`, true);
    }
    if (verb) {
      if (verb === 'sleep') {
        return finalizeSentence(`${greetingPrefix}${timePrefix}${doAux} ${qSubj} want to sleep`, true);
      }
      return finalizeSentence(
        `${greetingPrefix}${timePrefix}${doAux} ${qSubj} ${verb}${rest ? ` ${rest}` : ''}`,
        true,
      );
    }
    const item = content.map(formatToken).join(' ');
    const quantifier = content.length === 1 && CONSUMABLES.has(content[0]) ? 'some ' : '';
    return finalizeSentence(
      `${greetingPrefix}${timePrefix}${doAux} ${qSubj} want ${quantifier}${item}`,
      true,
    );
  }

  // 5. Standard Statements (with Time-First future tense & Topic-Comment reordering)
  const { subject, verb, rest } = buildClauseWords(content, hasFutureTime);
  const futureAux = hasFutureTime ? 'will ' : '';
  let mainClause = '';
  if (verb) {
    mainClause = `${subject} ${futureAux}${verb}${rest ? ` ${rest}` : ''}`;
  } else if (content.length === 1 && content[0] === 'home') {
    mainClause = `${subject} ${futureAux}${hasFutureTime ? 'go home' : subject === 'I' ? 'am going home' : 'going home'}`;
  } else {
    const nonSubjectTokens = content.filter((w) => !(w in SUBJECT_MAP));
    const leadAdj = nonSubjectTokens[0];
    if (leadAdj && STATE_ADJECTIVES.has(leadAdj)) {
      const beVerb = hasFutureTime
        ? 'will be'
        : subject === 'I'
          ? 'am'
          : subject === 'he' || subject === 'she'
            ? 'is'
            : 'are';
      const remaining = nonSubjectTokens.slice(1);
      mainClause = remaining.length
        ? `${subject} ${beVerb} ${leadAdj} and ${futureAux}want ${formatObjectPhrase(remaining)}`
        : `${subject} ${beVerb} ${leadAdj}`;
    } else {
      mainClause = `${subject} ${futureAux}want ${rest || content.map(formatToken).join(' ')}`;
    }
  }

  const thanksSuffix = hasThankYou ? ', thank you' : '';
  return finalizeSentence(`${greetingPrefix}${timePrefix}${mainClause}${thanksSuffix}`, false);
}

