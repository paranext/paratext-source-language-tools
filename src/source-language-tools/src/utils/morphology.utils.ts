import type { LanguageStrings, LocalizeKey } from 'platform-bible-utils';
import type { SourceWord } from 'source-language-tools';

/*
 * Describes a word's form from its MACULA morphology code, in abbreviations, for its tooltip. The
 * description starts with the part of speech: "Verb: Qal perf 3ms", "Noun: fs cstr", "Pron: pers
 * 3ms", "Suffix: pron 1cs", "Verb: aor act ind 3s", "Noun: nom fs".
 *
 * Hebrew and Aramaic codes follow the Open Scriptures Hebrew Bible scheme without its language
 * letter. Verbs: `V`, stem, conjugation, then person, gender and number (`Vqp3ms`) or, for a
 * participle, gender, number and state (`Vqrmsa`). The same stem letter names different stems in
 * the two languages (`p` is Piel in Hebrew and Pael in Aramaic), so the word's language decides.
 * Nouns and adjectives: `N` or `A`, a type letter, gender, number and state (`Ncmsa`); a proper
 * noun is just `Np`. Pronouns: `P`, a type letter, then person (`x` for none), gender and number
 * (`Pp3ms`, `Pdxms`), or nothing (`Pi`). Suffixes: `S`, a type letter, and for a pronominal suffix
 * person, gender and number (`Sp3ms`).
 *
 * Greek codes follow Robinson's scheme. Verbs: `V-`, tense (`2` for a second tense), voice, mood,
 * then person and number (`V-AAI-3S`) or case, number and gender (`V-PAP-NSM`). Nouns and
 * adjectives: case, number and gender (`N-NSF`), with `-C`, `-S` or `-N` for a comparative,
 * superlative or negative form; `N-PRI`, `N-LI`, `N-OI` and `A-NUI` are indeclinable. Pronouns:
 * `P-1NS` (personal, 1st or 2nd person), `P-NSM` (personal, 3rd person: αὐτός), `F-3ASM`
 * (reflexive), `S-1SNSM` (possessive: the possessor's person and number, then the agreement), and
 * `D-`, `R-`, `C-`, `K-`, `I-`, `X-`, `Q-` with case, number and gender. `-K` marks crasis (κἀγώ);
 * `-ATT` (Attic form) is not described.
 *
 * Morphology codes are ASCII by construction, so native string methods are safe on them.
 */

/** Stem names are transliterations, the same in every interface language */
const HEBREW_STEMS: Readonly<Record<string, string>> = {
  q: 'Qal',
  N: 'Niphal',
  p: 'Piel',
  P: 'Pual',
  h: 'Hiphil',
  H: 'Hophal',
  t: 'Hithpael',
  o: 'Polel',
  O: 'Polal',
  r: 'Hithpolel',
  m: 'Poel',
  M: 'Poal',
  k: 'Palel',
  K: 'Pulal',
  Q: 'Qal passive',
  l: 'Pilpel',
  L: 'Polpal',
  f: 'Hithpalpel',
  D: 'Nithpael',
  j: 'Pealal',
  i: 'Pilel',
  u: 'Hothpaal',
  c: 'Tiphil',
  v: 'Hishtaphel',
  w: 'Nithpalel',
  y: 'Nithpoel',
  z: 'Hithpoel',
};

const ARAMAIC_STEMS: Readonly<Record<string, string>> = {
  q: 'Peal',
  Q: 'Peil',
  u: 'Hithpeel',
  p: 'Pael',
  P: 'Ithpaal',
  M: 'Hithpaal',
  a: 'Aphel',
  h: 'Haphel',
  s: 'Saphel',
  e: 'Shaphel',
  H: 'Hophal',
  i: 'Ithpeel',
  t: 'Hishtaphel',
  v: 'Ishtaphal',
  w: 'Hithaphel',
  o: 'Polel',
  z: 'Ithpoel',
  r: 'Hithpolel',
  f: 'Hithpalpel',
  b: 'Hephal',
  c: 'Tiphel',
  m: 'Poel',
  l: 'Palpel',
  L: 'Ithpalpel',
  O: 'Ithpolel',
  G: 'Ittaphal',
};

/** Every term a description can use, by the code it stands for */
const TERMS = {
  partOfSpeech: ['verb', 'noun', 'adjective', 'pronoun', 'suffix'],
  /** Hebrew and Aramaic conjugations */
  hebrewConjugation: ['p', 'q', 'i', 'w', 'h', 'j', 'v', 'r', 's', 'a', 'c'],
  /** Gender letters: masculine, feminine, common, neuter */
  gender: ['m', 'f', 'c', 'n'],
  /** Number letters: singular, plural, dual */
  number: ['s', 'p', 'd'],
  /** Hebrew and Aramaic state: absolute, construct, determined */
  state: ['a', 'c', 'd'],
  /** Hebrew and Aramaic nouns other than common nouns, which need no label */
  hebrewNounType: ['g', 'p'],
  /** Hebrew and Aramaic adjectives other than plain adjectives, which need no label */
  hebrewAdjectiveType: ['c', 'g', 'o'],
  pronounType: [
    'personal',
    'demonstrative',
    'indefinite',
    'interrogative',
    'relative',
    'reflexive',
    'reciprocal',
    'possessive',
    'correlative',
    'correlativeOrInterrogative',
  ],
  /** Hebrew suffixes: directional he, paragogic he, paragogic nun, pronominal */
  hebrewSuffixType: ['d', 'h', 'n', 'p'],
  greekTense: ['P', 'I', 'F', 'A', 'R', 'L', '2F', '2A', '2R', '2L'],
  greekVoice: ['A', 'M', 'P', 'E', 'D', 'O', 'N', 'Q', 'X'],
  greekMood: ['I', 'S', 'O', 'M', 'N', 'P', 'R'],
  greekCase: ['N', 'G', 'D', 'A', 'V'],
  /** Greek comparative, superlative and negative forms */
  greekDegree: ['C', 'S', 'N'],
  /** Greek indeclinable nouns and adjectives, by their whole code after the part of speech */
  greekIndeclinable: ['PRI', 'LI', 'OI', 'NUI'],
  /** Greek crasis (κἀγώ = καί + ἐγώ) */
  greekCrasis: ['K'],
} as const;

type TermGroup = keyof typeof TERMS;

function termKey(group: string, code: string): LocalizeKey {
  return `%sourceLanguageTools_morph_${group}_${code}%`;
}

/** Puts the part of speech before its analysis: `{partOfSpeech}: {analysis}` */
const ANALYSIS_KEY: LocalizeKey = '%sourceLanguageTools_morph_analysis%';

/** The localized strings that form descriptions use */
export const MORPHOLOGY_STRING_KEYS: LocalizeKey[] = [
  ANALYSIS_KEY,
  ...Object.entries(TERMS).flatMap(([group, codes]) =>
    codes.map((code: string) => termKey(group, code)),
  ),
];

const HEBREW_PRONOUN_TYPES: Readonly<Record<string, string>> = {
  d: 'demonstrative',
  f: 'indefinite',
  i: 'interrogative',
  p: 'personal',
  r: 'relative',
};

/** Greek pronoun letters other than personal (`P`), reflexive (`F`) and possessive (`S`) */
const GREEK_PRONOUN_TYPES: Readonly<Record<string, string>> = {
  D: 'demonstrative',
  R: 'relative',
  C: 'reciprocal',
  K: 'correlative',
  I: 'interrogative',
  X: 'indefinite',
  Q: 'correlativeOrInterrogative',
};

type Term = (group: TermGroup, code: string) => string | undefined;

/** Builds one description; any unknown code makes the whole description `undefined` */
class Describer {
  #isComplete = true;

  readonly #term: Term;

  readonly #localizedStrings: LanguageStrings;

  constructor(term: Term, localizedStrings: LanguageStrings) {
    this.#term = term;
    this.#localizedStrings = localizedStrings;
  }

  /** A term's abbreviation, or `''` (and the description incomplete) if the code is unknown */
  t(group: TermGroup, code: string | undefined): string {
    const text = code === undefined ? undefined : this.#term(group, code);
    if (text === undefined) this.#isComplete = false;
    return text ?? '';
  }

  /** Person, gender and number run together, as in `3ms`; any of them may be missing */
  png(person: string | undefined, gender: string | undefined, number: string | undefined): string {
    const genderText = gender ? this.t('gender', gender) : '';
    const numberText = number ? this.t('number', number) : '';
    return `${person ?? ''}${genderText}${numberText}`;
  }

  /** Case, then gender and number run together: `nom ms` */
  greekNominal(nounCase: string, number: string, gender: string | undefined): string {
    return `${this.t('greekCase', nounCase)} ${this.png(undefined, gender?.toLowerCase(), number.toLowerCase())}`;
  }

  /** `{partOfSpeech}: {parts}`, or `undefined` if any code was unknown */
  finish(partOfSpeech: string, parts: (string | undefined)[]): string | undefined {
    const name = this.t('partOfSpeech', partOfSpeech);
    if (!this.#isComplete) return undefined;
    const analysis = parts.filter((part) => part).join(' ');
    if (!analysis) return name;
    const template = this.#localizedStrings[ANALYSIS_KEY] ?? '{partOfSpeech}: {analysis}';
    return template.replace('{partOfSpeech}', name).replace('{analysis}', analysis);
  }
}

/** Hebrew `b` (used as both genders) reads as common gender */
function hebrewGender(gender: string): string {
  return gender === 'b' ? 'c' : gender;
}

function describeHebrew(morph: string, isAramaic: boolean, d: Describer): string | undefined {
  const verb = /^V(.)(.)(?:([1-3])([mfcb])([spd])|([mfcb])([spd])([acd]))?$/.exec(morph);
  if (verb) {
    const [, stemCode, conjugation, person, gender, number, nounGender, nounNumber, state] = verb;
    const stem = (isAramaic ? ARAMAIC_STEMS : HEBREW_STEMS)[stemCode];
    if (!stem) return undefined;
    return d.finish('verb', [
      stem,
      d.t('hebrewConjugation', conjugation),
      person && d.png(person, hebrewGender(gender), number),
      nounGender && d.png(undefined, hebrewGender(nounGender), nounNumber),
      state && d.t('state', state),
    ]);
  }

  if (morph === 'Np') return d.finish('noun', [d.t('hebrewNounType', 'p')]);

  const nominal = /^([NA])(.)([mfcb])([spd])([acd])$/.exec(morph);
  if (nominal) {
    const [, partOfSpeech, type, gender, number, state] = nominal;
    const isNoun = partOfSpeech === 'N';
    const isPlain = type === (isNoun ? 'c' : 'a');
    return d.finish(isNoun ? 'noun' : 'adjective', [
      isPlain ? undefined : d.t(isNoun ? 'hebrewNounType' : 'hebrewAdjectiveType', type),
      d.png(undefined, hebrewGender(gender), number),
      d.t('state', state),
    ]);
  }

  const pronoun = /^P([dfipr])(?:([123x])([mfcb])([spd]))?$/.exec(morph);
  if (pronoun) {
    const [, type, person, gender, number] = pronoun;
    return d.finish('pronoun', [
      d.t('pronounType', HEBREW_PRONOUN_TYPES[type]),
      gender && d.png(person === 'x' ? undefined : person, hebrewGender(gender), number),
    ]);
  }

  const suffix = /^S([dhnp])(?:([123])([mfcb])([spd]))?$/.exec(morph);
  if (suffix) {
    const [, type, person, gender, number] = suffix;
    return d.finish('suffix', [
      d.t('hebrewSuffixType', type),
      person && d.png(person, hebrewGender(gender), number),
    ]);
  }

  return undefined;
}

function describeGreek(morph: string, d: Describer): string | undefined {
  // The Attic-form mark is left out of the description
  const code = morph.endsWith('-ATT') ? morph.slice(0, -'-ATT'.length) : morph;
  const crasis = (flag: string | undefined) => (flag ? d.t('greekCrasis', 'K') : undefined);

  const verb = /^V-(2?[A-Z])([A-Z])([A-Z])(?:-([1-3])([SP])|-([NGDAV])([SP])([MFN]))?$/.exec(code);
  if (verb) {
    const [, tense, voice, mood, person, personNumber, nounCase, nounNumber, gender] = verb;
    return d.finish('verb', [
      d.t('greekTense', tense),
      d.t('greekVoice', voice),
      d.t('greekMood', mood),
      person && d.png(person, undefined, personNumber.toLowerCase()),
      nounCase && d.greekNominal(nounCase, nounNumber, gender),
    ]);
  }

  const indeclinable = /^([NA])-(PRI|LI|OI|NUI)$/.exec(code);
  if (indeclinable)
    return d.finish(indeclinable[1] === 'N' ? 'noun' : 'adjective', [
      d.t('greekIndeclinable', indeclinable[2]),
    ]);

  const nominal = /^([NA])-([NGDAV])([SP])([MFN])(?:-([CSN]))?$/.exec(code);
  if (nominal) {
    const [, partOfSpeech, nounCase, number, gender, degree] = nominal;
    return d.finish(partOfSpeech === 'N' ? 'noun' : 'adjective', [
      degree && d.t('greekDegree', degree),
      d.greekNominal(nounCase, number, gender),
    ]);
  }

  const personal = /^P-([12])([NGDAV])([SP])(-K)?$/.exec(code);
  if (personal) {
    const [, person, nounCase, number, flag] = personal;
    return d.finish('pronoun', [
      d.t('pronounType', 'personal'),
      d.t('greekCase', nounCase),
      d.png(person, undefined, number.toLowerCase()),
      crasis(flag),
    ]);
  }

  // Robinson's third-person personal pronoun (αὐτός), its gender sometimes left open (`P-NS-`)
  const third = /^P-([NGDAV])([SP])([MFN]|-)(-K)?$/.exec(code);
  if (third) {
    const [, nounCase, number, gender, flag] = third;
    return d.finish('pronoun', [
      d.t('pronounType', 'personal'),
      d.t('greekCase', nounCase),
      d.png('3', gender === '-' ? undefined : gender.toLowerCase(), number.toLowerCase()),
      crasis(flag),
    ]);
  }

  const reflexive = /^F-([123])([NGDAV])([SP])([MFN])$/.exec(code);
  if (reflexive) {
    const [, person, nounCase, number, gender] = reflexive;
    return d.finish('pronoun', [
      d.t('pronounType', 'reflexive'),
      d.t('greekCase', nounCase),
      d.png(person, gender.toLowerCase(), number.toLowerCase()),
    ]);
  }

  // The possessor's person and number, then the case, gender and number it agrees with
  const possessive = /^S-([12])([SP])([NGDAV])([SP])([MFN])$/.exec(code);
  if (possessive) {
    const [, person, possessorNumber, nounCase, number, gender] = possessive;
    return d.finish('pronoun', [
      d.t('pronounType', 'possessive'),
      d.png(person, undefined, possessorNumber.toLowerCase()),
      d.greekNominal(nounCase, number, gender),
    ]);
  }

  const other = /^([DRCKIXQ])-([NGDAV])([SP])([MFN])(-K)?$/.exec(code);
  if (other) {
    const [, type, nounCase, number, gender, flag] = other;
    return d.finish('pronoun', [
      d.t('pronounType', GREEK_PRONOUN_TYPES[type]),
      d.greekNominal(nounCase, number, gender),
      crasis(flag),
    ]);
  }

  return undefined;
}

/**
 * Describes a verb, noun, adjective, pronoun or suffix in abbreviations, for example "Verb: Qal
 * perf 3ms" or "Pron: pers nom 1s". `undefined` for other words and for a code that is not
 * understood, so the tooltip never shows a half-decoded form.
 */
export function describeForm(
  word: Pick<SourceWord, 'morph' | 'language'>,
  localizedStrings: LanguageStrings,
): string | undefined {
  const term: Term = (group, code) => {
    if (!TERMS[group].some((known: string) => known === code)) return undefined;
    return localizedStrings[termKey(group, code)] ?? undefined;
  };
  const describer = new Describer(term, localizedStrings);
  if (word.language === 'grc') return describeGreek(word.morph, describer);
  return describeHebrew(word.morph, word.language === 'arc', describer);
}
