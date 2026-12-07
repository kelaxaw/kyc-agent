import { expect, test } from 'vitest';

import { createDemoCompanyMessages } from './demo-company-messages';

test('keeps the received Globex extract scoped to its case and revision', async () => {
  const data = createDemoCompanyMessages();

  const signal = new AbortController().signal;

  const globex = 'B-2270adc1b2e36bc2';

  const previous = await data.read(globex, 1, signal);

  expect(previous.map((message) => message.id)).toEqual(['globex-request']);

  const current = await data.read(globex, 2, signal);

  expect(current[1].attachment?.materialId).toBe('E-051f509ac70914e9');

  expect(await data.read('other-company', 2, signal)).toEqual([]);
});

test('retrying a simulated send records one outgoing message for its case', async () => {
  const data = createDemoCompanyMessages();

  const input = { id: 'demo-delivery', revision: 2, text: 'Please confirm receipt.' };

  const first = await data.send('demo', input);

  expect(await data.send('demo', input)).toEqual(first);

  const signal = new AbortController().signal;

  expect(await data.read('demo', 2, signal)).toEqual([first]);
});
