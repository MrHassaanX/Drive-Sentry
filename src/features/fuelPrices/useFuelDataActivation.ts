import { useCallback } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

const activeCheckIntervalMs = 15 * 60 * 1000;

export function useFuelDataActivation(onActive: () => void) {
  useFocusEffect(useCallback(() => {
    let state = AppState.currentState;
    onActive();
    const listener = AppState.addEventListener('change', next => {
      const resumed = next === 'active' && state !== 'active';
      state = next;
      if (resumed) onActive();
    });
    const interval = setInterval(() => {
      if (state === 'active') onActive();
    }, activeCheckIntervalMs);
    return () => {
      clearInterval(interval);
      listener.remove();
    };
  }, [onActive]));
}
