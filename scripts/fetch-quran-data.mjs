import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = path.resolve('public/data/quran');
fs.mkdirSync(OUT_DIR, { recursive: true });

async function fetchJson(url) {
  console.log(`Fetching ${url} ...`);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const json = await res.json();
  if (json.code !== 200 || !json.data) throw new Error(`Unexpected response from ${url}`);
  return json.data;
}

const [meta, uthmani, pickthall, yusufali] = await Promise.all([
  fetchJson('https://api.alquran.cloud/v1/meta'),
  fetchJson('https://api.alquran.cloud/v1/quran/quran-uthmani'),
  fetchJson('https://api.alquran.cloud/v1/quran/en.pickthall'),
  fetchJson('https://api.alquran.cloud/v1/quran/en.yusufali'),
]);

// Verify counts and inspect Bismillah handling
let totalAyahs = 0;
const pageSet = new Set();
const juzSet = new Set();
const hizbQuarterSet = new Set();
const surahMeta = [];
const compactAyahs = []; // [globalNumber, surahNumber, numberInSurah, juz, page, hizbQuarter, manzil, ruku, sajda]

for (const surah of uthmani.surahs) {
  totalAyahs += surah.ayahs.length;
  const first = surah.ayahs[0];
  const last = surah.ayahs[surah.ayahs.length - 1];
  surahMeta.push({
    number: surah.number,
    name: surah.englishName,
    arabicName: surah.name,
    englishTranslation: surah.englishNameTranslation,
    revelationType: surah.revelationType,
    ayahCount: surah.ayahs.length,
    startGlobalAyah: first.number,
    endGlobalAyah: last.number,
    juzStart: first.juz,
    pageStart: first.page,
    pageEnd: last.page,
  });

  for (const a of surah.ayahs) {
    pageSet.add(a.page);
    juzSet.add(a.juz);
    hizbQuarterSet.add(a.hizbQuarter);
    compactAyahs.push([
      a.number,
      surah.number,
      a.numberInSurah,
      a.juz,
      a.page,
      a.hizbQuarter,
      a.manzil,
      a.ruku,
      a.sajda ? 1 : 0,
    ]);
  }
}

console.log('--- VERIFICATION ---');
console.log('Surahs:', uthmani.surahs.length);
console.log('Ayahs:', totalAyahs);
console.log('Unique Juz:', juzSet.size, `(min=${Math.min(...juzSet)}, max=${Math.max(...juzSet)})`);
console.log('Unique Pages:', pageSet.size, `(min=${Math.min(...pageSet)}, max=${Math.max(...pageSet)})`);
console.log('Unique Hizb Quarters:', hizbQuarterSet.size, `(min=${Math.min(...hizbQuarterSet)}, max=${Math.max(...hizbQuarterSet)})`);
console.log('Surah 1 Ayah 1:', uthmani.surahs[0].ayahs[0].text);
console.log('Surah 2 Ayah 1:', uthmani.surahs[1].ayahs[0].text);
console.log('Surah 9 Ayah 1:', uthmani.surahs[8].ayahs[0].text);
console.log('Surah 112 Ayah 1:', uthmani.surahs[111].ayahs[0].text);
console.log('Pickthall ayahs:', pickthall.surahs.reduce((s, x) => s + x.ayahs.length, 0));
console.log('Yusuf Ali ayahs:', yusufali.surahs.reduce((s, x) => s + x.ayahs.length, 0));

if (uthmani.surahs.length !== 114 || totalAyahs !== 6236 || pageSet.size !== 604 || juzSet.size !== 30 || hizbQuarterSet.size !== 240) {
  throw new Error('Verification failed: unexpected Quran structure counts.');
}

// Compute exact boundaries from verified ayah records
function buildBoundaries(indexPos, total) {
  const map = new Map();
  for (const row of compactAyahs) {
    const key = row[indexPos];
    if (!map.has(key)) {
      map.set(key, {
        number: key,
        startGlobalAyah: row[0],
        startSurah: row[1],
        startAyah: row[2],
        endGlobalAyah: row[0],
        endSurah: row[1],
        endAyah: row[2],
        ayahCount: 0,
      });
    }
    const entry = map.get(key);
    entry.endGlobalAyah = row[0];
    entry.endSurah = row[1];
    entry.endAyah = row[2];
    entry.ayahCount += 1;
  }
  return Array.from({ length: total }, (_, i) => map.get(i + 1));
}

const fullMeta = {
  source: 'Al-Quran Cloud API (https://api.alquran.cloud) / Tanzil Project (https://tanzil.net)',
  mushafReference: 'Madani Mushaf — Hafs an Asim (604 pages, 30 juz, 60 hizb, 240 rub el hizb)',
  edition: uthmani.edition,
  license: 'CC BY 3.0 (Tanzil Uthmani text — verbatim, unmodified)',
  verifiedAt: new Date().toISOString(),
  totals: {
    surahs: 114,
    ayahs: 6236,
    juzs: 30,
    pages: 604,
    hizbs: 60,
    hizbQuarters: 240,
  },
  apiMetaReferences: {
    sajdas: meta.sajdas?.references?.length ?? 0,
  },
  surahs: surahMeta,
  juzs: buildBoundaries(3, 30),
  pages: buildBoundaries(4, 604),
  hizbQuarters: buildBoundaries(5, 240),
  // Compact tuple array: [globalNumber, surah, ayah, juz, page, hizbQuarter, manzil, ruku, sajda]
  ayahs: compactAyahs,
};

function compactEdition(editionData, attribution) {
  return {
    identifier: editionData.edition.identifier,
    name: editionData.edition.name,
    englishName: editionData.edition.englishName,
    language: editionData.edition.language,
    attribution,
    surahs: editionData.surahs.map((s) => ({
      number: s.number,
      ayahs: s.ayahs.map((a) => ({
        n: a.number,
        i: a.numberInSurah,
        t: a.text,
        j: a.juz,
        p: a.page,
        h: a.hizbQuarter,
      })),
    })),
  };
}

fs.writeFileSync(
  path.join(OUT_DIR, 'quran-meta.json'),
  JSON.stringify(fullMeta),
  'utf8',
);
fs.writeFileSync(
  path.join(OUT_DIR, 'quran-uthmani.json'),
  JSON.stringify(
    compactEdition(uthmani, 'Tanzil Project (quran-uthmani) via Al-Quran Cloud API — CC BY 3.0'),
  ),
  'utf8',
);
fs.writeFileSync(
  path.join(OUT_DIR, 'en.pickthall.json'),
  JSON.stringify(
    compactEdition(
      pickthall,
      'The Meaning of the Glorious Koran by Mohammed Marmaduke William Pickthall (1930) — Public Domain',
    ),
  ),
  'utf8',
);
fs.writeFileSync(
  path.join(OUT_DIR, 'en.yusufali.json'),
  JSON.stringify(
    compactEdition(
      yusufali,
      'The Holy Quran: Text, Translation and Commentary by Abdullah Yusuf Ali (1934) — Public Domain',
    ),
  ),
  'utf8',
);

// Also check file sizes
for (const file of fs.readdirSync(OUT_DIR)) {
  const bytes = fs.statSync(path.join(OUT_DIR, file)).size;
  console.log(`Saved ${file}: ${(bytes / 1024).toFixed(1)} KB`);
}
