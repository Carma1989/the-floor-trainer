import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { DEFAULT_CATEGORIES } from '../src/data/categories.js';
import { buildSmartChoices } from '../src/utils/choices.js';

const NO_PARENS_IN_CHOICES = new Set([
  'crossword',
  'orthography_words',
  'english_proverbs',
  'english_rebuses',
  'roman_math',
]);

const FLAG_CATS = new Set([
  'flags',
  'flags_europe',
  'flags_asia',
  'flags_africa',
  'flags_americas_oceania',
]);

const PUBLIC_DIR = path.resolve('public');
const errors = [];
const seenIds = new Set();
let totalCards = 0;

for (const cat of DEFAULT_CATEGORIES) {
  if (!cat.id || !cat.name) {
    errors.push(`Category missing id or name: ${JSON.stringify(cat)}`);
    continue;
  }
  const minCards = FLAG_CATS.has(cat.id) ? 25 : 70;
  if ((cat.items || []).length < minCards) {
    errors.push(`[${cat.id}] Category has only ${(cat.items || []).length} cards (minimum ${minCards} required)`);
  }
  const catHashes = new Set();
  for (const item of cat.items || []) {
    totalCards++;
    if (item.imageUrl) {
      let imgKey = item.imageUrl;
      if (imgKey.startsWith('/')) {
        const fp = path.join(PUBLIC_DIR, imgKey);
        if (fs.existsSync(fp)) {
          imgKey = 'FILE:' + crypto.createHash('md5').update(fs.readFileSync(fp)).digest('hex');
        }
      }
      if (catHashes.has(imgKey)) {
        errors.push(`[${cat.id}/${item.id}] Duplicate image within same category: ${item.name}`);
      }
      catHashes.add(imgKey);
    }
    if (!item.id || !item.name) {
      errors.push(`[${cat.id}] Card missing id or name: ${JSON.stringify(item)}`);
    }
    if (seenIds.has(item.id)) {
      errors.push(`[${cat.id}] Duplicate card id: ${item.id}`);
    }
    seenIds.add(item.id);

    for (const key of ['imageUrl', 'revealedImageUrl']) {
      const url = item[key];
      if (!url) {
        if (key === 'imageUrl') errors.push(`[${cat.id}/${item.id}] Missing imageUrl`);
        continue;
      }
      if (url.startsWith('data:')) {
        if (!url.startsWith('data:image/svg+xml;utf8,')) {
          errors.push(`[${cat.id}/${item.id}] Unsupported data URL prefix in ${key}`);
          continue;
        }
        const raw = url.slice('data:image/svg+xml;utf8,'.length);
        if (raw.includes('data%3Aimage') || raw.includes('data:image')) {
          errors.push(`[${cat.id}/${item.id}] Double/triple-encoded data URL in ${key}`);
          continue;
        }
        let svg;
        try {
          svg = decodeURIComponent(raw);
        } catch {
          svg = raw;
        }
        if (!svg.trim().startsWith('<svg') || !svg.includes('</svg>')) {
          errors.push(`[${cat.id}/${item.id}] Invalid SVG markup in ${key}`);
        }
      } else if (url.startsWith('/')) {
        const filePath = path.join(PUBLIC_DIR, url);
        if (!fs.existsSync(filePath)) {
          errors.push(`[${cat.id}/${item.id}] Missing local file: ${url}`);
        } else if (fs.statSync(filePath).size === 0) {
          errors.push(`[${cat.id}/${item.id}] Empty local file: ${url}`);
        }
      } else {
        errors.push(`[${cat.id}/${item.id}] External URL not allowed: ${url}`);
      }
    }

    // Validate 2P Duel A/B/C choice generation logic
    const opts = buildSmartChoices({ ...item, categoryId: cat.id }, cat.items, DEFAULT_CATEGORIES.flatMap(c => c.items || []));
    if (opts.length !== 3) {
      errors.push(`[${cat.id}/${item.id}] Expected 3 choices, got ${opts.length}`);
    } else {
      const correctOpts = opts.filter(o => o.isCorrect);
      if (correctOpts.length !== 1) {
        errors.push(`[${cat.id}/${item.id}] Expected 1 correct choice, got ${correctOpts.length}`);
      }
      const uniqueNames = new Set(opts.map(o => o.name.toLowerCase()));
      if (uniqueNames.size !== 3) {
        errors.push(`[${cat.id}/${item.id}] Duplicate choice labels: ${opts.map(o => o.name).join(' | ')}`);
      }
      if (NO_PARENS_IN_CHOICES.has(cat.id) && opts.some(o => o.name.includes('(') || o.name.includes(')'))) {
        errors.push(`[${cat.id}/${item.id}] Leaked parentheses in choice: ${opts.map(o => o.name).join(' | ')}`);
      }
    }
  }
}

if (errors.length > 0) {
  console.error(`❌ Validation failed with ${errors.length} error(s):`);
  for (const err of errors.slice(0, 30)) console.error(' -', err);
  process.exit(1);
}

console.log(`✅ Validated ${DEFAULT_CATEGORIES.length} categories, ${totalCards} cards: 0 errors.`);
