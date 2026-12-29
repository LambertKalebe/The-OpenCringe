import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useColors } from './theme';

/** O balão do ícone. */
export function Mascot({ size = 120, ink, color }: { size?: number; ink?: string; color?: string }) {
  const colors = useColors();
  const face = ink ?? '#17122B';
  return (
    <Svg width={size} height={size * 0.95} viewBox="170 200 684 646" accessible={false}>
      <Path
        fill={color ?? colors.accent}
        d="M512 210C330 210 182 335 182 490C182 580 232 662 308 712L286 834L428 762C455 767 483 770 512 770C694 770 842 645 842 490C842 335 694 210 512 210Z"
      />
      <Circle cx={398} cy={430} r={42} fill={face} />
      <Circle cx={626} cy={430} r={42} fill={face} />
      <Path d="M352 590L406 540L460 590L514 540L568 590L622 540L676 590" stroke={face} strokeWidth={38} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

export function zigzagPath(width: number, height: number, step: number, inset: number): string {
  const teeth = Math.max(2, Math.round((width - inset * 2) / step));
  const dx = (width - inset * 2) / teeth;
  let d = `M${inset} ${height - inset}`;
  for (let i = 1; i <= teeth; i++) d += `L${inset + dx * i} ${i % 2 ? inset : height - inset}`;
  return d;
}

/** A boca do ícone, usada como traço e como barra de progresso. */
export function Zigzag({ width, height = 12, step = 12, stroke = 3, color, track, progress = 1 }: {
  width: number; height?: number; step?: number; stroke?: number; color: string; track?: string; progress?: number;
}) {
  const inset = stroke / 2 + 0.5;
  const d = zigzagPath(width, height, step, inset);
  const line = { d, strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <View style={{ width, height }}>
      {track ? (
        <Svg width={width} height={height} style={{ position: 'absolute' }}><Path {...line} stroke={track} /></Svg>
      ) : null}
      <View style={{ width: width * Math.min(1, Math.max(0, progress)), height, overflow: 'hidden' }}>
        <Svg width={width} height={height}><Path {...line} stroke={color} /></Svg>
      </View>
    </View>
  );
}
