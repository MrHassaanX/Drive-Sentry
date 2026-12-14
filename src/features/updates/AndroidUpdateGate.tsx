import { useEffect, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppButton } from '../../components/ui';
import { useAppTheme } from '../../hooks/useAppTheme';
import { latestReleaseApi, publishedAndroidVersion, updateForVersion } from './release';

const checkIntervalMs = 5 * 60_000;
const profile = Constants.expoConfig?.extra?.buildProfile;
const installedVersion = Constants.expoConfig?.version ?? '';
const enabled = Platform.OS === 'android' && profile === 'stable' && !__DEV__;

function cachedUpdate() {
  try {
    const cache = new File(Paths.document, 'verified-android-version.txt');
    if (cache.exists && cache.size <= 32) return updateForVersion(cache.textSync().trim(), installedVersion);
  } catch { /* A cache failure must not block a first offline launch. */ }
}

export function AndroidUpdateGate() {
  const { colors } = useAppTheme();
  const [update, setUpdate] = useState(() => enabled ? cachedUpdate() : undefined);
  const [downloadError, setDownloadError] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let lastAttempt = -Infinity;
    let active = true;
    let request: AbortController | undefined;
    async function check() {
      if (request || Date.now() - lastAttempt < checkIntervalMs) return;
      lastAttempt = Date.now();
      request = new AbortController();
      const controller = request;
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(latestReleaseApi, {
          signal: controller.signal,
          headers: { Accept: 'application/vnd.github+json', 'Cache-Control': 'no-cache' },
        });
        if (!response.ok) return;
        const version = publishedAndroidVersion(await response.json());
        if (!version || !active || controller.signal.aborted) return;
        setUpdate(updateForVersion(version, installedVersion));
        try {
          const cache = new File(Paths.document, 'verified-android-version.txt');
          if (!cache.exists) cache.create();
          cache.write(version);
        } catch { /* Keep the verified response active for this session. */ }
      } catch {
        // Keep local records available if GitHub is temporarily unreachable.
      } finally {
        clearTimeout(timer);
        request = undefined;
      }
    }
    void check();
    const listener = AppState.addEventListener('change', state => { if (state === 'active') void check(); });
    return () => { active = false; listener.remove(); request?.abort(); };
  }, []);

  if (!update) return null;
  return <Modal animationType="none" visible onRequestClose={() => {}} presentationStyle="fullScreen">
    <SafeAreaProvider>
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.content} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Update required</Text>
          <Text style={[styles.body, { color: colors.muted }]}>
            DriveSentry {update.version} is available. Download and install it over this version to keep your garage and documents.
          </Text>
          <AppButton label="Download update" onPress={() => {
            setDownloadError(false);
            void Linking.openURL(update.downloadUrl).catch(() => setDownloadError(true));
          }} />
          {downloadError && <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>
            The download could not open. Check your connection and try again.
          </Text>}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center' },
  content: { padding: 24, gap: 16 },
  title: { fontSize: 28, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 24 },
});
