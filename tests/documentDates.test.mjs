import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDocumentDates } from '../src/features/ownership/documentDates.ts';

test('document OCR date extraction separates issue and expiry dates', () => {
  const parsed = parseDocumentDates(`Insurance Certificate\nPolicy issued: 12/03/2026\nPolicy valid until: 11/03/2027`, '2026-12-13');
  assert.equal(parsed.issuedOn, '2026-03-12');
  assert.equal(parsed.expiresOn, '2027-03-11');
});

test('policy period expiry uses the ending date and asks for confirmation', () => {
  const parsed = parseDocumentDates('Period of Insurance: 12 Nov 2026 to 11 Nov 2027', '2026-12-13');
  assert.equal(parsed.issuedOn, undefined);
  assert.equal(parsed.expiresOn, '2027-11-11');
});

test('valid from and till ranges select the ending date', () => {
  const parsed = parseDocumentDates('Insurance valid from 01/01/2027 till 31/12/2027', '2026-12-13');
  assert.equal(parsed.expiresOn, '2027-12-31');
});

test('unlabelled dates are never guessed as expiry dates', () => {
  const parsed = parseDocumentDates('Document dated 12/03/2026\nrenewal 14/03/2027', '2026-12-13');
  assert.equal(parsed.expiresOn, undefined);
  assert.deepEqual(parsed.candidates, ['2026-03-12', '2027-03-14']);
});

test('invalid OCR dates are ignored', () => {
  const parsed = parseDocumentDates('Expiry date: 31/02/2027', '2026-12-13');
  assert.equal(parsed.expiresOn, undefined);
});
