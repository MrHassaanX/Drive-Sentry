import { useCallback, useEffect, useRef, useState } from 'react';
import Constants from 'expo-constants';
import { useSQLiteContext } from 'expo-sqlite';
import { useFuelDataActivation } from '../fuelPrices/useFuelDataActivation';
import { type SearchOrigin, type StationSearchSource } from './deviceLocation';
import { resolveForegroundLocation } from './foregroundLocation';
import type { Radius } from './provider';
import { checkFuelCatalogue, searchForProfile } from './search';
import { indiaCityPlace } from './indiaCities';

const defaultRadius = 5;
const profile = Constants.expoConfig?.extra?.buildProfile;
const searchStations = searchForProfile(profile);
// Keep the explicit location choice in the Fuel Assistant session. GPS fixes
// themselves are reacquired and never saved as a preferred coordinate.
let preference: { source: Exclude<StationSearchSource, 'reuse'> } = { source: 'gps' };

export function useStationSearch(initialCity?: string) {
  const db = useSQLiteContext();
  const [origin, setOrigin] = useState<SearchOrigin>();
  const originRef = useRef<SearchOrigin>(undefined);
  const [radius, setRadius] = useState<Radius>(defaultRadius);
  const [result, setResult] = useState<Awaited<ReturnType<typeof searchStations>>>();
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(true);
  const operation = useRef<symbol>(undefined);
  const appliedPreference = useRef<typeof preference>(undefined);
  const radiusRef = useRef(defaultRadius as Radius);
  const consumedCity = useRef<string>(undefined);

  const search = useCallback(async (source: StationSearchSource, km: Radius, refresh = false, retryGps = true) => {
    const token = Symbol();
    operation.current = token;
    const active = () => operation.current === token;
    setBusy(true);
    setMessage('');
    const retain = source === 'reuse' && radiusRef.current === km;
    setRadius(km);
    radiusRef.current = km;
    if (!retain) setResult(undefined);
    if (source === 'gps') {
      originRef.current = undefined;
      setOrigin(undefined);
    }

    try {
      const center = await resolveForegroundLocation(source, originRef.current, retryGps);
      if (!active() || !center) return;
      originRef.current = center;
      setOrigin(center);
      try {
        const nearby = await searchStations(db, center, km, refresh);
        if (active()) setResult(nearby);
      } catch {
        if (active()) setMessage('Outlets could not be loaded. Try Refresh or choose another area.');
      }
    } catch (error) {
      if (active()) setMessage(error instanceof Error ? error.message : 'Station search unavailable. Please retry.');
    } finally {
      if (active()) {
        operation.current = undefined;
        setBusy(false);
      }
    }
  }, [db]);

  useFuelDataActivation(useCallback(() => {
    if (operation.current) return;
    const place = initialCity && consumedCity.current !== initialCity ? indiaCityPlace(initialCity) : undefined;
    if (place) {
      consumedCity.current = initialCity;
      preference = { source: place };
    }
    if (appliedPreference.current === preference) {
      if (originRef.current) void search('reuse', radiusRef.current);
      else void checkFuelCatalogue(db, profile).catch(() => {});
      return;
    }
    appliedPreference.current = preference;
    // Check the index while the device obtains a location. The search shares the same request.
    void checkFuelCatalogue(db, profile).catch(() => {});
    void search(preference.source, radiusRef.current, false, false);
  }, [db, initialCity, search]));

  useEffect(() => () => { operation.current = undefined; appliedPreference.current = undefined; }, []);

  function run(source: StationSearchSource, km: Radius, refresh = false) {
    // A typed place can replace an in-flight location fix before a provider lookup starts.
    if (operation.current && (typeof source !== 'object' || originRef.current)) return;
    if (source !== 'reuse') {
      preference = { source };
      appliedPreference.current = preference;
    }
    void search(source, km, refresh);
  }

  return { origin, radius, result, message, busy, run };
}
