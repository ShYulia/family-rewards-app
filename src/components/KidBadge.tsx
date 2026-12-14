import Svg, { Path } from 'react-native-svg';
import type { GardenKind } from '@/lib/garden';
import { kidIdentity } from '@/theme';
import { FlowerHead } from './garden/art';

/** A girl's own garden flower (the same drawing as in her garden), for the parent screens. Decorative. */
export function KidFlower({ kind, size = 32 }: { kind: GardenKind; size?: number }) {
  return (
    <Svg width={size} height={Math.round(size * 0.9)} viewBox="0 0 60 54" accessible={false}>
      <FlowerHead flower={kidIdentity[kind].flower} />
    </Svg>
  );
}

const HEART = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

/** Simple line icons for the parent screens (one stroke width, 24-unit grid). */
export function Icon({ name, size = 18, color }: { name: 'plus' | 'heart' | 'reminder' | 'bell' | 'menu' | 'chevronStart' | 'chevronEnd' | 'chevronDown' | 'chevronUp' | 'more' | 'calendar' | 'lock' | 'check'; size?: number; color: string }) {
  const stroke = { stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {name === 'plus' ? <Path d="M12 5v14M5 12h14" {...stroke} /> : null}
      {name === 'heart' ? <Path d={HEART} fill={color} /> : null}
      {name === 'reminder' ? (
        <>
          <Path d="M12 3a9 9 0 1 0 0.001 0Z" {...stroke} />
          <Path d="M12 7.5v5.5M12 16.5v.01" {...stroke} />
        </>
      ) : null}
      {name === 'bell' ? (
        <>
          <Path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z" {...stroke} />
          <Path d="M10 20.5a2 2 0 0 0 4 0" {...stroke} />
        </>
      ) : null}
      {name === 'menu' ? <Path d="M4 7h16M4 12h16M4 17h16" {...stroke} /> : null}
      {/* In RTL "forward" points left and "back" points right. */}
      {name === 'chevronStart' ? <Path d="M9 6l6 6-6 6" {...stroke} /> : null}
      {name === 'chevronEnd' ? <Path d="M15 6l-6 6 6 6" {...stroke} /> : null}
      {name === 'chevronDown' ? <Path d="M6 9l6 6 6-6" {...stroke} /> : null}
      {name === 'chevronUp' ? <Path d="M6 15l6-6 6 6" {...stroke} /> : null}
      {name === 'calendar' ? <Path d="M6 4.5h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-11a3 3 0 0 1 3-3zM3 9.5h18M8 2.5v4M16 2.5v4" {...stroke} /> : null}
      {name === 'lock' ? <Path d="M6.5 11h11a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5v-5A2.5 2.5 0 0 1 6.5 11zM8 11V8a4 4 0 0 1 8 0v3" {...stroke} /> : null}
      {name === 'check' ? <Path d="M6 12.5l4 4L18 8.5" {...stroke} strokeWidth={2.6} /> : null}
      {name === 'more' ? <Path d="M12 5.5v.01M12 12v.01M12 18.5v.01" stroke={color} strokeWidth={3.4} strokeLinecap="round" /> : null}
    </Svg>
  );
}
