import { useColorScheme } from 'react-native';

const hero = { hero: '#1B3040', heroText: '#F1F5F9', heroMuted: '#B5C7D4', heroAccent: '#B7F36A', heroBorder: '#40566A' };

const themes = {
  dark: {
    background: '#10151D', surface: '#19222D', surfaceRaised: '#222F3C', text: '#F1F5F9', muted: '#A5B6C6',
    border: '#344352', accent: '#B7F36A', accentText: '#132318', accentSoft: '#263729',
    teal: '#6BDDCB', warning: '#FFD08A', warningSoft: '#3B3022', danger: '#FF9F9F', dangerSoft: '#46282F',
    map: '#25363E', ...hero,
  },
  light: {
    background: '#F0F3F6', surface: '#FFFFFF', surfaceRaised: '#E5EBEF', text: '#17232F', muted: '#526776',
    border: '#CED8DE', accent: '#225C45', accentText: '#FFFFFF', accentSoft: '#E2EEE7',
    teal: '#007A75', warning: '#915200', warningSoft: '#FFF0D9', danger: '#AA303B', dangerSoft: '#FBE7E9',
    map: '#DCE6E4', ...hero,
  },
};

export function useAppTheme() {
  const dark = useColorScheme() === 'dark';
  return { dark, colors: dark ? themes.dark : themes.light };
}
