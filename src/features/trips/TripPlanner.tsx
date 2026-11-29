import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { AppButton, ChoiceField, InlineMessage, TextField } from '../../components/ui';
import { AppIcon } from '../../components/AppIcon';
import { PilotAction, PilotHeader, PilotIconButton, PilotPanel, PilotRow, PilotScreen, PilotSheet, PilotText, pilotSpace } from '../../components/pilot';
import { useReducedMotion } from 'react-native-reanimated';
import { useAppTheme } from '../../hooks/useAppTheme';
import { formatRupees } from '../fuel/formatters';
import { CatalogueStatus } from '../fuelPrices/CatalogueStatus';
import AddressSearch from '../stations/AddressSearch';
import { stationBrand } from '../stations/brands';
import { stationDisplay } from '../stations/displayName';
import { resolveForegroundLocation } from '../stations/foregroundLocation';
import type { Point, Station } from '../stations/provider';
import { filterCorridorStations, routedDetourMetres } from './corridor';
import { metroTripPrice, outletTripPrice, parseTripDecimal, tripEstimate } from './estimates';
import { googleMapsDirectionsUrl, MAX_ROUTE_WAYPOINTS, OPENSTREETMAP_ATTRIBUTION_URL, OPENSTREETMAP_FIX_MAP_URL } from './routing';
import type { TripWaypoint } from './repository';
import TripMap from './TripMap';
import { useTripPlanner } from './useTripPlanner';

const km = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' km';
const measure = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const metricDistance = (metres: number) => km(metres / 1000);
const duration = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  return (minutes >= 60 ? Math.floor(minutes / 60) + ' h ' : '') + minutes % 60 + ' min';
};
const emptyGeometry: Point[] = [];
type PlaceSlot = 'origin' | 'destination' | number;
const fuelOptions = [{ value: 'petrol', label: 'Petrol' }, { value: 'diesel', label: 'Diesel' }, { value: 'cng', label: 'CNG' }] as const;

export default function TripPlanner() {
  return <TripPlannerFlow />;
}

function TripPlannerFlow() {
  const { vehicle, saved } = useLocalSearchParams<{ vehicle?: string; saved?: string }>();
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const [editing, setEditing] = useState(false);
  const [panel, setPanel] = useState<'estimate' | 'stations' | 'save' | 'vehicle' | 'route'>();
  const [showFilters, setShowFilters] = useState(false);
  const trip = useTripPlanner(vehicle);
  const [placeSlot, setPlaceSlot] = useState<PlaceSlot>();
  const [picker, setPicker] = useState<'search' | 'map'>();
  const [mapPoint, setMapPoint] = useState<Point>();
  const [gpsBusy, setGpsBusy] = useState(false);
  const gps = useRef<symbol>(undefined);
  const [mode, setMode] = useState<'map' | 'list'>('map');
  const [fuelFilter, setFuelFilter] = useState<'all' | 'vehicle'>('all');
  const [brand, setBrand] = useState('');
  const [maxProximity, setMaxProximity] = useState<number>();
  const [visibleCount, setVisibleCount] = useState(12);
  const { points, route, routes, showSaved, setShowSaved } = trip;
  useEffect(() => {
    if (saved === '1') setShowSaved(true);
  }, [saved, setShowSaved]);
  const showResults = !!route && !editing;
  const closePanel = () => setPanel(undefined);
  useFocusEffect(useCallback(() => {
    if (!showSaved && !(editing && route)) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showSaved) setShowSaved(false);
      else setEditing(false);
      return true;
    });
    return () => listener.remove();
  }, [showSaved, editing, route, setShowSaved]));

  useEffect(() => () => { gps.current = undefined; }, []);
  const markers = useMemo(() => [points.origin, ...points.middle, points.destination].flatMap((point, index) => point ? [{
    latitude: point.latitude, longitude: point.longitude, label: point.label, id: String(index),
    symbol: point.kind === 'origin' ? 'A' : point.kind === 'destination' ? 'B' : point.kind === 'fuel' ? 'F' : String(index),
  }] : []), [points]);
  const brands = useMemo(() => [...new Set(trip.corridor?.candidates.map(item => stationBrand(item.station)).filter(Boolean) ?? [])].sort(), [trip.corridor]);
  const filtered = useMemo(() => filterCorridorStations(trip.corridor?.candidates ?? [], {
    fuel: fuelFilter === 'vehicle' ? trip.fuel : undefined, brand: brand || undefined,
    maxProximityKm: maxProximity,
  }), [trip.corridor, fuelFilter, trip.fuel, brand, maxProximity]);
  const stationMarkers = useMemo(() => filtered.map(item => ({
    id: item.station.id, latitude: item.station.latitude, longitude: item.station.longitude,
    symbol: 'P', label: stationDisplay(item.station).title,
  })), [filtered]);
  const selected = filtered.find(item => item.station.id === trip.selectedStation);
  const reach = trip.range;
  const recommendations = reach && trip.fuel
    ? filterCorridorStations(filtered, { fuel: trip.fuel }).filter(item => item.alongKm + item.proximityKm <= reach &&
      !trip.fuelStops.some(stop => stop.station?.id === item.station.id))
      .sort((a, b) => b.alongKm - a.alongKm || a.proximityKm - b.proximityKm).slice(0, 3)
    : [];
  const metro = trip.fuel ? metroTripPrice(trip.prices, trip.metroId, trip.fuel) : undefined;

  function choosePlace(slot: PlaceSlot, mode: 'search' | 'map') {
    setPlaceSlot(slot);
    setMapPoint(undefined);
    setPicker(mode);
  }
  function setPlace(slot: PlaceSlot, point: Point & { label: string }) {
    const waypoint: TripWaypoint = { latitude: point.latitude, longitude: point.longitude, label: point.label,
      kind: typeof slot === 'number' ? 'via' : slot };
    if (typeof slot === 'number') {
      const middle = [...points.middle];
      middle[slot] = waypoint;
      trip.editPoints({ ...points, middle });
    } else trip.editPoints({ ...points, [slot]: waypoint });
    setPicker(undefined);
    setPlaceSlot(undefined);
  }
  async function gpsStart() {
    if (gps.current) return;
    const token = Symbol();
    gps.current = token;
    setGpsBusy(true);
    trip.setNotice('');
    try {
      const fix = await resolveForegroundLocation('gps');
      if (fix && gps.current === token) setPlace('origin', fix);
    } catch (cause) {
      if (gps.current === token) trip.setNotice(cause instanceof Error ? cause.message : 'Current location is unavailable.');
    } finally {
      if (gps.current === token) { gps.current = undefined; setGpsBusy(false); }
    }
  }
  function swap() {
    if (!points.origin || !points.destination) return;
    trip.editPoints({ origin: { ...points.destination, kind: 'origin' }, destination: { ...points.origin, kind: 'destination' },
      middle: [...points.middle].reverse() });
  }
  async function openMaps() {
    if (!trip.orderedPoints) return;
    try { await Linking.openURL(googleMapsDirectionsUrl(trip.orderedPoints)); }
    catch (cause) { trip.setNotice(cause instanceof Error ? cause.message : 'Google Maps could not be opened.'); }
  }
  function navigateBack() {
    if (showSaved) { setShowSaved(false); return; }
    if (editing && route) { setEditing(false); return; }
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }
  function placeEditor(slot: PlaceSlot, heading: string, point?: TripWaypoint) {
    return <View style={styles.placeRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Search ' + heading.toLowerCase()}
        accessibilityValue={point ? { text: point.label } : undefined} disabled={gpsBusy}
        onPress={() => choosePlace(slot, 'search')} style={({ pressed }) => [styles.placeSearch, { opacity: pressed ? 0.68 : 1 }]}>
        <AppIcon name={slot === 'origin' ? 'locate' : 'pin'} color={colors.accent} size={20} />
        <View style={styles.flex}>
          {point && <PilotText kind="caption" tone="muted">{heading}</PilotText>}
          <PilotText kind="label" tone={point ? 'text' : 'muted'}>{point?.label || heading}</PilotText>
        </View>
      </Pressable>
      {Platform.OS !== 'web' && <PilotIconButton label={'Pick ' + heading.toLowerCase() + ' on map'} icon="map"
        plain disabled={gpsBusy} onPress={() => choosePlace(slot, 'map')} />}
    </View>;
  }
  function stationPrice(station: Station) {
    return trip.fuel ? outletTripPrice(station, trip.fuel) : undefined;
  }
  function stationRate(station: Station) {
    const price = stationPrice(station);
    if (!price) return null;
    return <Text style={{ color: colors.muted }}>{formatRupees(price.paise)}/L · {price.source} · {price.observedAt.slice(0, 10)}</Text>;
  }
  const canAdd = points.middle.length < MAX_ROUTE_WAYPOINTS;
  const activeDetour = routes.active && routes.base && trip.fuelStops.length
    ? routedDetourMetres(routes.base.distanceMetres, routes.active.distanceMetres) : undefined;


  function findStops() {
    setPanel('stations');
    if (!trip.corridor && !trip.searching) void trip.findStations();
  }
  function findRoute() {
    setEditing(false);
    void trip.calculate();
  }
  function showSavedTrips() {
    setEditing(false);
    trip.setNotice('');
    setShowSaved(true);
  }
  const vehicleName = trip.vehicle?.name ?? 'Choose a vehicle';
  const estimateMileage = trip.mileageText.trim() || (trip.recorded ? measure(trip.recorded.efficiencyKmPerUnit) : undefined);
  const estimateInfo = trip.estimate && [
    estimateMileage && estimateMileage + ' km/' + trip.unit,
    trip.price && formatRupees(trip.price.paise) + '/' + trip.unit + ' · ' + trip.price.source,
  ].filter(Boolean).join(' · ');

  return <PilotScreen>
    <PilotHeader title={showSaved ? 'Saved trips' : 'Plan a trip'} subtitle={trip.vehicle?.name} onBack={navigateBack}
      action={!showSaved && <PilotIconButton label="Saved trips" icon="bookmark" disabled={!trip.vehicle || trip.saving}
        onPress={showSavedTrips} />} />
    {!!trip.notice && panel !== 'save' && <InlineMessage>{trip.notice}</InlineMessage>}
    {showSaved ? <>
      <PilotText tone="muted">Trips on this device open offline.</PilotText>
      <PilotPanel style={styles.tightPanel}>
        <PilotRow icon="vehicle" title={vehicleName} detail="Vehicle" onPress={() => setPanel('vehicle')} />
      </PilotPanel>
      {!trip.savedTrips.length && <InlineMessage>No trip plans for this vehicle yet.</InlineMessage>}
      {trip.savedTrips.map(item => {
        const estimate = item.distanceMetres && item.fuel && item.mileage ?
          tripEstimate(item.distanceMetres, item.fuel, item.mileage, item.unitPricePaise ?? undefined) : undefined;
        return <PilotPanel key={item.id}>
        <PilotText kind="section">{item.title}</PilotText>
        <PilotText>{item.origin ?? 'Starting point'} → {item.destination ?? 'Destination'}</PilotText>
        <Text style={{ color: colors.muted }}>{item.distanceMetres == null ? 'Itinerary only' : metricDistance(item.distanceMetres) + ' · Saved route'} · {item.updatedAt.slice(0, 10)}</Text>
        {estimate?.totalPaise !== undefined && <PilotText tone="teal">{formatRupees(estimate.totalPaise)} estimated fuel cost</PilotText>}
        <View style={styles.row}>
          <AppButton label="Open trip" accessibilityLabel={'Open ' + item.title} disabled={trip.saving} onPress={() => trip.open(item.id)} />
          <AppButton label="Duplicate" accessibilityLabel={'Duplicate ' + item.title} disabled={trip.saving} variant="secondary" onPress={() => trip.open(item.id, true)} />
          <AppButton label="Delete" accessibilityLabel={'Delete ' + item.title} disabled={trip.saving} variant="danger" onPress={() =>
            Alert.alert('Delete saved trip?', item.title, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => trip.remove(item.id) }])} />
        </View>
      </PilotPanel>;
      })}
    </> : showResults && route ? <>
      <PilotPanel style={styles.itinerary}>
        <View style={styles.routePlaceLabels}>
          <View style={styles.endpoint}><AppIcon name="locate" color={colors.accent} size={18} /><View style={styles.flex}><PilotText kind="label">{points.origin?.label}</PilotText></View></View>
          <View style={[styles.endpointRule, { backgroundColor: colors.border }]} />
          <View style={styles.endpoint}><AppIcon name="pin" color={colors.accent} size={18} /><View style={styles.flex}><PilotText kind="label">{points.destination?.label}</PilotText></View></View>
        </View>
        <PilotIconButton label="Swap start and destination" icon="swap" plain disabled={trip.routing} onPress={swap} />
      </PilotPanel>
      <View style={styles.routeMap}>
        {mode === 'map' && Platform.OS !== 'web' ? <TripMap compact geometry={route.geometry} waypoints={markers} stations={stationMarkers}
          selectedId={trip.selectedStation} onSelect={trip.setSelectedStation} /> :
          <PilotPanel>{trip.orderedPoints?.map((item, index) =>
            <PilotText key={index}>{index + 1}. {item.label}{item.kind === 'fuel' ? ' · Refuel' : ''}</PilotText>)}</PilotPanel>}
      </View>
      <View style={[styles.resultSheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.resultHeading}>
          <View style={styles.flex}>
            <PilotText kind="caption" tone="muted">{routes.saved ? 'Saved road route' : trip.fuelStops.length && !routes.active
              ? 'Original road route' : 'Road route'} · {vehicleName}</PilotText>
            <View style={styles.distance}>
              <PilotText kind="value">{metricDistance(route.distanceMetres)}</PilotText>
              <PilotText kind="label">{duration(route.durationSeconds)}</PilotText>
            </View>
            <PilotText kind="caption" tone="muted">Estimated drive time · {route.provider}</PilotText>
          </View>
          {Platform.OS !== 'web' && <PilotIconButton label={mode === 'map' ? 'Show trip as list' : 'Show trip map'}
            icon={mode === 'map' ? 'list' : 'map'} onPress={() => setMode(mode === 'map' ? 'list' : 'map')} />}
        </View>
        {trip.fuelStops.length > 0 && routes.base && <PilotText kind="caption" tone="muted">
          Original {metricDistance(routes.base.distanceMetres)} · {duration(routes.base.durationSeconds)}.
          {activeDetour === undefined ? (trip.routing ? ' Recalculating through the selected stop.' : ' Driving detour is unavailable.') :
            activeDetour < 0 ? ' Revised route is ' + metricDistance(-activeDetour) + ' shorter.' :
              ' Driving detour +' + metricDistance(activeDetour) + '.'}
        </PilotText>}
        {trip.routing && <PilotAction label="Cancel route calculation" secondary onPress={trip.stopRouteRequest} />}
        {!!trip.routeError && <InlineMessage tone="error">{trip.routeError}</InlineMessage>}
        {!!selected && mode === 'map' && <View style={styles.field}>
          <PilotText kind="label">{stationDisplay(selected.station).title}</PilotText>
          <PilotText kind="caption" tone="muted">{km(selected.proximityKm)} from route in a straight line · {selected.station.source}</PilotText>
          {stationRate(selected.station)}
          <PilotAction label="Add this stop" secondary disabled={!canAdd || trip.routing || trip.fuelStops.some(item => item.station?.id === selected.station.id)}
            onPress={() => trip.addStation(selected)} />
        </View>}
        <View style={[styles.estimates, { backgroundColor: colors.accentSoft }]}>
          <View style={styles.metric}>
            <PilotText kind="caption" tone="muted">Fuel needed</PilotText>
            <PilotText kind="section">{trip.estimate ? measure(trip.estimate.consumed) + ' ' + trip.estimate.unit : trip.vehicle?.fuel_type === 'electric' ? 'Unavailable' : 'Add mileage'}</PilotText>
          </View>
          <View style={styles.metric}>
            <PilotText kind="caption" tone="muted">Estimated fuel cost</PilotText>
            <PilotText kind="section">{trip.estimate?.totalPaise === undefined ? 'No estimate' : formatRupees(trip.estimate.totalPaise)}</PilotText>
          </View>
        </View>
        {!!estimateInfo && <PilotText kind="caption" tone="muted">{estimateInfo}</PilotText>}
        <View style={styles.actions}>
          <View style={styles.actionSlot}><PilotAction label="Find fuel stops" icon="fuel" disabled={trip.routing} onPress={findStops} /></View>
          <View style={styles.actionSlot}><PilotAction label="Google Maps" secondary onPress={() => void openMaps()} /></View>
        </View>
        <View style={styles.actions}>
          <View style={styles.actionSlot}><PilotAction label={trip.planId ? 'Save changes' : 'Save trip'} icon="bookmark" secondary
            disabled={trip.routing} onPress={() => { trip.setNotice(''); setPanel('save'); }} /></View>
          <View style={styles.actionSlot}><PilotAction label="Edit trip details" secondary onPress={() => setPanel('estimate')} /></View>
        </View>
      </View>
      <View style={styles.actions}>
        <View style={styles.actionSlot}><PilotAction label="Edit route" icon="edit" secondary disabled={trip.routing} onPress={() => setEditing(true)} /></View>
        <View style={styles.actionSlot}><PilotAction label="Route information" secondary onPress={() => setPanel('route')} /></View>
      </View>
    </> : <>
      <View style={styles.field}>
        <PilotText kind="display" header>Where are you going?</PilotText>
        <PilotText tone="muted">Choose where to start and where you want to go.</PilotText>
      </View>
      <PilotPanel style={styles.tightPanel}>
        <PilotRow icon="vehicle" title={vehicleName} detail={trip.vehicle ? 'Planning vehicle' : 'Add a vehicle to save trips and estimate fuel'}
          onPress={() => trip.vehicles.length ? setPanel('vehicle') : router.push('/vehicles/new')} />
      </PilotPanel>
      <PilotPanel style={styles.tightPanel}>
        {placeEditor('origin', 'Starting point', points.origin)}
        <View style={[styles.placeRule, { backgroundColor: colors.border }]} />
        {points.middle.map((point, index) => point.kind === 'via' ? <View key={index} style={styles.field}>
          {placeEditor(index, 'Stop ' + (index + 1), point)}
          <AppButton label={'Remove stop ' + (index + 1)} variant="ghost"
            onPress={() => trip.editPoints({ ...points, middle: points.middle.filter((_, position) => position !== index) })} />
        </View> : <View key={index} style={styles.field}>
          <PilotText>{point.label} · Refuelling stop</PilotText>
          <AppButton label="Remove refuelling stop" variant="ghost" disabled={trip.routing} onPress={() => trip.removeStation(point)} />
        </View>)}
        {placeEditor('destination', 'Destination', points.destination)}
      </PilotPanel>
      <View style={styles.actions}>
        <View style={styles.actionSlot}><PilotAction label="Use current location" icon="locate" secondary loading={gpsBusy}
          disabled={trip.routing} onPress={() => void gpsStart()} /></View>
        <View style={styles.actionSlot}><PilotAction label="Add a stop" icon="plus" secondary disabled={!canAdd || gpsBusy}
          onPress={() => choosePlace(points.middle.length, 'search')} /></View>
      </View>
      {trip.orderedPoints && <View style={styles.actions}>
        <View style={styles.actionSlot}><PilotAction label="Swap start and destination" secondary disabled={gpsBusy} onPress={swap} /></View>
        {Platform.OS !== 'web' && <View style={styles.actionSlot}><PilotAction label="Add stop from map" secondary disabled={!canAdd || gpsBusy}
          onPress={() => choosePlace(points.middle.length, 'map')} /></View>}
      </View>}
      <PilotAction label="Find route" icon="route" loading={trip.routing} disabled={!trip.orderedPoints || gpsBusy} onPress={findRoute} />
      {trip.routing && <PilotAction label="Cancel route calculation" secondary onPress={trip.stopRouteRequest} />}
      {!!trip.routeError && <InlineMessage tone="error">{trip.routeError}</InlineMessage>}
      {!!trip.orderedPoints && !trip.routing && <PilotAction label="Other trip actions" secondary onPress={() => setPanel('route')} />}
      <PilotText kind="caption" tone="muted">The routing service receives the places you choose and may log their coordinates.</PilotText>
    </>}

    {panel === 'vehicle' && <PilotSheet title="Choose a planning vehicle" onClose={closePanel}>
      {trip.vehicles.map(item => <PilotRow key={item.id} title={item.name} detail={item.manufacturer + ' ' + item.model}
        checked={item.id === trip.vehicle?.id} icon={item.vehicle_type === 'motorcycle' ? 'bike' : 'vehicle'}
        onPress={() => { if (!trip.saving && !trip.routing) { trip.chooseVehicle(String(item.id)); closePanel(); } }} />)}
      <PilotAction label="Add a vehicle" secondary onPress={() => { closePanel(); router.push('/vehicles/new'); }} />
    </PilotSheet>}
    {panel === 'estimate' && !!route && <PilotSheet title="Trip details" onClose={closePanel}>
        {trip.vehicle?.fuel_type === 'hybrid' && <ChoiceField label="Planning fuel for this hybrid" value={trip.fuelChoice ?? ''}
          options={[...fuelOptions]} onChange={value => { if (value) trip.setFuelChoice(value); }} />}
        {trip.vehicle?.fuel_type === 'electric' ? <InlineMessage>Fuel-based estimates are unavailable for an electric vehicle.</InlineMessage> :
          !trip.fuel ? <InlineMessage>Select a compatible vehicle and planning fuel to estimate consumption.</InlineMessage> : <>
          <TextField label={'Estimated mileage (km/' + trip.unit + ')'} value={trip.mileageText} onChangeText={trip.setMileageText}
            keyboardType="decimal-pad" maxLength={10} error={trip.invalidMileage ? 'Enter a positive mileage.' : undefined} />
          <Text style={{ color: colors.muted }}>{trip.recorded ?
            measure(trip.recorded.efficiencyKmPerUnit) + ' km/' + trip.unit + ' · Latest matching full-tank interval ending ' + trip.recorded.endDate.slice(0, 10) :
            'Enter your expected mileage if you don’t have a full-tank estimate.'}</Text>
          {!!trip.mileageText.trim() && !!trip.efficiencySource && <Text style={{ color: colors.muted }}>Mileage assumption · {trip.efficiencySource}</Text>}
          <TextField label={'Manual price (₹/' + trip.unit + ')'} value={trip.manualPrice} onChangeText={trip.setManualPrice}
            keyboardType="decimal-pad" maxLength={10} error={trip.manualPrice && !parseTripDecimal(trip.manualPrice, 10000) ? 'Enter a positive price with up to two decimals.' : undefined} />
          {metro && <AppButton label={'Use ' + metro.coverage + ' · ' + formatRupees(metro.paise) + '/L'}
            variant="secondary" onPress={() => { trip.setManualPrice(''); trip.setReferencePrice(metro); }} />}
          {!metro && <Text style={{ color: colors.muted }}>No recent city reference for this origin and fuel. Enter a price or choose a recent outlet observation.</Text>}
          {trip.fuel !== 'cng' && <AppButton label="Check city references" variant="ghost" loading={trip.priceLoading} onPress={() => void trip.refreshPrices()} />}
          {!!trip.priceNotice && <Text style={{ color: colors.muted }}>{trip.priceNotice}</Text>}
          {trip.price && <Text style={{ color: colors.muted }}>{formatRupees(trip.price.paise)}/{trip.unit} · {trip.price.coverage} · {trip.price.source}
            {trip.price.observedAt ? ' · ' + trip.price.observedAt.slice(0, 10) : ''}</Text>}
          {trip.referencePrice && <AppButton label="Clear selected price" variant="ghost" onPress={() => trip.setReferencePrice(undefined)} />}
          {trip.fuelStops.length > 0 && routes.active && trip.baselineEstimate && <Text style={{ color: colors.muted }}>
            Original estimate {measure(trip.baselineEstimate.consumed)} {trip.baselineEstimate.unit}
            {trip.baselineEstimate.totalPaise !== undefined ? ' · ' + formatRupees(trip.baselineEstimate.totalPaise) : ''}.
          </Text>}
          <Text style={{ color: colors.muted }}>We divide road distance by mileage, then multiply by the price you choose. City references may differ from pump prices.</Text>
          <TextField label="Remaining range (km, optional)" value={trip.rangeText} onChangeText={trip.setManualRange} keyboardType="decimal-pad" maxLength={10} />
          <TextField label={'Available fuel (' + trip.unit + ', optional)'} value={trip.availableText} onChangeText={trip.setAvailableText}
            keyboardType="decimal-pad" maxLength={10} />
          <Text style={{ color: colors.muted }}>Suggestions use the range you entered or the available fuel × mileage. DriveSentry does not measure the tank.</Text>
        </>}

      <PilotAction label="Done" onPress={closePanel} />
    </PilotSheet>}
    {panel === 'stations' && !!route && <PilotSheet title="Fuel stops" onClose={closePanel}>
      <PilotAction label={showFilters ? 'Hide filters' : 'Filters'} secondary icon="filter" onPress={() => setShowFilters(value => !value)} />
      {showFilters && <ChoiceField label="Distance from route" value={String(trip.radius)}
        options={[{ value: '3', label: '3 km' }, { value: '5', label: '5 km' }]} onChange={value => {
          if (value === String(trip.radius)) return;
          trip.stopStationSearch();
          trip.setRadius(value === '5' ? 5 : 3);
        }} />}
        <AppButton label={trip.corridor ? 'Refresh stations' : 'Search for stations'} loading={trip.searching}
          onPress={() => { setBrand(''); setVisibleCount(12); void trip.findStations(); }} />
        {trip.searching && <AppButton label="Cancel station search" variant="ghost" onPress={trip.stopStationSearch} />}
        {!!trip.stationError && <InlineMessage tone="error">{trip.stationError}</InlineMessage>}
        {trip.corridor && <>
          <Text style={{ color: colors.muted }}>{trip.corridor.sources.join(' · ') || 'Source unavailable'}{trip.corridor.partial ? ' · Partial coverage' : ''}</Text>
          <CatalogueStatus sync={trip.corridor.catalogueSync} />
          {trip.corridor.messages.map(message => <Text key={message} style={{ color: colors.muted }}>{message}</Text>)}
          {showFilters && <>
          <ChoiceField label="Station fuel evidence" value={fuelFilter} options={[{ value: 'all', label: 'All outlets' },
            ...(trip.fuel ? [{ value: 'vehicle' as const, label: 'Evidence for ' + trip.fuel }] : [])]} onChange={setFuelFilter} />
          <ChoiceField label="Brand" value={brand} options={[{ value: '', label: 'All brands' }, ...brands.map(value => ({ value, label: value }))]} onChange={setBrand} />
          <ChoiceField label="Closest to the road" value={String(maxProximity ?? '')} options={[{ value: '', label: 'Any distance' },
            { value: '1', label: '1 km' }, { value: '2', label: '2 km' }]} onChange={value => setMaxProximity(value ? Number(value) : undefined)} />
          <PilotText kind="caption" tone="muted">These filters measure straight-line distance from the road. Add a stop to see the estimated driving detour.</PilotText>
          </>}
          <PilotRow icon="map" title="Show stations on map" onPress={() => { setMode('map'); closePanel(); }} />
          <PilotText kind="label">{filtered.length} matching stations</PilotText>
          {!!recommendations.length && <View style={styles.field}>
            <Text style={[styles.label, { color: colors.text }]}>Suggested stops within your entered range</Text>
            <Text style={{ color: colors.muted }}>Check the actual routed detour and confirm fuel availability before leaving.</Text>
            {recommendations.map(item => <AppButton key={item.station.id}
              label={'Add ' + stationDisplay(item.station).title + ' · around ' + km(item.alongKm)} variant="secondary" disabled={!canAdd || trip.routing}
              onPress={() => { trip.addStation(item); closePanel(); }} />)}
          </View>}
          {!filtered.length && <InlineMessage>No mapped stations match these filters.</InlineMessage>}
          {filtered.slice(0, visibleCount).map(item => {
            const station = item.station;
            const price = stationPrice(station);
            return <View key={station.id} style={[styles.station, { borderColor: colors.border }]}>
              <Text style={[styles.label, { color: colors.text }]}>{stationDisplay(station).title}</Text>
              <Text style={{ color: colors.muted }}>{km(item.alongKm)} along mapped route · {km(item.proximityKm)} away in a straight line</Text>
              <Text style={{ color: colors.muted }}>{station.source}{item.retrievedAt ? ' · Retrieved ' + item.retrievedAt.slice(0, 10) : ''}</Text>
              {stationRate(station)}
              <View style={styles.row}>
                {Platform.OS !== 'web' && <AppButton label="Show on map" accessibilityLabel={'Select marker for ' + stationDisplay(station).title} variant="ghost"
                  onPress={() => { setMode('map'); trip.setSelectedStation(station.id); closePanel(); }} />}
                <AppButton label="Add refuelling stop" accessibilityLabel={'Add refuelling stop at ' + stationDisplay(station).title} variant="secondary"
                  disabled={!canAdd || trip.routing || trip.fuelStops.some(stop => stop.station?.id === station.id)} onPress={() => { trip.addStation(item); closePanel(); }} />
                {price && <AppButton label="Use observed price" variant="ghost" onPress={() => { trip.setManualPrice(''); trip.setReferencePrice(price); }} />}
              </View>
            </View>;
          })}
          {filtered.length > visibleCount && <AppButton label="Show more stations" variant="secondary" onPress={() => setVisibleCount(value => value + 12)} />}
        </>}
    </PilotSheet>}
    {panel === 'save' && <PilotSheet title={trip.planId ? 'Save changes' : 'Save trip'} onClose={closePanel}>
      {!!trip.notice && <InlineMessage>{trip.notice}</InlineMessage>}
      {!trip.vehicle && <PilotText tone="muted">Choose a vehicle before saving this trip.</PilotText>}
      <TextField label="Trip name" value={trip.title} onChangeText={trip.setTitle} maxLength={100} />
      <PilotAction label={trip.planId ? 'Save changes' : 'Save trip'} disabled={!trip.vehicle || trip.routing} loading={trip.saving} onPress={trip.save} />
    </PilotSheet>}
    {panel === 'route' && <PilotSheet title={route ? 'Route information' : 'Trip actions'} onClose={closePanel}>
      {route && <>
        <PilotText>{route.provider} · {route.attribution}</PilotText>
        <PilotText tone="muted">Calculated {route.calculatedAt.slice(0, 16).replace('T', ' ')} UTC.</PilotText>
        <PilotRow icon="map" title="OpenStreetMap credits" onPress={() => void Linking.openURL(OPENSTREETMAP_ATTRIBUTION_URL).catch(() => {})} />
        <PilotRow icon="edit" title="Fix the map" onPress={() => void Linking.openURL(OPENSTREETMAP_FIX_MAP_URL).catch(() => {})} />
        {routes.alternatives && routes.alternatives.length > 1 && !trip.fuelStops.length && <ChoiceField label="Route alternatives" value={route.id}
          options={routes.alternatives.map((item, index) => ({ value: item.id, label: 'Route ' + (index + 1) + ' · ' + metricDistance(item.distanceMetres) + ' · ' + duration(item.durationSeconds) }))}
          onChange={id => { const item = routes.alternatives?.find(choice => choice.id === id); if (item) trip.chooseRoute(item); }} />}
        <PilotAction label="Refresh road route" secondary loading={trip.routing} onPress={() => { closePanel(); findRoute(); }} />
      </>}
      {!route && <PilotAction label="Save itinerary" secondary disabled={!trip.vehicle} onPress={() => { trip.setNotice(''); setPanel('save'); }} />}
      <PilotAction label="Open in Google Maps" secondary disabled={!trip.orderedPoints} onPress={() => { closePanel(); void openMaps(); }} />
      <PilotText kind="caption" tone="muted">Google Maps calculates its own route. This link supports up to three stops.</PilotText>
      <PilotAction label="Start a new trip" secondary disabled={trip.saving} onPress={() => { trip.resetPlan(); closePanel(); setEditing(false); }} />
    </PilotSheet>}
    {picker === 'search' && placeSlot !== undefined && <AddressSearch animationType={reduced ? 'none' : 'slide'} onClose={() => setPicker(undefined)}
      onSelect={item => setPlace(placeSlot, item)} />}
    {picker === 'map' && placeSlot !== undefined && <Modal animationType={reduced ? 'none' : 'fade'} onRequestClose={() => setPicker(undefined)}>
      <PilotScreen>
        <PilotHeader title="Choose a point" onBack={() => setPicker(undefined)} />
        <PilotText tone="muted">Pan or zoom, then tap the road or place you want to use.</PilotText>
        <TripMap geometry={route?.geometry ?? emptyGeometry} waypoints={markers} onPick={setMapPoint} />
        <PilotAction label="Use selected point" disabled={!mapPoint} onPress={() => {
          if (mapPoint) setPlace(placeSlot, { ...mapPoint, label: 'Map point ' + mapPoint.latitude.toFixed(4) + ', ' + mapPoint.longitude.toFixed(4) });
        }} />
        {mapPoint && <PilotText tone="muted">{mapPoint.latitude.toFixed(5)}, {mapPoint.longitude.toFixed(5)}</PilotText>}
      </PilotScreen>
    </Modal>}
  </PilotScreen>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: pilotSpace.sm },
  field: { gap: 6 },
  label: { fontSize: 15, fontWeight: '700' },
  station: { gap: 6, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  tightPanel: { paddingHorizontal: pilotSpace.sm, paddingVertical: pilotSpace.xs, gap: pilotSpace.xs },
  placeRow: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 3 },
  placeSearch: { flex: 1, minHeight: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: pilotSpace.sm, gap: pilotSpace.md },
  placeRule: { height: StyleSheet.hairlineWidth, marginHorizontal: 36 },
  itinerary: { flexDirection: 'row', alignItems: 'center', gap: 0, paddingVertical: pilotSpace.sm, paddingRight: pilotSpace.xs },
  routePlaceLabels: { flex: 1, minWidth: 0, gap: 5 },
  endpoint: { flexDirection: 'row', alignItems: 'center', gap: pilotSpace.sm, minHeight: 23 },
  endpointRule: { height: StyleSheet.hairlineWidth, marginLeft: 26, marginRight: pilotSpace.sm },
  routeMap: { marginHorizontal: -pilotSpace.sm, gap: pilotSpace.sm },
  resultSheet: { marginTop: -pilotSpace.sm, borderWidth: StyleSheet.hairlineWidth, borderRadius: 20, padding: 13, gap: pilotSpace.sm },
  resultHeading: { flexDirection: 'row', alignItems: 'center', gap: pilotSpace.sm },
  distance: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: pilotSpace.lg, marginVertical: 3 },
  estimates: { flexDirection: 'row', flexWrap: 'wrap', gap: pilotSpace.sm, borderRadius: 12, padding: 10 },
  metric: { minWidth: 102, flex: 1, gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: pilotSpace.sm },
  actionSlot: { flexGrow: 1, flexBasis: '46%' },
});
