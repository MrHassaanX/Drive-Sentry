import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { PilotAction, PilotText } from './pilot';
import { useAppTheme } from '../hooks/useAppTheme';

export type ChartValue = { label: string; value: number; color?: string; shortLabel?: string };

function Bar({ fraction, index, color }: { fraction: number; index: number; color: string }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    progress.value = reduced ? 1 : withDelay(index * 25, withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) }));
  }, [index, progress, reduced]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleY: progress.value }] }));
  return <Animated.View style={[styles.bar, { height: `${fraction * 100}%`, backgroundColor: color }, motion]} />;
}

export function Trends({ values, format, label }: { values: ChartValue[]; format: (value: number) => string; label: string }) {
  const { colors } = useAppTheme();
  const [detail, setDetail] = useState(false);
  if (values.length < 2) return <PilotText tone="muted">At least two recorded periods are needed to show a trend.</PilotText>;
  const peak = Math.max(...values.map(item => item.value));
  if (peak <= 0) return <PilotText tone="muted">There are no recorded values for this trend.</PilotText>;
  return <View style={styles.group}>
    <View accessible accessibilityLabel={label + '. ' + values.map(item => item.label + ' ' + format(item.value)).join(', ')}
      style={[styles.figure, { borderColor: colors.border }]}>
      {values.map((item, index) => <View key={item.label} style={styles.column}>
        <View style={styles.plot}>
          <Bar fraction={item.value / peak} index={index} color={item.color ?? (index === values.length - 1 ? colors.accent : colors.teal)} />
        </View>
        <PilotText tone="muted" kind="caption">{item.shortLabel ?? item.label}</PilotText>
      </View>)}
    </View>
    <PilotAction label={detail ? 'Hide chart values' : 'View chart values'} secondary onPress={() => setDetail(value => !value)} />
    {detail && values.map(item => <View key={item.label} style={styles.legend}>
      <PilotText>{item.label}</PilotText><PilotText kind="label">{format(item.value)}</PilotText>
    </View>)}
  </View>;
}

export function SpendingBreakdown({ values, format }: { values: ChartValue[]; format: (value: number) => string }) {
  const { colors } = useAppTheme();
  const sum = values.reduce((total, item) => total + item.value, 0);
  if (sum <= 0) return <PilotText tone="muted">No recorded spending in this period.</PilotText>;
  const accents = [colors.teal, colors.accent, colors.warning];
  return <View style={styles.group}>
    <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.band}>
      {values.map(({ label, value }, index) => value > 0 &&
        <View key={label} style={{ flex: value, backgroundColor: accents[index % accents.length] }} />)}
    </View>
    {values.map((item, index) => <View style={styles.legend} key={item.label}>
      <View style={styles.legendName}><View style={[styles.swatch, { backgroundColor: accents[index % accents.length] }]} /><PilotText>{item.label}</PilotText></View>
      <PilotText kind="label">{format(item.value)}</PilotText>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 10 },
  figure: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly', borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 6, gap: 7 },
  column: { flex: 1, minWidth: 20, gap: 6, alignItems: 'center' },
  plot: { height: 112, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '72%', maxWidth: 30, borderTopLeftRadius: 5, borderTopRightRadius: 5, transformOrigin: 'bottom' },
  band: { flexDirection: 'row', height: 13, borderRadius: 8, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  legendName: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});
