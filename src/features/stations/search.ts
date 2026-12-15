import type { SQLiteDatabase } from 'expo-sqlite';
import { usesFuelCatalogue } from './catalogueProfile.ts';
import { pruneStationCache, readStationCache, writeStationCache } from './cache.ts';
import { createGeoapifyClient, normalizeGeoapify } from './geoapify.ts';
import { createIndiaFuelPumps, indiaFuelPumpsBrands, type CatalogueCacheState } from './indiaFuelPumps.ts';
import { createOverpassClient, fetchArea, fresh, nearby, normalize, searchArea, type Point, type Radius, type Station } from './provider.ts';

type Provider = {
  cachePrefix: string;
  normalize: (data: unknown) => Station[];
  currentCache?: (data: unknown) => boolean;
  prepareArea?: (db: SQLiteDatabase, area: string, radius: Radius, refresh: boolean) => Promise<CatalogueCacheState | undefined>;
  fetch: (area: string, radius: Radius, refresh: boolean, db?: SQLiteDatabase) =>
    Promise<{ data: unknown; source: string; limited?: boolean; partial?: boolean; catalogue?: CatalogueCacheState }>;
};

const geoapify: Provider = {
  cachePrefix: 'geoapify/',
  normalize: normalizeGeoapify,
  currentCache: data => typeof data === 'object' && data !== null && 'outletFootprints' in data,
  fetch: createGeoapifyClient(process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY),
};

const overpass: Provider = { cachePrefix: '', normalize, fetch: fetchArea };
const fetchAsiaOpenMap = createOverpassClient([{
  name: 'OpenStreetMap · Asia extract',
  url: 'https://ovp.dresel.systems/api-as/interpreter',
}], true);
const asiaOpenStreetMap: Provider = {
  cachePrefix: 'osm-asia-geojson/',
  normalize,
  fetch: fetchAsiaOpenMap,
};
const indiaFuelPumps = createIndiaFuelPumps(indiaFuelPumpsBrands(true), async keys =>
  (await import('./indiaGazetteer.ts')).lookupIndiaPlaceAnchors(keys));
export const getIndiaCatalogueCoverage = () => indiaFuelPumps.coverage();
export const fetchCorridorOpenMap = (query: string, signal?: AbortSignal) =>
  (process.env.EXPO_PUBLIC_OVERPASS_URL ? fetchArea : fetchAsiaOpenMap).queryOverpass(query, signal);
export const prepareAcademicCorridor = (db: SQLiteDatabase, centres: readonly Point[], refresh: boolean, signal?: AbortSignal) =>
  indiaFuelPumps.prepareCorridor(db, centres, refresh, signal);
export const fetchAcademicCorridorCatalogue = (centres: readonly Point[], signal?: AbortSignal, db?: SQLiteDatabase) =>
  indiaFuelPumps.fetchCorridor(centres, signal, db);
export const checkFuelCatalogue = (db: SQLiteDatabase, profile: unknown, refresh = false) =>
  usesFuelCatalogue(profile) ? indiaFuelPumps.check(db, refresh) : Promise.resolve(undefined);

export function savedCatalogueSync(saved: CatalogueCacheState | undefined, current?: CatalogueCacheState, offline = false) {
  const sync = current?.revision === saved?.revision ? current?.sync : saved?.sync;
  return sync && { ...sync, offline: offline || sync.offline };
}

export async function searchWithProvider(db: SQLiteDatabase, origin: Point, radius: Radius, provider: Provider, refresh = false) {
  const area = searchArea(origin);
  const key = provider.cachePrefix + area + '/' + radius;
  const row = await readStationCache(db, key);
  let cached;
  let current = true;
  let partial = false;
  let savedCatalogue: CatalogueCacheState | undefined;
  if (row) {
    try {
      const payload = JSON.parse(row.payload);
      const hasProvider = typeof payload?.source === 'string' && 'data' in payload;
      const source = hasProvider ? payload.source : 'OpenStreetMap';
      const data = hasProvider ? payload.data : payload;
      current = provider.currentCache?.(data) ?? true;
      partial = hasProvider && payload.partial === true;
      savedCatalogue = hasProvider && typeof payload.catalogue?.revision === 'string' ? payload.catalogue : undefined;
      cached = {
        stations: nearby(provider.normalize(data), origin, radius),
        fetched: row.fetched,
        source,
        limited: hasProvider && payload.limited === true,
      };
    } catch { /* An invalid cache entry can be replaced by a successful search. */ }
  }
  let catalogue: CatalogueCacheState | undefined;
  let response;
  try {
    catalogue = await provider.prepareArea?.(db, area, radius, refresh);
    if (cached && catalogue?.sync.offline) {
      return { ...cached, status: 'Offline or stale cached results · Refresh unavailable',
        catalogueSync: savedCatalogueSync(savedCatalogue, catalogue, true) ?? catalogue.sync };
    }
    const currentCatalogue = catalogue && catalogue.revision === savedCatalogue?.revision;
    if (cached && current && !partial && (currentCatalogue || (!catalogue && fresh(cached.fetched) && !refresh))) {
      return { ...cached, status: 'Saved results', catalogueSync: catalogue?.sync };
    }
    response = await provider.fetch(area, radius, refresh && !provider.prepareArea, db);
  } catch (error) {
    if (cached) return { ...cached, status: 'Offline or stale cached results · Refresh unavailable',
      catalogueSync: savedCatalogueSync(savedCatalogue, catalogue, true) };
    throw error;
  }
  if (response.partial && cached && !partial) {
    return { ...cached, status: 'Saved results · Latest provider coverage incomplete',
      catalogueSync: savedCatalogueSync(savedCatalogue, catalogue, true) };
  }
  const fetched = new Date(Date.now()).toISOString();
  await writeStationCache(db, key, response, fetched);
  await pruneStationCache(db);
  const status = response.catalogue?.sync.offline ? 'Offline saved data'
    : response.partial ? 'Updated results · Coverage incomplete' : 'Updated results';
  return {
    stations: nearby(provider.normalize(response.data), origin, radius),
    fetched,
    source: response.source,
    limited: response.limited === true,
    status,
    catalogueSync: response.catalogue?.sync,
  };
}

async function searchMappedStations(db: SQLiteDatabase, origin: Point, radius: Radius, refresh: boolean) {
  try {
    return await searchWithProvider(db, origin, radius, geoapify, refresh);
  } catch (error) {
    if (radius > 10 || process.env.EXPO_PUBLIC_ENABLE_OVERPASS_FALLBACK !== 'true') throw error;
    try {
      const result = await searchWithProvider(db, origin, radius, overpass, refresh);
      return { ...result, status: 'OpenStreetMap fallback · ' + result.status };
    } catch (fallbackError) {
      const primaryMessage = error instanceof Error ? error.message : 'Geoapify unavailable.';
      const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : 'OpenStreetMap fallback unavailable.';
      throw new Error(primaryMessage + ' ' + fallbackMessage);
    }
  }
}

type Search = (db: SQLiteDatabase, origin: Point, radius: Radius, refresh: boolean) =>
  ReturnType<typeof searchWithProvider>;

export function createStationSearch(primary?: Search, supplementary?: Search): Search {
  return async (db, origin, radius, refresh) => {
    if (!primary) {
      if (supplementary) return supplementary(db, origin, radius, refresh);
      throw Error('Outlet discovery is unavailable in this build.');
    }
    if (!supplementary) return primary(db, origin, radius, refresh);
    return searchCombined(db, origin, radius, refresh, primary, supplementary);
  };
}

async function searchCombined(db: SQLiteDatabase, origin: Point, radius: Radius, refresh: boolean,
  primary: Search, supplementary: Search) {
  const [catalogue, mapped] = await Promise.allSettled([
    primary(db, origin, radius, refresh),
    supplementary(db, origin, radius, refresh),
  ]);
  if (catalogue.status === 'rejected' || !catalogue.value.stations.length) {
    if (mapped.status === 'fulfilled') {
      if (catalogue.status === 'fulfilled') return {
        ...mapped.value,
        catalogueSync: catalogue.value.catalogueSync,
        status: catalogue.value.catalogueSync?.offline ? mapped.value.status + ' · Outlet observations offline' : mapped.value.status,
      };
      // Keep map search usable while reporting which catalogue step failed.
      const reason = catalogue.reason;
      const detail = reason instanceof Error && /^(?:India Fuel Pumps|Unsupported India Fuel Pumps|Incomplete India Fuel Pumps|Invalid India Fuel Pumps)/.test(reason.message)
        ? reason.message : 'Request or response unavailable.';
      console.warn('ForceGT catalogue: ' + detail);
      return { ...mapped.value, status: mapped.value.status + ' · Outlet observations unavailable' };
    }
    if (catalogue.status === 'rejected') throw catalogue.reason;
    throw mapped.reason;
  }
  if (mapped.status === 'rejected') return {
    ...catalogue.value,
    limited: true,
    status: catalogue.value.status + ' · Additional map coverage unavailable',
  };
  const catalogueStatus = catalogue.value.status.split(' · ')[0];
  const mappedStatus = mapped.value.status.split(' · ')[0];
  return {
    ...catalogue.value, limited: mapped.value.limited || catalogue.value.limited,
    source: catalogue.value.source + ' + ' + mapped.value.source,
    status: catalogueStatus === mappedStatus ? catalogueStatus : catalogueStatus + ' · Map: ' + mappedStatus,
    stations: nearby([...catalogue.value.stations, ...mapped.value.stations], origin, radius),
  };
}

const hasGeoapify = !!process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY?.trim();
const searchOpenMap: Search = (db, origin, radius, refresh) => {
  if (radius > 10) throw Error('OpenStreetMap station search supports up to 10 km.');
  const configured = !!process.env.EXPO_PUBLIC_OVERPASS_URL;
  const withinIndiaBounds = origin.latitude >= 6 && origin.latitude <= 38 &&
    origin.longitude >= 67 && origin.longitude <= 99;
  return searchWithProvider(db, origin, radius, !configured && withinIndiaBounds ? asiaOpenStreetMap : overpass, refresh);
};
const searchRelease = hasGeoapify ? searchMappedStations : searchOpenMap;
const searchCatalogueOnly: Search = (db, origin, radius, refresh) =>
  searchWithProvider(db, origin, radius, indiaFuelPumps, refresh);
const searchCatalogueNearby = createStationSearch(searchCatalogueOnly,
async (db, origin, radius, refresh) => {
  if (!hasGeoapify) return searchOpenMap(db, origin, radius, refresh);
  if (radius > 10) return searchWithProvider(db, origin, radius, geoapify, refresh);
  try { return await searchOpenMap(db, origin, radius, refresh); }
  catch { return searchWithProvider(db, origin, radius, geoapify, refresh); }
});
const searchCatalogue: Search = (db, origin, radius, refresh) =>
  (!hasGeoapify && radius > 10 ? searchCatalogueOnly : searchCatalogueNearby)(db, origin, radius, refresh);

export function searchForProfile(profile: unknown) {
  return usesFuelCatalogue(profile) ? searchCatalogue : searchRelease;
}
