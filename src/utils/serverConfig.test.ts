/**
 * ============================================================================
 * FEATURE: Unit Tests for Server Runtime Port, Host & HMR Resolver
 * ============================================================================
 * Verifies deterministic port/host resolution across CLI flags, AI Studio
 * reverse-proxy containers (`NGINX_PORT=8080` + `DEFAULT_APP_PORT=3000`),
 * production Cloud Run (`NODE_ENV=production`, `PORT=8080`), and HMR toggling.
 *
 * Use Cases:
 * 1. Ensuring `PORT=8080` never collides with Nginx (`NGINX_PORT=8080`) in dev.
 * 2. Confirming `--port` and `--host` CLI arguments take highest precedence.
 * 3. Verifying production Cloud Run honors `PORT=8080`.
 * ============================================================================
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isGeminiKeyConfigured,
  parseValidPort,
  readCliFlag,
  resolveServerRuntimeConfig,
  sanitizeSupportedLanguage,
} from './serverConfig';

test('parseValidPort accepts valid TCP ports and rejects invalid strings', () => {
  assert.equal(parseValidPort('3000'), 3000);
  assert.equal(parseValidPort(' 8080 '), 8080);
  assert.equal(parseValidPort('0'), null);
  assert.equal(parseValidPort('70000'), null);
  assert.equal(parseValidPort('abc'), null);
  assert.equal(parseValidPort(undefined), null);
});

test('readCliFlag supports both space-separated and equals-separated flags', () => {
  assert.equal(
    readCliFlag(['--port', '3000', '--host', '0.0.0.0'], '--port'),
    '3000'
  );
  assert.equal(
    readCliFlag(['--port=4173', '--host=127.0.0.1'], '--port'),
    '4173'
  );
  assert.equal(readCliFlag(['--host', '0.0.0.0'], '--port'), undefined);
});

test('resolveServerRuntimeConfig avoids NGINX_PORT collision in development mode', () => {
  const config = resolveServerRuntimeConfig([], {
    NODE_ENV: 'development',
    PORT: '8080',
    NGINX_PORT: '8080',
    DEFAULT_APP_PORT: '3000',
    DISABLE_HMR: 'true',
  });

  assert.equal(config.port, 3000);
  assert.equal(config.host, '0.0.0.0');
  assert.equal(config.isProduction, false);
  assert.equal(config.hmrDisabled, true);
});

test('resolveServerRuntimeConfig honors PORT=8080 in production Cloud Run mode', () => {
  const config = resolveServerRuntimeConfig([], {
    NODE_ENV: 'production',
    PORT: '8080',
    NGINX_PORT: '8080',
    DEFAULT_APP_PORT: '3000',
  });

  assert.equal(config.port, 8080);
  assert.equal(config.isProduction, true);
  assert.equal(config.hmrDisabled, false);
});

test('resolveServerRuntimeConfig prioritizes explicit --port CLI argument', () => {
  const config = resolveServerRuntimeConfig(
    ['--port', '3000', '--host', '0.0.0.0'],
    {
      NODE_ENV: 'development',
      PORT: '8080',
      NGINX_PORT: '8080',
    }
  );

  assert.equal(config.port, 3000);
  assert.equal(config.host, '0.0.0.0');
});

test('sanitizeSupportedLanguage defaults unsupported values to English', () => {
  assert.equal(sanitizeSupportedLanguage('hi'), 'hi');
  assert.equal(sanitizeSupportedLanguage('kn'), 'kn');
  assert.equal(sanitizeSupportedLanguage('mr'), 'mr');
  assert.equal(sanitizeSupportedLanguage('fr'), 'en');
  assert.equal(sanitizeSupportedLanguage(undefined), 'en');
});

test('isGeminiKeyConfigured rejects missing, blank, and placeholder values', () => {
  assert.equal(isGeminiKeyConfigured(undefined), false);
  assert.equal(isGeminiKeyConfigured(''), false);
  assert.equal(isGeminiKeyConfigured('   '), false);
  assert.equal(isGeminiKeyConfigured('MY_GEMINI_API_KEY'), false);
  assert.equal(isGeminiKeyConfigured('YOUR_GEMINI_API_KEY'), false);
  assert.equal(isGeminiKeyConfigured('REPLACE_WITH_GEMINI_API_KEY'), false);
  assert.equal(isGeminiKeyConfigured('AIzaSyExampleConfiguredKey123'), true);
});
