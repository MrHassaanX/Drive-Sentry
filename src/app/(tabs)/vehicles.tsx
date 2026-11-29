import { useState } from 'react';
import { Alert } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { InlineMessage, LoadingState } from '../../components/ui';
import { VehicleHero, fuelLabels } from '../../components/VehicleHero';
import { PilotAction, PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotScreen, PilotSheet, PilotText, SectionTitle } from '../../components/pilot';
import { useSelectedVehicle } from '../../context/SelectedVehicleContext';
import { deleteVehicle } from '../../features/vehicles/repository';
import type { Vehicle } from '../../features/vehicles/types';
import { cleanWalletFiles } from '../../features/ownership/files';
import { reconcileReminders } from '../../features/ownership/reminders';

export default function VehiclesScreen() {
  const database = useSQLiteContext();
  const { vehicles, selectedVehicle, selectVehicle, refresh, isLoading, error } = useSelectedVehicle();
  const [menu, setMenu] = useState<Vehicle>();
  const [actionError, setActionError] = useState<string | null>(null);

  const confirmDelete = (vehicle: Vehicle) => {
    Alert.alert(
      `Delete ${vehicle.name}?`,
      'This removes the vehicle and its fuel, service, expense and document records, including document attachments. Owner documents are kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete vehicle',
          style: 'destructive',
          onPress: () => {
            void deleteVehicle(database, vehicle.id).then(() => {
              setActionError(null);
              void cleanWalletFiles(database).catch(() => {});
              void reconcileReminders(database).catch(() => {});
              return refresh();
            }).catch(() => {
              setActionError('This vehicle could not be deleted. Please try again.');
            });
          },
        },
      ],
    );
  };

  const add = () => router.push('/vehicles/new');
  const detail = (vehicle: Vehicle) => router.push({ pathname: '/vehicles/[id]', params: { id: String(vehicle.id) } });
  return <PilotScreen tab>
    <PilotHeader title="Garage" subtitle={vehicles.length + (vehicles.length === 1 ? ' vehicle' : ' vehicles')}
      action={<PilotIconButton label="Add vehicle" icon="plus" onPress={add} />} />
    {(error || actionError) && <InlineMessage tone="error">{actionError || error}</InlineMessage>}
    {isLoading ? <LoadingState /> : error ? <PilotAction label="Reload vehicles" onPress={() => void refresh()} /> : selectedVehicle ?
      <VehicleHero vehicle={selectedVehicle} onSwitch={() => setMenu(selectedVehicle)} onDetails={() => detail(selectedVehicle)} /> :
      <PilotPanel><PilotText kind="section">Your garage is empty</PilotText>
        <PilotText tone="muted">Add a car or motorcycle to start tracking its history.</PilotText>
        <PilotAction label="Add your first vehicle" icon="plus" onPress={add} />
      </PilotPanel>}
    {vehicles.length > 0 && <>
      <SectionTitle title="My vehicles" action="Add vehicle" onPress={add} />
      {vehicles.map(vehicle => <PilotPanel key={vehicle.id} style={{ padding: 0 }}>
        <PilotRow icon={vehicle.vehicle_type === 'car' ? 'vehicle' : 'bike'} title={vehicle.name}
          detail={vehicle.manufacturer + ' ' + vehicle.model + ' · ' + fuelLabels[vehicle.fuel_type] + ' · ' +
            vehicle.current_odometer_km.toLocaleString('en-IN') + ' km' + (selectedVehicle?.id === vehicle.id ? ' · Active' : '')}
          onPress={() => setMenu(vehicle)} />
      </PilotPanel>)}
    </>}
    <SectionTitle title="Vehicle tools" />
    <PilotPanel style={{ padding: 0, gap: 0 }}>
      <PilotRow icon="document" title="Documents" detail="Keep essential records together" onPress={() => router.push('/documents')} />
      {selectedVehicle && <>
        <PilotRow icon="shield" title="Warranties" detail="Coverage for the active vehicle" onPress={() => router.push('/service-intelligence')} />
        <PilotRow icon="chart" title="Ownership costs" detail="Recorded spending and reports" onPress={() => router.push('/ownership')} />
      </>}
    </PilotPanel>
    {menu && <PilotSheet title={menu.name} onClose={() => setMenu(undefined)}>
      {selectedVehicle?.id !== menu.id && <PilotAction label="Make active" onPress={() => {
        const vehicle = menu; setMenu(undefined); void selectVehicle(vehicle.id);
      }} />}
      <PilotRow icon="vehicle" title="Vehicle details" onPress={() => { setMenu(undefined); detail(menu); }} />
      <PilotRow icon="edit" title="Edit vehicle" onPress={() => {
        setMenu(undefined); router.push({ pathname: '/vehicles/[id]/edit', params: { id: String(menu.id) } });
      }} />
      <PilotAction label="Delete vehicle" secondary onPress={() => { setMenu(undefined); confirmDelete(menu); }} />
    </PilotSheet>}
  </PilotScreen>;
}
