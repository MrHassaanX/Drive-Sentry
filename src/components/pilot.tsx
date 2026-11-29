
import { useMemo, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { isLoaded } from 'expo-font';
import { AppIcon, type AppIconName } from './AppIcon';
import { MotionPressable, Reveal } from './motion';
import { useAppTheme } from '../hooks/useAppTheme';

export const pilotSpace = { xs: 4, sm: 8, md: 12, lg: 16, gutter: 20, xl: 24 } as const;
export const pilotRadius = { control: 12, panel: 18, hero: 22 } as const;
const type = StyleSheet.create({
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.1, textTransform: 'uppercase' },
  title: { fontSize: 26, fontWeight: '700', letterSpacing: -0.7 },
  display: { fontSize: 30, fontWeight: '700', letterSpacing: -0.7 },
  section: { fontSize: 18, fontWeight: '700', letterSpacing: -0.25 },
  label: { fontSize: 15, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 17 },
  value: { fontSize: 24, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.6 },
});

export function PilotText({ children, kind = 'body', tone = 'text', header = false }: {
  children: ReactNode; kind?: keyof typeof type; tone?: 'text' | 'muted' | 'accent' | 'heroText' | 'heroMuted' | 'heroAccent' | 'warning' | 'teal';
  header?: boolean;
}) {
  const { colors } = useAppTheme();
  const bold = kind !== 'body' && kind !== 'caption';
  return <Text accessibilityRole={header ? 'header' : undefined}
    style={[type[kind], { color: colors[tone] }, bold && isLoaded('Inter_700Bold') && { fontFamily: 'Inter_700Bold', fontWeight: 'normal' }]}>{children}</Text>;
}

export function PilotScreen({ children, tab = false }: { children: ReactNode; tab?: boolean }) {
  const { colors } = useAppTheme();
  return <SafeAreaView edges={tab ? ['top', 'left', 'right'] : ['top', 'bottom', 'left', 'right']}
    style={[styles.screen, { backgroundColor: colors.background }]}>
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.content}>{children}</ScrollView>
  </SafeAreaView>;
}

export function PilotHeader({ title, subtitle, onBack, action }: { title: string; subtitle?: string; onBack?: () => void; action?: ReactNode }) {
  return <View style={styles.header}>
    {onBack && <PilotIconButton label="Back" icon="back" onPress={onBack} plain />}
    <View style={styles.grow}><PilotText kind="title" header>{title}</PilotText>{subtitle && <PilotText kind="caption" tone="muted">{subtitle}</PilotText>}</View>
    {action}
  </View>;
}

export function PilotPanel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useAppTheme();
  return <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>;
}

export function PilotIconButton({ label, icon, onPress, plain = false, disabled = false }: {
  label: string; icon: AppIconName; onPress: () => void; plain?: boolean; disabled?: boolean;
}) {
  const { colors } = useAppTheme();
  return <MotionPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, {
      backgroundColor: plain ? 'transparent' : colors.surface,
      borderColor: plain ? 'transparent' : colors.border, opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
    }]}>
    <AppIcon name={icon} color={colors.accent} size={22} />
  </MotionPressable>;
}

export function PilotAction({ label, onPress, icon, secondary = false, disabled = false, loading = false }: {
  label: string; onPress: () => void; icon?: AppIconName; secondary?: boolean; disabled?: boolean; loading?: boolean;
}) {
  const { colors } = useAppTheme();
  const foreground = disabled ? colors.muted : secondary ? colors.text : colors.accentText;
  return <MotionPressable tactile={!secondary} accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ disabled: disabled || loading, busy: loading }} disabled={disabled || loading} onPress={onPress}
    style={({ pressed }) => [styles.action, { backgroundColor: disabled ? colors.surfaceRaised : secondary ? colors.surfaceRaised : colors.accent,
      borderColor: disabled || secondary ? colors.border : colors.accent, opacity: pressed ? 0.75 : 1 }]}>
    {loading ? <ActivityIndicator size="small" color={foreground} /> : icon && <AppIcon name={icon} color={foreground} size={19} />}
    <Text style={[styles.actionText, { color: foreground }]}>{label}</Text>
  </MotionPressable>;
}

export function PilotRow({ icon, title, detail, onPress, checked }: {
  icon: AppIconName; title: string; detail?: string; onPress: () => void; checked?: boolean;
}) {
  const { colors } = useAppTheme();
  return <MotionPressable accessibilityRole={checked === undefined ? 'button' : 'radio'} accessibilityLabel={title} accessibilityHint={detail}
    accessibilityState={checked === undefined ? undefined : { checked }} onPress={onPress}
    style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.accentSoft : 'transparent' }]}>
    <View style={[styles.rowIcon, { backgroundColor: colors.accentSoft }]}><AppIcon name={icon} color={colors.accent} size={19} /></View>
    <View style={styles.grow}>
      <PilotText kind="label">{title}</PilotText>
      {detail && <PilotText kind="caption" tone="muted">{detail}</PilotText>}
    </View>
    {(checked === undefined || checked) && <AppIcon name={checked ? 'check' : 'next'} color={colors.accent} size={18} />}
  </MotionPressable>;
}

export function PilotSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const { height } = useWindowDimensions();
  const offset = useSharedValue(0);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));
  const drag = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, gesture) => !reduced && gesture.dy > 8 && Math.abs(gesture.dx) < gesture.dy,
    onPanResponderMove: (_, gesture) => { offset.set(Math.max(0, gesture.dy)); },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy > 85 || (gesture.dy > 25 && gesture.vy > 0.8)) onClose();
      offset.set(withSpring(0, { damping: 26, stiffness: 285 }));
    },
    onPanResponderTerminate: () => { offset.set(withSpring(0, { damping: 26, stiffness: 285 })); },
  }), [offset, onClose, reduced]);
  return <Modal transparent animationType={reduced ? 'none' : 'slide'} onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
    <SafeAreaView edges={['top']} style={styles.modalArea}>
      <Pressable accessibilityElementsHidden importantForAccessibility="no" onPress={onClose} style={StyleSheet.absoluteFill} />
      <Animated.View style={[{ maxHeight: height * 0.90 }, motion]}>
      <SafeAreaView edges={['bottom', 'left', 'right']} accessibilityViewIsModal
        style={[styles.sheet, { backgroundColor: colors.surface }]}>
        <View {...drag.panHandlers} style={styles.grabZone} importantForAccessibility="no">
          <View style={[styles.grab, { backgroundColor: colors.border }]} />
        </View>
        <View style={styles.sheetTitle}>
          <View style={styles.grow}><PilotText kind="section" header>{title}</PilotText></View>
          <PilotIconButton label="Close" icon="close" onPress={onClose} plain />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={styles.sheetContent}>
          {children}
        </ScrollView>
      </SafeAreaView>
      </Animated.View>
    </SafeAreaView>
    </KeyboardAvoidingView>
  </Modal>;
}

export function ActionPair({ children }: { children: ReactNode }) {
  return <View style={styles.pair}>{children}</View>;
}

export function ActionSlot({ children }: { children: ReactNode }) {
  return <View style={styles.slot}>{children}</View>;
}

export function PilotTile({ icon, label, onPress }: { icon: AppIconName; label: string; onPress: () => void }) {
  const { colors } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  return <MotionPressable tactile accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={[styles.tile, { flexBasis: fontScale > 1.25 ? '46%' : '21%', backgroundColor: colors.surface, borderColor: colors.border }]}>
    <AppIcon name={icon} color={colors.teal} size={24} />
    <PilotText kind="caption">{label}</PilotText>
  </MotionPressable>;
}

export function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return <View style={styles.sectionLine}>
    <View style={styles.grow}><PilotText kind="section" header>{title}</PilotText></View>
    {action && onPress && <MotionPressable accessibilityRole="button" onPress={onPress} style={styles.textAction}>
      <PilotText kind="caption" tone="teal">{action}</PilotText>
    </MotionPressable>}
  </View>;
}

export function Timeline({ children, index, last }: { children: ReactNode; index: number; last: boolean }) {
  const { colors } = useAppTheme();
  return <Reveal order={index}>
    <View style={styles.timeline}>
      <View style={styles.rail}>
        <View style={[styles.dot, { backgroundColor: colors.accent }]} />
        {!last && <View style={[styles.trace, { backgroundColor: colors.border }]} />}
      </View>
      <View style={styles.grow}>{children}</View>
    </View>
  </Reveal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: pilotSpace.gutter, paddingTop: pilotSpace.md, paddingBottom: pilotSpace.xl, gap: pilotSpace.lg },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: pilotSpace.sm },
  pair: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  slot: { flex: 1, flexBasis: '45%', minWidth: 80 },
  tile: { flexGrow: 1, minHeight: 68, alignItems: 'center', justifyContent: 'center', gap: 7, padding: 6, borderWidth: 1, borderRadius: 12 },
  sectionLine: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 },
  textAction: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 4 },
  timeline: { flexDirection: 'row', gap: 10 },
  rail: { alignItems: 'center', width: 18 },
  dot: { width: 10, height: 10, borderRadius: 5, marginTop: 18 },
  trace: { width: 1, flex: 1, marginTop: 3 },
  grow: { flex: 1, minWidth: 0 },
  panel: { borderRadius: pilotRadius.panel, borderWidth: StyleSheet.hairlineWidth, padding: pilotSpace.lg, gap: pilotSpace.md },
  iconButton: { width: 48, height: 48, flexShrink: 0, borderRadius: pilotRadius.control, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: 48, borderRadius: pilotRadius.control, borderWidth: 1, paddingHorizontal: pilotSpace.md, paddingVertical: 10, flexDirection: 'row', gap: pilotSpace.sm, justifyContent: 'center', alignItems: 'center' },
  actionText: { flexShrink: 1, textAlign: 'center', fontSize: 14, fontWeight: '700' },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: pilotSpace.md, gap: pilotSpace.md },
  rowIcon: { width: 38, height: 38, borderRadius: pilotRadius.control, alignItems: 'center', justifyContent: 'center' },
  overlay: { flex: 1, backgroundColor: '#07150DC0' },
  modalArea: { flex: 1, justifyContent: 'flex-end' },
  grabZone: { height: 16, justifyContent: 'center', alignItems: 'center', paddingTop: 3 },
  grab: { width: 35, height: 4, borderRadius: 3 },
  sheet: { borderTopLeftRadius: pilotRadius.hero, borderTopRightRadius: pilotRadius.hero },
  sheetTitle: { paddingLeft: pilotSpace.gutter, paddingRight: pilotSpace.sm, paddingTop: pilotSpace.sm, flexDirection: 'row', alignItems: 'center' },
  sheetContent: { padding: pilotSpace.gutter, paddingTop: pilotSpace.sm, gap: pilotSpace.md },
});
