import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TextField } from './ui';
import { PilotIconButton, PilotSheet, PilotText } from './pilot';
import { MotionPressable } from './motion';
import { useAppTheme } from '../hooks/useAppTheme';
import { localDate, validDate } from '../features/ownership/dates';

export function DateField({ label, value, onChangeText, error, placeholder = 'YYYY-MM-DD' }: {
  label: string; value: string; onChangeText: (value: string) => void; error?: string; placeholder?: string;
}) {
  const { colors } = useAppTheme();
  const [month, setMonth] = useState<Date>();
  const close = () => setMonth(undefined);
  const start = () => {
    const date = validDate(value) ? new Date(value + 'T12:00:00') : new Date();
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12));
  };
  const offset = month?.getDay() ?? 0;
  const days = month ? new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() : 0;

  return <>
    <View style={styles.field}>
      <View style={styles.fill}><TextField label={label} value={value} onChangeText={onChangeText} error={error}
        placeholder={placeholder} autoCapitalize="none" /></View>
      <PilotIconButton label={'Choose date for ' + label} icon="calendar" onPress={start} />
    </View>
    {month && <PilotSheet title="Choose a date" onClose={close}>
      <View style={styles.navigation}>
        <PilotIconButton label="Previous month" icon="back" onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1, 12))} />
        <PilotText kind="section">{month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</PilotText>
        <PilotIconButton label="Next month" icon="next" onPress={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1, 12))} />
      </View>
      <View style={styles.calendar}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <View key={day} style={styles.cell}>
          <PilotText kind="caption" tone="muted">{day}</PilotText>
        </View>)}
        {Array.from({ length: offset }, (_, index) => <View key={'spacer-' + index} style={styles.cell} />)}
        {Array.from({ length: days }, (_, index) => {
          const day = new Date(month.getFullYear(), month.getMonth(), index + 1, 12);
          const iso = localDate(day);
          return <MotionPressable key={iso} accessibilityRole="button" accessibilityLabel={day.toLocaleDateString('en-IN', { dateStyle: 'long' })}
            accessibilityState={{ selected: iso === value }} onPress={() => { onChangeText(iso); close(); }}
            style={[styles.cell, { backgroundColor: iso === value ? colors.accentSoft : colors.surface }]}>
            <PilotText kind="label">{index + 1}</PilotText>
          </MotionPressable>;
        })}
      </View>
    </PilotSheet>}
  </>;
}

const styles = StyleSheet.create({
  field: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  fill: { flex: 1, minWidth: 0 },
  navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  calendar: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', minHeight: 48, justifyContent: 'center', alignItems: 'center', borderRadius: 10 },
});
