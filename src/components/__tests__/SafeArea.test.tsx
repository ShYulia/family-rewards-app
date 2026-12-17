import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Keyboard, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { sheetBottomPadding, SHEET_BOTTOM_SPACE } from '@/lib/useSheetBottomPadding';
import { MoneyEntrySheet } from '../MoneyEntrySheet';
import { MonthPicker } from '../MonthPicker';
import { contentBottomPadding, Screen } from '../Ui';

// Android system bars as the app sees them (edge-to-edge): status bar on top, navigation bar below.
const NONE = { top: 0, bottom: 0, left: 0, right: 0 };
const THREE_BUTTON = { top: 32, bottom: 48, left: 0, right: 0 };
const GESTURE = { top: 32, bottom: 24, left: 0, right: 0 };

function withInsets(insets: typeof NONE, children: ReactNode) {
  return <SafeAreaProvider initialMetrics={{ insets, frame: { x: 0, y: 0, width: 390, height: 844 } }}>{children}</SafeAreaProvider>;
}
const flat = (style: unknown) => (StyleSheet.flatten(style as never) ?? {}) as Record<string, unknown>;
/** Rendered native views (test-renderer host instances) whose style matches. */
const viewsWith = (match: Record<string, unknown>) =>
  screen.container.queryAll((n) => n.type === 'View' && Object.entries(match).every(([k, v]) => flat(n.props.style)[k] === v));
/** Rendered scroll views (in Jest, one native element carrying `contentContainerStyle`) whose content style matches. */
const scrollContentsWith = (match: Record<string, unknown>) =>
  screen.container
    .queryAll((n) => n.type === 'RCTScrollView' && Object.entries(match).every(([k, v]) => flat(n.props.contentContainerStyle)[k] === v))
    .map((n) => flat(n.props.contentContainerStyle));

describe('contentBottomPadding: a screen keeps its own spacing and adds the navigation bar', () => {
  it('adds the bar to the default 48 of every screen', () => {
    expect(contentBottomPadding({ padding: 16, paddingBottom: 48 }, 0)).toBe(48);
    expect(contentBottomPadding({ padding: 16, paddingBottom: 48 }, 48)).toBe(96);
    expect(contentBottomPadding({ padding: 16, paddingBottom: 48 }, 24)).toBe(72);
  });

  it("uses the screen's own spacing (home: 60; the planner: none, its list keeps room for the button)", () => {
    expect(contentBottomPadding([{ padding: 16, paddingBottom: 48 }, { paddingBottom: 60 }], 48)).toBe(108);
    expect(contentBottomPadding([{ padding: 16, paddingBottom: 48 }, { padding: 0, paddingBottom: 0 }], 48)).toBe(48);
  });

  it('falls back to paddingVertical / padding, and never adds a percentage', () => {
    expect(contentBottomPadding({ paddingVertical: 10 }, 24)).toBe(34);
    expect(contentBottomPadding({ padding: 8 }, 24)).toBe(32);
    expect(contentBottomPadding({ paddingBottom: '10%' }, 24)).toBe(24);
    expect(contentBottomPadding(undefined, 48)).toBe(48);
  });
});

describe('Screen: the last item scrolls clear of the navigation bar, on any device', () => {
  // The scroll content container keeps the screen's own padding (16) and gap (16).
  const scrollPadding = () => scrollContentsWith({ padding: 16, gap: 16 })[0]?.paddingBottom;

  it('zero inset: unchanged spacing', async () => {
    await render(withInsets(NONE, <Screen><Text>x</Text></Screen>));
    expect(scrollPadding()).toBe(48);
  });

  it('three-button navigation: + 48', async () => {
    await render(withInsets(THREE_BUTTON, <Screen><Text>x</Text></Screen>));
    expect(scrollPadding()).toBe(96);
  });

  it('gesture navigation: + 24', async () => {
    await render(withInsets(GESTURE, <Screen><Text>x</Text></Screen>));
    expect(scrollPadding()).toBe(72);
  });

  it('a screen that does not scroll pads its container, so buttons placed at its bottom sit above the bar', async () => {
    await render(
      withInsets(THREE_BUTTON, <Screen scroll={false} contentStyle={{ padding: 0, paddingBottom: 0 }}><Text>x</Text></Screen>),
    );
    expect(screen.container.queryAll((n) => n.type === 'RCTScrollView')).toHaveLength(0);
    expect(viewsWith({ flex: 1, padding: 0, paddingBottom: 48 })).toHaveLength(1);
  });

  it('the top and sides stay protected (status bar, camera cutout), the bottom is left to the content', async () => {
    await render(withInsets(THREE_BUTTON, <Screen><Text>x</Text></Screen>));
    const area = screen.container.queryAll((n) => n.props.edges != null)[0];
    const edges = area.props.edges as string[] | Record<string, string>;
    const on = Array.isArray(edges) ? edges : Object.keys(edges).filter((k) => edges[k] !== 'off');
    expect([...on].sort()).toEqual(['left', 'right', 'top']);
  });
});

describe('sheetBottomPadding: sheets clear the bar, without a gap while typing', () => {
  it('keyboard closed: the sheet spacing plus the bar', () => {
    expect(sheetBottomPadding(0, false)).toBe(SHEET_BOTTOM_SPACE);
    expect(sheetBottomPadding(48, false)).toBe(SHEET_BOTTOM_SPACE + 48);
    expect(sheetBottomPadding(24, false)).toBe(SHEET_BOTTOM_SPACE + 24);
  });

  it('keyboard open: only the sheet spacing (the keyboard already covers the bar)', () => {
    expect(sheetBottomPadding(48, true)).toBe(SHEET_BOTTOM_SPACE);
    expect(sheetBottomPadding(24, true)).toBe(SHEET_BOTTOM_SPACE);
  });

  it('a sheet with its own spacing keeps it ("task from Mom": its padding is the spacing, only the bar is added)', () => {
    expect(sheetBottomPadding(48, false, 0)).toBe(48);
    expect(sheetBottomPadding(48, true, 0)).toBe(0);
  });
});

describe('a real bottom sheet (money) with the keyboard closed and open', () => {
  let handlers: Record<string, () => void>;
  beforeEach(() => {
    handlers = {};
    jest.spyOn(Keyboard, 'isVisible').mockReturnValue(false);
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, cb: () => void) => {
      handlers[event] = cb;
      return { remove: () => undefined };
    }) as never);
  });
  afterEach(() => {
    jest.restoreAllMocks();
  });

  // The sheet's scrolling content (gap 10) carries the bottom padding; its full-screen wrapper the top.
  const sheetBottom = () => scrollContentsWith({ gap: 10 })[0]?.paddingBottom;
  const wrapTop = () => viewsWith({ flex: 1, justifyContent: 'flex-end' }).map((n) => flat(n.props.style).paddingTop)[0];
  const open = (insets: typeof NONE) =>
    render(
      withInsets(
        insets,
        <MoneyEntrySheet visible childName="נעמי" initialDirection="add" balanceAgorot={3000} onSave={() => undefined} onClose={() => undefined} />,
      ),
    );

  it('three-button: 32 + 48 below the buttons, back to 32 while typing, and stays below the status bar', async () => {
    await open(THREE_BUTTON);
    expect(sheetBottom()).toBe(80);
    expect(wrapTop()).toBe(32);
    await act(async () => handlers.keyboardDidShow());
    expect(sheetBottom()).toBe(32);
    await act(async () => handlers.keyboardDidHide());
    expect(sheetBottom()).toBe(80);
  });

  it('gesture navigation: 32 + 24', async () => {
    await open(GESTURE);
    expect(sheetBottom()).toBe(56);
  });

  it('no system bars: exactly as before (32)', async () => {
    await open(NONE);
    expect(sheetBottom()).toBe(32);
    expect(wrapTop()).toBe(0);
  });

  it('a tall sheet scrolls instead of being cut off (a phone held sideways)', async () => {
    await open(THREE_BUTTON);
    const sheet = screen.container.queryAll((n) => n.type === 'RCTScrollView' && flat(n.props.style).maxHeight === '92%');
    expect(sheet).toHaveLength(1);
    expect(flat(sheet[0].props.style)).toMatchObject({ flexGrow: 0, maxHeight: '92%' });
    expect(screen.getByRole('button', { name: 'שמירה' })).toBeTruthy();
  });
});

describe('the date picker keeps clear of the system bars and scrolls when taller than the screen', () => {
  it('pads by the status bar and the navigation bar', async () => {
    await render(withInsets(THREE_BUTTON, <MonthPicker visible value="2026-12-20" min="2026-12-17" onPick={() => undefined} onClose={() => undefined} />));
    expect(scrollContentsWith({ flexGrow: 1, justifyContent: 'center', paddingTop: 52, paddingBottom: 68 })).toHaveLength(1);
    expect(screen.getByText('בחירת תאריך')).toBeTruthy();
  });

  it('without system bars it keeps its 20 margin', async () => {
    await render(withInsets(NONE, <MonthPicker visible value="2026-12-20" min="2026-12-17" onPick={() => undefined} onClose={() => undefined} />));
    expect(scrollContentsWith({ flexGrow: 1, justifyContent: 'center', paddingTop: 20, paddingBottom: 20 })).toHaveLength(1);
  });
});
