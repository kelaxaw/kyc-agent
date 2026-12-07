import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { afterEach, expect, test, vi } from 'vitest';

import { CaseActions } from './CaseActions';

import * as demo from './demo-case-action';

const review = { caseId: 'globex', revision: 2, runId: 'run-2' };

function button(name: string) {
  return screen.getByRole('button', { name });
}

afterEach(() => {
  cleanup();

  vi.restoreAllMocks();
});

test.each([
  ['Pass', 'Confirm approval', 'pass'],
  ['Stop', 'Confirm hold', 'hold'],
  ['Request documents', 'Confirm draft', 'request'],
])('%s requires a separate confirmation on the same button', (label, confirmation, action) => {
  const decide = vi.spyOn(demo, 'confirmDemoCaseAction');

  const draft = vi.fn();

  render(<CaseActions {...review} onRequestDraft={draft} />);

  const trigger = button(label);

  fireEvent.click(trigger, { detail: 1 });

  expect(button(confirmation)).toBe(trigger);

  expect(trigger).toBe(document.activeElement);

  fireEvent.click(trigger, { detail: 2 });

  fireEvent.doubleClick(trigger);

  expect(fireEvent.keyDown(trigger, { key: 'Enter', repeat: true })).toBe(false);

  expect(decide).not.toHaveBeenCalled();

  expect(draft).not.toHaveBeenCalled();

  fireEvent.click(trigger, { detail: 1 });

  expect(decide).toHaveBeenCalledOnce();

  expect(decide).toHaveBeenCalledWith(action, review);

  expect(draft).toHaveBeenCalledTimes(action === 'request' ? 1 : 0);

  expect(button(label)).toBe(trigger);
});

test('switching actions replaces the pending choice, and cancellation restores focus', () => {
  render(<CaseActions {...review} onRequestDraft={vi.fn()} />);

  fireEvent.click(button('Pass'));

  fireEvent.click(button('Stop'));

  expect(button('Pass')).toBeTruthy();

  fireEvent.keyDown(button('Confirm hold'), { key: 'Escape' });

  expect(button('Stop')).toBe(document.activeElement);

  fireEvent.click(button('Request documents'));

  button('Cancel').focus();

  fireEvent.click(button('Cancel'));

  expect(button('Request documents')).toBe(document.activeElement);

  expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
});

test.each([{ caseId: 'acme' }, { revision: 1 }, { runId: 'rerun' }])(
  'changing the review context clears an armed draft: %o',
  (changed) => {
    const draft = vi.fn();

    const view = render(<CaseActions {...review} onRequestDraft={draft} />);

    fireEvent.click(button('Request documents'));

    view.rerender(<CaseActions {...review} {...changed} onRequestDraft={draft} />);

    expect(button('Request documents')).toBeTruthy();

    expect(screen.queryByRole('button', { name: 'Confirm draft' })).toBeNull();

    expect(draft).not.toHaveBeenCalled();
  },
);
