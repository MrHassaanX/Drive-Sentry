import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppIcon } from './AppIcon';
import { AnimatedValue, MotionPressable, Reveal } from './motion';
import { PilotText } from './pilot';
import type { Vehicle } from '../features/vehicles/types';
import { useAppTheme } from '../hooks/useAppTheme';

export const fuelLabels = { petrol: 'Petrol', diesel: 'Diesel', cng: 'CNG', electric: 'Electric', hybrid: 'Hybrid' };

export function VehicleHero({ vehicle, onDetails, onSwitch, label = 'Active vehicle', mileage }: {
  vehicle: Vehicle; label?: string; onDetails?: () => void; onSwitch?: () => void; mileage?: string;
}) {
  const { colors } = useAppTheme();
  const { fontScale, width } = useWindowDimensions();
  const narrow = fontScale >= 1.45 || width < 350;
  return <View style={[styles.hero, { backgroundColor: colors.hero, borderColor: colors.heroBorder }]}>
    <Reveal key={vehicle.id}>
      <View style={styles.header}>
        <View style={styles.copy}>
          <PilotText kind="eyebrow" tone="heroAccent">{label}</PilotText>
          <PilotText kind="title" tone="heroText">{vehicle.name}</PilotText>
          <PilotText tone="heroMuted">{vehicle.manufacturer} {vehicle.model} · {fuelLabels[vehicle.fuel_type]}</PilotText>
        </View>
        {onSwitch && <MotionPressable tactile accessibilityRole="button" accessibilityLabel={`Switch vehicle, active: ${vehicle.name}`}
          onPress={onSwitch} style={[styles.switch, { borderColor: colors.heroBorder }]}>
          <AppIcon name="down" color={colors.heroAccent} />
        </MotionPressable>}
      </View>
      <View style={[styles.presentation, narrow && styles.stacked]}>
        <View style={styles.copy}>
          <PilotText kind="eyebrow" tone="heroMuted">Recorded odometer</PilotText>
          <AnimatedValue value={vehicle.current_odometer_km} format={value => value.toLocaleString('en-IN') + ' km'}
            style={[styles.odometer, { color: colors.heroText }]} />
          {mileage && <PilotText kind="caption" tone="heroMuted">{mileage}</PilotText>}
        </View>
        <Image source={vehicle.vehicle_type === 'car' ? require('../../assets/images/generic-car.png') : require('../../assets/images/generic-motorcycle.png')}
          resizeMode="contain" accessible={false} style={[styles.image, narrow && { width: '100%' }]} />
      </View>
    </Reveal>
    {onDetails && <MotionPressable accessibilityRole="button" accessibilityLabel="Vehicle details" onPress={onDetails}
      style={[styles.details, { borderColor: colors.heroBorder }]}>
      <PilotText kind="label" tone="heroAccent">Vehicle details</PilotText>
      <AppIcon name="next" color={colors.heroAccent} size={19} />
    </MotionPressable>}
  </View>;
}

const styles = StyleSheet.create({
  hero: { borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingTop: 15, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  copy: { flex: 1, minWidth: 0, gap: 3 },
  switch: { width: 48, height: 48, borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  presentation: { minHeight: 112, flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', marginVertical: 8 },
  image: { width: '55%', height: 116 },
  odometer: { fontSize: 25, fontWeight: '800', fontVariant: ['tabular-nums'] },
  details: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth },
});
