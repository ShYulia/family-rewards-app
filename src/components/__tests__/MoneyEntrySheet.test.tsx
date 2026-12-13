import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { MoneyEntrySheet, type MoneyDirection } from '../MoneyEntrySheet';

type OnSave = (direction: MoneyDirection, agorot: number, description: string) => void;

async function renderSheet(initialDirection: MoneyDirection = 'add', balanceAgorot = 3000) {
  const onSave = jest.fn<OnSave>();
  await render(
    <MoneyEntrySheet
      visible
      childName="נעמי"
      initialDirection={initialDirection}
      balanceAgorot={balanceAgorot}
      onSave={onSave}
      onClose={() => undefined}
    />,
  );
  return onSave;
}

async function fill(amount: string, description: string) {
  await fireEvent.changeText(screen.getByLabelText('סכום'), amount);
  await fireEvent.changeText(screen.getByLabelText('תיאור'), description);
}

const save = () => fireEvent.press(screen.getByRole('button', { name: 'שמירה' }));

describe('adding or deducting money by hand (D91)', () => {
  it('adds +100 ₪ with a Hebrew description', async () => {
    const onSave = await renderSheet('add');
    expect(screen.getByPlaceholderText('למשל: מתנה מסבא וסבתא')).toBeTruthy();
    await fill('100', '  מתנה מסבא וסבתא ');
    expect(screen.getByText(/יתווסף ליתרה/)).toBeTruthy();
    await save();
    expect(onSave).toHaveBeenCalledWith('add', 10000, 'מתנה מסבא וסבתא');
  });

  it('deducts −50 ₪ when switched to "הורדת כסף"', async () => {
    const onSave = await renderSheet('add', 20000);
    await fireEvent.press(screen.getByRole('tab', { name: '− הורדת כסף' }));
    expect(screen.getByPlaceholderText('למשל: קניית צעצוע')).toBeTruthy();
    await fill('50', 'קניית צעצוע');
    await save();
    expect(onSave).toHaveBeenCalledWith('subtract', 5000, 'קניית צעצוע');
  });

  it('accepts amounts above the old 1,000 ₪ cap', async () => {
    const onSave = await renderSheet('add');
    await fill('2500', 'מתנת יום הולדת');
    await save();
    expect(onSave).toHaveBeenCalledWith('add', 250000, 'מתנת יום הולדת');
  });

  it('refuses a missing or blank description', async () => {
    const onSave = await renderSheet('add');
    await fill('20', '   ');
    await save();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('נא לכתוב תיאור קצר')).toBeTruthy();
  });

  it('refuses an invalid amount', async () => {
    const onSave = await renderSheet('add');
    await fill('0', 'מתנה');
    await save();
    await fill('20000', 'מתנה');
    await save();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('does not deduct more than the balance', async () => {
    const onSave = await renderSheet('subtract', 3000);
    await fill('50', 'קניית צעצוע');
    await save();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText(/אין מספיק כסף ביתרה/)).toBeTruthy();
  });
});
