import { useCallback, useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Text, View, StyleSheet } from 'react-native';
import { useFonts } from 'expo-font';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { hideAsync, preventAutoHideAsync } from 'expo-splash-screen';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';

import { SelectedVehicleProvider } from '../context/SelectedVehicleContext';
import { migrateDbIfNeeded } from '../db/migrations';
import { AppButton } from '../components/ui';
import { useAppTheme } from '../hooks/useAppTheme';
import OwnershipRuntime from '../features/ownership/OwnershipRuntime';
import { cleanWalletFiles } from '../features/ownership/files';
import { FuelCatalogueRuntime } from '../features/stations/FuelCatalogueRuntime';
import { AndroidUpdateGate } from '../features/updates/AndroidUpdateGate';

export { ErrorBoundary } from 'expo-router';

void preventAutoHideAsync().catch(() => {});

const initializeDatabase: typeof migrateDbIfNeeded = async db => {
  await migrateDbIfNeeded(db);
  await cleanWalletFiles(db, true).catch(() => {});
};

function DatabaseError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const { colors } = useAppTheme();
  useEffect(() => { void hideAsync().catch(() => {}); }, []);
  return (
    <View style={[styles.errorScreen, { backgroundColor: colors.background }]}>
      <Text style={[styles.errorTitle, { color: colors.text }]}>DriveSentry couldn’t open your garage</Text>
      <Text style={[styles.errorBody, { color: colors.muted }]}>{message}</Text>
      <AppButton label="Try again" onPress={onRetry} />
    </View>
  );
}

export default function RootLayout() {
  const { dark, colors } = useAppTheme();
  const reduceMotion = useReducedMotion();
  const [fontsLoaded, fontError] = useFonts({ Inter_700Bold });
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const handleDatabaseError = useCallback((error: Error) => {
    // The provider reports an initialization error during render.
    setTimeout(() => setDatabaseError(error.message), 0);
  }, []);

  if (!fontsLoaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      {databaseError ? (
        <DatabaseError
          message={databaseError}
          onRetry={() => setDatabaseError(null)}
        />
      ) : (
        <SQLiteProvider databaseName="drivesentry.db" onInit={initializeDatabase} onError={handleDatabaseError}>
          <SelectedVehicleProvider>
            <ReadySurface />
            <OwnershipRuntime />
            <FuelCatalogueRuntime />
            <StatusBar style={dark ? 'light' : 'dark'} />
            <Animated.View style={{ flex: 1 }} entering={reduceMotion ? undefined : FadeIn.duration(240)}>
            <Stack screenOptions={{
              headerShown: false,
              animation: reduceMotion ? 'none' : 'fade',
              animationDuration: 210,
              contentStyle: { backgroundColor: colors.background },
            }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="vehicles/new" />
              <Stack.Screen name="vehicles/[id]/index" />
              <Stack.Screen name="vehicles/[id]/edit" />
              <Stack.Screen name="fuel/new" />
              <Stack.Screen name="fuel/[id]/edit" />
              <Stack.Screen name="maintenance/new" />
              <Stack.Screen name="maintenance/[id]/edit" />
              <Stack.Screen name="maintenance/schedule/new" />
              <Stack.Screen name="maintenance/schedule/[id]/edit" />
            </Stack>
            </Animated.View>
            <AndroidUpdateGate />
          </SelectedVehicleProvider>
        </SQLiteProvider>
      )}
    </SafeAreaProvider>
  );
}

function ReadySurface() {
  useEffect(() => { void hideAsync().catch(() => {}); }, []);
  return null;
}

const styles = StyleSheet.create({
  errorScreen: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
  errorTitle: { fontSize: 24, fontWeight: '800' },
  errorBody: { fontSize: 15, lineHeight: 22 },
});
