/**
 * ============================================================================
 * FEATURE: Unit Tests for Gemini Live API Voice Command & PCM Audio Utilities
 * ============================================================================
 * Validates deterministic 16kHz/24kHz PCM16 encoding/decoding, sample rate
 * downsampling, voice command argument validation & clamping, and live site
 * context prompt injection using Node's native test runner (`node:test`).
 *
 * Use Cases:
 * 1. Verifying zero-corruption PCM16 Base64 round-trips before browser testing.
 * 2. Guaranteeing out-of-range voice command numbers are clamped safely and
 *    unknown/disallowed tabs (like removed 'trace'/'architecture') are rejected.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { APP_CONFIG } from '../config/appConfig';
import {
  buildLiveAdvisorSystemInstruction,
  decodePcm16Base64ToFloat32,
  encodeFloat32ToPcm16Base64,
  resampleFloat32Mono,
  sanitizeLiveVoiceCommand,
} from './liveVoiceCommands';

test('PCM16 base64 encode and decode round-trips normalized sine audio accurately', () => {
  const input = new Float32Array([0, 0.25, 0.5, -0.5, -1, 0.999]);
  const encoded = encodeFloat32ToPcm16Base64(input, 16000);
  const decoded = decodePcm16Base64ToFloat32(encoded);

  assert.equal(decoded.length, input.length);
  for (let i = 0; i < input.length; i += 1) {
    assert.ok(
      Math.abs(decoded[i] - input[i]) < 0.002,
      `Sample ${i} mismatch: got ${decoded[i]}, expected ${input[i]}`
    );
  }
});

test('resampleFloat32Mono downsamples 48kHz audio to 16kHz at 3:1 ratio', () => {
  const input48k = new Float32Array(480);
  input48k.fill(0.4);
  const out16k = resampleFloat32Mono(input48k, 48000, 16000);

  assert.equal(out16k.length, 160);
  assert.ok(Math.abs(out16k[0] - 0.4) < 0.0001);
});

test('sanitizeLiveVoiceCommand validates workspace navigation and blocks removed tabs', () => {
  const valid = sanitizeLiveVoiceCommand('navigate_workspace_tab', { tab: 'guide' });
  assert.ok(valid);
  assert.equal(valid.name, 'navigate_workspace_tab');
  assert.equal(valid.args.tab, 'guide');

  assert.equal(sanitizeLiveVoiceCommand('navigate_workspace_tab', { tab: 'trace' }), null);
  assert.equal(sanitizeLiveVoiceCommand('navigate_workspace_tab', { tab: 'architecture' }), null);
});

test('sanitizeLiveVoiceCommand clamps telemetry parameters within safe slider bounds', () => {
  const result = sanitizeLiveVoiceCommand('update_telemetry_parameter', {
    batterySocPct: 5,
    coldRoomTempC: 35,
    outageDurationHours: 12,
    cropType: 'banana',
  });

  assert.ok(result);
  assert.equal(result.name, 'update_telemetry_parameter');
  const patch = result.args.patch as Record<string, unknown>;
  assert.equal(patch.batterySocPct, 15);
  assert.equal(patch.coldRoomTempC, 22);
  assert.equal(patch.outageDurationHours, 8);
  assert.equal(patch.cropType, 'banana');
});

test('sanitizeLiveVoiceCommand supports preset, language, and action commands', () => {
  const presetCmd = sanitizeLiveVoiceCommand('select_fpo_preset', {
    presetId: 'mandya-banana-hub',
  });
  assert.ok(presetCmd);
  assert.match(presetCmd.humanSummary, /Mandya Banana/i);

  const langCmd = sanitizeLiveVoiceCommand('set_operator_language', { language: 'kn' });
  assert.ok(langCmd);
  assert.equal(langCmd.args.language, 'kn');

  const agentCmd = sanitizeLiveVoiceCommand('run_load_agent', {});
  assert.ok(agentCmd);
  assert.equal(agentCmd.name, 'run_load_agent');

  assert.equal(sanitizeLiveVoiceCommand('unknown_command', {}), null);
});

test('buildLiveAdvisorSystemInstruction injects active FPO telemetry and language', () => {
  const prompt = buildLiveAdvisorSystemInstruction(
    APP_CONFIG.fpoPresets[0].telemetry,
    'hi'
  );
  assert.match(prompt, /Sahyadri Kisan Cold-Chain FPO/);
  assert.match(prompt, /Hindi/);
  assert.match(prompt, /54%/);
});
