import { useEffect, useState } from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** The breathing room every bottom sheet keeps under its last control (design spacing, not a system-bar offset). */
export const SHEET_BOTTOM_SPACE = 32;

/**
 * A bottom sheet's bottom padding. The app is edge-to-edge (Expo SDK 58), and so are its modals,
 * so a sheet reaches under the Android navigation bar (three buttons or the gesture pill) unless
 * it adds that bar's height. While the keyboard is open the keyboard already covers the bar and the
 * sheet's KeyboardAvoidingView lifts it above the keyboard, so adding the bar again would leave a gap.
 */
export function sheetBottomPadding(bottomInset: number, keyboardVisible: boolean, space = SHEET_BOTTOM_SPACE): number {
  return space + (keyboardVisible ? 0 : bottomInset);
}

/** True while the on-screen keyboard is shown (Android reports only the "did" events). */
export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setVisible(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

/** Bottom padding for a bottom sheet: its own spacing plus the navigation bar, except while typing. */
export function useSheetBottomPadding(space = SHEET_BOTTOM_SPACE): number {
  const { bottom } = useSafeAreaInsets();
  return sheetBottomPadding(bottom, useKeyboardVisible(), space);
}

/**
 * Everything a bottom sheet needs from the system bars: `top` keeps a tall sheet (a phone held
 * sideways) below the status bar and camera cutout — give it to the sheet's full-screen wrapper as
 * paddingTop — and `bottom` is the sheet's bottom padding (see `useSheetBottomPadding`).
 * The sheets scroll when they are taller than the space left, so nothing is ever cut off.
 */
export function useSheetInsets(space = SHEET_BOTTOM_SPACE): { top: number; bottom: number } {
  const { top } = useSafeAreaInsets();
  return { top, bottom: useSheetBottomPadding(space) };
}

/** Lets a sheet grow with its content up to most of the screen, then scroll. */
export const SHEET_SCROLL = { flexGrow: 0, maxHeight: '92%' } as const;
