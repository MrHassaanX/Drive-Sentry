import { importDatabaseFromAssetAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { findIndianPlaces, findPlaceAnchors } from './gazetteerQuery';

let database: Promise<SQLiteDatabase> | undefined;
const databaseName = 'india-places-20261122-v1.db';

function openIndiaGazetteer() {
  if (!database) {
    database = importDatabaseFromAssetAsync(databaseName, {
      assetId: require('../../../assets/india-places.db'),
    }).then(() => openDatabaseAsync(databaseName)).catch(error => {
      database = undefined;
      throw error;
    });
  }
  return database;
}

export async function searchIndiaGazetteer(text: string) {
  return findIndianPlaces(await openIndiaGazetteer(), text);
}

export async function lookupIndiaPlaceAnchors(keys: readonly string[]) {
  return findPlaceAnchors(await openIndiaGazetteer(), keys);
}
