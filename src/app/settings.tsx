import { router, useLocalSearchParams } from 'expo-router';
import Constants from 'expo-constants';
import { useState } from 'react';
import { PilotHeader, PilotPanel, PilotRow, PilotScreen, PilotSheet, PilotText, SectionTitle } from '../components/pilot';
import { useSelectedVehicle } from '../context/SelectedVehicleContext';
import { useAppTheme } from '../hooks/useAppTheme';
import { ReminderSettings } from '../features/ownership/OwnershipSummary';

export default function SettingsScreen() {
  const { section } = useLocalSearchParams<{ section?: string }>();
  return <SettingsContent key={section ?? 'settings'} initial={section} />;
}

function SettingsContent({ initial }: { initial?: string }) {
  const { dark } = useAppTheme();
  const { vehicles } = useSelectedVehicle();
  const config = Constants.expoConfig;
  const [section, setSection] = useState(initial);
  return <PilotScreen>
    <PilotHeader title="Settings" subtitle="Appearance, reminders and app information"
      onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />
    <SectionTitle title="Preferences" />
    <PilotPanel style={{ padding: 0, gap: 0 }}>
      <PilotRow icon="settings" title="Appearance" detail={dark ? 'Dark · Follows system' : 'Light · Follows system'} onPress={() => setSection('appearance')} />
      <PilotRow icon="bell" title="Document and warranty reminders" detail="Choose when to receive expiry alerts" onPress={() => setSection('reminders')} />
    </PilotPanel>
    <SectionTitle title="DriveSentry" />
    <PilotPanel style={{ padding: 0, gap: 0 }}>
      <PilotRow icon="shield" title="Privacy and local data" detail={vehicles.length + ' saved vehicles'} onPress={() => setSection('privacy')} />
      <PilotRow icon="info" title="About DriveSentry" detail={'Version ' + (config?.version ?? 'unknown')} onPress={() => setSection('about')} />
    </PilotPanel>
    {section && <PilotSheet title={section === 'appearance' ? 'Appearance' : section === 'reminders' ? 'Reminders' : section === 'privacy' ? 'Privacy and local data' : 'About DriveSentry'}
      onClose={() => setSection(undefined)}>
      {section === 'appearance' ? <PilotText>DriveSentry follows your device appearance. To switch themes, change your device’s light or dark mode.</PilotText> :
        section === 'reminders' ? <ReminderSettings /> : section === 'privacy' ?
          <>
            <PilotText>Your records and documents are stored in the app. Receipt and document scanning runs on your device.</PilotText>
            <PilotText>Online searches may send place names or coordinates to the selected provider. Map tiles are loaded for the area on screen. External directions open another app or website with the destination.</PilotText>
            <PilotText>Export records and keep original documents before uninstalling or moving to another device. Share exported files only with recipients you choose.</PilotText>
          </> :
          <><PilotText kind="label">{config?.extra?.buildProfile === 'academic-testing' ? 'College Demo · Academic testing' : config?.extra?.buildProfile === 'beta' ? 'DriveSentry Beta · public data' : 'DriveSentry · Release profile'}</PilotText>
            <PilotText tone="muted">Version {config?.version ?? 'unknown'} · Build {config?.extra?.androidBuild ?? 'unknown'} · {config?.extra?.buildRevision ?? 'local'}</PilotText></>}
    </PilotSheet>}
  </PilotScreen>;
}
