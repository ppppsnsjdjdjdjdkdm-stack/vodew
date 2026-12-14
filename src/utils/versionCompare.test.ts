import test from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions, parseSemver, pickHighestVersionCandidate } from './versionCompare';

test('parseSemver extracts numeric version tuples cleanly', () => {
  assert.deepEqual(parseSemver('v22.23.5'), [22, 23, 5]);
  assert.deepEqual(parseSemver('Python 3.12.4'), [3, 12, 4]);
  assert.deepEqual(parseSemver('ffmpeg version 6.1-ubuntu'), [6, 1, 0]);
});

test('compareVersions ranks newer minor and patch versions higher', () => {
  assert.ok(compareVersions('Python 3.12.4', 'Python 3.11.2') > 0);
  assert.ok(compareVersions('v20.10.0', 'v22.2.1') < 0);
  assert.equal(compareVersions('6.1.1', '6.1.1'), 0);
});

test('pickHighestVersionCandidate selects the latest version for permanent binding', () => {
  const best = pickHighestVersionCandidate([
    { path: '/usr/bin/python3.9', version: 'Python 3.9.18' },
    { path: '/usr/local/bin/python3.12', version: 'Python 3.12.4' },
    { path: '/usr/bin/python3.11', version: 'Python 3.11.2' },
  ]);
  assert.equal(best?.path, '/usr/local/bin/python3.12');
});
