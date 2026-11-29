import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, Text, type PressableProps, type TextStyle, type StyleProp, View } from 'react-native';
import Animated, {
  FadeIn, FadeInDown, Easing, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function MotionPressable({ onPress, onPressIn, onPressOut, style, tactile = false, ...props }: PressableProps & { tactile?: boolean }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const [pressed, setPressed] = useState(false);
  return <AnimatedPressable {...props} onPressIn={event => {
    setPressed(true);
    if (!reduced) scale.set(withTiming(0.98, { duration: 90 }));
    onPressIn?.(event);
  }} onPressOut={event => {
    setPressed(false);
    if (!reduced) scale.set(withSpring(1, { damping: 22, stiffness: 290, mass: 0.7 }));
    onPressOut?.(event);
  }} onPress={event => {
    if (tactile) void Haptics.selectionAsync().catch(() => {});
    onPress?.(event);
  }} style={[typeof style === 'function' ? style({ pressed, hovered: false }) : style, motion]} />;
}

export function Reveal({ children, order = 0, moving = true }: { children: ReactNode; order?: number; moving?: boolean }) {
  const reduced = useReducedMotion();
  const entrance = moving ? FadeInDown.duration(230).withInitialValues({ opacity: 0, transform: [{ translateY: 8 }] }) : FadeIn.duration(220);
  return <Animated.View entering={reduced ? undefined : entrance.delay(Math.min(order, 5) * 26)}>{children}</Animated.View>;
}

export function AnimatedValue({ value, format, style }: { value: number; format: (n: number) => string; style?: StyleProp<TextStyle> }) {
  const reduced = useReducedMotion();
  const animated = useSharedValue(value);
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    animated.value = reduced ? value : withTiming(value, { duration: 380, easing: Easing.out(Easing.cubic) });
  }, [animated, reduced, value]);
  useAnimatedReaction(() => Math.round(animated.value), (next, prev) => {
    if (next !== prev) scheduleOnRN(setDisplay, next);
  });
  return <View accessible accessibilityLabel={format(value)}>
    <Text accessibilityElementsHidden importantForAccessibility="no" style={style}>{format(reduced ? value : display)}</Text>
  </View>;
}
