import { demoPages, demoTitle } from './demo.js';
import { define, explain } from './language.js';
import { drawPage, layoutPage, openDocument } from './pdf.js';

const byId = (id) => document.getElementById(id);
const icons = {
  logo: '<path d="M12 8c-2.5-2-5.4-2.4-9-1.6v12.1c3.6-.8 6.5-.4 9 1.6 2.5-2 5.4-2.4 9-1.6V6.4c-3.6-.8-6.5-.4-9 1.6v12.1M17.8 2v4m-2-2h4"/>',
  book: '<path d="M12 6.5C9 4.3 6 4 3 4.9v14c3-.9 6-.6 9 1.6 3-2.2 6-2.5 9-1.6v-14c-3-.9-6-.6-9 1.6Zm0 0v14"/>',
  upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.3 2.5 7.3 7.5 9.5 5-2.2 7.5-5.2 7.5-9.5V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  lines: '<path d="M4 6h16M4 12h16M4 18h11"/>',
  file: '<path d="M6 3h8l4 4v14H6V3Zm8 0v5h4M9 12h6m-6 4h6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  spark: '<path d="M12 3 13.8 9.2 20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3Zm6 14v4m-2-2h4M5 3v4M3 5h4"/>',
  structure: '<path d="M5 5h14v5H5V5Zm7 5v4m-5 5v-5h10v5M4 19h6m4 0h6"/>',
  bookmark: '<path d="M6 4h12v16l-6-4-6 4V4Z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
};

function putIcon(node, name) {
  node.dataset.icon = name;
  node.setAttribute('aria-hidden', 'true');
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
  return node;
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

function withIcon(node, name) {
  node.prepend(putIcon(element('span'), name));
  return node;
}

for (const node of document.querySelectorAll('[data-icon]')) putIcon(node, node.dataset.icon);

const storage = {
  read(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(`booklens:${key}`)) ?? fallback;
    } catch {
      return fallback;
    }
  },
  write(key, value) {
    try {
      localStorage.setItem(`booklens:${key}`, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

const reader = byId('reader-body');
const fileInput = byId('pdf-file');
const tabAnalysis = byId('analysis-tab');
const tabVocabulary = byId('vocabulary-tab');
const analysisPanel = byId('analysis-panel');
const vocabularyPanel = byId('vocabulary-panel');
const companion = byId('companion-content');
const sheet = byId('mobile-companion');
const toast = byId('toast');
const mobile = matchMedia('(max-width: 730px)');
const saved = storage.read('words', []);
const savedWords = new Map(Array.isArray(saved) ? saved.map((entry) => [entry.key, entry]) : []);

const state = {
  title: demoTitle,
  mode: 'read',
  page: 1,
  total: demoPages.length,
  pdf: null,
  source: null,
  fontSize: Math.max(17, Math.min(29, Number(storage.read('font', 21)) || 21)),
};
let pageRender;
let loadToken = 0;
let pendingDocument;
let analysisToken = 0;
let detailToken = 0;
let activeSentence;
let toastTimer;

function fileStatus(message, error = false) {
  const status = byId('file-status');
  status.hidden = !message;
  status.classList.toggle('error', error);
  status.textContent = message;
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  (sheet.open ? sheet : document.body).append(toast);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = window.setTimeout(() => { toast.hidden = true; }, 2400);
}

function dockCompanion() {
  if (mobile.matches) {
    sheet.append(companion);
  } else {
    if (sheet.open) sheet.close();
    byId('desktop-companion').append(companion);
  }
}

function switchTab(showVocabulary, openSheet = false) {
  tabAnalysis.setAttribute('aria-selected', String(!showVocabulary));
  tabVocabulary.setAttribute('aria-selected', String(showVocabulary));
  tabAnalysis.tabIndex = showVocabulary ? -1 : 0;
  tabVocabulary.tabIndex = showVocabulary ? 0 : -1;
  analysisPanel.hidden = showVocabulary;
  vocabularyPanel.hidden = !showVocabulary;
  if (openSheet && mobile.matches && !sheet.open) sheet.showModal();
}

function syncBook() {
  byId('book-title').textContent = state.title;
  byId('book-title').lang = state.pdf ? '' : 'en';
  byId('book-type').textContent = state.pdf ? '내 PDF' : '샘플 원서';
  byId('pdf-mode').hidden = !state.pdf;
  byId('page-total').textContent = state.total;
  byId('page-number').max = state.total;
  byId('page-number').value = state.page;
  byId('prev-page').disabled = state.page === 1;
  byId('next-page').disabled = state.page === state.total;
  byId('reading-progress').style.width = `${state.page / state.total * 100}%`;
  for (const mode of ['read', 'pdf']) {
    const button = byId(`${mode}-mode`);
    button.classList.toggle('selected', state.mode === mode);
    button.setAttribute('aria-pressed', String(state.mode === mode));
  }
  byId('reader-tools').hidden = state.mode === 'pdf';
  reader.classList.toggle('is-pdf', state.mode === 'pdf');
  reader.style.setProperty('--reader-font-size', `${state.fontSize}px`);
  byId('text-smaller').disabled = state.fontSize <= 17;
  byId('text-larger').disabled = state.fontSize >= 29;
}

function message(title, detail, icon = 'info') {
  const box = element('div', 'reader-message');
  box.append(putIcon(element('span'), icon), element('h2', '', title));
  if (detail) box.append(element('p', '', detail));
  return box;
}

function emptyState(title, text) {
  const node = element('div', 'empty-state');
  node.append(element('strong', '', title), element('p', '', text));
  return node;
}

function resetAnalysis() {
  ++analysisToken;
  ++detailToken;
  activeSentence = undefined;
  analysisPanel.replaceChildren(emptyState('문장을 골라 보세요', '본문의 문장을 누르면 한국어 문법 설명과 단어 뜻이 여기에 나와요.'));
}

function neighboringSentences(sentences, index) {
  return { previous: sentences[index - 1], next: sentences[index + 1] };
}

function renderText(data, autoSelect) {
  const page = element('article', 'reading-text');
  page.lang = 'en';
  if (data.label) page.append(element('div', 'chapter-label', data.label));
  if (data.heading) page.append(element('h2', '', data.heading));
  const sentencesOnPage = data.paragraphs.flat();
  let sentenceIndex = 0;
  let first;
  for (const sentences of data.paragraphs) {
    const paragraph = element('p');
    for (const sentence of sentences) {
      const index = sentenceIndex++;
      if (paragraph.childNodes.length) paragraph.append(' ');
      if (!/[a-zA-Z]{2}/.test(sentence)) {
        paragraph.append(sentence);
        continue;
      }
      const trigger = element('span', 'sentence', sentence);
      trigger.setAttribute('role', 'button');
      trigger.tabIndex = 0;
      trigger.setAttribute('aria-pressed', 'false');
      const context = neighboringSentences(sentencesOnPage, index);
      const activate = () => analyze(sentence, trigger, true, context);
      trigger.addEventListener('click', activate);
      trigger.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          activate();
        }
      });
      paragraph.append(trigger);
      first ??= { sentence, trigger, context };
    }
    page.append(paragraph);
  }
  reader.replaceChildren(page);
  if (autoSelect && first && !mobile.matches) void analyze(first.sentence, first.trigger, false, first.context);
}

function showNoText(data) {
  const box = message('읽기 모드에 표시할 내용이 없어요', '스캔 이미지나 표지일 수 있어요. PDF 원본에서 확인해 보세요.', 'file');
  if (data.heading) box.prepend(element('p', '', data.heading));
  const original = withIcon(element('button', 'button outlined', 'PDF 원본 보기'), 'file');
  original.type = 'button';
  original.addEventListener('click', () => setMode('pdf'));
  box.append(original);
  reader.replaceChildren(box);
}

function selectionIn(layer) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || selection.isCollapsed) return '';
  const range = selection.getRangeAt(0);
  if (!layer.contains(range.commonAncestorContainer)) return '';
  const text = selection.toString().replace(/\s+/g, ' ').trim();
  return /[a-zA-Z]{2}/.test(text) ? text : '';
}

async function renderOriginal(page, signal) {
  const bar = element('div', 'pdf-selection-bar');
  bar.append(element('span', '', '원문에서 글자를 선택해 해설을 볼 수 있어요.'));
  const action = element('button', 'button outlined', '선택한 문장 해설');
  action.type = 'button';
  action.disabled = true;
  bar.append(action);
  const paper = element('div', 'pdf-paper');
  paper.setAttribute('aria-label', `PDF ${state.page}페이지`);
  reader.replaceChildren(bar, paper);
  const layer = await drawPage(page, paper, signal);
  let selected = '';
  let sentencesOnPage;
  let selectionRequest = 0;
  document.addEventListener('selectionchange', () => {
    selected = selectionIn(layer);
    action.disabled = !selected;
  }, { signal });
  action.addEventListener('pointerdown', (event) => {
    if (selected) event.preventDefault();
  });
  action.addEventListener('click', async () => {
    const excerpt = selected;
    if (!excerpt) return;
    if (excerpt.length > 1200) {
      showToast('해설할 문장 한두 개만 선택해 주세요.');
      return;
    }
    const request = ++selectionRequest;
    sentencesOnPage ??= page.getTextContent()
      .then((text) => layoutPage(text, page.view).paragraphs.flat())
      .catch(() => []);
    const sentences = await sentencesOnPage;
    if (signal.aborted || request !== selectionRequest) return;
    const normalize = (text) => text.normalize('NFKC').replace(/\s+/g, ' ').trim();
    const snippet = normalize(excerpt);
    const index = sentences.findIndex((sentence) => normalize(sentence).includes(snippet));
    const context = index < 0 ? {} : neighboringSentences(sentences, index);
    if (index >= 0 && normalize(sentences[index]) !== snippet) context.fullSentence = sentences[index];
    void analyze(excerpt, null, true, context);
  });
}

async function showPage({ autoSelect = false, preserveAnalysis = false } = {}) {
  pageRender?.abort();
  pageRender = new AbortController();
  const { signal } = pageRender;
  syncBook();
  if (!preserveAnalysis) resetAnalysis();
  if (!state.pdf) {
    renderText(demoPages[state.page - 1], autoSelect);
    reader.setAttribute('aria-busy', 'false');
    return;
  }
  const { pdf, page, mode } = state;
  reader.setAttribute('aria-busy', 'true');
  reader.replaceChildren(message('페이지를 여는 중이에요', ''));
  try {
    const current = await pdf.getPage(page);
    if (signal.aborted) return;
    if (mode === 'pdf') {
      await renderOriginal(current, signal);
    } else {
      const data = layoutPage(await current.getTextContent(), current.view);
      if (signal.aborted) return;
      if (data.paragraphs.length) renderText(data, false);
      else showNoText(data);
    }
  } catch (error) {
    if (signal.aborted) return;
    console.warn('Could not render PDF page', error);
    const box = message('이 페이지를 불러오지 못했어요', '다시 시도하거나 다른 보기 모드를 선택해 보세요.');
    const retry = element('button', 'button outlined', '다시 시도');
    retry.type = 'button';
    retry.addEventListener('click', () => void showPage());
    box.append(retry);
    reader.replaceChildren(box);
  } finally {
    if (!signal.aborted) reader.setAttribute('aria-busy', 'false');
  }
}

function turnPage(page, scroll = true) {
  if (!Number.isInteger(page) || page < 1 || page > state.total || page === state.page) return;
  state.page = page;
  if (state.pdf?.fingerprints[0]) storage.write(`page:${state.pdf.fingerprints[0]}`, page);
  void showPage();
  if (scroll) reader.closest('.reader').scrollIntoView({ block: 'start' });
}

function setMode(mode) {
  if (state.mode === mode) return;
  state.mode = mode;
  void showPage({ preserveAnalysis: true });
}

function disposeDocument(task) {
  if (task) void task.destroy().catch((error) => console.warn('Could not close PDF', error));
}

function showSample() {
  ++loadToken;
  disposeDocument(pendingDocument);
  pendingDocument = null;
  const previous = state.source;
  Object.assign(state, { title: demoTitle, mode: 'read', page: 1, total: demoPages.length, pdf: null, source: null });
  fileStatus('');
  void showPage({ autoSelect: true });
  disposeDocument(previous);
}

async function loadPdf(file) {
  if (!file) return;
  const token = ++loadToken;
  disposeDocument(pendingDocument);
  pendingDocument = null;
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') {
    fileStatus('PDF 파일을 선택해 주세요.', true);
    return;
  }
  fileStatus('PDF를 여는 중이에요…');
  let task;
  try {
    const data = new Uint8Array(await file.arrayBuffer());
    if (token !== loadToken) return;
    task = await openDocument(data);
    if (token !== loadToken) {
      disposeDocument(task);
      return;
    }
    pendingDocument = task;
    const pdf = await task.promise;
    if (token !== loadToken) return;
    const previous = state.source;
    const remembered = Number(storage.read(`page:${pdf.fingerprints[0]}`, 1));
    const page = Number.isInteger(remembered) && remembered >= 1 && remembered <= pdf.numPages ? remembered : 1;
    Object.assign(state, { title: file.name.replace(/\.pdf$/i, ''), mode: 'read', page, total: pdf.numPages, pdf, source: task });
    pendingDocument = null;
    fileStatus('');
    void showPage();
    disposeDocument(previous);
  } catch (error) {
    if (token !== loadToken) return;
    pendingDocument = null;
    disposeDocument(task);
    fileStatus(error.name === 'PasswordException'
      ? '비밀번호가 걸린 PDF예요. 암호를 푼 파일을 열어 주세요.'
      : 'PDF를 열 수 없어요. 파일이 손상되지 않았는지 확인해 주세요.', true);
  }
}

function syncBookmarks() {
  for (const count of [byId('vocabulary-count'), byId('mobile-count')]) {
    count.hidden = savedWords.size === 0;
    count.textContent = savedWords.size;
  }
  for (const button of analysisPanel.querySelectorAll('[data-save-key]')) {
    const saved = savedWords.has(button.dataset.saveKey);
    const label = `${button.dataset.saveKey} ${saved ? '단어장에서 빼기' : '단어장에 담기'}`;
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', label);
    button.title = label;
  }
}

function toggleWord(entry, context) {
  const existing = savedWords.has(entry.key);
  if (existing) savedWords.delete(entry.key);
  else savedWords.set(entry.key, { key: entry.key, pos: entry.pos, meaning: entry.meaning, senses: entry.senses, context });
  const persisted = storage.write('words', [...savedWords.values()]);
  renderSaved();
  syncBookmarks();
  showToast(!persisted ? '이 브라우저의 저장 공간에 접근할 수 없어요.' : existing ? '단어장에서 뺐어요.' : '단어장에 담았어요.');
}

function saveButton(entry, context) {
  const button = withIcon(element('button', 'icon-button save-word'), 'bookmark');
  button.type = 'button';
  button.dataset.saveKey = entry.key;
  button.addEventListener('click', () => toggleWord(entry, context));
  return button;
}

function renderSaved() {
  if (!savedWords.size) {
    vocabularyPanel.replaceChildren(emptyState('아직 담은 단어가 없어요', '단어 옆 책갈피를 누르면 이 브라우저의 단어장에 저장돼요.'));
    return;
  }
  const list = element('ul', 'saved-list');
  for (const entry of [...savedWords.values()].reverse()) {
    const item = element('li', 'saved-item');
    const copy = element('div');
    const word = element('p', 'word-word', entry.key);
    word.lang = 'en';
    copy.append(word, element('p', 'saved-meaning', entry.meaning));
    const count = meaningCount(entry);
    if (count > 1) {
      const details = element('details', 'saved-senses');
      details.append(element('summary', '', `뜻 ${count}개 보기`), meaningGroups(entry.senses));
      copy.append(details);
    }
    const context = element('p', 'saved-context', entry.context);
    context.lang = 'en';
    copy.append(context);
    const remove = withIcon(element('button', 'icon-button'), 'close');
    remove.type = 'button';
    remove.title = '단어장에서 빼기';
    remove.setAttribute('aria-label', `${entry.key} 단어장에서 빼기`);
    remove.addEventListener('click', () => {
      toggleWord(entry);
      (vocabularyPanel.querySelector('button') || vocabularyPanel).focus();
    });
    item.append(copy, remove);
    list.append(item);
  }
  vocabularyPanel.replaceChildren(list);
}

function grammarList(notes) {
  const list = element('ul', 'grammar-list');
  for (const note of notes) {
    const item = element('li', 'grammar-item');
    const phrase = element('div', 'grammar-quote', note.quote);
    phrase.lang = 'en';
    item.append(element('div', 'grammar-label', note.label), phrase, element('p', '', note.description));
    list.append(item);
  }
  return list;
}

function meaningCount(entry) {
  return entry.senses?.reduce((count, group) => count + group.meanings.length, 0) ?? 0;
}

function meaningGroups(groups) {
  const senses = element('div', 'meaning-groups');
  for (const group of groups) {
    const section = element('section', 'meaning-group');
    section.append(element('h4', 'word-tag', group.label));
    if (group.meanings.length === 1) {
      section.append(element('p', '', group.meanings[0]));
    } else {
      const list = element('ol', 'meaning-list');
      for (const meaning of group.meanings) list.append(element('li', '', meaning));
      section.append(list);
    }
    senses.append(section);
  }
  return senses;
}

function chatgptQuestion(sentence, { previous, fullSentence, next }) {
  const text = [
    '영어 원서의 아래 선택 부분을 한국어로 설명해 주세요. 앞뒤 문장은 문맥으로만 참고해 주세요.',
    '',
    `선택한 부분\n${sentence.slice(0, 1200)}`,
  ];
  if (fullSentence) text.push('', `선택 부분이 포함된 전체 문장\n${fullSentence.slice(0, 1200)}`);
  if (previous) text.push('', `앞 문장\n${previous.slice(-450)}`);
  if (next) text.push('', `뒤 문장\n${next.slice(0, 450)}`);
  text.push('',
    '1. 주어, 중심 동사, 절의 관계와 어느 말이 무엇을 꾸미는지 원문을 인용해 짚어 주세요.',
    '2. 고어·옛 표현, 도치, 생략이 있다면 현대 영어 형태나 어순과 비교해 설명해 주세요. 해석이 여러 가지면 가능한 해석과 근거를 밝혀 주세요.',
    '3. 주요 단어·표현의 일반적인 뜻과 여기서 가장 잘 맞는 뜻을 알려 주고, 구조를 살린 직역과 자연스러운 한국어 해석을 적어 주세요.');
  return text.join('\n');
}

function chatgptHelp(sentence, context) {
  const help = element('div', 'chatgpt-help');
  const copy = withIcon(element('button', 'button outlined', '질문 복사'), 'spark');
  copy.type = 'button';
  const previewToggle = element('button', 'text-button', '질문 보기');
  previewToggle.type = 'button';
  previewToggle.setAttribute('aria-expanded', 'false');
  previewToggle.setAttribute('aria-controls', 'chatgpt-preview');
  const toolbar = element('div', 'chatgpt-toolbar');
  toolbar.append(copy, previewToggle);

  const preview = element('div', 'chatgpt-preview');
  preview.id = 'chatgpt-preview';
  preview.hidden = true;
  const question = element('textarea', 'chatgpt-question');
  question.value = chatgptQuestion(sentence, context);
  question.readOnly = true;
  question.rows = 5;
  question.setAttribute('aria-label', 'ChatGPT에 붙여넣을 질문');
  const status = element('p', 'chatgpt-status');
  status.setAttribute('role', 'status');
  function setPreview(opened) {
    preview.hidden = !opened;
    previewToggle.textContent = opened ? '질문 닫기' : '질문 보기';
    previewToggle.setAttribute('aria-expanded', String(opened));
  }

  function selectQuestion() {
    setPreview(true);
    question.focus();
    question.select();
    status.textContent = '질문이 선택됐어요. 복사한 뒤 ChatGPT에 붙여넣으세요.';
  }

  previewToggle.addEventListener('click', () => setPreview(preview.hidden));
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(question.value);
      status.textContent = '복사했어요. 쓰던 ChatGPT 대화에 붙여넣으세요.';
    } catch {
      selectQuestion();
    }
  });

  preview.append(question);
  help.append(toolbar, status, preview);
  return help;
}

async function showDefinition(entry, context, target, token, trigger) {
  const request = ++detailToken;
  for (const selected of analysisPanel.querySelectorAll('.word-token[aria-pressed="true"]')) selected.setAttribute('aria-pressed', 'false');
  if (trigger.classList.contains('word-token')) trigger.setAttribute('aria-pressed', 'true');
  target.hidden = false;
  target.replaceChildren(element('p', 'loading-text', '뜻을 찾는 중이에요…'));
  try {
    const definition = await define(entry);
    if (request !== detailToken || token !== analysisToken) return;
    const title = element('div', 'detail-title');
    const word = element('strong', 'word-word', definition.key);
    word.lang = 'en';
    title.append(word);
    if (definition.meaning) title.append(saveButton(definition, context));
    target.replaceChildren(title);
    if (definition.senses.length) target.append(meaningGroups(definition.senses));
    else target.append(element('p', '', '사전에 등록된 뜻을 찾지 못했어요.'));
    syncBookmarks();
  } catch {
    if (request !== detailToken || token !== analysisToken) return;
    target.replaceChildren(element('p', '', '사전을 불러오지 못했어요. 단어를 다시 눌러 주세요.'));
  }
  if (target.getBoundingClientRect().bottom > analysisPanel.getBoundingClientRect().bottom) {
    const offset = target.getBoundingClientRect().top - analysisPanel.getBoundingClientRect().top;
    analysisPanel.scrollTop += offset - 12;
  }
}

async function analyze(sentence, trigger, openSheet, context = {}) {
  const token = ++analysisToken;
  ++detailToken;
  if (activeSentence) {
    activeSentence.classList.remove('active');
    activeSentence.setAttribute('aria-pressed', 'false');
  }
  activeSentence = trigger;
  if (trigger) {
    trigger.classList.add('active');
    trigger.setAttribute('aria-pressed', 'true');
  }
  switchTab(false, openSheet);
  const quote = element('blockquote', 'sentence-card', sentence);
  quote.lang = 'en';
  const current = sentence.length <= 1200 ? sentence : sentence.slice(0, 1200);
  const result = explain(current);
  const grammarHeading = withIcon(element('h3', 'section-title', '문장 구조'), 'structure');
  const grammar = result.notes.length ? grammarList(result.notes) : element('p', 'loading-text', '뚜렷한 문법 패턴을 찾기 어려워요. 전체 문장을 선택하면 더 많은 구조를 볼 수 있어요.');
  const words = element('section', 'word-section');
  words.append(withIcon(element('h3', 'section-title', '주요 단어와 표현'), 'book'));
  const list = element('ul', 'word-list');
  const status = element('p', 'loading-text', '주요 단어의 뜻을 찾는 중이에요…');
  const detail = element('div', 'word-detail');
  detail.hidden = true;
  detail.setAttribute('aria-live', 'polite');
  const allWords = element('details', 'all-words');
  allWords.append(element('summary', '', '문장 속 모든 단어'));
  const tokens = element('div', 'word-tokens');
  for (const word of result.tokens) {
    const button = element('button', 'word-token', word.surface);
    button.type = 'button';
    button.lang = 'en';
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => void showDefinition(word, sentence, detail, token, button));
    tokens.append(button);
  }
  allWords.append(tokens);
  allWords.hidden = !result.tokens.length;
  words.append(status, list, allWords, detail);
  analysisPanel.replaceChildren(quote, chatgptHelp(sentence, context), grammarHeading, grammar, words);
  analysisPanel.scrollTop = 0;
  const entries = await Promise.allSettled(result.highlights.map(define));
  if (token !== analysisToken) return;
  status.hidden = true;
  let found = 0;
  for (const entry of entries) {
    if (entry.status === 'rejected' || !entry.value.meaning || found >= 5) continue;
    const definition = entry.value;
    const row = element('li', 'word-item');
    const button = element('button', 'word-summary');
    button.type = 'button';
    const word = element('span', 'word-word', definition.surface);
    word.lang = 'en';
    button.append(word, element('span', 'word-meaning', definition.meaning));
    const count = meaningCount(definition);
    if (count > 1) button.append(element('span', 'word-count', `뜻 ${count}개`));
    button.addEventListener('click', () => void showDefinition(definition, sentence, detail, token, button));
    row.append(button, saveButton(definition, sentence));
    list.append(row);
    ++found;
  }
  if (!found) {
    status.textContent = entries.some((entry) => entry.status === 'rejected')
      ? '사전을 불러오지 못했어요. 문장 속 단어를 눌러 다시 시도해 보세요.'
      : '아래에서 궁금한 단어를 골라 보세요.';
    status.hidden = false;
  }
  syncBookmarks();
}

byId('open-pdf').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  void loadPdf(file);
});
byId('sample-button').addEventListener('click', showSample);
byId('read-mode').addEventListener('click', () => setMode('read'));
byId('pdf-mode').addEventListener('click', () => setMode('pdf'));
byId('prev-page').addEventListener('click', () => turnPage(state.page - 1));
byId('next-page').addEventListener('click', () => turnPage(state.page + 1));
byId('page-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = byId('page-number');
  turnPage(input.valueAsNumber);
  input.value = state.page;
  input.blur();
});
byId('page-number').addEventListener('blur', () => {
  const input = byId('page-number');
  if (input.validity.valid) turnPage(input.valueAsNumber, false);
  input.value = state.page;
});

for (const [id, delta] of [['text-larger', 2], ['text-smaller', -2]]) {
  byId(id).addEventListener('click', () => {
    state.fontSize = Math.max(17, Math.min(29, state.fontSize + delta));
    storage.write('font', state.fontSize);
    syncBook();
  });
}

tabAnalysis.addEventListener('click', () => switchTab(false));
tabVocabulary.addEventListener('click', () => switchTab(true));
tabAnalysis.parentElement.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const toVocabulary = event.key === 'End' || (event.key !== 'Home' && event.target === tabAnalysis);
  switchTab(toVocabulary);
  (toVocabulary ? tabVocabulary : tabAnalysis).focus();
});
byId('mobile-vocabulary').addEventListener('click', () => switchTab(true, true));
byId('close-sheet').addEventListener('click', () => sheet.close());
sheet.addEventListener('click', (event) => { if (event.target === sheet) sheet.close(); });
sheet.addEventListener('close', () => { toast.hidden = true; });
mobile.addEventListener('change', dockCompanion);
byId('about-button').addEventListener('click', () => byId('about-dialog').showModal());

const workspace = byId('workspace');
window.addEventListener('dragover', (event) => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  workspace.classList.add('dragging');
});
window.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) workspace.classList.remove('dragging');
});
window.addEventListener('drop', (event) => {
  if (!event.dataTransfer.files.length) return;
  event.preventDefault();
  workspace.classList.remove('dragging');
  void loadPdf(event.dataTransfer.files[0]);
});

dockCompanion();
renderSaved();
syncBookmarks();
void showPage({ autoSelect: true });
