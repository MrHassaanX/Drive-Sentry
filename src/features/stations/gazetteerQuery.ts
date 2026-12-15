import type { SQLiteDatabase } from 'expo-sqlite';

type Row = { id: number; name: string; area: string; lat: number; lon: number };
export const placeKey = (value: string) => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export async function findIndianPlaces(db: Pick<SQLiteDatabase, 'getAllAsync'>, text: string) {
  const [query, ...qualifiers] = text.split(',').map(placeKey).filter(Boolean);
  if (!query || query.length < 2 || text.length > 160) return [];
  const clauses = qualifiers.map(() => 'AND lower(a.label) LIKE ?').join(' ');
  const rows = await db.getAllAsync<Row>(`
    SELECT p.id, p.name, a.label AS area, p.lat, p.lon
    FROM lookup k JOIN place p ON k.id = p.id JOIN area a ON p.area = a.id
    WHERE k.key >= ? AND k.key < ? ${clauses}
    GROUP BY p.id
    ORDER BY MAX(k.key = ?) DESC, lower(p.name) = ? DESC, p.rank DESC, p.name
    LIMIT 30
  `, query, query + '\u{10ffff}', ...qualifiers.map(part => '%' + part + '%'), query, query);
  const seen = new Set<string>();
  return rows.flatMap(row => {
    const label = [row.name, row.area].filter(Boolean).join(', ');
    const key = placeKey(label) + '/' + Math.round(row.lat / 250) + '/' + Math.round(row.lon / 250);
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ id: 'geonames/' + row.id, label, latitude: row.lat / 1e5, longitude: row.lon / 1e5,
      source: 'GeoNames' as const }];
  }).slice(0, 12);
}

export type PlaceAnchor = { latitude: number; longitude: number; population: number };
export type PlaceAnchors = Map<string, PlaceAnchor[]>;
export type PlaceAnchorLookup = (keys: readonly string[]) => Promise<PlaceAnchors>;

export async function findPlaceAnchors(db: Pick<SQLiteDatabase, 'getAllAsync'>, keys: readonly string[]) {
  const anchors: PlaceAnchors = new Map();
  // SQLite's parameter limit varies by platform. Keep batched exact lookups bounded.
  for (let start = 0; start < keys.length; start += 250) {
    const batch = keys.slice(start, start + 250);
    const rows = await db.getAllAsync<{ key: string; lat: number; lon: number; rank: number }>(`
      SELECT k.key, p.lat, p.lon, p.rank
      FROM lookup k JOIN place p ON k.id = p.id
      WHERE k.key IN (${batch.map(() => '?').join(', ')})
    `, ...batch);
    for (const { key, lat, lon, rank } of rows) {
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const values = anchors.get(key) ?? [];
      values.push({ latitude: lat / 1e5, longitude: lon / 1e5, population: rank });
      anchors.set(key, values);
    }
  }
  return anchors;
}
