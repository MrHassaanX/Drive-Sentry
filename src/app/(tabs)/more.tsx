import { router } from 'expo-router';
import { PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotScreen, SectionTitle } from '../../components/pilot';
import { useSelectedVehicle } from '../../context/SelectedVehicleContext';

export default function MoreScreen() {
  const { selectedVehicle } = useSelectedVehicle();
  const settings = () => router.push('/settings');
  return <PilotScreen tab>
    <PilotHeader title="More" subtitle="Records and preferences" action={<PilotIconButton label="Settings" icon="settings" onPress={settings} />} />
    <PilotPanel style={{ padding: 0 }}>
      <PilotRow icon="vehicle" title={selectedVehicle?.name ?? 'Choose a vehicle'} detail="Manage your active vehicle"
        onPress={() => router.navigate('/(tabs)/vehicles')} />
    </PilotPanel>
    <SectionTitle title="Vehicle essentials" />
    <PilotPanel style={{ padding: 0, gap: 4 }}>
      <PilotRow icon="document" title="Documents" detail="Registration, insurance and PUC" onPress={() => router.push('/documents')} />
      <PilotRow icon="chart" title="Ownership costs" detail="Recorded expenses and spending"
        onPress={() => router.push('/ownership')} />
      <PilotRow icon="shield" title="Warranties" detail="Component coverage and repair insights" onPress={() => router.push('/service-intelligence')} />
      <PilotRow icon="bookmark" title="Saved trips" detail="Open an itinerary offline"
        onPress={() => router.push({ pathname: '/trip-planner', params: { saved: '1' } })} />
      <PilotRow icon="download" title="Reports" detail="Export CSV or PDF"
        onPress={() => router.push({ pathname: '/ownership', params: { report: '1' } })} />
    </PilotPanel>
    <SectionTitle title="Preferences" />
    <PilotPanel style={{ padding: 0, gap: 4 }}>
      <PilotRow icon="bell" title="Reminders" detail="Document and warranty alerts"
        onPress={() => router.push({ pathname: '/settings', params: { section: 'reminders' } })} />
      <PilotRow icon="settings" title="Settings" detail="Appearance and preferences" onPress={settings} />
      <PilotRow icon="info" title="Privacy and about" detail="On-device storage and app information"
        onPress={() => router.push({ pathname: '/settings', params: { section: 'about' } })} />
    </PilotPanel>
  </PilotScreen>;
}
