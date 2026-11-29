import { useCallback, useEffect, useState } from 'react';
import Constants from 'expo-constants';
import { useSQLiteContext } from 'expo-sqlite';
import { checkFuelCatalogue } from '../stations/search';
import { isMetroCity, type CityId, type PriceResult } from './model';
import { loadPrices } from './service';
import { useFuelDataActivation } from './useFuelDataActivation';

const profile = Constants.expoConfig?.extra?.buildProfile;

export function useFuelPrices() {
  const database = useSQLiteContext();
  const [cityId, setCityId] = useState<CityId>('delhi');
  const [request, setRequest] = useState<{ force: boolean }>();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<PriceResult>();
  const [error, setError] = useState('');

  useFuelDataActivation(useCallback(() => {
    void checkFuelCatalogue(database, profile).catch(() => {});
    setRequest({ force: false });
  }, [database]));

  useEffect(() => {
    if (!request || !isMetroCity(cityId)) return;
    let active = true;
    void loadPrices(database, request.force).then(next => {
      if (active) {
        setResult(next);
        setError('');
      }
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Metro prices are unavailable.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [database, cityId, request]);

  function selectCity(next: CityId) {
    if (next === cityId) return;
    setCityId(next);
    setRequest({ force: false });
    setError('');
    setLoading(isMetroCity(next));
  }

  function refresh() {
    if (loading || !isMetroCity(cityId)) return;
    setError('');
    setLoading(true);
    setRequest({ force: true });
  }

  return { cityId, selectCity, refresh, result, error, loading };
}
