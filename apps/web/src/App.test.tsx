import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { afterEach, expect, test } from 'vitest';

import App from './App';

afterEach(cleanup);

function open(url: string) {
  window.history.replaceState(null, '', url);

  render(<App />);
}

test('starts with the three cases requiring any officer, longest waiting first', async () => {
  open('/');

  const table = await screen.findByRole('table');

  expect(
    within(table)
      .getAllByRole('link')
      .map((link) => link.getAttribute('aria-label')),
  ).toEqual(['Open Globex LLC', 'Open Acme Inc.', 'Open Northstar Ltd']);

  expect(screen.getByRole('link', { name: /Needs action/ }).getAttribute('aria-current')).toBe(
    'page',
  );

  expect(within(table).getByText('Unassigned')).toBeTruthy();

  expect(screen.getByRole('link', { name: /All applications/ }).textContent).toContain('1,000');

  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'newest' } });

  await waitFor(() =>
    expect(within(screen.getByRole('table')).getAllByRole('link')[0].textContent).toContain(
      'Northstar',
    ),
  );
});

test('searches and paginates the full list while keeping the URL shareable', async () => {
  open('/applications?view=all');

  await screen.findByText('1–25 of 1,000 applications');

  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));

  await screen.findByText('26–50 of 1,000 applications');

  expect(window.location.search).toContain('page=2');

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'DEMO-1000' } });

  await screen.findByText('1–1 of 1 application');

  expect(screen.getByRole('table').textContent).toContain('DEMO-1000');

  expect(window.location.search).not.toContain('page=2');

  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'absent-case' } });

  await screen.findByText('No matches found');

  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));

  await screen.findByText('1–25 of 1,000 applications');
});

test('opens the cited revision and restores the queue selection on return', async () => {
  open('/applications?view=all&q=globex&sort=company');

  const row = await screen.findByRole('link', { name: 'Open Globex LLC' });

  fireEvent.click(row);

  await screen.findByRole('heading', { name: 'Globex LLC' });

  expect(window.location.pathname).toBe('/cases/B-2270adc1b2e36bc2');

  expect(new URLSearchParams(window.location.search).get('material')).toBe('E-051f509ac70914e9');

  expect(new URLSearchParams(window.location.search).get('revision')).toBe('2');

  expect(new URLSearchParams(window.location.search).get('finding')).toBe('indirect-alice-smith');

  fireEvent.click(screen.getByRole('link', { name: /Back to All applications/ }));

  await waitFor(() =>
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Open Globex LLC'),
  );

  expect(window.location.search).toBe('?view=all&q=globex&sort=company');
});

test('shows individual automation events, sorted newest first', async () => {
  open('/applications?view=automation&q=DEMO-0004');

  const rows = within(await screen.findByRole('table')).getAllByRole('row');

  expect(rows).toHaveLength(3);

  expect(rows[1].textContent).toContain('Automated checks completed');

  expect(rows[2].textContent).toContain('Registry check completed');
});

test('keeps the internal case thread and its draft when opening the original company request', async () => {
  open('/applications');

  fireEvent.click(await screen.findByRole('link', { name: 'Open Globex LLC' }));

  const chat = within(await screen.findByRole('region', { name: 'Agent chat' }));

  await chat.findByRole('region', { name: 'Ownership finding' });

  expect(new URLSearchParams(window.location.search).get('turn')).toBe('demo-globex-r2');

  expect(chat.getByText(/I need its shareholder extract/)).toBeTruthy();

  const draft = 'Ask whether the application needs a correction';

  fireEvent.change(chat.getByRole('textbox'), { target: { value: draft } });

  const request = chat.getByRole('article', { name: 'You' });

  fireEvent.click(within(request).getByRole('button', { name: /View message/ }));

  const external = within(await screen.findByRole('region', { name: 'Company correspondence' }));

  await external.findByText(/Please send the shareholder extract/);

  expect(external.getByRole('textbox')).toHaveProperty('value', '');

  expect(external.getByText(/We have attached the requested shareholder extract/)).toBeTruthy();

  fireEvent.click(screen.getByRole('link', { name: 'Case history' }));

  const oldReport = (await screen.findByText(/Missing evidence: shareholder extract/)).closest(
    'li',
  )!;

  fireEvent.click(within(oldReport).getByRole('button', { name: 'Open finding' }));

  expect(chat.getByRole('textbox')).toHaveProperty('value', draft);

  expect(chat.getByRole('region', { name: 'Ownership finding' })).toBeTruthy();

  expect(new URLSearchParams(window.location.search).get('run')).toBe('demo-globex-r1');
});
