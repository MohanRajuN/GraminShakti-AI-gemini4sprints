/**
 * ============================================================================
 * FEATURE: Unit Tests for Self-Explanatory Operator Guide Content & Helpers
 * ============================================================================
 * Verifies deterministic walkthrough chapter cue coverage, role-based guide
 * filtering, clock formatting, clip builder validation, and uploaded image
 * guardrails using `node:test`.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ROLE_BEST_PRACTICE_PLAYBOOKS,
  VISUAL_REFERENCE_GUIDES,
  WALKTHROUGH_CHAPTERS,
  filterGuidesByRole,
  filterWalkthroughChaptersByRole,
  formatSecondsToClock,
  getActiveCueForTime,
  validatePhotoClipBuilderInput,
  validateUploadedGuidePhoto,
} from './operatorGuideContent';

test('all walkthrough chapters have contiguous cues covering full duration', () => {
  assert.equal(WALKTHROUGH_CHAPTERS.length, 4);
  for (const chapter of WALKTHROUGH_CHAPTERS) {
    assert.ok(chapter.cues.length >= 4, `Chapter ${chapter.id} needs >= 4 cues`);
    assert.equal(chapter.cues[0].startSec, 0);
    assert.equal(
      chapter.cues[chapter.cues.length - 1].endSec,
      chapter.durationSec
    );
    for (let i = 1; i < chapter.cues.length; i += 1) {
      assert.equal(chapter.cues[i].startSec, chapter.cues[i - 1].endSec);
    }
  }
});

test('getActiveCueForTime resolves exact cue boundaries cleanly', () => {
  const ch = WALKTHROUGH_CHAPTERS[0];
  assert.equal(getActiveCueForTime(ch, 0).stepNumber, 1);
  assert.equal(getActiveCueForTime(ch, 4.9).stepNumber, 1);
  assert.equal(getActiveCueForTime(ch, 5.0).stepNumber, 2);
  assert.equal(getActiveCueForTime(ch, 12.2).stepNumber, 3);
  assert.equal(getActiveCueForTime(ch, 20).stepNumber, 4);
  assert.equal(getActiveCueForTime(ch, 99).stepNumber, 4);
});

test('role filters return tailored visual guides and chapters for operator, manager, and customer', () => {
  assert.equal(filterGuidesByRole('all').length, VISUAL_REFERENCE_GUIDES.length);
  assert.ok(filterGuidesByRole('operator').length >= 2);
  assert.ok(filterGuidesByRole('manager').length >= 2);
  assert.ok(filterGuidesByRole('customer').length >= 2);

  assert.ok(filterWalkthroughChaptersByRole('operator').length >= 2);
  assert.ok(filterWalkthroughChaptersByRole('manager').length >= 2);
  assert.ok(filterWalkthroughChaptersByRole('customer').length >= 2);
  assert.equal(ROLE_BEST_PRACTICE_PLAYBOOKS.length, 3);
});

test('formatSecondsToClock zero-pads minutes and seconds safely', () => {
  assert.equal(formatSecondsToClock(0), '00:00');
  assert.equal(formatSecondsToClock(9), '00:09');
  assert.equal(formatSecondsToClock(65), '01:05');
  assert.equal(formatSecondsToClock(-4), '00:00');
});

test('validatePhotoClipBuilderInput and validateUploadedGuidePhoto enforce strict constraints', () => {
  const invalid = validatePhotoClipBuilderInput({
    title: 'Hi',
    caption: 'Short',
    aspectRatio: '16:9',
    hasImage: false,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.caption);
  assert.ok(invalid.errors.image);

  const valid = validatePhotoClipBuilderInput({
    title: 'Midday Solar Pre-Cool SOP',
    caption: 'Set cold-room thermostat to 6.5 C between 12:00 and 14:00 before feeder cut.',
    aspectRatio: '9:16',
    hasImage: true,
  });
  assert.equal(valid.valid, true);

  assert.equal(validateUploadedGuidePhoto('image/jpeg', 500_000), null);
  assert.equal(validateUploadedGuidePhoto('image/png', 1_200_000), null);
  assert.ok(validateUploadedGuidePhoto('application/pdf', 100_000));
  assert.ok(validateUploadedGuidePhoto('image/png', 20_000_000));
});
