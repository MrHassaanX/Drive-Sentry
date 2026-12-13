
import { useCallback, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { VehicleHero } from '../../components/VehicleHero';
import { AnimatedValue, Reveal } from '../../components/motion';
import { listDocuments, type WalletDocument } from '../../features/ownership/documents';
import { expiryStatus } from '../../features/ownership/dates';
import { type AppIconName } from '../../components/AppIcon';
import { PilotAction, PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotScreen, PilotSheet, PilotText, PilotTile, SectionTitle, pilotSpace } from '../../components/pilot';
import { InlineMessage, LoadingState } from '../../components/ui';
import { useSelectedVehicle } from '../../context/SelectedVehicleContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useFuelEntries } from '../../features/fuel/useFuelEntries';
import { formatFuelDate, formatRupees } from '../../features/fuel/formatters';
import { getMaintenanceOverview } from '../../features/maintenance/calculations';
import { useMaintenance } from '../../features/maintenance/useMaintenance';
import { IntelligenceSummary } from '../../features/intelligence/IntelligenceSummary';
import { OwnershipSummary } from '../../features/ownership/OwnershipSummary';

export default function HomeScreen() {
  return <HomeDashboard />;
}

function HomeDashboard() {
  const { colors } = useAppTheme();
  const db = useSQLiteContext();
  const { vehicles, selectedVehicle: vehicle, isLoading, error, selectVehicle, refresh } = useSelectedVehicle();
  const { insights, isLoading: loadingFuel, error: fuelError } = useFuelEntries();
  const { records, schedules, fuelEntries, isLoading: loadingService, error: serviceError } = useMaintenance();
  const [sheet, setSheet] = useState<'vehicles' | 'reminders'>();
  const [switching, setSwitching] = useState(false);
  const [attentionDocument, setAttentionDocument] = useState<WalletDocument>();
  useFocusEffect(useCallback(() => {
    let active = true;
    void listDocuments(db).then(items => {
      const itemsInScope = items.filter(item => item.vehicle_id === null || item.vehicle_id === vehicle?.id);
      const urgent = itemsInScope.find(item => expiryStatus(item.expires_on) === 'Expired') ??
        itemsInScope.find(item => expiryStatus(item.expires_on) === 'Expiring soon');
      if (active) setAttentionDocument(urgent);
    }).catch(() => { if (active) setAttentionDocument(undefined); });
    return () => { active = false; };
  }, [db, vehicle?.id]));
  const close = () => setSheet(undefined);
  useFocusEffect(useCallback(() => () => setSheet(undefined), []));

  const statuses = vehicle ? getMaintenanceOverview(vehicle.current_odometer_km, fuelEntries, schedules).statuses : [];
  const attention = statuses.filter(({ state }) => state === 'overdue' || state === 'due-now').length;
  const dueSoon = statuses.filter(({ state }) => state === 'due-soon').length;
  const serviceHint = serviceError || (loadingService ? 'Checking service schedules…' : attention
    ? attention + (attention === 1 ? ' service needs attention' : ' services need attention')
    : dueSoon ? dueSoon + (dueSoon === 1 ? ' service due soon' : ' services due soon')
      : statuses.some(item => item.state === 'needs-baseline') ? 'Some schedules need a starting reading'
        : statuses.length ? 'No service due soon' : 'Schedules and service history');
  const mileage = insights.latestMileage;
  const fuelHint = fuelError || (loadingFuel ? 'Loading saved refills…' : insights.entries.length
    ? formatRupees(insights.monthSpendPaise) + ' this month' + (mileage
      ? ' · ' + mileage.efficiencyKmPerUnit.toFixed(1) + ' km/' + (mileage.quantityUnit === 'kg' ? 'kg' : 'L') : '')
    : 'No refills recorded');
  const service = () => router.navigate('/(tabs)/maintenance');
  const actions: { label: string; icon: AppIconName; run: () => void }[] = [
    { label: 'Log fuel', icon: 'fuel', run: () => {
      if (!vehicle) router.push('/vehicles/new');
      else if (vehicle.fuel_type === 'electric') router.navigate('/(tabs)/fuel');
      else router.push('/fuel/new');
    } },
    { label: 'Scan receipt', icon: 'receipt', run: () => router.push({ pathname: '/receipt', params: { kind: 'fuel' } }) },
    { label: 'Plan trip', icon: 'route', run: () => router.push('/trip-planner') },
    { label: 'Find fuel', icon: 'pin', run: () => router.push('/fuel/nearby') },
  ];
  const separator = <View style={[styles.separator, { backgroundColor: colors.border }]} />;

  return <PilotScreen tab>
    <PilotHeader title="DriveSentry" subtitle="Your vehicle, your journey" action={<View style={styles.brandActions}>
      <Image source={require('../../../assets/images/icon.png')} accessibilityLabel="DriveSentry shield and vehicle logo" style={styles.brandMark} />
      <PilotIconButton label="Reminders" icon="bell" onPress={() => setSheet('reminders')} />
    </View>} />
    {error && <><InlineMessage tone="error">{error}</InlineMessage><PilotAction label="Try again" secondary onPress={() => void refresh()} /></>}
    {vehicle ? <VehicleHero vehicle={vehicle}
      onSwitch={() => setSheet('vehicles')}
      onDetails={() => router.push({ pathname: '/vehicles/[id]', params: { id: String(vehicle.id) } })} /> : isLoading ? <LoadingState label="Opening your garage…" /> : !error &&
      <PilotPanel>
        <PilotText kind="section" header>Add your first vehicle</PilotText>
        <PilotText tone="muted">Keep your refills, service history and documents together.</PilotText>
        <PilotAction label="Add a vehicle" icon="plus" onPress={() => router.push('/vehicles/new')} />
      </PilotPanel>}

    <View style={styles.group}>
      <SectionTitle title="Quick actions" />
      <View style={styles.actions}>
        {actions.map(({ label, icon, run }) => <PilotTile key={label} label={label} icon={icon} onPress={run} />)}
      </View>
    </View>

    <View style={styles.group}>
      <SectionTitle title="Coming up" action="Reminders" onPress={() => setSheet('reminders')} />
      <PilotPanel style={styles.list}>
        {attentionDocument && (attentionDocument.vehicle_id === null || attentionDocument.vehicle_id === vehicle?.id) ? <PilotRow icon="document" title={attentionDocument.title}
          detail={expiryStatus(attentionDocument.expires_on) + (attentionDocument.expires_on ? ' · ' + attentionDocument.expires_on : '')}
          onPress={() => router.push({ pathname: '/documents', params: { edit: String(attentionDocument.id) } })} /> :
          <PilotRow icon="calendar" title={attention || dueSoon ? 'Service reminders' : 'Service schedule'} detail={serviceHint} onPress={service} />}
      </PilotPanel>
    </View>

    {vehicle && <View style={styles.group}>
      <SectionTitle title="Fuel snapshot" action="Fuel log" onPress={() => router.navigate('/(tabs)/fuel')} />
      <View style={styles.actions}>
        <PilotPanel style={styles.stat}>
          <PilotText kind="eyebrow" tone="muted">Spent this month</PilotText>
          {insights.entries.length ? <AnimatedValue value={insights.monthSpendPaise} format={formatRupees}
            style={{ color: colors.text, fontSize: 24, fontWeight: '800' }} /> : <PilotText kind="label">No refills recorded</PilotText>}
        </PilotPanel>
        <PilotPanel style={styles.stat}>
          <PilotText kind="eyebrow" tone="muted">Latest mileage</PilotText>
          <PilotText kind="label">{mileage ? mileage.efficiencyKmPerUnit.toFixed(1) + ' km/' + (mileage.quantityUnit === 'kg' ? 'kg' : 'L') : 'Awaiting a full-tank interval'}</PilotText>
        </PilotPanel>
      </View>
      {(insights.entries.length > 0 || records.length > 0) && <Reveal>
        <SectionTitle title="Recent activity" />
        <PilotPanel style={styles.list}>
          {insights.entries[0] && <PilotRow icon="fuel" title="Latest refill" detail={formatFuelDate(insights.entries[0].refuelled_at)}
            onPress={() => router.navigate('/(tabs)/fuel')} />}
          {records[0] && <PilotRow icon="service" title={records[0].category} detail={records[0].service_date} onPress={service} />}
        </PilotPanel>
      </Reveal>}
    </View>}

    <View style={styles.group}>
      <PilotText kind="section" header>Vehicle essentials</PilotText>
      <PilotPanel style={styles.list}>
        <PilotRow icon="document" title="Documents" detail="Insurance, registration and PUC" onPress={() => router.push('/documents')} />
        {separator}
        <PilotRow icon="service" title="Service" detail={serviceHint} onPress={service} />
        {vehicle && <>
          {separator}
          <PilotRow icon="chart" title="Ownership costs" detail="Expenses and reports"
            onPress={() => router.push({ pathname: '/ownership', params: { vehicle: String(vehicle.id) } })} />
        </>}
      </PilotPanel>
    </View>

    <View style={styles.group}>
      <PilotText kind="section" header>Fuel insights</PilotText>
      <PilotPanel style={styles.list}>
        {vehicle && <>
          <PilotRow icon="fuel" title="Fuel log" detail={fuelHint} onPress={() => router.navigate('/(tabs)/fuel')} />
          {separator}
        </>}
        <PilotRow icon="price" title="Fuel prices" detail="Outlet observations and city references" onPress={() => router.push('/fuel/prices')} />
      </PilotPanel>
    </View>

    {sheet === 'vehicles' && <PilotSheet title="Choose active vehicle" onClose={close}>
      {vehicles.map(item => <PilotRow key={item.id} icon={item.vehicle_type === 'motorcycle' ? 'bike' : 'vehicle'}
        title={item.name} detail={item.manufacturer + ' ' + item.model} checked={item.id === vehicle?.id}
        onPress={() => {
          if (switching) return;
          setSwitching(true);
          void selectVehicle(item.id).finally(() => { setSwitching(false); close(); });
        }} />)}
      <PilotAction label="Manage garage" secondary onPress={() => { close(); router.navigate('/(tabs)/vehicles'); }} />
    </PilotSheet>}
    {sheet === 'reminders' && <PilotSheet title="Reminders" onClose={close}>
      {vehicle && <PilotRow icon="service" title="Service reminders" detail={serviceHint} onPress={() => { close(); service(); }} />}
      <OwnershipSummary vehicleId={vehicle?.id} />
      <IntelligenceSummary vehicleId={vehicle?.id} />
      <PilotAction label="Reminder settings" secondary onPress={() => { close(); router.push('/settings'); }} />
    </PilotSheet>}
  </PilotScreen>;
}

const styles = StyleSheet.create({
  brandActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { width: 38, height: 38, borderRadius: 10 },
  group: { gap: pilotSpace.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: pilotSpace.sm },
  stat: { flex: 1, minWidth: 130 },
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 62, marginRight: pilotSpace.md },
});
