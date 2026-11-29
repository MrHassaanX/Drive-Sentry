import { useEffect, useMemo, useState } from 'react';
import Constants from 'expo-constants';
import { ActivityIndicator, FlatList, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { PilotAction, PilotHeader, PilotIconButton, PilotSheet } from '../../components/pilot';
import { AppButton, InlineMessage, LoadingState } from '../../components/ui';
import { useAppTheme } from '../../hooks/useAppTheme';
import { E0_FINDER_TITLE, e0Composition, e0OutletEvidence, e0ProductKey } from '../premium/e0';
import OutletPriceCard from '../fuelPrices/OutletPriceCard';
import { outletFreshnessLabels, outletPriceQuotes } from '../fuelPrices/outletPrices';
import { CatalogueStatus } from '../fuelPrices/CatalogueStatus';
import { formatRupees } from '../fuel/formatters';
import { stationBrand } from './brands';
import { stationDisplay } from './displayName';
import { stationSupportsFuel } from './fuelAvailability';
import { stationReferences } from './identity';
import type { SearchOrigin, StationSearchSource } from './deviceLocation';
import { searchArea, type Radius } from './provider';
import { directions } from './directions';
import { INDIA_FUEL_PUMPS_SOURCE, pricesForOutlet, type CatalogueCoverage } from './indiaFuelPumps';
import { getIndiaCatalogueCoverage } from './search';
import AddressSearch from './AddressSearch';
import StationMap from './StationMap';
import { useStationSearch } from './useStationSearch';

const fuelChoices = ['All fuels', 'Petrol', 'Diesel'] as const;
const hasStationMap = Platform.OS === 'ios' || Platform.OS === 'android';
const indiaCentre = { latitude: 22, longitude: 79 };
const academic = Constants.expoConfig?.extra?.buildProfile === 'academic-testing';
const radii: Radius[] = academic || process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY?.trim() ? [3, 5, 10, 25, 50] : [3, 5, 10];
const noStations: [] = [];

const observationDate = (value: string) => new Date(value).toLocaleDateString('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata',
});

export default function StationFinder({ e0 = false }: { e0?: boolean }) {
  const { colors } = useAppTheme();
  const { gpsTest, priceFuel } = useLocalSearchParams<{ gpsTest?: string; priceFuel?: string }>();
  const { origin, radius, result, message, busy, run } = useStationSearch();
  const [mode, setMode] = useState<'Map' | 'List'>(hasStationMap ? 'Map' : 'List');
  const [showSearch, setShowSearch] = useState(false);
  const [showAddress, setShowAddress] = useState(false);
  const [overview, setOverview] = useState(false);
  const [coverage, setCoverage] = useState<CatalogueCoverage>();
  const [coverageUnavailable, setCoverageUnavailable] = useState(false);
  const [showCoordinates, setShowCoordinates] = useState(false);
  const [showDiagnostics, setShowDiagnostics] = useState(__DEV__ && gpsTest === '1');
  const [fuel, setFuel] = useState<typeof fuelChoices[number]>(priceFuel === 'petrol' ? 'Petrol' : priceFuel === 'diesel' ? 'Diesel' : 'All fuels');
  const [brand, setBrand] = useState('');
  const [selection, setSelection] = useState<{ id: string; origin: SearchOrigin }>();
  const [showDetails, setShowDetails] = useState(false);
  const evidence = useMemo(() => new Map(e0 && result ? result.stations.map(station => [
    station.id, e0OutletEvidence(station),
  ] as const) : []), [e0, result]);
  const brands = useMemo(() => {
    const counts = new Map<string, number>();
    for (const station of result?.stations ?? []) {
      if (e0 && !evidence.get(station.id)) continue;
      const name = stationBrand(station);
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    return [...counts].sort(([a], [b]) => a.localeCompare(b));
  }, [e0, evidence, result]);
  const stations = useMemo(() => result?.stations.filter(station =>
    (!brand || stationBrand(station) === brand) &&
    (e0 ? !!evidence.get(station.id) : fuel === 'All fuels' || stationSupportsFuel(station, fuel))) ?? [],
  [brand, e0, evidence, fuel, result]);
  const resultNoun = (e0 ? 'E0 ' : '') + (stations.length === 1 ? 'station' : 'stations');
  const simulated = origin?.kind === 'emulator' || origin?.kind === 'mock';
  const selectedId = selection?.origin === origin ? selection?.id : undefined;
  const selected = selectedId ? stations.find(station => station.id === selectedId ||
    station.references?.some(reference => reference.id === selectedId)) : undefined;
  const selectedDisplay = selected && stationDisplay(selected);
  const selectedEvidence = selected ? evidence.get(selected.id) : undefined;
  const allPrices = selected ? pricesForOutlet(selected) : [];
  const preview = selected ? e0
    ? outletPriceQuotes(selected.id, 'premium', allPrices).filter(({ price }) =>
      price.fuel === 'petrol' && e0ProductKey(price.productName) === selectedEvidence?.productKey)
    : (['petrol', 'diesel', 'premium'] as const).flatMap(product => outletPriceQuotes(selected.id, product, allPrices).slice(0, 1)) : [];
  const unavailable = e0 ? 'No stations with both a recent outlet listing and qualifying E0 composition evidence.' :
    'No stations match these filters.';
  const muted = { color: colors.muted };
  const text = { color: colors.text };
  const accent = { color: colors.accent };
  const outline = { backgroundColor: colors.surface, borderColor: colors.border };
  const fix = origin && 'fix' in origin ? origin.fix : undefined;
  const previewIndia = overview || (hasStationMap && !origin);
  const mapCenter = previewIndia ? indiaCentre : origin;
  const mapStations = previewIndia ? noStations : stations;

  useEffect(() => {
    if (!overview || !academic || e0) return;
    let active = true;
    getIndiaCatalogueCoverage().then(value => {
      if (active) { setCoverage(value); setCoverageUnavailable(false); }
    }).catch(() => { if (active) setCoverageUnavailable(true); });
    return () => { active = false; };
  }, [e0, overview]);

  function changeSearch(source: StationSearchSource, km = radius, refresh = false) {
    if (busy && (typeof source !== 'object' || origin)) return;
    setOverview(false);
    setShowCoordinates(false);
    if (!refresh) setSelection(undefined);
    if (source !== 'reuse') {
      setShowSearch(false);
      setBrand('');
    }
    void run(source, km, refresh);
  }

  function selectStation(id: string) {
    void Haptics.selectionAsync().catch(() => {});
    if (origin) setSelection({ id, origin });
    setShowSearch(false);
    setShowDetails(false);
    if (hasStationMap) setMode('Map');
  }

  function chip(label: string, onPress: () => void, options: { selected?: boolean; disabled?: boolean } = {}) {
    return (
      <Pressable accessibilityRole="button" accessibilityState={options}
        disabled={options.disabled} onPress={onPress} style={[styles.chip, outline,
          options.selected && { backgroundColor: colors.accent, borderColor: colors.accent },
          options.disabled && styles.disabled]}>
        <Text style={[styles.chipText, options.selected ? { color: colors.accentText } : text]}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <PilotHeader title={e0 ? E0_FINDER_TITLE : 'Find fuel'} subtitle={e0 ? 'Find petrol offered without ethanol blending' : 'Search around a place or your location'}
          onBack={() => router.canGoBack() ? router.back() : router.replace('/(tabs)/fuel')}
          action={<PilotIconButton label="Filters" icon="filter" onPress={() => { setShowDetails(false); setShowSearch(true); }} />} />
        <PilotAction label="Search places and addresses" icon="map" secondary disabled={busy && !!origin} onPress={() => setShowAddress(true)} />
        <View style={styles.toolbar}>
          <View style={styles.location}>
            <Text style={[styles.locationTitle, text]} numberOfLines={2}>{overview ? 'India overview' : origin?.kind === 'address'
              ? 'Selected address: ' + origin.label : origin?.label ?? (busy ? 'Finding your location…' : 'Location unavailable')}</Text>
            <Text style={[styles.small, muted]} numberOfLines={1}>
              {overview ? 'Pan or zoom to plan a stop' : `${radius} km${brand ? ' · ' + brand : ''}`}
            </Text>
          </View>
          <PilotIconButton label="Use current location" icon="locate" disabled={busy} onPress={() => changeSearch('gps')} />
        </View>
        <View style={styles.toolbar}>
          {hasStationMap && chip('India overview', () => {
            setMode('Map');
            setSelection(undefined);
            setOverview(true);
          }, { selected: overview })}
          {!!fix && !overview && chip('GPS details', () => setShowCoordinates(!showCoordinates), { selected: showCoordinates })}
        </View>
        {!!fix && !overview && <Text style={[styles.small, muted]}>
          {simulated ? 'Simulated GPS fix' : fix.coords.accuracy == null
            ? 'Location accuracy unavailable' : `Location accuracy ±${Math.round(fix.coords.accuracy)} m`}
          {showCoordinates ? ` · ${fix.coords.latitude.toFixed(6)}, ${fix.coords.longitude.toFixed(6)}` : ''}
        </Text>}
        {showSearch && <PilotSheet title={e0 ? 'E0 Finder filters' : 'Fuel map filters'} onClose={() => setShowSearch(false)}>
          <PilotAction label="Done" onPress={() => setShowSearch(false)} />
          <Text style={[styles.section, muted]}>Search radius</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {chip('My Location', () => changeSearch('gps'), { disabled: busy })}
            {chip('Refresh', () => changeSearch('reuse', radius, true), { disabled: !origin || busy })}
            {__DEV__ && origin && chip('Location diagnostics', () => setShowDiagnostics(!showDiagnostics), { selected: showDiagnostics })}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {radii.map(km => <View key={km}>
              {chip(km + ' km', () => changeSearch('reuse', km), { selected: radius === km, disabled: !origin || busy })}
            </View>)}
          </ScrollView>
          {brands.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {chip('All brands', () => setBrand(''), { selected: !brand })}
            {brands.map(([name, count]) => <View key={name}>
              {chip(name + ' · ' + count, () => { setBrand(name); setSelection(undefined); }, { selected: brand === name })}
            </View>)}
          </ScrollView>}
          {!e0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {fuelChoices.map(choice => <View key={choice}>
              {chip(choice, () => { setFuel(choice); setSelection(undefined); }, { selected: fuel === choice })}
            </View>)}
          </ScrollView>}
        </PilotSheet>}
        {__DEV__ && showDiagnostics && origin && <View>
          <Text style={[styles.small, muted]}>
            {`Search origin: ${origin.latitude.toFixed(6)}, ${origin.longitude.toFixed(6)} · Rounded request: ${searchArea(origin)}`}
          </Text>
          {'fix' in origin && <Text style={[styles.small, muted]}>
            {`Accuracy: ${origin.fix.coords.accuracy === null ? 'unknown' : Math.round(origin.fix.coords.accuracy) + ' m'} · OS mock flag: ${origin.fix.mocked ?? 'unavailable'}`}
          </Text>}
        </View>}
      </View>

      <View style={styles.content}>
        {!mapCenter ? (
          <View style={styles.locationEmpty}>
            {busy && <ActivityIndicator color={colors.accent} />}
            <Text style={muted}>{busy ? 'Waiting for a device location fix' : 'Choose a location to find outlets.'}</Text>
            {!busy && chip('My Location', () => changeSearch('gps'))}
          </View>
        ) : <>
          {hasStationMap && <StationMap center={mapCenter} overview={previewIndia} coverage={overview ? coverage : undefined} active={mode === 'Map'}
            locationLabel={fix && !overview ? origin?.label : undefined} accuracy={simulated ? undefined : fix?.coords.accuracy}
            showDiagnostics={__DEV__ && showDiagnostics}
            radius={radius} stations={mapStations} selected={selected} onSelect={selectStation}
            onLocate={() => changeSearch('gps')} onSearchHere={busy ? undefined : point => changeSearch({
              ...point, id: 'map-point', label: 'Map selection', via: 'map',
            })} />}
          {mode === 'List' && !overview && (
          <FlatList
            data={stations}
            keyExtractor={station => station.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              busy ? <LoadingState label="Searching nearby outlets…" /> : <Text style={muted}>
                {result ? unavailable : 'Choose a location to search for stations.'}
              </Text>
            }
            renderItem={({ item }) => {
              const display = stationDisplay(item);
              const listing = evidence.get(item.id);
              const quote = listing && outletPriceQuotes(item.id, 'premium', pricesForOutlet(item))
                .find(({ price }) => price.fuel === 'petrol' && e0ProductKey(price.productName) === listing.productKey);
              const description = !display.exact && display.secondary ? display.title + ', ' + display.secondary : display.title;
              return <View style={[styles.listItem, outline, item.id === selected?.id && { borderColor: colors.accent }]}>
                <Pressable accessibilityRole="button"
                  accessibilityState={{ selected: item.id === selected?.id }}
                  accessibilityLabel={description + (hasStationMap ? ', show on map' : ', view details')}
                  onPress={() => selectStation(item.id)}>
                  <Text style={[styles.locationTitle, text]}>{display.title}</Text>
                  <Text style={accent}>{item.km.toFixed(2)} km · straight line</Text>
                  {!!display.secondary && <Text style={muted}>{display.secondary}</Text>}
                  {!display.exact && <Text style={[styles.small, muted]}>Exact outlet name not listed</Text>}
                  {listing && <>
                    <Text style={text}>{listing.productName} · {quote ? formatRupees(quote.price.paisePerLitre) + '/L' : outletFreshnessLabels.unavailable}</Text>
                    <Text style={[styles.small, muted]}>{quote ? outletFreshnessLabels[quote.freshness] + ' · ' : ''}
                      Observed {observationDate(listing.observedAt)} · Confirm stock</Text>
                  </>}
                </Pressable>
                {!hasStationMap && <AppButton label="Get Directions" variant="ghost" onPress={() => void directions(item)} />}
              </View>;
            }}
          />
          )}
        </>}
      </View>

      <View style={styles.footer}>
        <View style={styles.row}>
          <View style={styles.location}>
            <Text accessibilityLiveRegion="polite" style={[styles.locationTitle, text]}>
              {overview ? (e0 ? 'Choose an area to search' : 'Published catalogue coverage') : busy && !result ? 'Searching…' :
                result ? stations.length + ' ' + resultNoun + ' within ' + radius + ' km' : hasStationMap ? 'Fuel station map' : 'Fuel station list'}
            </Text>
            {overview ? <Text style={muted}>{coverage
              ? `${coverage.total.toLocaleString('en-IN')} published records in ${coverage.shards} cells · darker areas have more listings`
              : academic && !e0 && !coverageUnavailable ? 'Loading catalogue coverage…' : 'Pan to a location and search the area.'}</Text>
              : result && <Text style={muted}>{result.status}</Text>}
          </View>
          {hasStationMap && !overview && chip('Map', () => setMode('Map'), { selected: mode === 'Map' })}
          {hasStationMap && !overview && chip('List', () => setMode('List'), { selected: mode === 'List' })}
        </View>
        {message ? <InlineMessage tone="error">{origin ? 'Outlets could not be loaded. Try Refresh in Filters.' : message}</InlineMessage> : null}
        {!overview && mode === 'Map' && result && !stations.length && (
          <Text style={[styles.small, muted]}>{unavailable} Change the filters or try a wider radius.</Text>
        )}
        {!overview && result && (
          <Text style={[styles.small, muted]}>
            {result.source} · {result.source.includes(' + ') ? 'Catalogue retrieved' : 'Retrieved'} {new Date(result.fetched).toLocaleString()}
            {result.limited ? ' · Coverage may be incomplete' : ''}
          </Text>
        )}
        {!overview && <CatalogueStatus sync={result?.catalogueSync} />}
        {selected && selectedDisplay && !showSearch && (
          <PilotSheet title={selectedDisplay.title} onClose={() => setSelection(undefined)}>
            <Text style={[styles.small, accent]}>{selected.km.toFixed(2)} km · straight line
              {stationBrand(selected) ? ' · ' + stationBrand(selected) : ''}</Text>
            {!!selectedDisplay.secondary && <Text style={[styles.small, muted]}>{selectedDisplay.secondary}</Text>}
            {!selectedDisplay.exact && <Text style={[styles.small, muted]}>Exact outlet name not listed</Text>}
            {!!preview.length && <View style={styles.pricePreview}>{preview.map(({ price, freshness }) =>
              <View key={price.productName} style={[styles.priceChip, { backgroundColor: colors.surfaceRaised }]}>
                <Text style={[styles.small, muted]}>{price.productName}</Text>
                <Text style={[styles.locationTitle, text]}>{formatRupees(price.paisePerLitre)}/L</Text>
                <Text style={[styles.small, muted]}>{outletFreshnessLabels[freshness]}</Text>
                {price.observedAt && <Text style={[styles.small, muted]}>Observed {observationDate(price.observedAt)}</Text>}
              </View>
            )}</View>}
            {!e0 && !!preview.length && <Text style={[styles.small, muted]}>Confirm the current price at the pump.</Text>}
            {selectedEvidence && <View style={styles.evidence}>
              <Text style={[styles.locationTitle, text]}>{selectedEvidence.productName}{!preview.length && ' · ' + outletFreshnessLabels.unavailable}</Text>
              <Text style={[styles.small, muted]}>Outlet listing observed {observationDate(selectedEvidence.observedAt)}. Confirm the product and stock at the pump.</Text>
              <Text accessibilityRole="link" style={[styles.small, accent]}
                onPress={() => void Linking.openURL(selectedEvidence.outletUrl).catch(() => {})}>{selectedEvidence.outletSource}</Text>
              <Text accessibilityRole="link" style={[styles.small, accent]}
                onPress={() => void Linking.openURL(selectedEvidence.composition.url).catch(() => {})}>
                Product composition · {observationDate(selectedEvidence.composition.date)} · Lok Sabha answer 782
              </Text>
              {showDetails && <Text accessibilityRole="link" style={[styles.small, accent]}
                onPress={() => void Linking.openURL(selectedEvidence.composition.copy).catch(() => {})}>
                Read copy of the parliamentary answer
              </Text>}
            </View>}
            {!e0 && (showDetails || !preview.length) && <OutletPriceCard key={selected.id} station={selected} prices={allPrices}
              onCityPrices={() => {
                setSelection(undefined);
                router.push({ pathname: '/fuel/prices', params: { view: 'reference' } });
              }} />}
            {showDetails && <View style={styles.evidence}>
              <Text style={[styles.small, muted]}>{selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}</Text>
              {!!selected.hours && <Text style={text}>Mapped hours · {selected.hours}</Text>}
              {!e0 && !!selected.fuels && <Text style={muted}>Reported fuels · {selected.fuels}. Confirm stock with the outlet.</Text>}
              {stationReferences(selected).map(reference => (
                <Text key={reference.id} style={[styles.small, reference.osmRef ? accent : muted]}
                  accessibilityRole={reference.osmRef ? 'link' : undefined}
                  onPress={reference.osmRef ? () => void Linking.openURL('https://www.openstreetmap.org/' + reference.osmRef).catch(() => {}) : undefined}>
                  {reference.source}{reference.osmRef ? ' · OpenStreetMap ' + reference.osmRef : ''}
                  {reference.omcOutlet ? ' · Outlet ' + reference.omcOutlet : ''}
                </Text>
              ))}
            </View>}
            <View style={styles.actions}>
              {chip(showDetails ? 'Less detail' : 'Station details', () => setShowDetails(!showDetails), { selected: showDetails })}
              <View style={styles.location}><AppButton label="Get Directions" variant="secondary" onPress={() => void directions(selected)} /></View>
            </View>
          </PilotSheet>
        )}
        <View style={styles.row}>
          {result?.source.includes('India Fuel Pumps') && <Text accessibilityRole="link" style={[styles.small, accent]}
            onPress={() => void Linking.openURL(INDIA_FUEL_PUMPS_SOURCE).catch(() => {})}>India Fuel Pumps · ForceGT</Text>}
          {e0 && <Text accessibilityRole="link" style={[styles.small, accent]}
            onPress={() => void Linking.openURL(e0Composition.url).catch(() => {})}>E0 composition evidence</Text>}
          {result?.source.includes('Geoapify') && <Text accessibilityRole="link" style={[styles.small, accent]}
            onPress={() => void Linking.openURL('https://www.geoapify.com/').catch(() => {})}>Powered by Geoapify</Text>}
          <Text accessibilityRole="link" style={[styles.small, accent]}
            onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright').catch(() => {})}>© OpenStreetMap contributors</Text>
        </View>
      </View>
      {showAddress && <AddressSearch onClose={() => setShowAddress(false)} onSelect={place => {
        setShowAddress(false);
        changeSearch(place);
      }} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 14, paddingTop: 6 },
  header: { gap: 5, paddingBottom: 7 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  location: { flex: 1, minWidth: 0 },
  locationTitle: { fontSize: 15, fontWeight: '700' },
  section: { fontSize: 12, fontWeight: '700' },
  filterRow: { flexDirection: 'row', gap: 6 },
  chip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 10, borderRadius: 11, borderWidth: 1 },
  chipText: { fontWeight: '700', fontSize: 13 },
  disabled: { opacity: 0.5 },
  content: { flex: 1, minHeight: 120 },
  locationEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16 },
  list: { gap: 8, paddingVertical: 8 },
  listItem: { borderRadius: 12, borderWidth: 1, gap: 5, padding: 12 },
  footer: { gap: 4, paddingTop: 6, paddingBottom: 6 },
  small: { fontSize: 12, lineHeight: 16 },
  pricePreview: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  priceChip: { flex: 1, minWidth: 90, paddingVertical: 5, paddingHorizontal: 7, borderRadius: 7 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  evidence: { gap: 2, paddingTop: 8 },
});
