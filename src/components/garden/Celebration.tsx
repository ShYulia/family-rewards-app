import { useEffect } from 'react';
import { Modal, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Button, Txt } from '@/components/Ui';
import { t } from '@/i18n';
import type { GardenKind } from '@/lib/garden';
import { fonts } from '@/theme';
import { HEART_PATH } from './art';
import { BurstButterfly } from './Butterflies';
import { Twinkle, useLoop } from './motion';

/** The celebration artwork is composed on a 580 × 520 stage centred on (290, 250). */
const STAGE_W = 580;
const STAGE_H = 520;
const CX = 290;
const CY = 250;
const ORIGIN = `${CX}px ${CY}px`;

/** One-shot 0 → 1 entrance after `delay` ms (instant when motion is off). */
function useEntrance(delay: number, motion: boolean) {
  const v = useSharedValue(motion ? 0 : 1);
  useEffect(() => {
    if (!motion) {
      v.set(1);
      return;
    }
    v.set(0);
    v.set(withDelay(delay, withSpring(1, { damping: 9, stiffness: 90, mass: 0.9 })));
  }, [delay, motion, v]);
  return v;
}

function Spinner({ period, reverse = false, motion, children, size = STAGE_W, height = STAGE_H }: { period: number; reverse?: boolean; motion: boolean; children: React.ReactNode; size?: number; height?: number }) {
  const turn = useLoop(period, { motion, linear: true });
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${(reverse ? -360 : 360) * turn.value}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: size, height, transformOrigin: ORIGIN }, style]}>
      {children}
    </Animated.View>
  );
}

function Pulse({ period, from, to, motion, children }: { period: number; from: number; to: number; motion: boolean; children: React.ReactNode }) {
  const p = useLoop(period, { motion, reverse: true, rest: 0.5 });
  const style = useAnimatedStyle(() => ({ transform: [{ scale: from + (to - from) * p.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: STAGE_W, height: STAGE_H, transformOrigin: ORIGIN }, style]}>
      {children}
    </Animated.View>
  );
}

function Stage({ children }: { children: React.ReactNode }) {
  return (
    <Svg width={STAGE_W} height={STAGE_H} viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}>
      {children}
    </Svg>
  );
}

/** A petal of the giant fairy flower that swirls open. */
function Petal({ angle, delay, inner, motion }: { angle: number; delay: number; inner: boolean; motion: boolean }) {
  const open = useEntrance(delay, motion);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, open.value * 1.5),
    transform: [{ rotate: `${-50 * (1 - open.value)}deg` }, { scale: open.value }],
  }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: STAGE_W, height: STAGE_H, transformOrigin: ORIGIN }, style]}>
      <Stage>
        <Defs>
          <RadialGradient id={`petal-${inner ? 'i' : 'o'}`} cx="50%" cy="95%" r="95%">
            <Stop offset="0" stopColor={inner ? '#FFFFFF' : '#FFF4FB'} />
            <Stop offset={inner ? '0.55' : '0.5'} stopColor={inner ? '#F9C4DE' : '#F48FB9'} />
            <Stop offset="1" stopColor={inner ? '#C9A7EB' : '#9D6FE0'} />
          </RadialGradient>
        </Defs>
        <G transform={`rotate(${angle} ${CX} ${CY})`}>
          <Ellipse cx={CX} cy={inner ? 192 : 158} rx={inner ? 30 : 46} ry={inner ? 58 : 92} fill={`url(#petal-${inner ? 'i' : 'o'})`} />
        </G>
      </Stage>
    </Animated.View>
  );
}

function PopIn({ delay, motion, children, origin = ORIGIN, width = STAGE_W, height = STAGE_H }: { delay: number; motion: boolean; children: React.ReactNode; origin?: string; width?: number; height?: number }) {
  const v = useEntrance(delay, motion);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ scale: v.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height, transformOrigin: origin }, style]}>
      {children}
    </Animated.View>
  );
}

function ringDots(n: number, r: number) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r };
  });
}

function burstPaths(n: number, startAngle: number, reach: number, swing: number, lift: number) {
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2 + startAngle;
    const r = reach + (k % 3) * 40;
    const s = (k % 2 ? 1 : -1) * swing;
    return {
      dx: Math.cos(a) * r,
      dy: Math.sin(a) * r - lift,
      mx: Math.cos(a) * 160 - Math.sin(a) * s,
      my: Math.sin(a) * 160 + Math.cos(a) * s,
      rotate: k % 2 ? 18 : -18,
      delay: 1900 + k * 50,
      size: 44 + (k % 4) * 7,
    };
  });
}

const FAIRY_WINGS = [
  { upper: '#F48FB9', lower: '#C9A7EB' },
  { upper: '#C9A7EB', lower: '#F7A8CB' },
  { upper: '#F7A8CB', lower: '#E9D3F7' },
  { upper: '#B27BE0', lower: '#F48FB9' },
];
const SUNNY_WINGS = [
  { upper: '#F08A24', lower: '#E5483A' },
  { upper: '#FFC21A', lower: '#F08A24' },
  { upper: '#E5483A', lower: '#FFC21A' },
  { upper: '#FFAA00', lower: '#D93B30' },
];

function FairyStage({ motion }: { motion: boolean }) {
  return (
    <>
      <Pulse period={2400} from={0.9} to={1.08} motion={motion}>
        <Stage>
          <Defs>
            <RadialGradient id="fairy-glow" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFB8DD" stopOpacity="0.95" />
              <Stop offset="0.45" stopColor="#B27BE0" stopOpacity="0.45" />
              <Stop offset="1" stopColor="#34205C" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={CX} cy={CY} r={250} fill="url(#fairy-glow)" />
        </Stage>
      </Pulse>
      <Spinner period={48000} reverse motion={motion}>
        <Stage>
          <G fill="#F7A8CB">{ringDots(20, 252).map((d, i) => <Circle key={i} cx={d.x} cy={d.y} r={4} />)}</G>
        </Stage>
      </Spinner>
      <Spinner period={36000} motion={motion}>
        <Stage>
          <G fill="#FFE08A">{ringDots(16, 214).map((d, i) => <Circle key={i} cx={d.x} cy={d.y} r={6} />)}</G>
        </Stage>
      </Spinner>
      {Array.from({ length: 8 }, (_, k) => <Petal key={`o${k}`} angle={k * 45} delay={300 + k * 100} inner={false} motion={motion} />)}
      {Array.from({ length: 8 }, (_, k) => <Petal key={`i${k}`} angle={k * 45 + 22.5} delay={800 + k * 80} inner motion={motion} />)}
      <PopIn delay={1500} motion={motion}>
        <Stage>
          <Defs>
            <RadialGradient id="fairy-gold" cx="40%" cy="35%" r="70%">
              <Stop offset="0" stopColor="#FFF8D9" />
              <Stop offset="0.6" stopColor="#FFD36E" />
              <Stop offset="1" stopColor="#F0A93A" />
            </RadialGradient>
          </Defs>
          <Circle cx={CX} cy={CY} r={66} fill="url(#fairy-gold)" />
          <Circle cx={CX} cy={CY} r={56} fill="none" stroke="#FFFFFF" strokeWidth={3} strokeDasharray="3 9" strokeLinecap="round" opacity={0.9} />
        </Stage>
        <View style={[styles.number, { left: CX - 70, top: CY - 50 }]}>
          <Txt size={76} weight="bold" color="#5B2E91" style={styles.numberText}>20</Txt>
        </View>
      </PopIn>
      <View pointerEvents="none" style={{ position: 'absolute', left: CX, top: CY }}>
        {burstPaths(12, 0.2, 330, 60, 60).map((b, k) => (
          <BurstButterfly key={k} kind="fairy" colors={FAIRY_WINGS[k % 4]} {...b} motion={motion} />
        ))}
      </View>
    </>
  );
}

function SunnyStage({ motion }: { motion: boolean }) {
  const swirlA = Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * Math.PI * 2;
    const r = 150 + (k % 3) * 22;
    return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, rot: k * 36 + 30, fill: ['#E5483A', '#FFC21A', '#F08A24', '#FFE07A', '#D93B30'][k % 5] };
  });
  const swirlB = Array.from({ length: 10 }, (_, k) => {
    const a = (k / 10) * Math.PI * 2 + 0.3;
    const r = 205 + (k % 2) * 30;
    return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, rot: k * 36 - 20, fill: ['#FFC21A', '#F08A24', '#FFE07A', '#D93B30', '#E5483A'][k % 5] };
  });
  return (
    <>
      <PopIn delay={200} motion={motion}>
        <Spinner period={26000} motion={motion}>
          <Stage>
            <G fill="#FFE07A" opacity={0.6}>
              {Array.from({ length: 16 }, (_, k) => <Path key={k} d={`M${CX} ${CY} L${CX - 10} -160 L${CX + 10} -160Z`} transform={`rotate(${k * 22.5} ${CX} ${CY})`} />)}
            </G>
          </Stage>
        </Spinner>
        <Spinner period={18000} reverse motion={motion}>
          <Stage>
            <G fill="#FFF3B8" opacity={0.55}>
              {Array.from({ length: 16 }, (_, k) => <Path key={k} d={`M${CX} ${CY} L${CX - 8} 40 L${CX + 8} 40Z`} transform={`rotate(${k * 22.5 + 11.25} ${CX} ${CY})`} />)}
            </G>
          </Stage>
        </Spinner>
      </PopIn>
      <Pulse period={2000} from={0.9} to={1.12} motion={motion}>
        <Stage>
          <Defs>
            <RadialGradient id="sunny-corona" cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFF6C9" stopOpacity="1" />
              <Stop offset="0.55" stopColor="#FFD54A" stopOpacity="0.55" />
              <Stop offset="1" stopColor="#FFB347" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx={CX} cy={CY} r={180} fill="url(#sunny-corona)" />
        </Stage>
      </Pulse>
      <PopIn delay={900} motion={motion}>
        <Spinner period={9000} motion={motion}>
          <Stage>
            {swirlA.map((p, k) => <Ellipse key={k} cx={p.x} cy={p.y} rx={7} ry={15} fill={p.fill} transform={`rotate(${p.rot} ${p.x} ${p.y})`} />)}
          </Stage>
        </Spinner>
        <Spinner period={13000} reverse motion={motion}>
          <Stage>
            {swirlB.map((p, k) => <Ellipse key={k} cx={p.x} cy={p.y} rx={6} ry={12} fill={p.fill} transform={`rotate(${p.rot} ${p.x} ${p.y})`} />)}
          </Stage>
        </Spinner>
      </PopIn>
      <PopIn delay={600} motion={motion}>
        <Spinner period={12000} motion={motion}>
          <Stage>
            <Circle cx={CX} cy={CY} r={108} fill="none" stroke="#FFD54A" strokeWidth={14} strokeDasharray="18 12" opacity={0.9} />
          </Stage>
        </Spinner>
        <Stage>
          <Defs>
            <RadialGradient id="sunny-gold" cx="38%" cy="32%" r="72%">
              <Stop offset="0" stopColor="#FFFBE6" />
              <Stop offset="0.45" stopColor="#FFE07A" />
              <Stop offset="1" stopColor="#F2A21A" />
            </RadialGradient>
          </Defs>
          <Circle cx={CX} cy={CY} r={94} fill="url(#sunny-gold)" />
          <Circle cx={CX} cy={CY} r={80} fill="none" stroke="#FFFFFF" strokeWidth={2.5} strokeDasharray="2 8" strokeLinecap="round" opacity={0.8} />
        </Stage>
        <View style={[styles.number, { left: CX - 80, top: CY - 62 }]}>
          <Txt size={98} weight="bold" color="#B8322A" style={[styles.numberText, { width: 160, lineHeight: 120 }]}>20</Txt>
        </View>
      </PopIn>
      <Spinner period={30000} motion={motion}>
        {ringDots(20, 128).map((d, k) => (
          <PopIn key={k} delay={1600 + k * 60} motion={motion} origin={`${d.x}px ${d.y}px`}>
            <Stage>
              <Path d={HEART_PATH} transform={`translate(${d.x - 9} ${d.y - 9}) scale(0.75)`} fill={k % 2 ? '#FFC21A' : '#E5483A'} stroke="#FFFFFF" strokeWidth={1.6} />
            </Stage>
          </PopIn>
        ))}
      </Spinner>
      <View pointerEvents="none" style={{ position: 'absolute', left: CX, top: CY }}>
        {burstPaths(12, 0.45, 320, 90, 80).map((b, k) => (
          <BurstButterfly key={k} kind="sunny" colors={SUNNY_WINGS[k % 4]} {...b} motion={motion} />
        ))}
      </View>
    </>
  );
}

/** A falling petal of confetti (sunny celebration). */
function Confetti({ x, delay, size, color, duration, height, motion }: { x: number; delay: number; size: number; color: string; duration: number; height: number; motion: boolean }) {
  const fall = useLoop(duration, { motion, delay, linear: true });
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -60 + (height + 120) * fall.value }, { translateX: 50 * fall.value }, { rotate: `${600 * fall.value}deg` }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: x, top: 0 }, style]}>
      <Svg width={size} height={size} viewBox="0 0 20 20">
        <Ellipse cx={10} cy={10} rx={5} ry={9} fill={color} />
      </Svg>
    </Animated.View>
  );
}

/** Small flowers growing along the bottom edge: kept subtle so they don't compete with the stage. */
function BottomFlowers({ kind, width, motion }: { kind: GardenKind; width: number; motion: boolean }) {
  const count = Math.max(6, Math.floor(width / 70));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: 0.45 }]}>
      {Array.from({ length: count }, (_, k) => (
        <View key={k} style={{ position: 'absolute', bottom: 6, left: 12 + (k * (width - 54)) / (count - 1) }}>
          <PopIn delay={2400 + Math.abs(count / 2 - k) * 120} motion={motion} width={30} height={46} origin="50% 100%">
            <Svg width={30} height={46} viewBox="0 0 60 92">
              <Path d="M30 92 L30 40" stroke={kind === 'fairy' ? '#8FD1B0' : '#4F9A45'} strokeWidth={3.6} />
              {kind === 'fairy' ? (
                <G fill={['#F48FB9', '#C9A7EB', '#F7A8CB', '#B27BE0'][k % 4]}>
                  <Circle cx={30} cy={17} r={9} /><Circle cx={39.5} cy={23} r={9} /><Circle cx={39.5} cy={34} r={9} />
                  <Circle cx={30} cy={39} r={9} /><Circle cx={20.5} cy={34} r={9} /><Circle cx={20.5} cy={23} r={9} />
                </G>
              ) : (
                <G fill={k % 2 ? '#FFC21A' : '#FFAA00'}>
                  {Array.from({ length: 10 }, (_, a) => <Ellipse key={a} cx={30} cy={12} rx={5} ry={10} transform={`rotate(${a * 36} 30 27)`} />)}
                </G>
              )}
              <Circle cx={30} cy={kind === 'fairy' ? 28 : 27} r={kind === 'fairy' ? 7.5 : 9} fill={kind === 'fairy' ? '#FFD36E' : '#7A4A1E'} />
            </Svg>
          </PopIn>
        </View>
      ))}
    </View>
  );
}

/**
 * Full-screen celebration when a child completes her 20 hearts: a giant magical flower for
 * Naomi's fairy garden, a radiant sun with 20 orbiting hearts for Arbel's sunny garden.
 */
export function Celebration({ visible, kind, name, total, onClose }: { visible: boolean; kind: GardenKind; name: string; total: number; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const motion = !useReducedMotion();
  const fairy = kind === 'fairy';
  // Fit the stage above the message, leaving room for the title, text and button.
  const stageScale = Math.min(width / STAGE_W, (height - 260) / STAGE_H, 1.25);
  const stars = Array.from({ length: 20 }, (_, k) => ({
    x: ((k * 97 + 23) % 100) / 100 * (width - 30),
    y: ((k * 61 + 17) % 100) / 100 * (height * 0.8),
    size: 10 + ((k * 7) % 16),
    delay: k * 270,
  }));

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Defs>
            {fairy ? (
              <RadialGradient id="celebration-sky" cx="50%" cy="38%" r="75%">
                <Stop offset="0" stopColor="#4A2C7A" />
                <Stop offset="1" stopColor="#2A1846" />
              </RadialGradient>
            ) : (
              <RadialGradient id="celebration-sky" cx="50%" cy="38%" r="75%">
                <Stop offset="0" stopColor="#FFE9A0" />
                <Stop offset="0.3" stopColor="#FFB347" />
                <Stop offset="0.62" stopColor="#E8642A" />
                <Stop offset="1" stopColor="#B8321F" />
              </RadialGradient>
            )}
          </Defs>
          <Rect width={width} height={height} fill="url(#celebration-sky)" />
          <Path d={`M0 ${height - 110} C${width * 0.25} ${height - 150} ${width * 0.55} ${height - 90} ${width} ${height - 140} L${width} ${height} L0 ${height}Z`} fill={fairy ? '#4B2B80' : '#A82E1C'} />
          <Path d={`M0 ${height - 60} C${width * 0.33} ${height - 80} ${width * 0.66} ${height - 40} ${width} ${height - 70} L${width} ${height} L0 ${height}Z`} fill={fairy ? '#5E3596' : '#8E2414'} />
        </Svg>

        {stars.map((s, k) => (
          <Twinkle key={k} x={s.x} y={s.y} size={s.size} delay={s.delay} motion={motion} period={2000} glint={!fairy} color={fairy ? ['#FFD36E', '#FFF2B8', '#FFD36E', '#F7A8CB'][k % 4] : ['#FFF6C9', '#FFFFFF', '#FFD54A'][k % 3]} />
        ))}
        {!fairy
          ? Array.from({ length: 12 }, (_, k) => (
              <Confetti key={k} x={((k * 43) % 100) / 100 * width} delay={k * 400} size={12 + ((k * 7) % 12)} duration={4500 + (k % 3) * 900} height={height} color={['#FFC21A', '#FFE07A', '#F08A24', '#FFFFFF'][k % 4]} motion={motion} />
            ))
          : null}

        <BottomFlowers kind={kind} width={width} motion={motion} />

        <View style={styles.content}>
          <View style={{ width: STAGE_W * stageScale, height: STAGE_H * stageScale }}>
            <View style={[styles.stage, { transform: [{ scale: stageScale }], left: (STAGE_W * stageScale - STAGE_W) / 2, top: (STAGE_H * stageScale - STAGE_H) / 2 }]}>
              {fairy ? <FairyStage motion={motion} /> : <SunnyStage motion={motion} />}
            </View>
          </View>
          <View style={styles.message}>
            <Txt weight="bold" size={34} color="#FFFFFF" style={styles.center}>
              {t(fairy ? 'celebrateFairyTitle' : 'celebrateSunnyTitle', { name })}
            </Txt>
            <Txt size={20} color={fairy ? '#F3E3FF' : '#FFEBD0'} style={styles.center}>{t('celebrateBody', { total })}</Txt>
            <Button
              label={t(fairy ? 'celebrateFairyButton' : 'celebrateSunnyButton')}
              onPress={onClose}
              color={fairy ? '#FFD36E' : '#FFD54A'}
              textColor={fairy ? '#3B2563' : '#7A2A14'}
              style={styles.button}
              textStyle={{ fontSize: 22, fontFamily: fonts.bold }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, direction: 'ltr' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 24 },
  stage: { position: 'absolute', width: STAGE_W, height: STAGE_H },
  number: { position: 'absolute', width: 140, alignItems: 'center' },
  numberText: { textAlign: 'center', width: 140, lineHeight: 96, includeFontPadding: false },
  message: { alignItems: 'center', gap: 10, paddingHorizontal: 32, maxWidth: 640, direction: 'rtl' },
  center: { textAlign: 'center' },
  button: { marginTop: 8, minWidth: 220, minHeight: 60 },
});
