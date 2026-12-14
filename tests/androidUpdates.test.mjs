import assert from 'node:assert/strict';
import test from 'node:test';
import { publishedAndroidVersion, updateForVersion } from '../src/features/updates/release.ts';

const base = 'https://github.com/MrHassaanX/Drive-Sentry/releases/download/';
function release(version) {
  const name = 'DriveSentry-' + version + '.apk';
  return { tag_name: 'v' + version, draft: false, prerelease: false, assets: [
    { name, browser_download_url: base + 'v' + version + '/' + name, state: 'uploaded', size: 105_000_000 },
  ] };
}

test('Android gate numerically compares stable versions and returns the official APK', () => {
  const current = '1.0.9';
  assert.deepEqual(updateForVersion(publishedAndroidVersion(release('1.0.10')), current), {
    version: '1.0.10', downloadUrl: base + 'v1.0.10/DriveSentry-1.0.10.apk',
  });
  assert.equal(updateForVersion(current, current), undefined);
  assert.equal(updateForVersion('1.0.8', current), undefined);
  assert.equal(updateForVersion('file:///tmp/install.apk', current), undefined);
});

test('drafts, prereleases, missing or untrusted APKs cannot require an update', () => {
  const valid = release('1.0.3');
  for (const payload of [null, { ...valid, draft: true }, { ...valid, prerelease: true }, { ...valid, assets: [] },
    { ...valid, assets: [{ ...valid.assets[0], state: 'new' }] },
    { ...valid, assets: [{ ...valid.assets[0], browser_download_url: 'https://example.com/install.apk' }] }]) {
    assert.equal(publishedAndroidVersion(payload), undefined);
  }
});
