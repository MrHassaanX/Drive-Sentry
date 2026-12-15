import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { E0_FINDER_ROUTE, E0_FINDER_TITLE, e0OutletEvidence } from '../src/features/premium/e0.ts';
import { pricesForOutlet } from '../src/features/stations/indiaFuelPumps.ts';
import { outletPriceQuotes } from '../src/features/fuelPrices/outletPrices.ts';

const observed = '2026-11-24T14:58:00.275Z';
const synced = '2026-11-28T10:16:06.318Z';
const now = Date.parse('2026-11-29T12:00:00Z');
const locate = (brand, productName, changes = {}) => ({
  id: 'india-fuel-pumps/8a9210a74baaacdc',
  latitude: 12.30, longitude: 76.65,
  references: [{ id: 'india-fuel-pumps/8a9210a74baaacdc', source: 'India Fuel Pumps · ForceGT', omcOutlet: brand + '/197317' }],
  outletListing: {
    brand, outletId: '197317', stationId: '8a9210a74baaacdc',
    location: 'checked', locationVersion: 'location-v1', position: { latitude: 12.30, longitude: 76.65 },
    sourceUrl: 'https://' + (brand === 'IOCL' ? 'locator.iocl.com' : brand === 'BPCL' ? 'api.cep.bpcl.in' : 'petrolpump.hpretail.in') + '/197317',
    capturedAt: observed, retrievedAt: synced,
    products: [{ name: productName, fuel: 'petrol', type: 'premium', paise: 16735 }],
    ...changes,
  },
});

test('E0 Finder requires an outlet-specific listing for one of the independently supported grades', () => {
  const iocl = e0OutletEvidence(locate('IOCL', 'XP100'), now);
  assert.equal(iocl.productName, 'XP100');
  assert.equal(iocl.observedAt, observed);
  assert.match(iocl.composition.source, /Lok Sabha answer 782/);
  assert.equal(e0OutletEvidence(locate('BPCL', 'Speed 100'), now).productName, 'Speed 100');
  assert.equal(e0OutletEvidence(locate('BPCL', 'XP100'), now), undefined);
  assert.equal(e0OutletEvidence({ ...locate('IOCL', 'XP100'), references: [{ omcOutlet: 'IOCL/197318' }] }, now), undefined);
  assert.equal(e0OutletEvidence(locate('IOCL', 'XP100', { sourceUrl: 'https://locator.iocl.com.example.org/197317' }), now), undefined);
});

test('E0 Finder excludes Power100, XP95, Speed97, blended petrol and community composition claims', () => {
  for (const [brand, grade] of [
    ['HPCL', 'poWer100'], ['IOCL', 'XP95'], ['BPCL', 'Speed 97'], ['BPCL', 'Speed 100 BS-IV'],
    ['IOCL', 'E20 petrol'], ['IOCL', '100 octane'],
  ]) {
    assert.equal(e0OutletEvidence(locate(brand, grade), now), undefined);
  }
  assert.equal(e0OutletEvidence({ id: 'node/1', brand: 'IndianOil', fuelTags: ['fuel:xp100', 'fuel:e0'] }, now), undefined);
});

test('a recent catalogue retrieval keeps the older original price and cannot renew expired outlet evidence', () => {
  const station = locate('IOCL', 'XP100');
  assert.equal(e0OutletEvidence(station, now).observedAt, observed);
  const [quote] = outletPriceQuotes(station.id, 'premium', pricesForOutlet(station), now);
  assert.equal(quote.freshness, 'stale');
  assert.equal(quote.price.observedAt, observed);
  assert.equal(quote.price.paisePerLitre, 16735);
  assert.equal(e0OutletEvidence(locate('IOCL', 'XP100', { capturedAt: '2026-10-15T12:00:00Z' }), now), undefined);
  assert.equal(e0OutletEvidence(locate('IOCL', 'XP100', { capturedAt: '2026-11-29T01:00:00Z' }), now), undefined);
});

test('both fuel shortcuts open the E0-only route and the legacy routes redirect', async () => {
  assert.equal(E0_FINDER_TITLE, 'E0 Finder');
  assert.equal(E0_FINDER_ROUTE, '/fuel/e0');
  const source = name => readFile(new URL('../src/' + name, import.meta.url), 'utf8');
  const [tab, assistant, e0, legacy, oldGuide, trip] = await Promise.all([
    'app/(tabs)/fuel.tsx', 'components/FuelAssistant.tsx', 'app/fuel/e0.tsx', 'app/fuel/premium.tsx',
    'app/fuel/grades.tsx', 'features/trips/TripPlanner.tsx',
  ].map(source));
  assert.match(tab, /label: E0_FINDER_TITLE.*route: E0_FINDER_ROUTE/);
  assert.match(assistant, /title: E0_FINDER_TITLE.*path: E0_FINDER_ROUTE/);
  assert.match(e0, /<StationFinder e0 \/>/);
  for (const previous of [legacy, oldGuide]) assert.match(previous, /<Redirect href={E0_FINDER_ROUTE} \/>/);
  assert.doesNotMatch(trip, /Fuel grade evidence|Premium evidence/);
});
