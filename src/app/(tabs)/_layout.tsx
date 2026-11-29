import { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { StyleSheet, View, type ColorValue } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { AppIcon, type AppIconName } from '../../components/AppIcon';
import { useAppTheme } from '../../hooks/useAppTheme';

const tabIcons: Record<string, AppIconName> = { index: 'home', fuel: 'fuel', maintenance: 'service', vehicles: 'vehicle', more: 'more' };

function TabSymbol({ name, focused, color }: { name: AppIconName; focused: boolean; color: ColorValue | null }) {
  const { colors } = useAppTheme();
  const reduced = useReducedMotion();
  const active = useSharedValue(Number(focused));
  useEffect(() => {
    active.value = reduced ? Number(focused) : withTiming(Number(focused), { duration: 200 });
  }, [active, focused, reduced]);
  const motion = useAnimatedStyle(() => ({ opacity: active.value, transform: [{ scale: 0.8 + active.value * 0.2 }] }));
  return <View style={styles.icon}>
    <Animated.View style={[styles.pill, { backgroundColor: colors.accent }, motion]} />
    <AppIcon name={name} color={focused ? colors.accentText : color ?? colors.muted} size={20} />
  </View>;
}

export default function TabLayout() {
  const { colors } = useAppTheme();
  return <Tabs backBehavior="history" screenOptions={({ route }) => ({
    headerShown: false, tabBarActiveTintColor: colors.text, tabBarInactiveTintColor: colors.muted,
    tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
    tabBarHideOnKeyboard: true,
    tabBarLabelStyle: { fontSize: 12, fontWeight: '700' },
    tabBarIcon: props => <TabSymbol name={tabIcons[route.name] ?? 'home'} {...props} />,
  })}>
    <Tabs.Screen name="index" options={{ title: 'Home' }} />
    <Tabs.Screen name="fuel" options={{ title: 'Fuel' }} />
    <Tabs.Screen name="maintenance" options={{ title: 'Service' }} />
    <Tabs.Screen name="vehicles" options={{ title: 'Garage' }} />
    <Tabs.Screen name="more" options={{ title: 'More' }} />
  </Tabs>;
}

const styles = StyleSheet.create({
  icon: { width: 51, height: 28, alignItems: 'center', justifyContent: 'center' },
  pill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 12 },
});
