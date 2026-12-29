import { expect, it } from 'vitest';
import { DEFAULT_CRITERIA } from './types';

it('os pesos padrão somam 100', () => {
  expect(Object.values(DEFAULT_CRITERIA.weights).reduce((a, b) => a + b, 0)).toBe(100);
});
