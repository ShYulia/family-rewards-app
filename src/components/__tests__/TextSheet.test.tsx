import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { REASON_SUGGESTIONS } from '@/lib/reason';
import { TextSheet } from '../TextSheet';

async function renderReasonSheet(onConfirm = jest.fn()) {
  await render(
    <TextSheet
      visible
      title="תזכורת לארבל"
      label="סיבת התזכורת"
      placeholder="למשל"
      required
      suggestions={REASON_SUGGESTIONS}
      confirmLabel="לתת תזכורת"
      onConfirm={onConfirm}
      onClose={() => undefined}
    />,
  );
  return onConfirm;
}

describe('the reminder reason sheet (D87)', () => {
  it('shows the required "סיבת התזכורת" field and the quick picks', async () => {
    await renderReasonSheet();
    expect(screen.getByText('סיבת התזכורת *')).toBeTruthy();
    for (const s of REASON_SUGGESTIONS) expect(screen.getByText(s)).toBeTruthy();
    expect(screen.getByText('שדה חובה')).toBeTruthy();
  });

  it('cannot be submitted empty or with only spaces', async () => {
    const onConfirm = await renderReasonSheet();
    const button = screen.getByRole('button', { name: 'לתת תזכורת' });
    await fireEvent.press(button);
    await fireEvent.changeText(screen.getByLabelText('סיבת התזכורת'), '   \n ');
    await fireEvent.press(button);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
  });

  it('a typed reason is submitted', async () => {
    const onConfirm = await renderReasonSheet();
    await fireEvent.changeText(screen.getByLabelText('סיבת התזכורת'), 'זרקה את הכדור על נעמי');
    await fireEvent.press(screen.getByRole('button', { name: 'לתת תזכורת' }));
    expect(onConfirm).toHaveBeenCalledWith('זרקה את הכדור על נעמי');
  });

  it('a quick pick fills the field and can still be edited', async () => {
    const onConfirm = await renderReasonSheet();
    await fireEvent.press(screen.getByText('הרביצה לאחותה'));
    expect(screen.getByLabelText('סיבת התזכורת').props.value).toBe('הרביצה לאחותה');
    await fireEvent.changeText(screen.getByLabelText('סיבת התזכורת'), 'הרביצה לאחותה בזמן המשחק');
    await fireEvent.press(screen.getByRole('button', { name: 'לתת תזכורת' }));
    expect(onConfirm).toHaveBeenCalledWith('הרביצה לאחותה בזמן המשחק');
  });

  it('an optional sheet (a heart note, a resolve note) still accepts an empty field', async () => {
    const onConfirm = jest.fn();
    await render(<TextSheet visible title="הערה" placeholder="..." confirmLabel="שמירה" onConfirm={onConfirm} onClose={() => undefined} />);
    await fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));
    expect(onConfirm).toHaveBeenCalledWith('');
  });
});
