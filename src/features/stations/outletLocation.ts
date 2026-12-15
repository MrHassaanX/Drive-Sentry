import { placeKey, type PlaceAnchorLookup, type PlaceAnchors } from './gazetteerQuery.ts';
import { distance, type Point, type Station } from './provider.ts';

const pinPattern = /^[1-9]\d{5}$/;
export const outletLocationCacheVersion = 'location-v1';

function locationKeys(station: Station) {
  // The former shard cache stores the PIN only as the final part of the address.
  const pin = station.outletListing?.postalCode || station.address.split(',').at(-1)?.trim() || '';
  const city = station.city || '';
  const places = [city, city.split(',').at(-1) || ''].map(placeKey).filter(key => key && !pinPattern.test(key));
  return { pin: pinPattern.test(pin) ? pin : '', places: [...new Set(places)] };
}

function nearest(point: Point, candidates: readonly Point[]) {
  return candidates.reduce((best, candidate) => Math.min(best, distance(point, candidate)), Infinity);
}

export function outletLocationStatus(station: Station, anchors: PlaceAnchors) {
  const { pin, places } = locationKeys(station);
  const postalPoints = anchors.get(pin) ?? [];
  const namedPlaces = places.map(key => anchors.get(key)).find(values => values?.length) ?? [];
  const postalDistance = nearest(station, postalPoints);
  const placeDistance = nearest(station, namedPlaces);
  const placeAgrees = placeDistance <= 12;
  // Some postal records use district centroids. Keep a close city match when
  // that explains moderate drift, but reject a far PIN or a city with no nearby namesake.
  if ((postalPoints.length && postalDistance > (placeAgrees ? 65 : 45)) ||
      (namedPlaces.some(anchor => anchor.population >= 20_000) && placeDistance > 45)) return 'conflict';
  if (postalDistance <= 15 || (placeAgrees && (!pin || postalPoints.length))) return 'checked';
  return 'unverified';
}

export async function checkOutletLocations(stations: Station[], lookup?: PlaceAnchorLookup): Promise<Station[]> {
  const keys = new Set(stations.flatMap(station => {
    const { pin, places } = locationKeys(station);
    return pin ? [pin, ...places] : places;
  }));
  const anchors: PlaceAnchors = lookup && keys.size ? await lookup([...keys]) : new Map();
  return stations.flatMap(station => {
    if (!station.outletListing) return [];
    const location = outletLocationStatus(station, anchors);
    if (location === 'conflict') return [];
    const position = { latitude: station.latitude, longitude: station.longitude };
    return [{ ...station, outletListing: { ...station.outletListing, location, position,
      locationVersion: outletLocationCacheVersion } }];
  });
}
