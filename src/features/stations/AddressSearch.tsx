import { useEffect, useRef, useState } from 'react';
import Constants from 'expo-constants';
import { Keyboard, Linking, Modal, Platform, Text } from 'react-native';
import { AppButton, Card, InlineMessage, Screen, TextField } from '../../components/ui';
import { PilotHeader, PilotRow, SectionTitle } from '../../components/pilot';
import { useAppTheme } from '../../hooks/useAppTheme';
import { createAcademicAddressSearch, searchAddress, type SearchPlace } from './geocoding';
import { indiaCities, indiaCityPlace } from './indiaCities';
import { searchIndiaGazetteer } from './indiaGazetteer';

const hasGeoapify = !!process.env.EXPO_PUBLIC_GEOAPIFY_API_KEY?.trim();
const academicEndpoint = process.env.EXPO_PUBLIC_ACADEMIC_GEOCODER_URL?.trim();
const useAcademicGeocoder = !hasGeoapify && !!academicEndpoint && Platform.OS !== 'web' &&
  Constants.expoConfig?.extra?.buildProfile === 'academic-testing';
const lookup = useAcademicGeocoder ? createAcademicAddressSearch(academicEndpoint!) : searchAddress;

export default function AddressSearch({ onSelect, onClose, animationType = 'slide' }: {
  onSelect: (place: SearchPlace) => void;
  onClose: () => void;
  animationType?: 'none' | 'slide';
}) {
  const { colors } = useAppTheme();
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<SearchPlace[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const cityQuery = query.trim().toLowerCase();
  const cities = indiaCities.filter(city => city.label.toLowerCase().includes(cityQuery) ||
    (city.id === 'mysuru' && cityQuery === 'mysore'));
  const pending = useRef<AbortController>(undefined);
  useEffect(() => () => pending.current?.abort(), []);

  async function search() {
    if (pending.current) return;
    if (query.trim().length < 2) { setMessage('Enter at least two characters.'); return; }
    Keyboard.dismiss();
    setPlaces([]);
    setMessage('');
    setBusy(true);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const local = await searchIndiaGazetteer(query).catch(() => []);
      if (controller.signal.aborted) return;
      const matches = local.length || (!hasGeoapify && !useAcademicGeocoder)
        ? local : await lookup(query, controller.signal);
      if (controller.signal.aborted) return;
      setPlaces(matches);
      if (!matches.length) setMessage('No match. Try another spelling, a nearby village or a six-digit PIN. You can also search from the map.');
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'Address search failed.');
    } finally {
      pending.current = undefined;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return (
    <Modal animationType={animationType} onRequestClose={onClose}>
      <Screen>
        <PilotHeader title="Find a place" subtitle="Search India by place, address or PIN" onBack={onClose} />
        <Card>
          <TextField label="City or address in India" value={query} maxLength={160} editable={!busy}
            onChangeText={value => { setQuery(value); setPlaces([]); setMessage(''); }}
            returnKeyType="search" onSubmitEditing={() => void search()} />
          <Text style={{ color: colors.muted }}>Search villages, cities, districts, states or PIN codes. Add a state after a comma to narrow the results.
            {hasGeoapify || useAcademicGeocoder ? ' Unmatched queries may be sent to your configured address provider.' : ' Street addresses may need map search.'}</Text>
          <AppButton label="Find locations" disabled={query.trim().length < 2} loading={busy} onPress={() => void search()} />
          <Text accessibilityRole="link" onPress={() => void Linking.openURL('https://www.geonames.org/').catch(() => {})}
            style={{ color: colors.accent }}>Offline place data © GeoNames · CC BY 4.0</Text>
          {!!message && <InlineMessage>{message}</InlineMessage>}
        </Card>
        {places.map(place => <PilotRow key={place.id} title={place.label} icon="pin" onPress={() => onSelect(place)} />)}
        {!places.length && !!cities.length && <>
          <SectionTitle title="Popular cities" />
          {cities.map(city => <PilotRow key={city.id} title={city.label} icon="pin" onPress={() => {
            const place = indiaCityPlace(city.id);
            if (place) onSelect(place);
          }} />)}
        </>}
      </Screen>
    </Modal>
  );
}
