import { useEffect, useState, type ReactNode } from 'react';
import { useSegments } from 'expo-router';
import Animated, { cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { MotionPressable } from './motion';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isLoaded } from 'expo-font';

import { useAppTheme } from '../hooks/useAppTheme';

export function Screen({ children, scroll = true, footer }: { children: ReactNode; scroll?: boolean; footer?: ReactNode }) {
  const { colors } = useAppTheme();
  const segments = useSegments();
  const inTabs = segments[0] === '(tabs)';
  return (
    <SafeAreaView edges={inTabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {scroll ? (
        <ScrollView contentContainerStyle={styles.screenContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {children}
        </ScrollView>
      ) : (
        <View style={styles.screenContent}>{children}</View>
      )}
      {footer && <View style={[styles.footer, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>{footer}</View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function PageHeading({ eyebrow, title, subtitle }: { eyebrow?: string; title: string; subtitle?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.heading}>
      {eyebrow ? <Text style={[styles.eyebrow, { color: colors.accent }]}>{eyebrow.toUpperCase()}</Text> : null}
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text },
        isLoaded('Inter_700Bold') && { fontFamily: 'Inter_700Bold', fontWeight: 'normal' }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useAppTheme();
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>;
}

export function AppButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useAppTheme();
  const backgroundColor =
    variant === 'primary' ? colors.accent : variant === 'danger' ? colors.dangerSoft : variant === 'secondary' ? colors.surfaceRaised : 'transparent';
  const textColor = variant === 'primary' ? colors.accentText : variant === 'danger' ? colors.danger : colors.text;
  return (
    <MotionPressable
      tactile={variant === 'primary'} accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor, borderColor: variant === 'ghost' ? 'transparent' : colors.border, opacity: disabled ? 0.55 : pressed ? 0.82 : 1 },
      ]}
    >
      {loading ? <ActivityIndicator color={textColor} /> : <Text style={[styles.buttonText, { color: textColor }]}>{label}</Text>}
    </MotionPressable>
  );
}

export function TextField({ label, error, onFocus, onBlur, ...props }: TextInputProps & { label: string; error?: string }) {
  const { colors } = useAppTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={styles.fieldWrap}>
      <View style={[styles.inputFrame, { backgroundColor: colors.surface, borderColor: error ? colors.danger : focus ? colors.teal : colors.border }]}>
      <Text style={[styles.fieldLabel, { color: focus ? colors.teal : colors.muted }]}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        {...props}
        onFocus={event => { setFocus(true); onFocus?.(event); }}
        onBlur={event => { setFocus(false); onBlur?.(event); }}
        style={[styles.input, { color: colors.text }, props.style]}
      />
      </View>
      {error ? <Text accessibilityLiveRegion="polite" style={[styles.fieldError, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

export function ChoiceField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.fieldWrap}>
      <Text style={[styles.fieldLabel, { color: colors.text }]}>{label}</Text>
      <View style={styles.choiceRow}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <MotionPressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              key={option.value}
              onPress={() => onChange(option.value)}
              style={[styles.choice, { backgroundColor: selected ? colors.accent : colors.surfaceRaised, borderColor: selected ? colors.accent : colors.border }]}
            >
              <Text style={[styles.choiceText, { color: selected ? colors.accentText : colors.text }]}>{option.label}</Text>
            </MotionPressable>
          );
        })}
      </View>
    </View>
  );
}

export function Metric({ label, value, suffix }: { label: string; value: string; suffix?: string }) {
  const { colors } = useAppTheme();
  return (
    <View>
      <Text style={[styles.metricLabel, { color: colors.muted }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: colors.text }]}>{value}{suffix ? <Text style={styles.metricSuffix}> {suffix}</Text> : null}</Text>
    </View>
  );
}

export function InlineMessage({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'error' }) {
  const { colors } = useAppTheme();
  return (
    <View accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'} style={[styles.message, { backgroundColor: tone === 'error' ? colors.dangerSoft : colors.accentSoft }]}>
      <Text style={{ color: tone === 'error' ? colors.danger : colors.text, lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

export function LoadingState({ label = 'Loading your garage…' }: { label?: string }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const phase = useSharedValue(1);
  useEffect(() => {
    phase.value = reduced ? 1 : withRepeat(withTiming(0.56, { duration: 600 }), -1, true);
    return () => cancelAnimation(phase);
  }, [phase, reduced]);
  const pulse = useAnimatedStyle(() => ({ opacity: phase.value }));
  return <View style={[styles.card, styles.loading, { backgroundColor: colors.surface, borderColor: colors.border }]}
    accessibilityLabel={label} accessibilityState={{ busy: true }} accessibilityLiveRegion="polite">
    <Text style={{ color: colors.muted }}>{label}</Text>
    {[90, 65, 78].map(width => <Animated.View key={width} importantForAccessibility="no"
      style={[{ height: 12, width: `${width}%`, backgroundColor: colors.surfaceRaised, borderRadius: 6 }, pulse]} />)}
  </View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  screenContent: { flexGrow: 1, padding: 20, paddingTop: 14, paddingBottom: 24, gap: 14 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 9, gap: 6 },
  heading: { gap: 5, marginTop: 4 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.7 },
  title: { fontSize: 25, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { fontSize: 15, lineHeight: 22 },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 15, padding: 14, gap: 12 },
  button: { minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 13, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, fontWeight: '700' },
  fieldWrap: { gap: 7 },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginHorizontal: 12, marginTop: 8 },
  inputFrame: { borderWidth: 1, borderRadius: 12 },
  input: { minHeight: 37, paddingHorizontal: 12, paddingTop: 2, paddingBottom: 7, fontSize: 16 },
  fieldError: { fontSize: 12 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 48, justifyContent: 'center', borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  choiceText: { fontSize: 13, fontWeight: '700' },
  metricLabel: { fontSize: 12, fontWeight: '600' },
  metricValue: { fontSize: 28, fontWeight: '800', marginTop: 3 },
  metricSuffix: { fontSize: 14, fontWeight: '600' },
  message: { borderRadius: 12, padding: 13 },
  loading: { gap: 12 },
});
