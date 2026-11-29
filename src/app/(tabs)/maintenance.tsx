import { useCallback, useState } from 'react';
import { Alert, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ActionPair, ActionSlot, PilotAction, PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotScreen, PilotSheet, PilotText, SectionTitle, Timeline } from '../../components/pilot';
import { InlineMessage, LoadingState } from '../../components/ui';
import { useSelectedVehicle } from '../../context/SelectedVehicleContext';
import { useAppTheme } from '../../hooks/useAppTheme';
import { getMaintenanceOverview } from '../../features/maintenance/calculations';
import { deleteMaintenanceRecord, deleteMaintenanceSchedule } from '../../features/maintenance/repository';
import { useMaintenance } from '../../features/maintenance/useMaintenance';
import type { MaintenanceDueState, MaintenanceRecord, MaintenanceSchedule, MaintenanceStatus } from '../../features/maintenance/types';
import { formatRupees } from '../../features/fuel/formatters';
import { listReceiptLinks } from '../../features/intelligence/receiptRepository';
import { listWarranties, warrantyExpiry } from '../../features/intelligence/warranties';
import { expiryStatus } from '../../features/ownership/dates';

const priority: MaintenanceDueState[] = ['overdue', 'due-now', 'due-soon', 'upcoming', 'needs-baseline'];
const km = (value: number) => value.toLocaleString('en-IN') + ' km';
function dueText(item: MaintenanceStatus) {
  if (item.state === 'overdue') return 'Overdue';
  if (item.state === 'due-now') return 'Due now';
  if (item.state === 'needs-baseline') return 'Needs a starting reading';
  if (item.remainingKm !== null) return 'Due in ' + km(item.remainingKm);
  if (item.remainingDays !== null) return 'Due in ' + item.remainingDays + ' days';
  return 'Scheduled';
}

export default function MaintenanceScreen() {
  const database = useSQLiteContext();
  const { colors } = useAppTheme();
  const { selectedVehicle: vehicle } = useSelectedVehicle();
  const { records, schedules, fuelEntries, isLoading, error, refresh } = useMaintenance();
  const [actionError, setActionError] = useState('');
  const [panel, setPanel] = useState<'schedules' | 'history' | MaintenanceRecord>();
  const [extra, setExtra] = useState<{ vehicleId: number; ids: Set<number>; expiring: number }>();
  const vehicleId = vehicle?.id;
  useFocusEffect(useCallback(() => {
    if (!vehicleId) return;
    let active = true;
    void Promise.all([listReceiptLinks(database, vehicleId), listWarranties(database, vehicleId)]).then(([links, warranties]) => {
      if (!active) return;
      setExtra({ vehicleId, ids: new Set(links.flatMap(link => link.service_id == null ? [] : [link.service_id])),
        expiring: warranties.filter(item => ['Expired', 'Expiring soon'].includes(expiryStatus(warrantyExpiry(item)))).length });
    }).catch(() => { if (active) setExtra(undefined); });
    return () => { active = false; };
  }, [database, vehicleId]));
  const extras = extra?.vehicleId === vehicleId ? extra : undefined;
  const close = () => setPanel(undefined);
  const schedulesRoute = () => { close(); router.push('/maintenance/schedule/new'); };
  const serviceRoute = () => router.push('/maintenance/new');

  function confirmRecordDelete(record: MaintenanceRecord) {
    close();
    Alert.alert('Delete service record?', `Remove the ${record.category} entry from ${record.service_date}?`, [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => {
        void deleteMaintenanceRecord(database, record.id, record.vehicle_id).then(() => { setActionError(''); refresh(); })
          .catch(() => setActionError('The service record could not be deleted.'));
      } },
    ]);
  }
  function confirmScheduleDelete(schedule: MaintenanceSchedule) {
    Alert.alert('Delete this schedule?', 'Service history will be kept.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => {
        void deleteMaintenanceSchedule(database, schedule.id, schedule.vehicle_id).then(() => { setActionError(''); refresh(); })
          .catch(() => setActionError('The schedule could not be deleted.'));
      } },
    ]);
  }

  if (!vehicle) return <PilotScreen tab>
    <PilotHeader title="Service" />
    {isLoading ? <LoadingState label="Loading service records…" /> : <PilotPanel>
      <PilotText kind="section" header>Choose a vehicle first</PilotText>
      <PilotText tone="muted">Add or select a vehicle to manage its service history and reminders.</PilotText>
      <PilotAction label="Open Garage" onPress={() => router.navigate('/(tabs)/vehicles')} />
    </PilotPanel>}
  </PilotScreen>;

  const overview = getMaintenanceOverview(vehicle.current_odometer_km, fuelEntries, schedules);
  const statuses = [...overview.statuses].sort((a, b) => priority.indexOf(a.state) - priority.indexOf(b.state) ||
    (a.remainingDays ?? Infinity) - (b.remainingDays ?? Infinity) || (a.remainingKm ?? Infinity) - (b.remainingKm ?? Infinity));
  const next = statuses[0];
  const done = records.find(item => item.completed);
  const urgent = next && ['overdue', 'due-now'].includes(next.state);
  const interval = next?.schedule.interval_km;
  const progress = next && interval && next.remainingKm !== null ? Math.max(0, Math.min(1, (interval - next.remainingKm) / interval)) : undefined;

  function timeline(items: MaintenanceRecord[]) {
    return items.map((record, index) => <Timeline key={record.id} index={index} last={index === items.length - 1}>
      <PilotPanel style={{ padding: 0, marginBottom: 8 }}>
        <PilotRow icon={record.completed ? 'service' : 'calendar'} title={record.category + ' · ' + formatRupees(record.cost_paise)}
          detail={[record.service_date, record.workshop, record.completed ? undefined : 'Planned', extras?.ids.has(record.id) ? 'Invoice attached' : undefined].filter(Boolean).join(' · ')}
          onPress={() => setPanel(record)} />
      </PilotPanel>
    </Timeline>);
  }
  return <PilotScreen tab>
    <PilotHeader title="Service" subtitle={vehicle.name + ' · Vehicle care'}
      action={<PilotIconButton label="Manage schedules" icon="calendar" onPress={() => setPanel('schedules')} />} />
    {(error || actionError) && <InlineMessage tone="error">{actionError || error}</InlineMessage>}
    {error && <PilotAction label="Try again" secondary onPress={refresh} />}
    {isLoading ? <LoadingState label="Loading service records…" /> : <PilotPanel style={urgent ? { borderColor: colors.warning } : undefined}>
      <PilotText kind="eyebrow" tone="muted">Next scheduled service</PilotText>
      <PilotText kind="title">{next?.schedule.category ?? 'No active schedules'}</PilotText>
      <PilotText kind="label" tone={urgent ? 'warning' : 'teal'}>{next ? dueText(next) : 'Set a reminder for your next service.'}</PilotText>
      {progress !== undefined && <View accessibilityRole="progressbar" accessibilityLabel="Distance through service interval"
        accessibilityValue={{ now: Math.round(progress * 100), min: 0, max: 100 }}
        style={{ height: 6, backgroundColor: colors.surfaceRaised, borderRadius: 3, overflow: 'hidden' }}>
        <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: urgent ? colors.warning : colors.teal }} />
      </View>}
      <PilotText kind="caption" tone="muted">{done ? 'Last completed · ' + done.category + ' · ' + done.service_date :
        next ? 'Based on your recorded mileage and service dates.' : 'Add a schedule using the interval you choose.'}</PilotText>
    </PilotPanel>}
    <ActionPair>
      <ActionSlot><PilotAction label="Add service" icon="plus" onPress={serviceRoute} /></ActionSlot>
      <ActionSlot><PilotAction label="Scan invoice" icon="receipt" secondary onPress={() => router.push({ pathname: '/receipt', params: { kind: 'service' } })} /></ActionSlot>
    </ActionPair>
    <SectionTitle title="Manage care" />
    <PilotPanel style={{ padding: 0, gap: 0 }}>
      <PilotRow icon="calendar" title="Schedules" detail={statuses.length + ' active'} onPress={() => setPanel('schedules')} />
      <PilotRow icon="shield" title="Warranties" detail={extras?.expiring ? extras.expiring + ' need attention' : 'Coverage and repair insights'}
        onPress={() => router.push('/service-intelligence')} />
    </PilotPanel>
    <SectionTitle title="Service history" action="All history" onPress={() => setPanel('history')} />
    {records.length ? timeline(records.slice(0, 5)) : <PilotPanel>
      <PilotText kind="label">No service records yet</PilotText><PilotText tone="muted">Completed work and planned visits will appear here.</PilotText>
    </PilotPanel>}
    {panel === 'history' && <PilotSheet title="Service history" onClose={close}>
      {records.length ? timeline(records) : <PilotText tone="muted">No service records yet.</PilotText>}
    </PilotSheet>}
    {panel === 'schedules' && <PilotSheet title="Service schedules" onClose={close}>
      <PilotAction label="Create a schedule" icon="plus" onPress={schedulesRoute} />
      <PilotText tone="muted">Distance checks use {km(overview.currentOdometerKm)}. Estimated dates use dated fuel readings only.</PilotText>
      {schedules.map(schedule => {
        const status = statuses.find(item => item.schedule.id === schedule.id);
        return <PilotPanel key={schedule.id}>
          <PilotText kind="label">{schedule.category}</PilotText>
          <PilotText tone={status && ['overdue','due-now'].includes(status.state) ? 'warning' : 'teal'}>{status ? dueText(status) : 'Disabled'}</PilotText>
          <PilotText tone="muted">{[schedule.interval_km && 'Every ' + km(schedule.interval_km), schedule.interval_months && 'Every ' + schedule.interval_months + ' months'].filter(Boolean).join(' · ')}</PilotText>
          {!!status?.nextDate && <PilotText tone="muted">Due {status.nextDate}</PilotText>}
          {!!status?.nextOdometerKm && <PilotText tone="muted">Next at {km(status.nextOdometerKm)}</PilotText>}
          {!!status?.estimatedDueDate && <PilotText tone="muted">Estimated from fuel history · {status.estimatedDueDate}</PilotText>}
          <ActionPair>
            <ActionSlot><PilotAction label="Edit schedule" secondary onPress={() => { close(); router.push(`/maintenance/schedule/${schedule.id}/edit`); }} /></ActionSlot>
            <ActionSlot><PilotAction label="Delete schedule" secondary onPress={() => { close(); confirmScheduleDelete(schedule); }} /></ActionSlot>
          </ActionPair>
        </PilotPanel>;
      })}
    </PilotSheet>}
    {typeof panel === 'object' && panel.vehicle_id === vehicleId && <PilotSheet title={panel.category} onClose={close}>
      <PilotText kind="display">{formatRupees(panel.cost_paise)}</PilotText>
      <PilotText>{panel.completed ? 'Completed' : 'Planned'} · {panel.service_date} · {km(panel.odometer_km)}</PilotText>
      {!!panel.workshop && <PilotText tone="muted">{panel.workshop}</PilotText>}
      {!!panel.notes && <PilotText>{panel.notes}</PilotText>}
      {extras?.ids.has(panel.id) && <PilotAction label="View linked invoice" secondary onPress={() => {
        close(); router.push({ pathname: '/service-intelligence', params: { vehicle: String(vehicleId), review: String(panel.id), section: 'repairs' } });
      }} />}
      <PilotAction label="Edit service" onPress={() => { close(); router.push(`/maintenance/${panel.id}/edit`); }} />
      <PilotAction label="Delete service" secondary onPress={() => confirmRecordDelete(panel)} />
    </PilotSheet>}
  </PilotScreen>;
}
