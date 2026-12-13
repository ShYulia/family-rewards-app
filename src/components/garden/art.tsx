import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { FlowerKind, GardenKind } from '@/lib/garden';

export const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

export const STAR_PATH = 'M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0Z';
export const GLINT_PATH = 'M10 0 L12 8 L20 10 L12 12 L10 20 L8 12 L0 10 L8 8Z';

/** `n` petals evenly around the flower centre (30, 26) of the 60 × 100 flower box. */
function Ring({ n, cy, rx, ry, fill, offset = 0, stroke }: { n: number; cy: number; rx: number; ry: number; fill: string; offset?: number; stroke?: string }) {
  return (
    <G fill={fill} stroke={stroke} strokeWidth={stroke ? 1 : 0}>
      {Array.from({ length: n }, (_, i) => (
        <Ellipse key={i} cx={30} cy={cy} rx={rx} ry={ry} transform={`rotate(${offset + (360 / n) * i} 30 26)`} />
      ))}
    </G>
  );
}

/** The heart badge in the middle of every earned flower: one flower = one earned heart. */
function HeartCenter({ kind, dx = 0, dy = 0 }: { kind: GardenKind; dx?: number; dy?: number }) {
  const fairy = kind === 'fairy';
  return (
    <G transform={`translate(${dx} ${dy})`}>
      <Circle cx={30} cy={26} r={14.5} fill={fairy ? '#FFFFFF' : '#FFF6E0'} stroke={fairy ? '#6A3FB8' : '#8E2414'} strokeWidth={2.2} />
      <Path d={HEART_PATH} transform="translate(18.6 14.4) scale(0.95)" fill={fairy ? '#D81B60' : '#D93B30'} />
      <Ellipse cx={24.2} cy={20.6} rx={2.2} ry={1.3} fill="#FFFFFF" opacity={0.75} transform="rotate(-35 24.2 20.6)" />
    </G>
  );
}

function Stem({ kind }: { kind: GardenKind }) {
  if (kind === 'fairy') {
    return (
      <G>
        <Path d="M30 100 C30 80 31 62 30 44" stroke="#6FBF95" strokeWidth={3.4} fill="none" strokeLinecap="round" />
        <Path d="M30 80 C18 72 12 77 9 68 C20 64 27 68 30 76Z" fill="#8FD1B0" />
        <Path d="M30 66 C42 58 48 63 51 54 C40 50 33 54 30 62Z" fill="#7FC4A1" />
      </G>
    );
  }
  return (
    <G>
      <Path d="M30 100 L30 44" stroke="#4F9A45" strokeWidth={3.6} fill="none" strokeLinecap="round" />
      <Path d="M30 80 C17 70 10 76 7 66 C19 62 27 66 30 76Z" fill="#5FAE55" />
      <Path d="M30 66 C43 56 50 62 53 52 C41 48 33 52 30 62Z" fill="#4F9A45" />
    </G>
  );
}

export function FlowerHead({ flower }: { flower: FlowerKind }) {
  switch (flower) {
    case 'daisy':
      return (
        <G>
          <Ring n={8} cy={13} rx={5.5} ry={11} fill="#F06BA8" stroke="#D94E92" />
          <HeartCenter kind="fairy" />
        </G>
      );
    case 'cosmos':
      return (
        <G>
          <Ring n={6} cy={12} rx={8} ry={12} fill="#B57BEA" />
          <Ring n={6} cy={16} rx={3} ry={7} fill="#8A4FDB" />
          <HeartCenter kind="fairy" />
        </G>
      );
    case 'tulip':
      return (
        <G>
          <Path d="M15 16 C13 44 47 44 45 16 L38 25 L30 10 L22 25 Z" fill="#9B5DE0" />
          <Path d="M22 25 L30 10 L38 25 C36 36 24 36 22 25Z" fill="#B57BEA" />
          <HeartCenter kind="fairy" dy={1} />
        </G>
      );
    case 'rose':
      return (
        <G>
          <Path d="M18 34 C14 26 20 22 24 26 M42 34 C46 26 40 22 36 26" stroke="#6FBF95" strokeWidth={3} fill="none" strokeLinecap="round" />
          <Circle cx={30} cy={25} r={19} fill="#EC5FA0" />
          <Path d="M14 22 C16 12 24 8 30 8 C36 8 44 12 46 22" stroke="#C93D84" strokeWidth={2} fill="none" strokeLinecap="round" />
          <HeartCenter kind="fairy" />
        </G>
      );
    case 'bell':
      return (
        <G>
          <G fill="#A66DE6">
            <Path d="M42 18 C34 18 32 30 31 36 L35 34 L38 37 L42 34 L46 37 L49 34 L53 36 C52 30 50 18 42 18Z" />
            <Path d="M33 42 C27 42 25 51 24 56 L27 54 L30 57 L33 54 L36 57 L39 54 L42 56 C41 51 39 42 33 42Z" />
          </G>
          <HeartCenter kind="fairy" dx={12} dy={2} />
        </G>
      );
    case 'lavender':
      return (
        <G>
          <G fill="#8A4FDB">
            {[22, 31, 40].map((cy) => (
              <G key={cy}>
                <Ellipse cx={26} cy={cy} rx={4} ry={5.5} />
                <Ellipse cx={34} cy={cy + 4} rx={4} ry={5.5} />
              </G>
            ))}
          </G>
          <G fill="#A66DE6">
            <Ellipse cx={30} cy={14} rx={3.5} ry={5} />
            <Ellipse cx={30} cy={49} rx={3.5} ry={5} />
          </G>
          <HeartCenter kind="fairy" dy={6} />
        </G>
      );
    case 'sunflower':
      return (
        <G>
          <Ring n={12} cy={11} rx={5} ry={10} fill="#FFAA00" offset={15} />
          <Ring n={12} cy={11} rx={5} ry={10} fill="#FFC21A" />
          <Circle cx={30} cy={26} r={17.5} fill="#7A4A1E" />
          <HeartCenter kind="sunny" />
        </G>
      );
    case 'poppy':
      return (
        <G>
          <G fill="#E5483A">
            <Circle cx={30} cy={15} r={11} />
            <Circle cx={41} cy={23} r={11} />
            <Circle cx={37} cy={36} r={11} />
            <Circle cx={23} cy={36} r={11} />
            <Circle cx={19} cy={23} r={11} />
          </G>
          <Circle cx={30} cy={26} r={17.5} fill="#2E2018" />
          <HeartCenter kind="sunny" />
        </G>
      );
    case 'redTulip':
      return (
        <G>
          <Path d="M15 15 C13 45 47 45 45 15 L38 24 L30 8 L22 24 Z" fill="#D93B30" stroke="#FFC21A" strokeWidth={2} strokeLinejoin="round" />
          <Path d="M22 24 L30 8 L38 24 C36 36 24 36 22 24Z" fill="#F0533E" />
          <HeartCenter kind="sunny" dy={1} />
        </G>
      );
    case 'marigold':
      return (
        <G>
          <G fill="#F08A24">
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <Circle key={a} cx={30} cy={11} r={7} transform={`rotate(${a} 30 26)`} />
            ))}
          </G>
          <Circle cx={30} cy={26} r={13} fill="#FFAA2B" />
          <HeartCenter kind="sunny" />
        </G>
      );
    case 'gerbera':
      return (
        <G>
          <Ring n={12} cy={10} rx={3.6} ry={11} fill="#FF6B4A" />
          <HeartCenter kind="sunny" />
        </G>
      );
    case 'zinnia':
      return (
        <G>
          <Ring n={9} cy={11} rx={6} ry={10} fill="#C2302A" />
          <Ring n={6} cy={17} rx={4.5} ry={7} fill="#F0533E" />
          <HeartCenter kind="sunny" />
        </G>
      );
  }
}

/** A flower spot: an earned heart-flower, or a plain green bud (no heart) still waiting for its heart. */
export function GardenFlower({ kind, flower, earned, width, height }: { kind: GardenKind; flower: FlowerKind; earned: boolean; width: number; height: number }) {
  const fairy = kind === 'fairy';
  return (
    <Svg width={width} height={height} viewBox="0 0 60 100">
      <Stem kind={kind} />
      {earned ? (
        <FlowerHead flower={flower} />
      ) : (
        <G>
          <Path d="M30 18 C21 26 22 40 30 44 C38 40 39 26 30 18Z" fill={fairy ? '#9FD6B9' : '#79C06C'} />
          <Path d="M30 18 C26 24 26 30 30 34 C34 30 34 24 30 18Z" fill={fairy ? '#BFE6CF' : '#BFE09A'} />
          <Path d="M22 40 C24 34 27 34 30 44 C33 34 36 34 38 40" stroke={fairy ? '#6FBF95' : '#4F9A45'} strokeWidth={2} fill="none" />
        </G>
      )}
    </Svg>
  );
}

export interface WingColors {
  upper: string;
  lower: string;
}

/**
 * One butterfly wing (left or right half of a 60 × 50 drawing), so each half can flap on its own.
 * Fairy butterflies have round, shimmering wings; sunny ones are monarch-style with patterned wings.
 */
export function Wing({ kind, side, colors, width, height }: { kind: GardenKind; side: 'left' | 'right'; colors: WingColors; width: number; height: number }) {
  const viewBox = side === 'left' ? '0 0 30 50' : '30 0 30 50';
  return (
    <Svg width={width} height={height} viewBox={viewBox} preserveAspectRatio="none">
      {kind === 'fairy' ? (
        side === 'left' ? (
          <G>
            <Ellipse cx={17} cy={17} rx={14} ry={12} fill={colors.upper} />
            <Ellipse cx={20} cy={35} rx={10} ry={9} fill={colors.lower} />
            <Circle cx={13} cy={15} r={2.8} fill="#FFFFFF" opacity={0.95} />
            <Circle cx={19} cy={36} r={1.9} fill="#FFFFFF" opacity={0.85} />
            <Circle cx={8} cy={22} r={1.2} fill="#FFF2B8" />
          </G>
        ) : (
          <G>
            <Ellipse cx={43} cy={17} rx={14} ry={12} fill={colors.upper} />
            <Ellipse cx={40} cy={35} rx={10} ry={9} fill={colors.lower} />
            <Circle cx={47} cy={15} r={2.8} fill="#FFFFFF" opacity={0.95} />
            <Circle cx={41} cy={36} r={1.9} fill="#FFFFFF" opacity={0.85} />
            <Circle cx={52} cy={22} r={1.2} fill="#FFF2B8" />
          </G>
        )
      ) : side === 'left' ? (
        <G>
          <Path d="M29 22 C20 2 4 2 3 12 C2 22 14 26 29 24Z" fill={colors.upper} />
          <Path d="M29 26 C16 28 8 38 13 45 C18 50 26 40 29 30Z" fill={colors.lower} />
          <Path d="M4 12 C8 6 16 6 22 14 M8 18 C14 16 20 18 26 22" stroke="#3B2A20" strokeWidth={1.4} fill="none" />
          <Circle cx={8} cy={11} r={1.7} fill="#FFFFFF" />
          <Circle cx={13} cy={42} r={1.5} fill="#FFFFFF" />
        </G>
      ) : (
        <G>
          <Path d="M31 22 C40 2 56 2 57 12 C58 22 46 26 31 24Z" fill={colors.upper} />
          <Path d="M31 26 C44 28 52 38 47 45 C42 50 34 40 31 30Z" fill={colors.lower} />
          <Path d="M56 12 C52 6 44 6 38 14 M52 18 C46 16 40 18 34 22" stroke="#3B2A20" strokeWidth={1.4} fill="none" />
          <Circle cx={52} cy={11} r={1.7} fill="#FFFFFF" />
          <Circle cx={47} cy={42} r={1.5} fill="#FFFFFF" />
        </G>
      )}
    </Svg>
  );
}

export function ButterflyBody({ kind, width, height }: { kind: GardenKind; width: number; height: number }) {
  const color = kind === 'fairy' ? '#5B4570' : '#3B2A20';
  return (
    <Svg width={width} height={height} viewBox="0 0 60 50">
      <Rect x={28.5} y={12} width={3} height={kind === 'fairy' ? 28 : 30} rx={1.5} fill={color} />
      <Path d="M29 13 C26 6 23 4 21 3 M31 13 C34 6 37 4 39 3" stroke={color} strokeWidth={1.6} fill="none" strokeLinecap="round" />
    </Svg>
  );
}
