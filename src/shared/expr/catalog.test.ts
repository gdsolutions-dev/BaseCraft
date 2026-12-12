import { expect, it } from 'vitest';
import { DOMAIN_FUNCTIONS, FUNCTIONS, RULE_FUNCTION_TABLE } from './catalog';

it('ColumnHistory is a domain function of three arguments, absent from rule functions, with no French name', () => {
  expect(DOMAIN_FUNCTIONS.has('ColumnHistory')).toBe(true);
  expect(FUNCTIONS.find((x) => x.name === 'ColumnHistory')).toMatchObject({ min: 3, max: 3, fr: 'ColumnHistory', category: 'domain' });
  expect(Object.hasOwn(RULE_FUNCTION_TABLE, 'ColumnHistory')).toBe(false);
});
