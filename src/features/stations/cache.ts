import type { SQLiteDatabase } from 'expo-sqlite';

export const catalogueCachePrefix = 'fuel-catalogue-v1/';

export function readStationCache(db: SQLiteDatabase, key: string) {
  return db.getFirstAsync<{ payload: string; fetched: string }>(
    'SELECT payload, fetched FROM station_search_cache WHERE area_radius = ?', key);
}

export function writeStationCache(db: SQLiteDatabase, key: string, value: unknown, fetched: string) {
  return db.runAsync(
    'INSERT OR REPLACE INTO station_search_cache(area_radius, payload, fetched) VALUES (?, ?, ?)',
    key, JSON.stringify(value), fetched);
}

export function pruneStationCache(db: SQLiteDatabase) {
  return db.execAsync(`DELETE FROM station_search_cache WHERE area_radius IN (
    SELECT area_radius FROM station_search_cache WHERE area_radius NOT LIKE '${catalogueCachePrefix}%'
    ORDER BY fetched DESC LIMIT -1 OFFSET 20
  )`);
}

export function pruneCatalogueShards(db: SQLiteDatabase) {
  return db.execAsync(`DELETE FROM station_search_cache WHERE area_radius IN (
    SELECT area_radius FROM station_search_cache WHERE area_radius LIKE '${catalogueCachePrefix}shard/%'
    ORDER BY fetched DESC LIMIT -1 OFFSET 24
  )`);
}
