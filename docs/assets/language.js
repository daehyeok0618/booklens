import nlp from './compromise/builds/three/compromise-three.mjs';

const segmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter('en', { granularity: 'sentence' })
  : null;
const wordPattern = /[a-z]+(?:[-'][a-z]+)*/gi;
const tidy = (text) => text.normalize('NFKC').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
const cleanPhrase = (text) => text.replace(/^[\s,;:.!?“”"–—]+|[\s,;:.!?“”"–—]+$/g, '');
const has = (term, tag) => term?.tags.includes(tag) ?? false;

export function splitSentences(text) {
  const parts = segmenter
    ? Array.from(segmenter.segment(text), (part) => part.segment.trim())
    : text.match(/[^.!?]+(?:[.!?]+[”"’']*|$)/g) ?? [text];
  const sentences = [];
  for (const part of parts) {
    const last = sentences.at(-1);
    if (last && /\b(?:mr|mrs|ms|dr|prof|st|rev|gen|capt|vs|etc|[A-Z])\.$/i.test(last)) {
      sentences[sentences.length - 1] = `${last} ${part.trim()}`;
    } else if (part.trim()) {
      sentences.push(part.trim());
    }
  }
  return sentences;
}

const subordinate = {
  'by the time': ['시간 부사절', '“~할 때쯤에는”이라는 뜻이에요. 이 절이 기준 시점을 정해 줍니다.'],
  when: ['시간 부사절', '“~할 때”라는 뜻이에요. 다른 사건이 일어난 시점을 알려 줍니다.'],
  while: ['시간 부사절', '시간을 나타낼 때 “~하는 동안”이라는 뜻이에요. 두 사건이 겹치는 시간을 보여 줍니다.'],
  before: ['시간 부사절', '“~하기 전에”라는 뜻이에요. 두 사건 중 어느 일이 먼저인지 알려 줍니다.'],
  after: ['시간 부사절', '“~한 뒤에”라는 뜻이에요. 주절의 일이 이 절의 사건 뒤에 일어납니다.'],
  until: ['시간 부사절', '“~할 때까지”라는 뜻이에요. 행동이나 상태가 이어지는 끝 시점을 나타냅니다.'],
  'as soon as': ['시간 부사절', '“~하자마자”라는 뜻이에요. 한 사건 직후에 다른 사건이 이어집니다.'],
  'just as': ['시간 부사절', '“막 ~하려는 때에” 또는 “바로 ~할 때”라는 뜻으로, 두 일이 맞물리는 시점을 보여 줍니다.'],
  because: ['이유 부사절', '“~했기 때문에”라는 뜻이에요. 이 절에서 다른 사건의 이유를 설명합니다.'],
  although: ['양보 부사절', '“~했지만” 또는 “~에도 불구하고”라는 뜻이에요. 이 절의 내용과 다른 결과가 이어집니다.'],
  though: ['양보 부사절', '“~했지만”이라는 뜻이에요. 서로 대비되는 내용을 연결합니다.'],
  'even though': ['양보 부사절', '“비록 ~이지만”이라는 뜻이에요. 대조나 예상 밖의 결과를 강조합니다.'],
  if: ['if절', '조건을 나타내면 “만약 ~라면”, 질문이나 판단의 내용을 이끌면 “~인지”로 읽어요.'],
  unless: ['조건 부사절', '“~하지 않는 한”이라는 뜻이에요. 주절의 내용이 성립하지 않는 조건을 나타냅니다.'],
  'even if': ['양보 조건절', '“설령 ~하더라도”라는 뜻이에요. 그 조건에서도 주절의 결과가 이어집니다.'],
  'so that': ['so that절', '목적을 나타내면 “~할 수 있도록”이라고 읽어요. 뒤 절에 행동의 목적이 나옵니다.'],
};
const subordinateCues = Object.keys(subordinate).sort((left, right) => right.length - left.length);

const verbForms = {
  'past-perfect': ['과거완료', 'had + 과거분사 형태예요. 과거의 한 시점보다 앞서 일어난 일을 나타냅니다.'],
  'present-perfect': ['현재완료', 'have/has + 과거분사 형태예요. 앞서 일어난 일을 현재의 결과나 경험과 연결합니다.'],
  'future-perfect': ['미래완료', 'will have + 과거분사 형태예요. 미래의 기준 시점까지 끝날 것으로 보는 일입니다.'],
  'past-progressive': ['과거진행', 'was/were + 동사-ing 형태예요. 과거의 한 시점에 진행 중이던 일을 나타냅니다.'],
  'present-progressive': ['현재진행', 'am/is/are + 동사-ing 형태예요. 지금 진행 중이거나 일시적인 일을 나타냅니다.'],
  'future-progressive': ['미래진행', 'will be + 동사-ing 형태예요. 미래의 한 시점에 진행 중일 일을 나타냅니다.'],
  'past-perfect-progressive': ['과거완료진행', 'had been + 동사-ing 형태예요. 과거의 기준 시점 전부터 진행되어 온 일을 나타냅니다.'],
  'present-perfect-progressive': ['현재완료진행', 'have/has been + 동사-ing 형태예요. 과거에 시작해 현재까지 이어지거나 지금 영향이 남은 행동을 나타냅니다.'],
  'modal-infinitive': ['조동사 + 동사원형', '조동사 뒤에 동사원형이 와요. 조동사는 가능성, 능력, 의무, 의지 같은 의미를 더합니다.'],
  'simple-future': ['will + 동사원형', '미래의 일이나 말하는 사람의 의지·예측을 나타내요.'],
};

const modalMeanings = {
  can: 'can은 능력이나 가능성을 나타내요.',
  could: 'could는 문맥에 따라 과거의 능력이나 가능성을 나타내요.',
  would: 'would는 문맥에 따라 가정의 결과, 과거에서 본 미래, 과거의 습관을 나타내요.',
  should: 'should는 해야 할 일이나 예상되는 일을 나타내요.',
  must: 'must는 강한 의무나 확신에 가까운 추측을 나타내요.',
  may: 'may는 가능성이나 허락을 나타내요.',
  might: 'might는 확실하지 않은 가능성을 나타내요.',
};

const reporting = /^(?:say|tell|think|believe|know|hope|realize|hear|see|assume|imagine|notice|promise|decide|admit|remember|understand|suggest|claim|report|explain|expect|fear|wish|mean|forget|find|learn|remark|insist|suppose)$/;

function grammarNotes(text, terms, verbs) {
  const notes = [];
  const add = (label, quote, description) => {
    if (quote && !notes.some((note) => note.label === label && note.quote === quote)) {
      notes.push({ label, quote: cleanPhrase(quote), description });
    }
  };
  const tokens = terms.map((term) => term.normal);
  const after = (index) => text.slice(terms[index].offset.start);
  const from = (first, end) => text.slice(terms[first].offset.start, terms[end]?.offset.start);
  const finite = (term) => has(term, 'Verb') && !has(term, 'Gerund');

  for (const [index, term] of terms.entries()) {
    const cue = subordinateCues
      .find((key) => key.split(' ').every((word, offset) => tokens[index + offset] === word));
    if (!cue || notes.some((note) => note.quote.toLowerCase().startsWith(`${cue} `))) continue;
    const cueEnd = index + cue.split(' ').length;
    const rest = after(index);
    const clause = rest.split(/[,;.!?]/, 1)[0];
    const clauseEnd = term.offset.start + clause.length;
    if (!terms.slice(cueEnd).some((candidate) => candidate.offset.start < clauseEnd && finite(candidate))) continue;
    if (cue === 'when' && has(terms[index - 1], 'Noun') && !has(terms[index - 1], 'Pronoun')) {
      add('관계부사 when', clause, '앞의 시간 표현에 이어 “~하던 때”로 읽을 수 있어요. when절이 그때 어떤 일이 있었는지 설명합니다.');
    } else {
      const [label, description] = subordinate[cue];
      add(label, clause, description);
    }
    if (index === 0 && clause.length < rest.length && rest[clause.length] === ',') {
      const main = cleanPhrase(rest.slice(clause.length + 1));
      const mainVerb = verbs.find(({ offset, verb, terms: parts }) => offset.start > clauseEnd && !verb.grammar.isInfinitive
        && !parts.some((part) => has(part, 'Gerund')));
      if (mainVerb && main) add('주절', main, '앞 절을 배경으로 삼아 이 문장의 중심 사건을 전합니다.');
    }
  }

  const result = /\bso\s+((?:[a-z’-]+\s+){1,4})that\b/i.exec(text);
  if (result && !/\b(?:[Ii]|he|she|we|they|you|it)\b/.test(result[1])) {
    add('결과 구문', result[0], 'so와 that 사이에 정도를 나타내는 말이 있어요. “너무 ~해서 …하다”로 연결해 읽습니다.');
  }

  for (const { text: phrase, verb } of verbs) {
    const auxiliary = verb.auxiliary?.toLowerCase() ?? '';
    const grammar = verb.grammar;
    if (grammar.passive) {
      if (/^had\s+been\b/.test(auxiliary)) {
        add('과거완료 수동태', phrase.replace(/\s+never$/i, ''), 'had been + 과거분사 형태예요. 주어가 과거의 기준 시점보다 앞서 그 행동을 받았습니다.');
      } else {
        add('수동태', phrase, 'be동사와 과거분사가 쓰였어요. 주어에 가해진 행동이나 그 결과에 초점을 둡니다.');
      }
    } else if (Object.hasOwn(verbForms, grammar.form)) {
      const [label, description] = verbForms[grammar.form];
      add(label, phrase, modalMeanings[auxiliary] ? `조동사 뒤에 동사원형이 와요. ${modalMeanings[auxiliary]}` : description);
    }
  }

  for (const [index, term] of terms.entries()) {
    const next = terms[index + 1];
    const previous = terms[index - 1];
    if (['that', 'which', 'who', 'whom', 'whose'].includes(term.normal) && previous && next) {
      const nearby = verbs.find(({ terms: parts }) => parts.at(-1)?.offset.start === previous.offset.start);
      if (term.normal === 'that' && nearby && reporting.test(nearby.verb.infinitive)) {
        add('내용을 이끄는 that절', after(index), 'that 뒤의 절 전체가 앞 동사에 연결돼요. 무엇을 말했거나 생각했는지 그 내용을 채워 줍니다.');
      } else if ((has(previous, 'Noun') || term.normal === 'which') && !has(previous, 'Pronoun')
        && terms.slice(index + 1).some(finite)) {
        add('관계절', after(index), `“${term.normal}”으로 시작하는 절이 앞 명사나 앞 문장의 내용을 더 자세히 설명해요.`);
      }
    }
    if (term.normal === 'to' && has(next, 'Infinitive')) {
      add('to부정사', from(index, index + 2), 'to + 동사원형 형태예요. 앞말의 내용을 채우거나 행동의 목적을 나타낼 수 있습니다.');
    }
    if (has(term, 'Gerund') && previous && /,\s*$/.test(text.slice(previous.offset.start, term.offset.start))) {
      add('분사구문', after(index), '쉼표 뒤의 동사-ing 구가 앞 절의 주어가 함께 한 행동이나 상황을 덧붙여요.');
    }
    if (['but', 'yet'].includes(term.normal) && has(term, 'Conjunction')
      && terms.slice(0, index).some(finite) && terms.slice(index + 1).some(finite)) {
      add('대조를 잇는 접속사', after(index), '“하지만”이라는 뜻이에요. 앞 절과 대조되거나 예상 밖인 내용을 뒤에 이어요.');
    }
  }

  if (!notes.length && verbs.length) {
    const main = verbs.find(({ verb, terms: parts }) => !verb.grammar.isInfinitive
      && !parts.some((part) => has(part, 'Gerund')) && verb.grammar.tense);
    if (main?.verb.grammar.form === 'simple-past') {
      add('단순과거', main.text, '동사의 과거형으로 이야기 속 과거의 사건이나 상태를 나타냅니다.');
    } else if (main?.verb.grammar.form === 'simple-present') {
      add('단순현재', main.text, '현재의 상태, 반복되는 행동, 일반적인 사실 등을 나타내는 형태예요.');
    }
  }
  return notes.slice(0, 5);
}

const phrases = new Map([
  ['by the time', ['~할 때쯤에는']], ['as soon as', ['~하자마자']], ['even though', ['비록 ~이지만']],
  ['after dark', ['해가 진 뒤에']], ['low tide', ['간조, 물이 가장 많이 빠진 때']], ['fishing boat', ['어선, 고깃배']],
  ['pick up', ['집어 들다', '태우러 가다', '익히다']], ['call out', ['큰 소리로 부르다, 외치다']],
  ['get back', ['돌아오다', '되찾다']], ['come in', ['들어오다', '(밀물이) 밀려오다']], ['go out', ['나가다', '(불이) 꺼지다']],
  ['look up', ['올려다보다', '찾아보다']], ['give up', ['포기하다']], ['find out', ['알아내다']], ['figure out', ['이해하다', '해결하다']],
  ['turn away', ['시선을 돌리다, 돌아서다', '돌려보내다, 거절하다']], ['look after', ['돌보다']], ['run into', ['우연히 만나다', '(문제에) 맞닥뜨리다', '충돌하다']],
  ['put off', ['미루다']], ['take off', ['벗다', '이륙하다']], ['carry on', ['계속하다']], ['make up', ['지어내다', '화해하다', '구성하다']],
  ['catch one’s breath', ['숨을 고르다']], ['be about to', ['막 ~하려 하다']], ['be supposed to', ['~하기로 되어 있다']],
  ['thou art', ['(옛 용법) 너는 ~이다']], ['art thou', ['(옛 용법) 너는 ~이니? · are you']],
]);

const separable = new Set(['pick up', 'put off', 'take off', 'look up', 'give up', 'make up']);
const beForms = /^(?:am|are|is|was|were|be|been)$/;
const personal = /^(?:it|them|him|her|me|us|you)$/;
const possessive = /^(?:my|your|his|her|its|our|their)$/;
const dictionaryCache = new Map();
let senseDictionary;
const dictionaryParts = new Map([
  ['noun', '명사'], ['verb', '동사'], ['adj', '형용사'], ['adv', '부사'], ['pron', '대명사'],
  ['prep', '전치사'], ['conj', '접속사'], ['det', '한정사'], ['name', '고유명사'], ['article', '관사'],
  ['num', '수사'], ['intj', '감탄사'], ['phrase', '표현'], ['proverb', '속담'], ['abbrev', '약어'],
  ['prefix', '접두사'], ['suffix', '접미사'], ['symbol', '기호'],
]);
const inflectionMeanings = new Map([
  ['am', '~이다, ~에 있다'], ['is', '~이다, ~에 있다'], ['are', '~이다, ~에 있다'],
  ['was', '~이었다, ~에 있었다'], ['were', '~이었다, ~에 있었다'],
  ['can', '~할 수 있다'], ['could', '~할 수 있었다, ~일 수도 있다'], ['might', '~일지도 모른다'],
  ['must', '~해야 한다, 틀림없이 ~이다'], ['would', '~하곤 했다, ~할 것이다, ~할 텐데'],
  ['should', '~해야 한다, ~할 것으로 예상된다'], ['may', '~일 수 있다, ~해도 된다'],
]);
const commonMeanings = new Map([
  ['harbor:명사', ['항구, 항만', '피난처']], ['harbour:명사', ['항구, 항만', '피난처']], ['harbor:동사', ['숨겨 주다', '(감정을) 품다']],
  ['post:명사', ['기둥', '우편', '직책', '게시물']], ['pier:명사', ['부두, 잔교', '(교량의) 교각']], ['clatter:명사', ['달그락거리는 소리']],
  ['still:형용사', ['움직이지 않는, 고요한']], ['still:부사', ['여전히, 아직도', '그럼에도']], ['reflection:명사', ['비친 모습, 반사', '성찰, 깊은 생각']],
  ['light:명사', ['빛, 불빛', '조명']], ['light:형용사', ['가벼운', '밝은']], ['light:동사', ['불을 붙이다', '비추다']],
  ['watch:명사', ['손목시계', '감시']], ['watch:동사', ['지켜보다', '시청하다']], ['bank:명사', ['은행', '둑이나 강기슭']],
  ['present:명사', ['현재', '선물']], ['present:형용사', ['현재의', '참석한']], ['present:동사', ['제시하다', '발표하다']],
  ['record:명사', ['기록', '음반']], ['record:동사', ['기록하다', '녹음하다']], ['run:동사', ['달리다', '운영하다', '작동하다']],
  ['lead:명사', ['선두', '단서', '납']], ['lead:동사', ['이끌다', '이어지다']], ['damp:형용사', ['약간 젖은, 축축한']],
  ['left:형용사', ['왼쪽의', '남은']], ['right:형용사', ['오른쪽의', '올바른']], ['right:명사', ['오른쪽', '권리']],
  ['free:형용사', ['자유로운', '무료의', '(손 등이) 비어 있는']],
]);
const archaicMeanings = new Map([
  ['thou', ['(옛 용법) 너, 그대 · 주어 자리에 쓰는 단수 you']],
  ['thee', ['(옛 용법) 너를, 너에게 · 목적어 자리에 쓰는 단수 you']],
  ['thy', ['(옛 용법) 너의 · 명사 앞에 쓰는 your']],
  ['thine', ['(옛 용법) 너의 것 · yours', '(옛 용법) 모음으로 시작하는 명사 앞에서 thy 대신 쓰는 형태']],
  ['ye', ['(옛 용법) 너희, 여러분 · 복수 주어로 쓰인 you']],
  ['hath', ['(옛 용법) has · he, she, it 등에 쓰는 have의 형태']],
  ['hast', ['(옛 용법) have · 주어가 thou일 때 쓰는 형태']],
  ['doth', ['(옛 용법) does · he, she, it 등에 쓰는 do의 형태']],
  ['dost', ['(옛 용법) do · 주어가 thou일 때 쓰는 형태']],
  ['didst', ['(옛 용법) did · 주어가 thou일 때 쓰는 과거 형태']],
  ['shalt', ['(옛 용법) shall · 주어가 thou일 때 쓰는 형태']],
  ['wilt', ['(옛 용법) will · 주어가 thou일 때 쓰는 형태']],
  ['whence', ['어디에서, 어디로부터', '어떤 근원에서, 그로부터']],
  ['wherefore', ['(옛 용법) 왜, 무슨 이유에서', '(옛 용법) 그러므로, 그렇기 때문에']],
  ['ere', ['(옛 용법) ~하기 전에, ~보다 먼저']],
]);

function partOfSpeech(term) {
  for (const [tag, label] of [
    ['Modal', '조동사'], ['Pronoun', '대명사'], ['ProperNoun', '고유명사'], ['Verb', '동사'],
    ['Adverb', '부사'], ['Adjective', '형용사'], ['Noun', '명사'], ['Preposition', '전치사'],
    ['Conjunction', '접속사'], ['Determiner', '한정사'],
  ]) {
    if (has(term, tag)) return label;
  }
  return '';
}

function vocabulary(text, terms, verbs) {
  const roots = new Map();
  for (const { terms: parts, verb } of verbs) {
    const root = parts.find((term) => term.normal === verb.root);
    if (root && /^[a-z]+(?:-[a-z]+)*$/i.test(verb.infinitive)) roots.set(root.offset.start, verb.infinitive);
  }
  const tagsByOffset = new Map(terms.map((term) => [term.offset.start, term]));
  const tokens = Array.from(text.matchAll(wordPattern), (match) => {
    const surface = match[0];
    const normal = surface.toLowerCase();
    const term = tagsByOffset.get(match.index);
    const plural = has(term, 'Plural') ? nlp(`the ${surface}`).nouns().toSingular().lastTerms().out('normal') : '';
    const lemma = roots.get(match.index) || plural || normal;
    const key = lemma.toLowerCase();
    return { surface, normal, key, pos: partOfSpeech(term), start: match.index };
  });

  const expressions = [];
  for (const [index, token] of tokens.entries()) {
    const next = tokens[index + 1];
    const third = tokens[index + 2];
    if (!next || /[,;:.!?]/.test(text.slice(token.start + token.surface.length, next.start))) continue;
    const choices = [
      [third && `${token.key} ${next.normal} ${third.normal}`, third],
      [third && token.key === 'catch' && possessive.test(next.normal) && third.normal === 'breath' ? 'catch one’s breath' : '', third],
      [third && beForms.test(token.normal) ? `be ${next.normal} ${third.normal}` : '', third],
      [third && personal.test(next.normal) && separable.has(`${token.key} ${third.normal}`) ? `${token.key} ${third.normal}` : '', third],
      [`${token.key} ${next.normal}`, next],
    ];
    for (const [key, end] of choices) {
      if (key && phrases.has(key) && !expressions.some((entry) => entry.key === key)) {
        const surface = text.slice(token.start, end.start + end.surface.length);
        if (/[,;:.!?]/.test(surface)) continue;
        expressions.push({ key, surface, pos: '표현' });
        break;
      }
    }
  }
  const expressionWords = new Set(expressions.flatMap(({ surface }) => surface.toLowerCase().match(wordPattern) ?? []));
  const interesting = tokens.filter(({ pos, surface, normal }) => surface.length > 2 && !expressionWords.has(normal)
    && ['동사', '명사', '형용사', '부사'].includes(pos)
    && !/^(?:be|has|had|have|was|were|been|are|will|did|does|very|still|last|first|then|than|this|that)$/.test(normal));
  const ranked = [...interesting].sort((a, b) => {
    const score = (item) => Math.min(item.key.length, 9) + (item.pos === '명사' ? 2 : 0);
    return score(b) - score(a);
  });
  return { tokens, highlights: Array.from(new Map([...expressions, ...ranked].map((entry) => [entry.key, entry])).values()).slice(0, 7) };
}

export function explain(text) {
  const normalized = tidy(text);
  const doc = nlp(normalized);
  const terms = doc.json({ offset: true }).flatMap((result) => result.terms).filter((term) => term.normal && term.offset);
  const verbs = doc.verbs().json({ offset: true }).filter((result) => result.verb?.grammar && result.offset);
  return { notes: grammarNotes(normalized, terms, verbs), ...vocabulary(normalized, terms, verbs) };
}

async function lookup(key) {
  const shard = /^[a-z]/.test(key) ? key[0] : '_';
  if (!dictionaryCache.has(shard)) {
    const request = fetch(new URL(`./dictionary/${shard}.json`, import.meta.url))
      .then((response) => {
        if (!response.ok) throw new Error('Dictionary data unavailable');
        return response.json();
      })
      .catch((error) => {
        dictionaryCache.delete(shard);
        throw error;
      });
    dictionaryCache.set(shard, request);
  }
  const data = await dictionaryCache.get(shard);
  return Object.hasOwn(data, key) ? data[key] : '';
}

function lookupSenses() {
  senseDictionary ??= fetch(new URL('./dictionary/senses.json', import.meta.url))
    .then((response) => {
      if (!response.ok) throw new Error('Dictionary senses unavailable');
      return response.json();
    })
    .catch(() => {
      senseDictionary = undefined;
      return {};
    });
  return senseDictionary;
}

function splitMeanings(text) {
  return text.split(/\s*[,;]\s*(?![^()]*\))/).filter(Boolean);
}

export async function define(entry) {
  if (entry.senses) return entry;
  const { key, normal, pos } = entry;
  const dictionary = await lookupSenses();
  const existing = Object.hasOwn(dictionary, key) ? dictionary[key] : null;
  const lookupKey = !existing && normal && Object.hasOwn(dictionary, normal) ? normal : key;
  const supplemental = existing ?? (Object.hasOwn(dictionary, lookupKey) ? dictionary[lookupKey] : []);
  const groups = new Map();
  const add = (label, meanings) => {
    if (!meanings.length) return;
    const items = groups.get(label) ?? new Map();
    for (const meaning of meanings) {
      const plain = meaning.replace(/[.。]$/, '').trim();
      if (plain) items.set(plain, plain);
    }
    groups.set(label, items);
  };

  const historical = archaicMeanings.get(normal);
  const inflected = (pos === '조동사' || key === 'be') && inflectionMeanings.get(normal);
  const common = commonMeanings.get(`${key}:${pos}`);
  const useCommon = common && !supplemental.some(([part, ...meanings]) => dictionaryParts.get(part) === pos && meanings.length > common.length);
  const expression = pos === '표현' && phrases.get(key);
  if (historical) add('옛 용법', historical);
  if (expression) add('표현', expression);
  if (inflected) add(pos || '동사', splitMeanings(inflected));
  if (useCommon) add(pos, common);
  if (!historical) {
    for (const [part, ...meanings] of supplemental) {
      const label = dictionaryParts.get(part) || '사전 뜻';
      if (label === pos && useCommon) continue;
      if (expression && meanings.length < 2) continue;
      add(expression ? '표현' : label, meanings);
    }
  }

  if (!groups.size || (pos && !groups.has(pos) && !historical)) {
    const fallback = await lookup(key) || (normal && key !== normal ? await lookup(normal) : '');
    if (fallback && !Array.from(groups.values()).some((items) => items.has(fallback))) add('기본 사전', splitMeanings(fallback));
  }

  const senses = Array.from(groups, ([label, items]) => ({ label, meanings: [...items.values()] }));
  const preferred = senses.find((group) => group.label === '옛 용법')
    ?? senses.find((group) => group.label === pos)
    ?? senses.find((group) => group.label === '기본 사전')
    ?? senses[0];
  if (preferred && senses[0] !== preferred) {
    senses.splice(senses.indexOf(preferred), 1);
    senses.unshift(preferred);
  }
  return { ...entry, meaning: preferred?.meanings.slice(0, 2).join(' · ') ?? '', senses };
}
