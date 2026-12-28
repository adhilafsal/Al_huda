import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import type { QuranEditionDataset, QuranMetaDataset } from '../src/modules/quran/types';
import {
  QuranMetadataEngine,
  shouldShowSurahBismillahHeader,
  splitAyahBismillah,
  stripLeadingBom,
} from '../src/modules/quran/utils';

const metaDataset = JSON.parse(
  fs.readFileSync(path.resolve('public/data/quran/quran-meta.json'), 'utf8'),
) as QuranMetaDataset;
const uthmaniDataset = JSON.parse(
  fs.readFileSync(path.resolve('public/data/quran/quran-uthmani.json'), 'utf8'),
) as QuranEditionDataset;
const pickthallDataset = JSON.parse(
  fs.readFileSync(path.resolve('public/data/quran/en.pickthall.json'), 'utf8'),
) as QuranEditionDataset;
const yusufAliDataset = JSON.parse(
  fs.readFileSync(path.resolve('public/data/quran/en.yusufali.json'), 'utf8'),
) as QuranEditionDataset;

const engine = new QuranMetadataEngine(metaDataset);

test('metadata contains exactly 114 surahs, 6236 ayahs, 30 juz, 604 pages, 240 hizb quarters', () => {
  assert.equal(engine.getAllSurahs().length, 114);
  assert.equal(engine.dataset.ayahs.length, 6236);
  assert.equal(engine.getAllJuzs().length, 30);
  assert.equal(engine.dataset.pages.length, 604);
  assert.equal(engine.dataset.hizbQuarters.length, 240);

  const surahAyahSum = engine.getAllSurahs().reduce((sum, s) => sum + s.ayahCount, 0);
  assert.equal(surahAyahSum, 6236);
});

test('all 30 juz boundaries are contiguous and cover all 6236 ayahs', () => {
  let expectedStart = 1;
  for (let j = 1; j <= 30; j += 1) {
    const b = engine.getJuzBoundaries(j);
    assert.ok(b, `Missing Juz ${j}`);
    assert.equal(b.startGlobalAyah, expectedStart, `Juz ${j} gap`);
    assert.equal(b.ayahCount, b.endGlobalAyah - b.startGlobalAyah + 1);
    expectedStart = b.endGlobalAyah + 1;
  }
  assert.equal(expectedStart, 6237);
});

test('all 604 Madani Mushaf pages are contiguous and cover all 6236 ayahs', () => {
  let expectedStart = 1;
  for (let p = 1; p <= 604; p += 1) {
    const b = engine.getPageBoundaries(p);
    assert.ok(b, `Missing page ${p}`);
    assert.equal(b.startGlobalAyah, expectedStart, `Page ${p} gap`);
    assert.ok(b.ayahCount > 0);
    expectedStart = b.endGlobalAyah + 1;
  }
  assert.equal(expectedStart, 6237);

  // Verify Surah 1 starts on page 1 and Surah 114 ends on page 604
  assert.equal(engine.getPageBoundaries(1)?.startSurah, 1);
  assert.equal(engine.getPageBoundaries(604)?.endSurah, 114);
  assert.equal(engine.getPageBoundaries(604)?.endAyah, 6);
});

test('verified Arabic Uthmani and Public Domain translations each have 6236 ayahs', () => {
  const countEdition = (ed: QuranEditionDataset) =>
    ed.surahs.reduce((sum, s) => sum + s.ayahs.length, 0);

  assert.equal(uthmaniDataset.surahs.length, 114);
  assert.equal(countEdition(uthmaniDataset), 6236);
  assert.equal(countEdition(pickthallDataset), 6236);
  assert.equal(countEdition(yusufAliDataset), 6236);
});

test('Surah Al-Fatihah, At-Tawbah, At-Tin (95), and Al-Qadr (97) Bismillah handling is exact', () => {
  // Surah 1: Bismillah IS Ayah 1, NO separate header
  assert.equal(shouldShowSurahBismillahHeader(1), false);
  const f1 = splitAyahBismillah(1, 1, uthmaniDataset.surahs[0].ayahs[0].t);
  assert.equal(f1.bismillah, null);
  assert.equal(f1.text.startsWith('\uFEFF'), false);
  assert.equal(stripLeadingBom(uthmaniDataset.surahs[0].ayahs[0].t), f1.text);

  // Surah 9: NO Bismillah header or prefix
  assert.equal(shouldShowSurahBismillahHeader(9), false);
  const t1 = splitAyahBismillah(9, 1, uthmaniDataset.surahs[8].ayahs[0].t);
  assert.equal(t1.bismillah, null);
  assert.equal(t1.text, uthmaniDataset.surahs[8].ayahs[0].t);

  // ALL remaining 112 surahs (including 95 & 97 with shadda) split cleanly with non-empty body
  for (const s of uthmaniDataset.surahs) {
    if (s.number === 1 || s.number === 9) continue;
    assert.equal(shouldShowSurahBismillahHeader(s.number), true);
    const split = splitAyahBismillah(s.number, 1, s.ayahs[0].t);
    assert.ok(split.bismillah, `Surah ${s.number} should split Bismillah cleanly`);
    assert.ok(split.text.trim().length > 0, `Surah ${s.number} ayah 1 body must remain non-empty`);
  }
});

test('range validation supports single-surah, cross-surah, partial juz, and rejects invalid ranges', () => {
  // Cross-surah range: 1:5 -> 2:5 (3 ayahs in S1 + 5 ayahs in S2 = 8 ayahs)
  const cross = engine.validateReadingRange({
    startSurah: 1,
    startAyah: 5,
    endSurah: 2,
    endAyah: 5,
  });
  assert.equal(cross.valid, true);
  assert.equal(cross.isCrossSurah, true);
  assert.equal(cross.ayahCount, 8);
  assert.equal(cross.pageStart, 1);
  assert.equal(cross.pageEnd, 2);

  // Partial Juz 30 range: 78:1 -> 78:20
  const partialJuz = engine.validateReadingRange({
    startSurah: 78,
    startAyah: 1,
    endSurah: 78,
    endAyah: 20,
  });
  assert.equal(partialJuz.valid, true);
  assert.equal(partialJuz.juzStart, 30);
  assert.equal(partialJuz.isPartialJuz, true);
  assert.equal(partialJuz.ayahCount, 20);

  // Last ayah of Surah Al-Baqara (2:286) valid; 2:287 invalid
  assert.equal(engine.toNormalizedPosition(2, 286)?.ayahNumber, 286);
  assert.equal(engine.toNormalizedPosition(2, 287), null);

  // Reversed range rejected
  const reversed = engine.validateReadingRange({
    startSurah: 3,
    startAyah: 10,
    endSurah: 2,
    endAyah: 5,
  });
  assert.equal(reversed.valid, false);
});

test('reader-to-recitation handoff builds normalized payload and reference parser works', () => {
  const handoff = engine.createRecitationHandoff({
    startSurah: 2,
    startAyah: 255,
    endSurah: 2,
    endAyah: 257,
  });
  assert.ok(handoff);
  assert.equal(handoff.ayahCount, 3);
  assert.equal(handoff.startPage, 42); // Ayat al-Kursi is on verified Madani page 42
  assert.equal(handoff.source, 'quran_reader');
  assert.equal(handoff.isCrossSurah, false);

  assert.deepEqual(engine.parseReferenceQuery('2:255'), { surahNumber: 2, ayahNumber: 255 });
  assert.deepEqual(engine.parseReferenceQuery('36'), { surahNumber: 36, ayahNumber: 1 });
  assert.equal(engine.parseReferenceQuery('115:1'), null);
  assert.equal(engine.searchSurahs('kahf')[0]?.number, 18);
});
