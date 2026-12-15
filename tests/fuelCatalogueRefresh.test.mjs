import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createIndiaFuelPumps, pricesForOutlet, readIndiaFuelShard } from '../src/features/stations/indiaFuelPumps.ts';
import { checkOutletLocations } from '../src/features/stations/outletLocation.ts';
import { searchWithProvider } from '../src/features/stations/search.ts';
import { searchTripCorridor } from '../src/features/trips/corridor.ts';

const mysuru = { latitude: 12.3052, longitude: 76.6552 };
const bengaluru = { latitude: 12.9716, longitude: 77.5946 };
const lookup = async () => new Map([
  ['mysuru', [{ ...mysuru, population: 800_000 }]],
  ['bengaluru', [{ ...bengaluru, population: 8_000_000 }]],
]);
const clock = Date.parse('2026-11-29T08:00:00Z');
const observed = '2026-11-24T14:58:00.275Z';
const approved = new Set(['IOCL']);
const manifestTime = '2026-11-28T10:16:06.318Z';
const newerManifestTime = '2026-11-29T06:00:00.000Z';
const shard = (prefix, id) => ({ prefix, file: 'shards/' + prefix + '.' + id.repeat(16) + '.json', count: 1 });
const mysuruOld = shard('tdn', '1');
const mysuruNew = shard('tdn', '2');
const bengaluruOld = shard('tdr', '1');
const bengaluruNew = shard('tdr', '2');
const index = (shards, generatedAt = manifestTime) => ({
  schemaVersion: 1, generatedAt, shards, brands: { hpcl: 1, iocl: 2, bpcl: 1, jiobp: 1, nayara: 1, shell: 1 },
});

function database() {
  const rows = new Map();
  return {
    rows,
    getFirstAsync: async (_sql, key) => rows.get(key) ?? null,
    runAsync: async (_sql, key, payload, fetched) => { rows.set(key, { payload, fetched }); },
    execAsync: async () => undefined,
  };
}

function outletShard(file, price, withCity = true) {
  const place = file.prefix === 'tdn' ? mysuru : bengaluru;
  const stationId = file.prefix === 'tdn' ? '0000000000000001' : '0000000000000002';
  return {
    prefix: file.prefix,
    outlets: [{
      schemaVersion: 1, stationId, outletId: stationId, brand: 'IOCL', capturedAt: observed,
      sourceUrl: 'https://locator.iocl.com/station', geohash: file.prefix + 'b8', name: 'Fictional petrol outlet',
      city: withCity ? (file.prefix === 'tdn' ? 'Mysuru' : 'Bengaluru') : '',
      lat: place.latitude, lng: place.longitude, products: [{ name: 'Petrol', priceInr: price }],
    }],
  };
}

test('a changed manifest invalidates just areas with different shard filenames', async t => {
  let now = clock;
  let current = index([mysuruOld, bengaluruOld]);
  t.mock.method(Date, 'now', () => now);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, { headers }) => {
    if (url.endsWith('index.json')) {
      requests.push(['manifest', headers['If-None-Match']]);
      return Response.json(current, { headers: { ETag: current.generatedAt === manifestTime ? '"first"' : '"second"' } });
    }
    const file = [mysuruOld, bengaluruOld, bengaluruNew].find(item => url.endsWith(item.file));
    requests.push(file.file);
    return Response.json(outletShard(file, file === bengaluruNew ? 103 : 101));
  });

  const db = database();
  const provider = createIndiaFuelPumps(approved, lookup);
  const first = await searchWithProvider(db, mysuru, 5, provider);
  await searchWithProvider(db, bengaluru, 5, provider);
  assert.deepEqual(requests, [['manifest', undefined], mysuruOld.file, bengaluruOld.file]);

  now += 25 * 60 * 60_000;
  current = index([mysuruOld, bengaluruNew], newerManifestTime);
  const untouched = await searchWithProvider(db, mysuru, 5, provider);
  const updated = await searchWithProvider(db, bengaluru, 5, provider);
  assert.deepEqual(requests.slice(3), [['manifest', '"first"'], bengaluruNew.file]);
  assert.equal(untouched.fetched, first.fetched);
  assert.equal(untouched.catalogueSync.generatedAt, newerManifestTime);
  assert.equal(untouched.catalogueSync.checkedAt, new Date(now).toISOString());
  assert.deepEqual(pricesForOutlet(untouched.stations[0]), pricesForOutlet(first.stations[0]));
  const [price] = pricesForOutlet(updated.stations[0]);
  assert.equal(price.paisePerLitre, 10300);
  assert.equal(price.observedAt, observed);
  assert.equal(price.effectiveDate, null);
});

test('a cold provider conditionally revalidates its saved manifest and keeps unchanged shards', async t => {
  let now = clock;
  t.mock.method(Date, 'now', () => now);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('index.json')) {
      requests.push(options.headers['If-None-Match']);
      return options.headers['If-None-Match'] ? new Response(null, { status: 304 }) :
        Response.json(index([mysuruOld]), { headers: { ETag: '"same"' } });
    }
    requests.push('shard');
    return Response.json(outletShard(mysuruOld, 101));
  });
  const db = database();
  const first = await searchWithProvider(db, mysuru, 5, createIndiaFuelPumps(approved, lookup));
  now += 25 * 60 * 60_000;
  const reopened = createIndiaFuelPumps(approved, lookup);
  const unchanged = await searchWithProvider(db, mysuru, 5, reopened);
  const nearby = await searchWithProvider(db, { ...mysuru, latitude: mysuru.latitude + 0.02 }, 5, reopened);
  assert.deepEqual(requests, [undefined, 'shard', '"same"']);
  assert.equal(unchanged.fetched, first.fetched);
  assert.equal(unchanged.catalogueSync.generatedAt, manifestTime);
  assert.equal(unchanged.catalogueSync.checkedAt, new Date(now).toISOString());
  assert.deepEqual(pricesForOutlet(nearby.stations[0]), pricesForOutlet(first.stations[0]));
  await searchWithProvider(db, mysuru, 5, reopened, true);
  await searchWithProvider(db, mysuru, 5, reopened, true);
  assert.deepEqual(requests, [undefined, 'shard', '"same"', '"same"']);
});

test('offline on restart preserves observation and last successful sync dates', async t => {
  let now = clock;
  t.mock.method(Date, 'now', () => now);
  const request = t.mock.method(globalThis, 'fetch', async url => url.endsWith('index.json')
    ? Response.json(index([mysuruOld]))
    : Response.json(outletShard(mysuruOld, 101)));
  const db = database();
  const first = await searchWithProvider(db, mysuru, 5, createIndiaFuelPumps(approved, lookup));
  now += 25 * 60 * 60_000;
  request.mock.mockImplementation(async () => { throw new TypeError('Network offline'); });
  const reopened = createIndiaFuelPumps(approved, lookup);
  const offline = await searchWithProvider(db, mysuru, 5, reopened);
  assert.match(offline.status, /Offline/);
  assert.deepEqual(offline.catalogueSync, { ...first.catalogueSync, offline: true });
  assert.deepEqual(pricesForOutlet(offline.stations[0]), pricesForOutlet(first.stations[0]));
  await searchWithProvider(db, mysuru, 5, reopened);
  assert.equal(request.mock.callCount(), 3);
});

test('a changed route shard invalidates a fresh corridor while a failure retains its prior results', async t => {
  let now = clock;
  let activeShard = mysuruOld;
  let failing = false;
  t.mock.method(Date, 'now', () => now);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    if (!url.includes('github.com')) {
      requests.push('map');
      return Response.json({ elements: [] });
    }
    if (url.endsWith('index.json')) {
      requests.push('manifest');
      if (failing) return new Response(null, { status: 503 });
      return Response.json(index([activeShard], activeShard === mysuruOld ? manifestTime : newerManifestTime));
    }
    requests.push(activeShard.file);
    return Response.json(outletShard(activeShard, activeShard === mysuruOld ? 101 : 103, false));
  });
  const db = database();
  const route = [mysuru, { ...mysuru, latitude: mysuru.latitude + 0.02 }];
  const first = await searchTripCorridor(db, route, 3, 'academic-testing');
  assert.equal(first.candidates[0].station.outletListing.products[0].paise, 10100);
  assert.deepEqual(pricesForOutlet(first.candidates[0].station), []);
  await searchTripCorridor(db, route, 3, 'academic-testing');
  assert.deepEqual(requests, ['manifest', 'map', mysuruOld.file]);

  now += 25 * 60 * 60_000;
  activeShard = mysuruNew;
  const updated = await searchTripCorridor(db, route, 3, 'academic-testing');
  assert.deepEqual(requests.slice(3), ['manifest', 'map', mysuruNew.file]);
  assert.equal(updated.candidates[0].station.outletListing.products[0].paise, 10300);
  assert.equal(updated.catalogueSync.generatedAt, newerManifestTime);

  now += 25 * 60 * 60_000;
  failing = true;
  const cached = await searchTripCorridor(db, route, 3, 'academic-testing');
  assert.deepEqual(requests.slice(6), ['manifest']);
  assert.equal(cached.catalogueSync.offline, true);
  assert.deepEqual(cached.candidates, updated.candidates);
  assert.match(cached.messages.at(-1), /Showing saved stations/);
});

test('a missing cached shard rechecks the manifest unconditionally and fetches its replacement once', async t => {
  t.mock.method(Date, 'now', () => clock);
  const requests = [];
  let checks = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (url.endsWith('index.json')) {
      requests.push(['index', options.headers['If-None-Match']]);
      checks++;
      return Response.json(index([checks === 1 ? mysuruOld : mysuruNew], checks === 1 ? manifestTime : newerManifestTime), {
        headers: { ETag: '"catalogue"' },
      });
    }
    if (url.endsWith(mysuruOld.file)) {
      requests.push('missing');
      return new Response(null, { status: 404 });
    }
    requests.push('replacement');
    return Response.json(outletShard(mysuruNew, 105));
  });

  const result = await searchWithProvider(database(), mysuru, 5, createIndiaFuelPumps(approved, lookup));
  assert.deepEqual(requests, [['index', undefined], 'missing', ['index', undefined], 'replacement']);
  assert.equal(pricesForOutlet(result.stations[0])[0].paisePerLitre, 10500);
  assert.equal(result.catalogueSync.generatedAt, newerManifestTime);
});

test('an unchanged manifest does not cause a broken shard to be retried in the same search', async t => {
  t.mock.method(Date, 'now', () => clock);
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const manifest = url.endsWith('index.json');
    requests.push(manifest ? 'index' : 'missing');
    return manifest ? Response.json(index([mysuruOld])) : new Response(null, { status: 404 });
  });

  await assert.rejects(searchWithProvider(database(), mysuru, 5, createIndiaFuelPumps(approved)), /shard HTTP 404/);
  assert.deepEqual(requests, ['index', 'missing', 'index']);
});

test('location conflicts are excluded and insufficient evidence cannot price a mapped pin', async () => {
  const patna = { latitude: 25.5941, longitude: 85.1376 };
  const kolkata = { latitude: 22.5726, longitude: 88.3639 };
  const anchors = new Map([
    ['mysuru', [{ ...mysuru, population: 800_000 }]],
    ['bengaluru', [{ ...bengaluru, population: 8_000_000 }]],
    ['570001', [{ ...mysuru, population: 0 }]],
    ['560001', [{ ...bengaluru, population: 0 }]],
    ['700001', [{ ...kolkata, population: 0 }]],
  ]);
  const [row] = outletShard(mysuruOld, 101).outlets;
  const read = changes => readIndiaFuelShard({ prefix: 'tdn', outlets: [{ ...row, ...changes }] }, mysuruOld, approved, new Date(clock).toISOString());
  const check = changes => checkOutletLocations(read(changes), async () => anchors);
  assert.deepEqual(await check({ city: 'Bengaluru', pincode: '570001' }), []);
  assert.deepEqual(await check({ city: 'Mysuru', pincode: '560001' }), []);
  assert.deepEqual(await check({ city: '', pincode: '700001', lat: patna.latitude, lng: patna.longitude }), []);
  const [unknownPin] = await check({ city: 'Mysuru', pincode: '562158' });
  assert.deepEqual(pricesForOutlet(unknownPin), []);
  const [uncertain] = await check({ city: 'Unknown locality', pincode: '' });
  assert.equal(uncertain.outletListing.location, 'unverified');
  assert.deepEqual(pricesForOutlet(uncertain), []);
  const [valid] = await check({ city: 'Mysuru', pincode: '570001' });
  assert.equal(pricesForOutlet(valid)[0].paisePerLitre, 10100);
  assert.deepEqual(pricesForOutlet({ ...valid, id: 'osm/node/123' }), []);
  assert.deepEqual(pricesForOutlet({ ...valid, longitude: valid.longitude + 0.0001 }), []);
  assert.deepEqual(pricesForOutlet({ ...valid, references: [] }), []);
  const [urban] = await checkOutletLocations(
    readIndiaFuelShard({
      prefix: 'tdr', outlets: [{ ...outletShard(bengaluruOld, 105).outlets[0], pincode: '560001',
        city: 'Central suburb, Bengaluru' }],
    }, bengaluruOld, approved, new Date(clock).toISOString()),
    async () => new Map([
      ['560001', [{ latitude: 13.2257, longitude: 77.575, population: 0 }]],
      ['bengaluru', [{ ...bengaluru, population: 8_000_000 }]],
    ]),
  );
  assert.equal(pricesForOutlet(urban)[0].paisePerLitre, 10500);
});

test('same-location records with different outlet IDs keep separate pins but hide their prices', async t => {
  const fixtureShard = { ...mysuruOld, count: 2 };
  const [first] = outletShard(mysuruOld, 101).outlets;
  const second = { ...first, stationId: '000000000000000f', outletId: '0002' };
  t.mock.method(globalThis, 'fetch', async url => url.endsWith('index.json')
    ? Response.json(index([fixtureShard]))
    : Response.json({ prefix: 'tdn', outlets: [first, second] }));
  const { data } = await createIndiaFuelPumps(approved, lookup).fetch('12.31,76.66', 5);
  assert.equal(data.length, 2);
  assert.ok(data.every(station => pricesForOutlet(station).length === 0));
});

test('older cached catalogue shards are rechecked offline before they can show outlet prices', async t => {
  const db = database();
  const old = createIndiaFuelPumps(approved);
  const [first] = outletShard(mysuruOld, 101).outlets;
  const request = t.mock.method(globalThis, 'fetch', async url => url.endsWith('index.json')
    ? Response.json(index([mysuruOld]))
    : Response.json({ prefix: 'tdn', outlets: [first] }));
  await searchWithProvider(db, mysuru, 5, old);
  const key = [...db.rows.keys()].find(value => value.includes('/shard/'));
  const queryKey = [...db.rows.keys()].find(value => value.startsWith(old.cachePrefix));
  db.rows.set(queryKey.replace('/location-v1/', '/'), db.rows.get(queryKey));
  db.rows.delete(queryKey);
  const entry = db.rows.get(key);
  const [station] = JSON.parse(entry.payload);
  delete station.outletListing.location;
  delete station.outletListing.locationVersion;
  delete station.outletListing.position;
  station.city = 'Bengaluru';
  entry.payload = JSON.stringify([station]);
  request.mock.mockImplementation(async () => { throw new Error('Offline'); });
  const rechecked = await searchWithProvider(db, mysuru, 5, createIndiaFuelPumps(approved, lookup), true);
  assert.deepEqual(rechecked.stations, []);
  assert.equal(rechecked.catalogueSync.offline, true);
  assert.equal(request.mock.callCount(), 3);
});
