import Svg, { Path } from 'react-native-svg';

const PATHS = {
  back: 'M19 12H5M11 5.5L4.5 12L11 18.5',
  next: 'M9 5.5L15.5 12L9 18.5',
  down: 'M5.5 9L12 15.5L18.5 9',
  up: 'M5.5 15.5L12 9L18.5 15.5',
  close: 'M6 6L18 18M18 6L6 18',
  check: 'M4.5 12.5L10 18L20 6.5',
  plus: 'M12 5V19M5 12H19',
  minus: 'M5 12H19',
  more: 'M12 5.5V5.6M12 12V12.1M12 18.5V18.6',
  settings: 'M4 7H11M17 7H20M4 17H7M13 17H20M14 4.5V9.5M10 14.5V19.5',
  share: 'M12 15V3.5M7.5 7.5L12 3.5L16.5 7.5M6 12H5V20.5H19V12H18',
  compare: 'M7 20V9M17 20V4M3.5 20H20.5M12 20V14',
  edit: 'M4 20L5 15.5L16 4.5L19.5 8L8.5 19L4 20Z',
  trash: 'M4.5 7H19.5M9 7V4.5H15V7M6.5 7L7.5 20H16.5L17.5 7',
  lock: 'M6 11H18V20.5H6ZM8.5 11V8A3.5 3.5 0 0 1 15.5 8V11',
  calendar: 'M4.5 6.5H19.5V20H4.5ZM4.5 11H19.5M8.5 4V8M15.5 4V8',
  external: 'M13 5H19V11M19 5L10.5 13.5M10 6H5V19H18V14',
  help: 'M9 9A3 3 0 1 1 13 11.8C12.3 12.3 12 12.8 12 14M12 17.6V17.7M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3Z',
  flag: 'M6 21V4M6 4.5H18L15.5 8.5L18 12.5H6',
  spark: 'M12 3.5L13.9 10.1L20.5 12L13.9 13.9L12 20.5L10.1 13.9L3.5 12L10.1 10.1Z',
  play: 'M7.5 5L18.5 12L7.5 19Z',
  quiz: 'M4 5H20V16.5H12L7.5 20V16.5H4ZM10 9A2 2 0 1 1 12.6 10.9C12.1 11.2 12 11.4 12 11.9M12 14V14.1',
  search: 'M11 4.5A6.5 6.5 0 1 0 11 17.5A6.5 6.5 0 1 0 11 4.5ZM16 16L20.5 20.5',
  copy: 'M9 9H19.5V20H9ZM15 9V4H4.5V15H9',
  chart: 'M4 20H20M6.5 16.5L11 11L14 13.5L19 6.5',
  table: 'M4 5H20V19H4ZM4 10H20M10 5V19',
  file: 'M6 3.5H14L18.5 8V20.5H6ZM13.5 3.5V8.5H18.5',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, color, size = 24 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
      <Path d={PATHS[name]} stroke={color} strokeWidth={name === 'more' ? 3.2 : 2.1} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
