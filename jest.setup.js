// The native worklets runtime does not exist under Jest, and Reanimated's own
// mock cannot initialise without it in this SDK. Component tests only need the
// animations to render statically, so a small stand-in covers what the app uses.
jest.mock('react-native-reanimated', () => {
  const RN = require('react-native');
  const identity = (v) => v;
  const entering = { duration: () => entering, delay: () => entering, springify: () => entering, damping: () => entering };
  const Animated = {
    View: RN.View,
    Text: RN.Text,
    Image: RN.Image,
    ScrollView: RN.ScrollView,
    createAnimatedComponent: identity,
  };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    Easing: new Proxy({}, { get: () => () => identity }),
    useSharedValue: (v) => ({
      value: v,
      get() {
        return this.value;
      },
      set(next) {
        this.value = next;
      },
    }),
    useAnimatedStyle: (fn) => fn(),
    useReducedMotion: () => true,
    withTiming: identity,
    withSpring: identity,
    withDelay: (_d, v) => v,
    withRepeat: identity,
    withSequence: (...vs) => vs[vs.length - 1],
    cancelAnimation: () => {},
    interpolate: (_x, _in, out) => out[0],
    FadeIn: entering,
    FadeInDown: entering,
    FadeOutDown: entering,
  };
});

// The app's root layout provides the safe-area insets (the system bars). Component tests render
// screens and sheets on their own, so use the library's official mock: zero insets by default, or
// the insets a test gives `<SafeAreaProvider initialMetrics={…}>` (three-button / gesture bars).
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
