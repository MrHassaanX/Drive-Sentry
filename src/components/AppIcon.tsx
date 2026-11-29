import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Text, type ColorValue } from 'react-native';

const symbols = {
  shield: { ios: 'shield.checkered', android: 'verified_user', web: 'verified_user' },
  home: { ios: 'house', android: 'home', web: 'home' },
  fuel: { ios: 'fuelpump', android: 'local_gas_station', web: 'local_gas_station' },
  service: { ios: 'wrench', android: 'build', web: 'build' },
  vehicle: { ios: 'car.side', android: 'directions_car', web: 'directions_car' },
  bike: { ios: 'motorcycle', android: 'two_wheeler', web: 'two_wheeler' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  map: { ios: 'map', android: 'map', web: 'map' },
  price: { ios: 'indianrupeesign.circle', android: 'currency_rupee', web: 'currency_rupee' },
  premium: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  more: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  history: { ios: 'clock.arrow.circlepath', android: 'history', web: 'history' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  download: { ios: 'arrow.down.to.line', android: 'download', web: 'download' },
  info: { ios: 'info.circle', android: 'info', web: 'info' },
  next: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  back: { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' },
  down: { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  check: { ios: 'checkmark', android: 'check', web: 'check' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  bell: { ios: 'bell', android: 'notifications', web: 'notifications' },
  receipt: { ios: 'viewfinder', android: 'document_scanner', web: 'document_scanner' },
  route: { ios: 'point.topleft.down.to.point.bottomright.curvepath', android: 'route', web: 'route' },
  pin: { ios: 'mappin', android: 'location_on', web: 'location_on' },
  document: { ios: 'doc.text', android: 'description', web: 'description' },
  chart: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
  bookmark: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
  swap: { ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' },
  locate: { ios: 'location', android: 'my_location', web: 'my_location' },
  fit: { ios: 'arrow.up.left.and.arrow.down.right', android: 'fit_screen', web: 'fit_screen' },
  filter: { ios: 'line.3.horizontal.decrease', android: 'tune', web: 'tune' },
  list: { ios: 'list.bullet', android: 'format_list_bulleted', web: 'format_list_bulleted' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
} satisfies Record<string, SymbolViewProps['name']>;

export type AppIconName = keyof typeof symbols;

export function AppIcon({ name, color, size = 22 }: { name: AppIconName; color: ColorValue; size?: number }) {
  return <SymbolView name={symbols[name]} tintColor={color} size={size}
    fallback={<Text accessibilityElementsHidden importantForAccessibility="no" style={{ color, fontSize: size }}>·</Text>} />;
}
