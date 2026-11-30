import { splitSentences } from './language.js';

const assets = new URL('./pdfjs/', import.meta.url);
let modulePromise;

async function getModule() {
  modulePromise ??= import(new URL('legacy/build/pdf.min.mjs', assets)).then((pdfjs) => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('legacy/build/pdf.worker.min.mjs', assets).href;
    return pdfjs;
  });
  return modulePromise;
}

export async function openDocument(data) {
  const pdfjs = await getModule();
  return pdfjs.getDocument({
    data,
    cMapUrl: new URL('cmaps/', assets).href,
    cMapPacked: true,
    standardFontDataUrl: new URL('standard_fonts/', assets).href,
    wasmUrl: new URL('wasm/', assets).href,
    iccUrl: new URL('iccs/', assets).href,
    isEvalSupported: false,
    enableXfa: false,
  });
}

function textLines(content) {
  const lines = [];
  let line = null;
  const flush = () => {
    if (line?.text.trim()) lines.push({ ...line, text: line.text.trim() });
    line = null;
  };

  for (const item of content.items) {
    if (typeof item.str !== 'string') continue;
    const [, , , , x, y] = item.transform;
    const size = Math.abs(item.height) || Math.abs(item.transform[3]) || line?.size || 10;
    if (line && item.str.trim() && (Math.abs(line.y - y) > Math.max(2, Math.min(line.size, size) * 0.55) || x < line.x - 6)) flush();
    if (!line && item.str.trim()) line = { text: '', size, x, y, end: x };
    if (line && item.str) {
      const gap = x - line.end;
      const space = gap > size * 0.17 && !/\s$/.test(line.text) && !/^\s/.test(item.str);
      line.text += (space ? ' ' : '') + item.str;
      line.end = x + item.width;
      line.size = Math.max(line.size, size);
    }
    if (item.hasEOL) flush();
  }
  flush();
  return lines;
}

export function layoutPage(content, pageBounds) {
  const [, bottom, , top] = pageBounds;
  const lines = textLines(content).filter(({ text, y }) => {
    const inMargin = y < bottom + (top - bottom) * 0.08 || y > top - (top - bottom) * 0.06;
    return !inMargin || !/^\d{1,5}$/.test(text);
  });
  if (!lines.length) return { heading: '', paragraphs: [] };
  const sizes = lines.map(({ size }) => size).sort((a, b) => a - b);
  const typicalSize = sizes[Math.floor(sizes.length / 2)];
  const titleCandidate = lines[0];
  const heading = /^[\s"“‘']*(?:chapter|part|book)\s+(?:[ivxlcdm]+|\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/i.test(titleCandidate.text)
    || (lines.length > 2 && titleCandidate.size >= typicalSize * 1.3 && titleCandidate.text.length < 110)
    ? lines.shift().text
    : '';
  const gaps = lines.slice(1).map((line, index) => lines[index].y - line.y)
    .filter((gap) => gap >= typicalSize * 0.75 && gap <= typicalSize * 2.2).sort((a, b) => a - b);
  const leading = gaps[Math.floor(gaps.length / 2)] ?? typicalSize * 1.25;
  const paragraphs = [];
  let paragraph = '';
  let previous;

  for (const line of lines) {
    const breakBefore = previous && (
      previous.y - line.y > Math.max(leading * 1.45, typicalSize * 1.45)
      || line.y > previous.y + typicalSize * 2.2
      || (line.x - previous.x > typicalSize * 0.9 && /[.!?][”"']?$/.test(previous.text))
    );
    if (breakBefore && paragraph) {
      paragraphs.push(splitSentences(paragraph));
      paragraph = '';
    }
    if (/[a-z][\u00ad-]$/i.test(paragraph) && /^[a-z]/.test(line.text)) {
      paragraph = paragraph.slice(0, -1) + line.text;
    } else {
      paragraph += (paragraph ? ' ' : '') + line.text;
    }
    previous = line;
  }
  if (paragraph) paragraphs.push(splitSentences(paragraph));
  return { heading, paragraphs };
}

export async function drawPage(page, paper, signal) {
  const { TextLayer } = await getModule();
  signal.throwIfAborted();
  const viewport = page.getViewport({ scale: 1 });
  const { width, height } = viewport;
  const pixelScale = Math.min(2.5, Math.max(1.6, window.devicePixelRatio || 1), Math.sqrt(6_000_000 / (width * height)));
  const canvas = document.createElement('canvas');
  const layer = document.createElement('div');
  layer.className = 'textLayer';
  const stage = document.createElement('div');
  stage.className = 'pdf-stage';
  stage.style.width = `${width}px`;
  stage.style.height = `${height}px`;
  stage.append(canvas, layer);
  canvas.width = Math.max(1, Math.floor(width * pixelScale));
  canvas.height = Math.max(1, Math.floor(height * pixelScale));
  canvas.setAttribute('aria-hidden', 'true');
  paper.style.aspectRatio = `${width} / ${height}`;
  paper.style.maxWidth = `${width * 1.35}px`;
  paper.replaceChildren(stage);
  const rescale = () => stage.style.transform = `scale(${paper.clientWidth / width})`;
  const observer = new ResizeObserver(rescale);
  observer.observe(paper);
  rescale();
  const textLayer = new TextLayer({ textContentSource: page.streamTextContent(), container: layer, viewport });
  const render = page.render({ canvas, viewport, transform: [canvas.width / width, 0, 0, canvas.height / height, 0, 0] });
  signal.addEventListener('abort', () => {
    render.cancel();
    textLayer.cancel();
    observer.disconnect();
    canvas.width = canvas.height = 1;
  }, { once: true });
  await Promise.all([render.promise, textLayer.render()]);
  return layer;
}
