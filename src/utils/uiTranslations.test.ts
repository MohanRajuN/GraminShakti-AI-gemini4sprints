/**
 * ============================================================================
 * FEATURE: Unit Tests for Full-Page Multilingual UI Translations
 * ============================================================================
 * Verifies that all four supported languages (`en`, `hi`, `kn`, `mr`) share
 * identical structural keys, contain non-empty native translations, include
 * all 4 Command Center video chapters, and translate primary page chrome.
 *
 * Use Cases:
 * 1. Catching missing or blank translation keys before build/deploy.
 * 2. Guaranteeing that switching between English, Hindi, Kannada, and Marathi
 *    updates every navigation tab, heading, control, and Support Agent label.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import type { SupportedLanguage } from '../types/graminshakti';
import { getUiCopy, UI_TRANSLATIONS } from './uiTranslations';

const LANGUAGES: SupportedLanguage[] = ['en', 'hi', 'kn', 'mr'];

/**
 * Recursively flattens a nested translation dictionary into dot-delimited leaf
 * entries for structural parity assertions.
 *
 * @param obj - Arbitrary translation object node.
 * @param prefix - Accumulated key path prefix.
 * @returns Array of [keyPath, stringValue] pairs.
 */
function flattenLeaves(
  obj: unknown,
  prefix = ''
): Array<[string, string]> {
  if (typeof obj === 'string') {
    return [[prefix, obj]];
  }
  if (Array.isArray(obj)) {
    return obj.flatMap((item, idx) => flattenLeaves(item, `${prefix}[${idx}]`));
  }
  if (obj && typeof obj === 'object') {
    return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
      flattenLeaves(v, prefix ? `${prefix}.${k}` : k)
    );
  }
  return [];
}

test('all four languages have identical key structure and zero empty strings', () => {
  const enLeaves = flattenLeaves(UI_TRANSLATIONS.en);
  const enKeys = enLeaves.map(([k]) => k).sort();

  assert.ok(enLeaves.length > 100, 'Expected rich translation dictionary');

  for (const lang of LANGUAGES) {
    const copy = getUiCopy(lang);
    const leaves = flattenLeaves(copy);
    const keys = leaves.map(([k]) => k).sort();
    assert.deepEqual(
      keys,
      enKeys,
      `Key mismatch detected between en and ${lang}`
    );

    for (const [key, value] of leaves) {
      assert.ok(
        value.trim().length > 0,
        `Empty translation value for ${lang}.${key}`
      );
    }
  }
});

test('switching language returns distinct localized headings and navigation tabs', () => {
  const en = getUiCopy('en');
  const hi = getUiCopy('hi');
  const kn = getUiCopy('kn');
  const mr = getUiCopy('mr');

  assert.notEqual(en.commandCenter.title, hi.commandCenter.title);
  assert.notEqual(en.commandCenter.title, kn.commandCenter.title);
  assert.notEqual(en.commandCenter.title, mr.commandCenter.title);
  assert.notEqual(hi.nav.guide, kn.nav.guide);
  assert.notEqual(hi.nav.guide, mr.nav.guide);
  assert.match(hi.nav.command, /[\u0900-\u097F]/);
  assert.match(kn.nav.command, /[\u0C80-\u0CFF]/);
  assert.match(mr.nav.command, /[\u0900-\u097F]/);
});

test('every walkthrough chapter ID is translated across all four languages', async () => {
  const { WALKTHROUGH_CHAPTERS } = await import('./operatorGuideContent');
  for (const lang of LANGUAGES) {
    const copy = getUiCopy(lang);
    for (const chapter of WALKTHROUGH_CHAPTERS) {
      const translated = copy.videoIntro.chapters[chapter.id];
      assert.ok(
        translated,
        `Missing translated chapter ${chapter.id} for language ${lang}`
      );
      assert.equal(
        translated.steps.length,
        chapter.cues.length,
        `Step count mismatch for ${lang}.${chapter.id}`
      );
    }
  }
});
