import { useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import { Drift, SparkleBurst, useLoop } from './motion';

const SUNNY_SPARKS = ['#FFC21A', '#FFFFFF', '#F08A24', '#FFE07A'];

const FLAGS: [number, number][] = [
  [256, 218], [300, 224], [344, 228], [388, 230], [432, 228], [476, 223], [520, 217], [600, 219],
  [646, 226], [692, 230], [738, 229], [784, 225], [830, 220], [920, 220], [980, 225], [1040, 224],
];
const FLAG_COLORS = ['#E5483A', '#FFC21A', '#F08A24', '#FFFFFF'];

function Cloud({ scale = 1, opacity = 1 }: { scale?: number; opacity?: number }) {
  return (
    <Svg width={112 * scale} height={60 * scale} viewBox="0 0 112 60" opacity={opacity}>
      <G fill="#FFFFFF">
        <Circle cx={22} cy={34} r={22} />
        <Circle cx={52} cy={24} r={30} />
        <Circle cx={88} cy={36} r={22} />
        <Rect x={2} y={34} width={108} height={24} rx={12} />
      </G>
    </Svg>
  );
}

function Bee() {
  return (
    <Svg width={26} height={20} viewBox="-6 -12 26 20">
      <Ellipse cx={0} cy={-6} rx={5} ry={4} fill="#FFFFFF" opacity={0.85} />
      <Ellipse cx={7} cy={-7} rx={5} ry={4} fill="#FFFFFF" opacity={0.85} />
      <Ellipse cx={4} cy={0} rx={8} ry={6} fill="#FFC21A" />
      <Path d="M1 -5.5 L1 5.5 M6 -5.5 L6 5.5" stroke="#3B2A20" strokeWidth={2.2} />
      <Circle cx={11} cy={-1} r={1.2} fill="#3B2A20" />
    </Svg>
  );
}

/** Still scenery behind the flowers: sky, farm, fence, apple tree, birdhouse and path. */
export function SunnyBackdrop({ tier1 }: { tier1: boolean }) {
  return (
    <Svg width={1200} height={400} viewBox="0 0 1200 400" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Defs>
        <Pattern id="sunny-fence" width={24} height={40} patternUnits="userSpaceOnUse">
          <Path d="M4 40 L4 8 L10 2 L16 8 L16 40Z" fill="#FFFFFF" stroke="#E6D3A8" strokeWidth={1.4} />
        </Pattern>
      </Defs>
      <Rect width={1200} height={400} fill="#FFEFC0" />
      <Circle cx={80} cy={66} r={92} fill="#FFE07A" opacity={0.7} />

      <Path d="M0 170 C160 136 320 168 480 148 C640 128 790 160 940 138 C1060 122 1130 146 1200 134 L1200 400 L0 400Z" fill="#E4F0A8" />
      <Path d="M380 160 C470 146 560 150 640 158 L640 174 L380 178Z" fill="#D6E68C" opacity={0.8} />
      <Path d="M390 168 L630 166 M400 174 L630 172" stroke="#C8DB7A" strokeWidth={2} />
      <G transform="translate(690 96)">
        <Path d="M0 30 L30 6 L60 30 L60 72 L0 72Z" fill="#D93B30" />
        <Path d="M-4 32 L30 2 L64 32" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinejoin="round" />
        <Rect x={20} y={44} width={20} height={28} fill="#FFFFFF" />
        <Path d="M20 44 L40 72 M40 44 L20 72" stroke="#D93B30" strokeWidth={2.4} />
        <Rect x={66} y={16} width={20} height={56} rx={10} fill="#E9E1D2" />
        <Path d="M66 26 C66 10 86 10 86 26Z" fill="#B8322A" />
      </G>
      <Path d="M0 212 C180 186 340 220 520 200 C700 180 860 212 1040 196 C1110 190 1160 198 1200 194 L1200 400 L0 400Z" fill="#BDE08F" />
      <Path d="M0 240 C200 228 420 250 640 236 C860 222 1020 244 1200 232 L1200 400 L0 400Z" fill="#D9EFAE" />

      <Rect x={232} y={216} width={870} height={40} fill="url(#sunny-fence)" />
      <Path d="M232 230 L1102 230 M232 246 L1102 246" stroke="#E6D3A8" strokeWidth={3} />
      {tier1 ? (
        <G>
          <Path d="M232 214 C340 236 450 236 560 214 C670 236 780 236 890 214 C960 230 1040 230 1102 214" stroke="#7A4A1E" strokeWidth={1.6} fill="none" />
          {FLAGS.map(([fx, fy], i) => (
            <Path key={fx} d="M0 0 L14 0 L7 16Z" fill={FLAG_COLORS[i % 4]} transform={`translate(${fx - 7} ${fy})`} />
          ))}
        </G>
      ) : null}

      <Path d="M112 280 C116 240 120 200 122 150 L138 150 C138 200 142 240 148 280Z" fill="#8A5A33" />
      <Path d="M130 170 C150 160 168 154 196 150" stroke="#8A5A33" strokeWidth={8} fill="none" strokeLinecap="round" />
      <Circle cx={86} cy={118} r={48} fill="#5AA84C" />
      <Circle cx={150} cy={100} r={54} fill="#6DBB5A" />
      <Circle cx={118} cy={62} r={44} fill="#7CC768" />
      <Circle cx={190} cy={138} r={34} fill="#5AA84C" />
      <Circle cx={60} cy={158} r={32} fill="#6DBB5A" />
      <Circle cx={124} cy={132} r={38} fill="#62B052" />
      <G fill="#E5483A">
        <Circle cx={90} cy={100} r={7} /><Circle cx={150} cy={78} r={7} /><Circle cx={176} cy={126} r={6.5} />
        <Circle cx={112} cy={142} r={6.5} /><Circle cx={64} cy={152} r={6} /><Circle cx={128} cy={56} r={6} /><Circle cx={200} cy={148} r={6} />
      </G>
      <G fill="#FFFFFF" opacity={0.6}>
        <Circle cx={88} cy={97} r={2} /><Circle cx={148} cy={75} r={2} /><Circle cx={174} cy={123} r={1.8} /><Circle cx={110} cy={139} r={1.8} />
      </G>

      <G transform="translate(1164 196)">
        <Rect x={-4} y={40} width={8} height={70} fill="#8A5A33" />
        <Path d="M-22 20 L0 0 L22 20 L22 46 L-22 46Z" fill="#F08A24" />
        <Path d="M-26 22 L0 -2 L26 22" stroke="#D93B30" strokeWidth={6} fill="none" strokeLinejoin="round" />
        <Circle cx={0} cy={30} r={6} fill="#4A2E22" />
        <Rect x={-6} y={38} width={12} height={3} fill="#8A5A33" />
      </G>

      {[[560, 390, 22, 7], [590, 356, 19, 6], [620, 326, 17, 5.5], [652, 300, 15, 5], [686, 280, 13, 4.5], [718, 264, 11, 4]].map(([cx, cy, rx, ry]) => (
        <Ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill="#F6E7C6" stroke="#E3CF9F" strokeWidth={2} />
      ))}

      <G transform="translate(424 336)">
        <Path d="M6 10 L38 10 L34 40 L10 40Z" fill="#D93B30" />
        <Path d="M38 16 L58 2 L60 6 L40 24Z" fill="#D93B30" />
        <Path d="M10 10 C10 -6 34 -6 34 10" stroke="#B8322A" strokeWidth={3} fill="none" />
        <Circle cx={59} cy={3} r={3} fill="#B8322A" />
      </G>
    </Svg>
  );
}

const TUFTS: [number, number][] = [[20, 380], [210, 376], [480, 380], [800, 378], [1010, 380], [1170, 378]];

/** Grass in front of the flowers. */
export function SunnyForeground() {
  return (
    <Svg width={1200} height={400} viewBox="0 0 1200 400" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      {TUFTS.map(([tx, ty]) => (
        <Path key={tx} transform={`translate(${tx} ${ty})`} d="M2 20 C6 12 8 8 9 2 C11 9 12 13 14 20 C15 12 17 7 21 1 C21 9 21 14 24 20Z" fill="#6DBB5A" />
      ))}
      <Path d="M0 392 C120 382 240 396 380 388 C520 380 660 396 800 388 C940 380 1080 396 1200 386 L1200 400 L0 400Z" fill="#8CC765" />
    </Svg>
  );
}

/**
 * The sunny garden's life, kept calm: drifting clouds, a walking ladybug, bees (from 10 hearts)
 * and a kite (from 15). The sun, the swing and the birdhouse move only when tapped.
 */
export function SunnyLife({ tier2, tier3, motion }: { tier2: boolean; tier3: boolean; motion: boolean }) {
  const [sunTaps, setSunTaps] = useState(0);
  const [birdTaps, setBirdTaps] = useState(0);

  const rays = useSharedValue(0);
  const raysStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rays.value}deg` }] }));

  const swing = useSharedValue(0);
  const swingStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.value}deg` }] }));

  const bird = useSharedValue(0);
  const birdStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -26 * bird.value }] }));

  const bug = useLoop(32000, { motion, linear: true });
  const bugStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -1260 * bug.value }] }));

  const hover = useLoop(1800, { motion, reverse: true });
  const beeA = useAnimatedStyle(() => ({ transform: [{ translateX: 24 * hover.value }, { translateY: -8 * hover.value }] }));
  const beeB = useAnimatedStyle(() => ({ transform: [{ translateX: -20 * hover.value }, { translateY: 6 * hover.value }] }));

  const kite = useLoop(3200, { motion, reverse: true });
  const kiteStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -6 + 14 * kite.value }, { rotate: `${-7 + 14 * kite.value}deg` }] }));

  function spinSun() {
    setSunTaps((n) => n + 1);
    rays.set(withTiming(rays.get() + 360, { duration: 1600, easing: Easing.out(Easing.cubic) }));
  }
  function pushSwing() {
    swing.set(withSequence(
      withTiming(24, { duration: 500, easing: Easing.out(Easing.sin) }),
      withTiming(-18, { duration: 900, easing: Easing.inOut(Easing.sin) }),
      withTiming(12, { duration: 800, easing: Easing.inOut(Easing.sin) }),
      withTiming(-6, { duration: 700, easing: Easing.inOut(Easing.sin) }),
      withSpring(0, { damping: 8 }),
    ));
  }
  function callBird() {
    setBirdTaps((n) => n + 1);
    bird.set(withSequence(withSpring(1, { damping: 7 }), withTiming(1, { duration: 1400 }), withTiming(0, { duration: 400 })));
  }

  return (
    <>
      <Drift x={270} y={22} distance={80} period={44000} motion={motion}>
        <Cloud />
      </Drift>
      <Drift x={780} y={8} distance={60} period={56000} motion={motion}>
        <Cloud scale={0.75} opacity={0.85} />
      </Drift>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -60, top: -74, width: 280, height: 280 }, raysStyle]}>
        <Svg width={280} height={280} viewBox="-60 -74 280 280">
          <G fill="#FFD54A">
            <Path d="M80 -70 L90 6 L70 6Z" /><Path d="M80 202 L90 126 L70 126Z" /><Path d="M-56 66 L20 56 L20 76Z" /><Path d="M216 66 L140 56 L140 76Z" />
            <Path d="M-16 -30 L42 22 L28 36Z" /><Path d="M176 162 L118 110 L132 96Z" /><Path d="M176 -30 L118 22 L132 36Z" /><Path d="M-16 162 L42 110 L28 96Z" />
          </G>
        </Svg>
      </Animated.View>
      <Pressable accessible={false} onPress={spinSun} style={{ position: 'absolute', left: 28, top: 14, width: 104, height: 104 }}>
        <Svg width={104} height={104} viewBox="28 14 104 104">
          <Circle cx={80} cy={66} r={52} fill="#FFC21A" />
          <Circle cx={80} cy={66} r={40} fill="#FFD54A" />
        </Svg>
      </Pressable>
      <SparkleBurst x={80} y={66} trigger={sunTaps} colors={SUNNY_SPARKS} radius={110} size={18} glint />

      {tier3 ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 536, top: 50, width: 48, height: 152, transformOrigin: '50% 0%' }, kiteStyle]}>
          <Svg width={48} height={152} viewBox="-24 0 48 152">
            <Path d="M0 0 L22 26 L0 60 L-22 26Z" fill="#E5483A" />
            <Path d="M0 0 L0 60 M-22 26 L22 26" stroke="#FFC21A" strokeWidth={3} />
            <Path d="M0 60 C-10 80 10 92 -4 112 C-14 126 4 138 -6 150" stroke="#7A4A1E" strokeWidth={1.6} fill="none" />
            <Path d="M-6 78 L4 74 L2 84Z M-2 104 L8 100 L6 110Z" fill="#FFC21A" />
          </Svg>
        </Animated.View>
      ) : null}

      <Animated.View style={[{ position: 'absolute', left: 146, top: 150, width: 60, height: 84, transformOrigin: '50% 0%' }, swingStyle]}>
        <Pressable accessible={false} onPress={pushSwing} hitSlop={10}>
          <Svg width={60} height={84} viewBox="146 150 60 84">
            <Path d="M162 150 L162 220 M190 150 L190 220" stroke="#B7773F" strokeWidth={2.4} />
            <Rect x={152} y={218} width={48} height={8} rx={3} fill="#C2302A" />
          </Svg>
        </Pressable>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 1150, top: 218, width: 28, height: 22 }, birdStyle]}>
        <Svg width={28} height={22} viewBox="0 0 28 22">
          <Ellipse cx={14} cy={14} rx={10} ry={8} fill="#5FA8E0" />
          <Circle cx={20} cy={8} r={6} fill="#5FA8E0" />
          <Circle cx={22} cy={7} r={1.4} fill="#2E2018" />
          <Path d="M26 8 L30 9 L26 10Z" fill="#F08A24" />
          <Path d="M8 12 C4 8 2 14 6 16Z" fill="#3F86C2" />
        </Svg>
      </Animated.View>
      <Pressable accessible={false} onPress={callBird} hitSlop={10} style={{ position: 'absolute', left: 1138, top: 190, width: 52, height: 56 }}>
        <Svg width={52} height={56} viewBox="1138 190 52 56">
          <Path d="M1142 216 L1164 196 L1186 216 L1186 242 L1142 242Z" fill="#F08A24" />
          <Path d="M1138 218 L1164 194 L1190 218" stroke="#D93B30" strokeWidth={6} fill="none" strokeLinejoin="round" />
          <Circle cx={1164} cy={226} r={6} fill="#4A2E22" />
        </Svg>
      </Pressable>
      <SparkleBurst x={1164} y={210} trigger={birdTaps} colors={SUNNY_SPARKS} radius={44} size={14} glint />

      {tier2 ? (
        <>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 410, top: 176 }, beeA]}>
            <Bee />
          </Animated.View>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 880, top: 238 }, beeB]}>
            <Bee />
          </Animated.View>
        </>
      ) : null}

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 1230, top: 378 }, bugStyle]}>
        <Svg width={30} height={20} viewBox="0 0 30 20">
          <Ellipse cx={17} cy={11} rx={11} ry={8} fill="#D93B30" />
          <Path d="M17 3 L17 19" stroke="#3B2A20" strokeWidth={1.4} />
          <Circle cx={5} cy={9} r={4} fill="#3B2A20" />
          <G fill="#3B2A20">
            <Circle cx={12} cy={8} r={1.8} /><Circle cx={22} cy={8} r={1.8} /><Circle cx={13} cy={14} r={1.6} /><Circle cx={21} cy={14} r={1.6} />
          </G>
        </Svg>
      </Animated.View>
    </>
  );
}
