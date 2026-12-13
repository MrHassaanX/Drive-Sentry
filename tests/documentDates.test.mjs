import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDocumentDates } from '../src/features/ownership/documentDates.ts';

test('document OCR date extraction separates issue and expiry dates', () => {
  const parsed = parseDocumentDates(`Insurance Certificate\nPolicy issued: 12/03/2026\nPolicy valid until: 11/03/2027`, '2026-12-13');
  assert.equal(parsed.issuedOn, '2026-03-12');
  assert.equal(parsed.expiresOn, '2027-03-11');
});

test('policy period supplies the coverage start and expiry', () => {
  const parsed = parseDocumentDates('Period of Insurance: 12 Nov 2026 to 11 Nov 2027', '2026-12-13');
  assert.equal(parsed.issuedOn, '2026-11-12');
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

test('scans a wrapped policy range with times and a two-digit year', () => {
  const parsed = parseDocumentDates([
    'Policy issue date 01 Sep 26 10:02 AM',
    'Period of insurance 07 Sep 26 12:00 AM to 06',
    'Sep 27 11:59 PM',
    'Previous policy expiry date 06 Sep 26',
  ].join('\n'), '2026-12-13');
  assert.equal(parsed.issuedOn, '2026-09-07');
  assert.equal(parsed.expiresOn, '2027-09-06');
});

test('scans ordinal validity ranges and retains expired policy dates', () => {
  const parsed = parseDocumentDates('Validity: 7th September 25 - 6th Sep 26', '2026-12-13');
  assert.equal(parsed.issuedOn, '2025-09-07');
  assert.equal(parsed.expiresOn, '2026-09-06');
});

test('keeps differing validity ranges unresolved and ignores previous-policy labels', () => {
  const parsed = parseDocumentDates([
    'Validity: 7th September 25 - 6th Sep 26',
    'Validity: 12th March 25 - 11th Mar 26',
    'Previous policy expiry date 01 Jan 29',
  ].join('\n'), '2026-12-13');
  assert.equal(parsed.issuedOn, undefined);
  assert.equal(parsed.expiresOn, undefined);
});

test('scans a wrapped policy schedule beyond 240 OCR lines', () => {
  const parsed = parseDocumentDates('Terms and conditions\n'.repeat(300) + 'Period of insurance\n07 Sep 26 to 06 Sep 27', '2026-12-13');
  assert.equal(parsed.issuedOn, '2026-09-07');
  assert.equal(parsed.expiresOn, '2027-09-06');
});
