import { useEffect } from 'react';
import Constants from 'expo-constants';
import { AppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { checkFuelCatalogue } from './search';
import { usesFuelCatalogue } from './catalogueProfile';

const profile = Constants.expoConfig?.extra?.buildProfile;

/** Checks the published catalogue on app startup and resume; the adapter enforces its daily interval. */
export function FuelCatalogueRuntime() {
  const db = useSQLiteContext();

  useEffect(() => {
    if (!usesFuelCatalogue(profile)) return;
    let checking = false;
    const check = () => {
      if (checking || AppState.currentState !== 'active') return;
      checking = true;
      void checkFuelCatalogue(db, profile).catch(() => {}).finally(() => { checking = false; });
    };
    check();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') check();
    });
    const interval = setInterval(check, 15 * 60 * 1000);
    return () => {
      clearInterval(interval);
      subscription.remove();
    };
  }, [db]);

  return null;
}
