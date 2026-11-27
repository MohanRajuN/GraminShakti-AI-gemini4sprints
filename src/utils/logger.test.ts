/**
 * ============================================================================
 * FEATURE: Unit Tests for Structured Logger & Inline-Data Sanitizer
 * ============================================================================
 * Verifies that base64 image/audio inlineData payloads and data URLs are
 * cleanly redacted before logging while preserving MIME types and non-binary
 * telemetry fields.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { stripInlineData } from './logger';

test('stripInlineData redacts inlineData.data and preserves mimeType', () => {
  const input = {
    model: 'gemini-4-hydrogen',
    parts: [
      { text: 'Extract meter photo' },
      {
        inlineData: {
          mimeType: 'image/png',
          data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        },
      },
    ],
  };

  const sanitized = stripInlineData(input) as {
    model: string;
    parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }>;
  };

  assert.equal(sanitized.model, 'gemini-4-hydrogen');
  assert.equal(sanitized.parts[0].text, 'Extract meter photo');
  assert.equal(sanitized.parts[1].inlineData?.mimeType, 'image/png');
  assert.ok(sanitized.parts[1].inlineData?.data.startsWith('[INLINE_DATA_STRIPPED:'));
});

test('stripInlineData redacts data URLs inside arbitrary request fields', () => {
  const sanitized = stripInlineData({
    imageDataUrl: 'data:image/png;base64,AAAA1111BBBB2222',
    language: 'hi',
  }) as { imageDataUrl: string; language: string };

  assert.equal(sanitized.language, 'hi');
  assert.ok(sanitized.imageDataUrl.startsWith('[INLINE_DATA_STRIPPED:'));
});
