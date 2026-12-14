import { useCallback, useState } from 'react';
import Constants from 'expo-constants';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ActionPair, ActionSlot, PilotAction, PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotScreen, PilotSheet, PilotText, PilotTile, SectionTitle } from '../../components/pilot';
import { AnimatedValue, Reveal } from '../../components/motion';
import { Trends } from '../../components/Charts';
import { InlineMessage, LoadingState } from '../../components/ui';
import { deleteFuelEntry } from '../../features/fuel/repository';
import { useFuelEntries } from '../../features/fuel/useFuelEntries';
import { getLatestFuelReading, localMonthKey } from '../../features/fuel/calculations';
import { formatFuelDate, formatFuelQuantity, formatRupees } from '../../features/fuel/formatters';
import type { FuelEntry } from '../../features/fuel/types';
import { useSelectedVehicle } from '../../context/SelectedVehicleContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { fuelLabels } from '../../components/VehicleHero';
import { E0_FINDER_ROUTE, E0_FINDER_TITLE } from '../../features/premium/e0';
import { useFuelDataActivation } from '../../features/fuelPrices/useFuelDataActivation';
import { checkFuelCatalogue } from '../../features/stations/search';

const profile = Constants.expoConfig?.extra?.buildProfile;

const discovery = [
  { label: 'Nearby', icon: 'pin', route: '/fuel/nearby' },
  { label: 'Prices', icon: 'price', route: '/fuel/prices' },
  { label: E0_FINDER_TITLE, icon: 'shield', route: E0_FINDER_ROUTE },
  { label: 'Trip planner', icon: 'route', route: '/trip-planner' },
] as const;

export default function FuelScreen() {
  const database = useSQLiteContext();
  const { colors } = useAppTheme();
  const { selectedVehicle: vehicle } = useSelectedVehicle();
  const { entries, insights, isLoading, error, refresh } = useFuelEntries();
  const [actionError, setActionError] = useState('');
  const [photoOptions, setPhotoOptions] = useState(false);
  const [panel, setPanel] = useState<'history' | 'analytics' | FuelEntry>();
  const [limit, setLimit] = useState(20);
  const close = () => setPanel(undefined);
  const latest = insights.latestMileage;
  const month = localMonthKey(new Date().toISOString());
  const monthEntries = entries.filter(entry => localMonthKey(entry.refuelled_at) === month);
  const litres = monthEntries.filter(item => item.quantity_unit === 'litre').reduce((total, item) => total + item.quantity_milliunits, 0);
  const kilograms = monthEntries.filter(item => item.quantity_unit === 'kg').reduce((total, item) => total + item.quantity_milliunits, 0);
  const entryFuel = entries.find(entry => entry.id === latest?.endEntryId)?.recorded_fuel_type;
  const trend = insights.mileageSegments.filter(item => item.quantityUnit === latest?.quantityUnit &&
    entries.find(entry => entry.id === item.endEntryId)?.recorded_fuel_type === entryFuel).slice(-6);
  const unit = latest?.quantityUnit === 'kg' ? 'kg' : 'L';
  const latestReading = getLatestFuelReading(entries);
  const history = [...entries].reverse();

  useFuelDataActivation(useCallback(() => {
    void checkFuelCatalogue(database, profile).catch(() => {});
  }, [database]));

  function confirmDelete(entry: FuelEntry) {
    close();
    Alert.alert('Delete this refill?', 'Mileage based on this refill will be recalculated.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete refill', style: 'destructive', onPress: () => {
        void deleteFuelEntry(database, entry.id, entry.vehicle_id).then(() => { setActionError(''); refresh(); })
          .catch(() => setActionError('The fuel record could not be deleted. Please try again.'));
      } },
    ]);
  }
  function row(entry: FuelEntry) {
    return <PilotRow key={entry.id} icon="fuel"
      title={formatFuelQuantity(entry.quantity_milliunits, entry.quantity_unit) + ' · ' + formatRupees(entry.cost_paise)}
      detail={formatFuelDate(entry.refuelled_at) + ' · ' + entry.odometer_km.toLocaleString('en-IN') + ' km'}
      onPress={() => setPanel(entry)} />;
  }
  return <PilotScreen tab>
    <PilotHeader title="Fuel" subtitle={vehicle ? vehicle.name + ' · ' + fuelLabels[vehicle.fuel_type] : undefined}
      action={vehicle && <PilotIconButton label="Fuel analytics" icon="chart" onPress={() => setPanel('analytics')} />} />
    {isLoading ? <LoadingState label="Loading your fuel records…" /> : vehicle && <PilotPanel>
      <PilotText kind="eyebrow" tone="muted">Latest recorded mileage</PilotText>
      <PilotText kind="display">{latest ? latest.efficiencyKmPerUnit.toFixed(1) + ' km/' + unit : 'No mileage yet'}</PilotText>
      <PilotText kind="caption" tone="muted">{latest ? 'From your latest valid full-tank interval' : 'Record two full tanks and all refills between them.'}</PilotText>
      <View style={{ borderTopWidth: 1, borderColor: colors.border, paddingTop: 10 }}>
        <ActionPair>
          <ActionSlot>
            <PilotText kind="eyebrow" tone="muted">Spent this month</PilotText>
            <AnimatedValue value={insights.monthSpendPaise} format={formatRupees} style={{ color: colors.text, fontSize: 20, fontWeight: '800' }} />
          </ActionSlot>
          <ActionSlot>
            <PilotText kind="eyebrow" tone="muted">Fuel logged this month</PilotText>
            <PilotText kind="label">{[litres && formatFuelQuantity(litres, 'litre'), kilograms && formatFuelQuantity(kilograms, 'kg')].filter(Boolean).join(' · ') || 'No refills'}</PilotText>
          </ActionSlot>
        </ActionPair>
      </View>
    </PilotPanel>}
    {(error || actionError) && <><InlineMessage tone="error">{actionError || error}</InlineMessage>{error && <PilotAction label="Reload fuel records" secondary onPress={refresh} />}</>}
    <ActionPair>
      <ActionSlot><PilotAction icon="plus" label="Log manually" disabled={vehicle?.fuel_type === 'electric'}
        onPress={() => router.push(vehicle ? '/fuel/new' : '/vehicles/new')} /></ActionSlot>
      <ActionSlot><PilotAction icon="receipt" label="Scan fuel photo" secondary disabled={vehicle?.fuel_type === 'electric'}
        onPress={() => setPhotoOptions(true)} /></ActionSlot>
    </ActionPair>
    {photoOptions && <PilotSheet title="What are you scanning?" onClose={() => setPhotoOptions(false)}>
      <PilotRow icon="receipt" title="Fuel receipt" detail="Scan a printed bill"
        onPress={() => { setPhotoOptions(false); router.push({ pathname: '/receipt', params: { kind: 'fuel' } }); }} />
      <PilotRow icon="fuel" title="Pump display" detail="Scan the pump meter after your refill"
        onPress={() => { setPhotoOptions(false); router.push({ pathname: '/receipt', params: { kind: 'fuel', photo: 'pump' } }); }} />
    </PilotSheet>}
    {vehicle?.fuel_type === 'electric' && <PilotText tone="muted">Charging records are unavailable. Saved refills can still be reviewed.</PilotText>}
    <SectionTitle title="Find fuel on the go" />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {discovery.map(item => <PilotTile key={item.route} label={item.label} icon={item.icon} onPress={() => router.push(item.route)} />)}
    </View>
    {vehicle && <>
      <SectionTitle title="Recent refills" action="See history" onPress={() => { setLimit(20); setPanel('history'); }} />
      {history.length ? <PilotPanel style={{ padding: 0, gap: 0 }}>{history.slice(0, 4).map(row)}</PilotPanel> :
        <PilotPanel><PilotText kind="label">No refills recorded</PilotText><PilotText tone="muted">Add a refill to start tracking spending and mileage.</PilotText></PilotPanel>}
      {trend.length >= 2 && <PilotPanel>
        <SectionTitle title="Mileage trend" />
        <Trends label="Mileage per full-tank interval" format={value => value.toFixed(1) + ' km/' + unit}
          values={trend.map((item, index) => ({ label: formatFuelDate(item.endDate) + ' · ' + (index + 1), shortLabel: String(index + 1), value: item.efficiencyKmPerUnit }))} />
      </PilotPanel>}
    </>}
    {panel === 'history' && <PilotSheet title="Refill history" onClose={close}>
      {!history.length && <PilotText tone="muted">No refills recorded.</PilotText>}
      {history.slice(0, limit).map(row)}
      {history.length > limit && <PilotAction label="Show more refills" secondary onPress={() => setLimit(count => count + 20)} />}
    </PilotSheet>}
    {panel === 'analytics' && <PilotSheet title="Fuel analytics" onClose={close}>
      <Reveal><PilotPanel>
        <PilotText kind="eyebrow" tone="muted">All-time fuel spending</PilotText>
        <PilotText kind="display">{formatRupees(insights.allTimeSpendPaise)}</PilotText>
        <PilotText tone="muted">{entries.length} recorded refills{latestReading ? ' · Latest odometer ' + latestReading.odometer_km.toLocaleString('en-IN') + ' km' : ''}</PilotText>
        {latest && <PilotText>{formatRupees(Math.round(latest.costPerKmRupees * 100))}/km over {latest.distanceKm} km in the latest valid interval.</PilotText>}
      </PilotPanel></Reveal>
      <PilotText tone="muted">Mileage uses recorded quantities between consecutive full-tank refills. Missing refills can affect the result.</PilotText>
    </PilotSheet>}
    {typeof panel === 'object' && vehicle?.id === panel.vehicle_id && <PilotSheet title="Refill details" onClose={close}>
      <PilotText kind="display">{formatRupees(panel.cost_paise)}</PilotText>
      <PilotText>{formatFuelQuantity(panel.quantity_milliunits, panel.quantity_unit)} · {panel.is_full_tank ? 'Full tank' : 'Partial refill'}</PilotText>
      <PilotText tone="muted">{formatFuelDate(panel.refuelled_at)} · {panel.odometer_km.toLocaleString('en-IN')} km</PilotText>
      {insights.mileageSegments.find(item => item.endEntryId === panel.id) && <PilotText tone="teal">
        {insights.mileageSegments.find(item => item.endEntryId === panel.id)?.efficiencyKmPerUnit.toFixed(1)} km/{panel.quantity_unit === 'kg' ? 'kg' : 'L'} over the full-tank interval
      </PilotText>}
      <PilotAction label="Edit refill" onPress={() => { close(); router.push(`/fuel/${panel.id}/edit`); }} />
      <PilotAction label="Delete refill" secondary onPress={() => confirmDelete(panel)} />
    </PilotSheet>}
  </PilotScreen>;
}
