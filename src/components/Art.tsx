import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { colors } from '@/theme';

const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

export function Heart({
  size = 24,
  color = colors.heart,
  filled = true,
  shine = true,
}: {
  size?: number;
  color?: string;
  filled?: boolean;
  shine?: boolean;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={HEART_PATH}
        fill={filled ? color : 'none'}
        stroke={filled ? 'none' : color}
        strokeWidth={filled ? 0 : 1.8}
        strokeDasharray={filled ? undefined : '2.5 2'}
      />
      {filled && shine ? <Ellipse cx={7.4} cy={7.6} rx={2.1} ry={1.3} fill="#FFFFFF" opacity={0.55} transform="rotate(-35 7.4 7.6)" /> : null}
    </Svg>
  );
}

export function Flower({
  size = 32,
  petal = colors.rose,
  center = colors.butter,
}: {
  size?: number;
  petal?: string;
  center?: string;
}) {
  const petals = [0, 72, 144, 216, 288];
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <G>
        {petals.map((angle) => (
          <Ellipse key={angle} cx={20} cy={10.5} rx={6.5} ry={9} fill={petal} transform={`rotate(${angle} 20 20)`} />
        ))}
        <Circle cx={20} cy={20} r={6} fill={center} />
        <Circle cx={18} cy={18} r={1.6} fill="#FFFFFF" opacity={0.7} />
      </G>
    </Svg>
  );
}

export function Butterfly({
  size = 40,
  wing = colors.lavender,
  wingLow = colors.sky,
}: {
  size?: number;
  wing?: string;
  wingLow?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      {/* upper wings */}
      <Ellipse cx={14} cy={17} rx={11} ry={9} fill={wing} transform="rotate(-25 14 17)" />
      <Ellipse cx={34} cy={17} rx={11} ry={9} fill={wing} transform="rotate(25 34 17)" />
      {/* lower wings */}
      <Ellipse cx={16} cy={31} rx={7.5} ry={6.5} fill={wingLow} transform="rotate(20 16 31)" />
      <Ellipse cx={32} cy={31} rx={7.5} ry={6.5} fill={wingLow} transform="rotate(-20 32 31)" />
      {/* wing dots */}
      <Circle cx={12} cy={16} r={2.4} fill="#FFFFFF" opacity={0.65} />
      <Circle cx={36} cy={16} r={2.4} fill="#FFFFFF" opacity={0.65} />
      {/* body and antennae */}
      <Ellipse cx={24} cy={25} rx={2.2} ry={10} fill={colors.text} opacity={0.75} />
      <Path d="M23 15 Q19 8 16 7" stroke={colors.text} strokeWidth={1.3} fill="none" opacity={0.7} strokeLinecap="round" />
      <Path d="M25 15 Q29 8 32 7" stroke={colors.text} strokeWidth={1.3} fill="none" opacity={0.7} strokeLinecap="round" />
      <Circle cx={16} cy={7} r={1.4} fill={colors.text} opacity={0.7} />
      <Circle cx={32} cy={7} r={1.4} fill={colors.text} opacity={0.7} />
    </Svg>
  );
}

/**
 * A calm, neutral warning mark (D83): a soft lavender-grey disc with a rounded "!". Empty, it is a
 * pale dashed ring, so three of them read as "1 of 3" without anything frightening.
 */
export function WarningMark({ size = 24, filled = true, color = colors.sad }: { size?: number; filled?: boolean; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {filled ? (
        <>
          <Circle cx={12} cy={12} r={10.5} fill={color} />
          <Path d="M12 6.6 L12 13" stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />
          <Circle cx={12} cy={17} r={1.55} fill="#FFFFFF" />
        </>
      ) : (
        <Circle cx={12} cy={12} r={10} fill={colors.sadSoft} stroke={color} strokeOpacity={0.55} strokeWidth={1.4} strokeDasharray="3 2.4" />
      )}
    </Svg>
  );
}

/** A small green sprout: a reminder the child put right (D85), and a fresh start. */
export function Sprout({ size = 24 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 21 C12 17 12 14 12 11" stroke="#5BAE86" strokeWidth={2} strokeLinecap="round" fill="none" />
      <Path d="M12 13 C7 13 4.5 10 4.5 6 C9 6 12 8.5 12 13Z" fill="#8FD1B0" />
      <Path d="M12 11 C12 6.5 15 4 19.5 4 C19.5 8.5 16.5 11 12 11Z" fill="#6FC49A" />
      <Path d="M8 20.5 C10 19.6 14 19.6 16 20.5" stroke="#B5E2C8" strokeWidth={2} strokeLinecap="round" fill="none" />
    </Svg>
  );
}

/** A friendly golden coin for the pocket-money wallet. */
export function Coin({ size = 32 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Circle cx={16} cy={16} r={15} fill="#F7C948" />
      <Circle cx={16} cy={16} r={11.5} fill="#FBD96A" stroke="#E8B530" strokeWidth={1.2} />
      <Path d="M11 11v7.5a2.5 2.5 0 0 0 2.5 2.5H15M21 21v-7.5a2.5 2.5 0 0 0-2.5-2.5H17M15 11v6M17 15v6" stroke="#C99419" strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <Ellipse cx={11} cy={9} rx={3} ry={1.6} fill="#FFFFFF" opacity={0.5} transform="rotate(-30 11 9)" />
    </Svg>
  );
}
