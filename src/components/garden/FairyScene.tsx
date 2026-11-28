import { useState } from 'react';
import { Pressable } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { Drift, SparkleBurst, Twinkle, useLoop } from './motion';

const FAIRY_SPARKS = ['#FFD36E', '#F7A8CB', '#C9A7EB', '#FFFFFF'];

const BULBS: [number, number][] = [
  [230, 172], [300, 186], [370, 192], [440, 190], [520, 180], [600, 180],
  [680, 190], [760, 202], [840, 200], [920, 188], [1000, 180], [1080, 178],
];
const BULB_COLORS = ['#FFE08A', '#F7A8CB', '#C9EED9', '#DCC7F5'];

function Mushroom({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      <Path d="M15 22 L14 38 L26 38 L25 22Z" fill="#FFF6FB" />
      <Path d="M2 24 C2 8 38 8 38 24 Z" fill="#F48FB9" />
      <G fill="#FFFFFF">
        <Circle cx={12} cy={16} r={2.6} />
        <Circle cx={22} cy={12} r={2.2} />
        <Circle cx={30} cy={18} r={2.4} />
        <Circle cx={19} cy={20} r={1.6} />
      </G>
    </Svg>
  );
}

function Cloud({ scale = 1, opacity = 0.9 }: { scale?: number; opacity?: number }) {
  return (
    <Svg width={110 * scale} height={60 * scale} viewBox="0 0 110 60" opacity={opacity}>
      <G fill="#FFFFFF">
        <Circle cx={22} cy={34} r={22} />
        <Circle cx={52} cy={26} r={28} />
        <Circle cx={86} cy={36} r={20} />
        <Rect x={2} y={34} width={104} height={22} rx={11} />
      </G>
    </Svg>
  );
}

/** Still scenery behind the flowers: sky, castle, hills, blossom trees, pond and path. */
export function FairyBackdrop({ tier2, tier3 }: { tier2: boolean; tier3: boolean }) {
  return (
    <Svg width={1200} height={400} viewBox="0 0 1200 400" style={{ position: 'absolute', left: 0, top: 0 }}>
      <Rect width={1200} height={400} fill="#F2E3FF" />
      <Circle cx={470} cy={62} r={70} fill="#FFF4DA" opacity={0.55} />
      <Circle cx={470} cy={62} r={40} fill="#FFF6E2" />
      {tier3 ? (
        <G fill="none" strokeWidth={12} opacity={0.55}>
          <Path d="M240 250 A360 230 0 0 1 960 250" stroke="#F9C4DE" />
          <Path d="M252 250 A348 218 0 0 1 948 250" stroke="#FFE7B8" />
          <Path d="M264 250 A336 206 0 0 1 936 250" stroke="#C9EED9" />
          <Path d="M276 250 A324 194 0 0 1 924 250" stroke="#CFE3FA" />
          <Path d="M288 250 A312 182 0 0 1 912 250" stroke="#DCC7F5" />
        </G>
      ) : null}
      <Path d="M0 175 C150 140 300 170 450 150 C600 128 760 165 900 140 C1020 120 1110 150 1200 135 L1200 400 L0 400Z" fill="#E6D2F8" />
      <G transform="translate(700 92)">
        <Rect x={10} y={30} width={16} height={36} fill="#DCC3F2" />
        <Rect x={58} y={30} width={16} height={36} fill="#DCC3F2" />
        <Rect x={22} y={44} width={40} height={22} fill="#E4CEF6" />
        <Rect x={34} y={18} width={16} height={48} fill="#D5B8EF" />
        <Path d="M8 30 L18 10 L28 30Z M56 30 L66 10 L76 30Z M32 18 L42 -6 L52 18Z" fill="#C9A7EB" />
        <Path d="M42 -6 L42 -16 L50 -12 L42 -9" fill="#F48FB9" />
        <Path d="M38 66 C38 56 46 56 46 66Z" fill="#B996E8" />
      </G>
      <Path d="M0 215 C180 188 330 222 520 200 C700 180 860 214 1040 196 C1110 190 1160 198 1200 194 L1200 400 L0 400Z" fill="#F4CDE6" />
      <Path d="M0 240 C200 228 420 250 640 236 C860 222 1020 244 1200 232 L1200 400 L0 400Z" fill="#FBE3F1" />

      <G fill="#9FD6B9">
        <Circle cx={260} cy={236} r={18} /><Circle cx={285} cy={230} r={22} /><Circle cx={312} cy={238} r={16} />
        <Circle cx={600} cy={232} r={16} /><Circle cx={622} cy={226} r={20} /><Circle cx={646} cy={234} r={15} />
        <Circle cx={890} cy={234} r={18} /><Circle cx={915} cy={228} r={21} /><Circle cx={940} cy={236} r={15} />
      </G>
      <G fill="#7FC4A1">
        <Circle cx={272} cy={244} r={12} /><Circle cx={300} cy={246} r={12} /><Circle cx={612} cy={242} r={11} />
        <Circle cx={634} cy={244} r={11} /><Circle cx={902} cy={244} r={12} /><Circle cx={928} cy={246} r={11} />
      </G>

      <Path d="M112 270 C114 230 118 190 122 150 L134 150 C132 190 134 230 140 270Z" fill="#9A7393" />
      <Path d="M124 170 C110 160 100 150 92 136 M130 160 C146 150 156 140 166 128" stroke="#9A7393" strokeWidth={7} fill="none" strokeLinecap="round" />
      <Circle cx={90} cy={120} r={46} fill="#F7A8CB" />
      <Circle cx={150} cy={104} r={52} fill="#F48FB9" />
      <Circle cx={118} cy={66} r={42} fill="#DDBDF5" />
      <Circle cx={180} cy={146} r={34} fill="#F9C4DE" />
      <Circle cx={62} cy={158} r={32} fill="#E9B8F0" />
      <Circle cx={122} cy={132} r={36} fill="#F9B6D6" />
      <G fill="#FFFFFF" opacity={0.85}>
        <Circle cx={80} cy={104} r={3} /><Circle cx={140} cy={80} r={3} /><Circle cx={170} cy={120} r={2.6} />
        <Circle cx={110} cy={140} r={2.6} /><Circle cx={60} cy={150} r={2.4} /><Circle cx={120} cy={54} r={2.4} />
      </G>
      <Path d="M116 270 L116 244 C116 230 136 230 136 244 L136 270Z" fill="#C9A7EB" />
      <Circle cx={132} cy={256} r={2} fill="#FFD36E" />
      <Circle cx={126} cy={242} r={3.5} fill="#FFF2B8" />

      <Path d="M1146 290 C1148 260 1150 230 1152 200 L1162 200 C1162 230 1164 260 1168 290Z" fill="#9A7393" />
      <Circle cx={1130} cy={186} r={30} fill="#DDBDF5" />
      <Circle cx={1172} cy={176} r={34} fill="#F7A8CB" />
      <Circle cx={1150} cy={150} r={30} fill="#F48FB9" />
      <Circle cx={1186} cy={212} r={22} fill="#E9B8F0" />

      <Path d="M178 150 C360 214 560 160 700 190 C840 220 1000 168 1118 176" stroke="#C9A7EB" strokeWidth={1.6} fill="none" />
      <G fill="#E3D3EE">
        {BULBS.map(([bx, by]) => <Circle key={bx} cx={bx} cy={by} r={3.5} />)}
      </G>

      {[[610, 390, 20, 7], [640, 356, 18, 6], [676, 326, 16, 5.5], [716, 300, 14, 5], [756, 280, 12, 4.5], [792, 264, 10, 4]].map(([cx, cy, rx, ry]) => (
        <Ellipse key={cx} cx={cx} cy={cy} rx={rx} ry={ry} fill="#FFF6FB" stroke="#EBC8DF" strokeWidth={2} />
      ))}

      <Ellipse cx={330} cy={336} rx={82} ry={26} fill="#CFE6F8" stroke="#B9DAF2" strokeWidth={3} />
      <Path d="M276 332 C276 324 292 322 300 330 L290 334Z" fill="#8FD1B0" />
      <Path d="M362 344 C362 336 380 334 388 342 L376 346Z" fill="#7FC4A1" />
      {tier2 ? (
        <G transform="translate(318 316)">
          <Path d="M12 18 C4 16 0 8 2 4 C8 6 11 12 12 18Z M12 18 C20 16 24 8 22 4 C16 6 13 12 12 18Z" fill="#F7A8CB" />
          <Path d="M12 18 C8 12 8 4 12 0 C16 4 16 12 12 18Z" fill="#F48FB9" />
        </G>
      ) : null}

      <G transform="translate(168 262) scale(0.7)">
        <Path d="M15 22 L14 38 L26 38 L25 22Z" fill="#FFF6FB" />
        <Path d="M2 24 C2 8 38 8 38 24 Z" fill="#F48FB9" />
        <Circle cx={12} cy={16} r={2.6} fill="#FFFFFF" />
        <Circle cx={26} cy={14} r={2.2} fill="#FFFFFF" />
      </G>
      <G transform="translate(1060 350) scale(0.85)">
        <Path d="M15 22 L14 38 L26 38 L25 22Z" fill="#FFF6FB" />
        <Path d="M2 24 C2 8 38 8 38 24 Z" fill="#F48FB9" />
        <Circle cx={12} cy={16} r={2.6} fill="#FFFFFF" />
        <Circle cx={26} cy={14} r={2.2} fill="#FFFFFF" />
      </G>
    </Svg>
  );
}

const TUFTS: [number, number][] = [[20, 380], [210, 376], [520, 380], [830, 378], [1010, 380], [1170, 378]];

/** Grass in front of the flowers. */
export function FairyForeground() {
  return (
    <Svg width={1200} height={400} viewBox="0 0 1200 400" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      {TUFTS.map(([tx, ty]) => (
        <Path key={tx} transform={`translate(${tx} ${ty})`} d="M2 20 C6 12 8 8 9 2 C11 9 12 13 14 20 C15 12 17 7 21 1 C21 9 21 14 24 20Z" fill="#8FD1B0" />
      ))}
      <Path d="M0 392 C120 382 240 396 380 388 C520 380 660 396 800 388 C940 380 1080 396 1200 386 L1200 400 L0 400Z" fill="#B5E2C8" />
    </Svg>
  );
}

/**
 * The fairy garden's life: drifting clouds, a few soft sparkles, fairy lights (from 5 hearts),
 * a pond ripple, and three things to tap: the fairy door, the toadstool and the pond.
 */
export function FairyLife({ tier1, motion }: { tier1: boolean; motion: boolean }) {
  const [door, setDoor] = useState(0);
  const [mushroom, setMushroom] = useState(0);
  const [pond, setPond] = useState(0);

  const bulbs = useLoop(1400, { motion, reverse: true, rest: 1 });
  const bulbStyle = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * bulbs.value }));

  const ripple = useLoop(3600, { motion });
  const rippleStyle = useAnimatedStyle(() => ({ opacity: 0.8 * (1 - ripple.value), transform: [{ scale: 0.4 + ripple.value }] }));

  const doorGlow = useSharedValue(0);
  const doorStyle = useAnimatedStyle(() => ({ opacity: doorGlow.value }));

  const squash = useSharedValue(1);
  const mushroomStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: squash.value }, { scaleX: 2 - squash.value }] }));

  const splash = useSharedValue(0);
  const splashStyle = useAnimatedStyle(() => ({ opacity: splash.value === 0 ? 0 : 1 - splash.value, transform: [{ scale: 0.5 + 1.4 * splash.value }] }));

  function knockDoor() {
    setDoor((n) => n + 1);
    doorGlow.set(withSequence(withTiming(1, { duration: 300 }), withTiming(1, { duration: 1600 }), withTiming(0, { duration: 600 })));
  }
  function bounceMushroom() {
    setMushroom((n) => n + 1);
    squash.set(withSequence(withTiming(0.7, { duration: 120 }), withSpring(1, { damping: 4, stiffness: 220 })));
  }
  function touchPond() {
    setPond((n) => n + 1);
    splash.set(0);
    splash.set(withTiming(1, { duration: 1400, easing: Easing.out(Easing.quad) }));
  }

  return (
    <>
      <Drift x={140} y={30} distance={70} period={40000} motion={motion}>
        <Cloud />
      </Drift>
      <Drift x={640} y={14} distance={60} period={52000} motion={motion}>
        <Cloud scale={0.75} opacity={0.75} />
      </Drift>

      <Twinkle x={555} y={135} size={16} color="#FFD36E" motion={motion} />
      <Twinkle x={875} y={205} size={14} color="#C9A7EB" motion={motion} delay={1100} />
      <Twinkle x={225} y={295} size={15} color="#FFD36E" motion={motion} delay={2100} />

      {tier1 ? (
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, bulbStyle]}>
          <Svg width={1200} height={400} viewBox="0 0 1200 400">
            {BULBS.map(([bx, by], i) => (
              <G key={bx}>
                <Circle cx={bx} cy={by} r={9} fill={BULB_COLORS[i % 4]} opacity={0.35} />
                <Circle cx={bx} cy={by} r={5} fill={BULB_COLORS[i % 4]} />
              </G>
            ))}
          </Svg>
        </Animated.View>
      ) : null}

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 328, top: 332, width: 44, height: 12 }, rippleStyle]}>
        <Svg width={44} height={12} viewBox="0 0 44 12">
          <Ellipse cx={22} cy={6} rx={21} ry={5} fill="none" stroke="#FFFFFF" strokeWidth={2} />
        </Svg>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 104, top: 222, width: 44, height: 52 }, doorStyle]}>
        <Svg width={44} height={52} viewBox="0 0 44 52">
          <Ellipse cx={22} cy={30} rx={22} ry={24} fill="#FFF2B8" opacity={0.6} />
          <Path d="M12 48 L12 22 C12 8 32 8 32 22 L32 48Z" fill="#FFE08A" />
          <Path d="M12 48 L12 22 C12 14 18 10 22 10 L18 48Z" fill="#C9A7EB" />
        </Svg>
      </Animated.View>
      <Pressable accessible={false} onPress={knockDoor} hitSlop={10} style={{ position: 'absolute', left: 110, top: 228, width: 32, height: 44 }} />
      <SparkleBurst x={126} y={248} trigger={door} colors={FAIRY_SPARKS} radius={56} />

      <Animated.View style={[{ position: 'absolute', left: 40, top: 276, width: 40, height: 40, transformOrigin: '50% 100%' }, mushroomStyle]}>
        <Pressable accessible={false} onPress={bounceMushroom} hitSlop={12}>
          <Mushroom size={40} />
        </Pressable>
      </Animated.View>
      <SparkleBurst x={60} y={286} trigger={mushroom} colors={FAIRY_SPARKS} radius={46} size={14} />

      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 270, top: 318, width: 120, height: 36 }, splashStyle]}>
        <Svg width={120} height={36} viewBox="0 0 120 36">
          <Ellipse cx={60} cy={18} rx={56} ry={15} fill="none" stroke="#FFFFFF" strokeWidth={3} />
          <Ellipse cx={60} cy={18} rx={34} ry={9} fill="none" stroke="#FFFFFF" strokeWidth={2} />
        </Svg>
      </Animated.View>
      <Pressable accessible={false} onPress={touchPond} style={{ position: 'absolute', left: 250, top: 312, width: 160, height: 50 }} />
      <SparkleBurst x={330} y={330} trigger={pond} colors={['#FFFFFF', '#CFE3FA', '#F7A8CB']} radius={70} />
    </>
  );
}
