import fs from 'node:fs';
import path from 'node:path';

const sourcePath =
  process.argv[2] ||
  'C:/Users/PC/.gemini/antigravity/brain/c967a68f-8ff4-4c10-98b1-45f289161baa/.user_uploaded/media_1796966251110_474786f2.txt';

const outPath = path.resolve('src', 'core', 'wiki', 'wiki-index.json');

if (!fs.existsSync(sourcePath)) {
  console.error(`Wiki source not found: ${sourcePath}`);
  process.exit(1);
}

const raw = fs.readFileSync(sourcePath, 'utf8').replace(/\r\n/g, '\n');
const lines = raw.split('\n');

const chunks = [];
let currentPart = 'Geral';
let currentChapter = 'Introdução';
let currentTitle = 'Introdução';
let buffer = [];
let started = false;

function flush() {
  const text = buffer.join('\n').trim();
  buffer = [];
  if (!text || text.length < 25) return;

  // Split very long sections cleanly on double newlines to keep RAG chunks focused (~2200 chars max)
  const MAX_LEN = 2200;
  if (text.length <= MAX_LEN) {
    chunks.push({
      id: `w-${chunks.length + 1}`,
      part: currentPart,
      chapter: currentChapter,
      title: currentTitle,
      content: text
    });
    return;
  }

  const paragraphs = text.split(/\n{2,}/);
  let acc = '';
  let partIdx = 1;
  for (const para of paragraphs) {
    if (acc && acc.length + para.length + 2 > MAX_LEN) {
      chunks.push({
        id: `w-${chunks.length + 1}`,
        part: currentPart,
        chapter: currentChapter,
        title: partIdx === 1 ? currentTitle : `${currentTitle} (${partIdx})`,
        content: acc.trim()
      });
      acc = para;
      partIdx += 1;
    } else {
      acc = acc ? `${acc}\n\n${para}` : para;
    }
  }
  if (acc.trim()) {
    chunks.push({
      id: `w-${chunks.length + 1}`,
      part: currentPart,
      chapter: currentChapter,
      title: partIdx === 1 ? currentTitle : `${currentTitle} (${partIdx})`,
      content: acc.trim()
    });
  }
}

for (const line of lines) {
  const h1 = line.match(/^#\s+(.+)$/);
  if (h1) {
    if (started) flush();
    started = true;
    currentPart = h1[1].trim();
    currentChapter = currentPart;
    currentTitle = currentPart;
    continue;
  }
  if (!started) continue;

  const h2 = line.match(/^##\s+(.+)$/);
  if (h2) {
    flush();
    currentChapter = h2[1].trim();
    currentTitle = currentChapter;
    continue;
  }

  const h3 = line.match(/^###\s+(.+)$/);
  if (h3) {
    flush();
    currentTitle = h3[1].trim();
    continue;
  }

  buffer.push(line);
}

flush();

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(chunks), 'utf8');
const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
console.log(`Generated ${outPath}: ${chunks.length} chunks (${sizeKb} KB)`);
