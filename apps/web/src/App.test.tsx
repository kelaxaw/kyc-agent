import { cleanup, render, screen } from '@testing-library/react';

import { afterEach, expect, test } from 'vitest';

import App from './App';

afterEach(cleanup);

test('shows the case queue and its intake status', () => {
  render(<App />);

  expect(screen.getByRole('heading', { name: 'KYC Investigation' })).toBeTruthy();

  expect(screen.getByRole('heading', { name: 'Case queue' })).toBeTruthy();

  expect(screen.getByText('Case intake is pending.')).toBeTruthy();
});
