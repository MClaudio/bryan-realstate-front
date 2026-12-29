import { describe, expect, it } from 'vitest';
import { formatRate, parseRate } from './creditRate';

describe('tasa de interés', () => {
  it.each([['9', 9], ['9,5', 9.5], ['8.95', 8.95], [' 10,50 % ', 10.5], ['', null]])('lee "%s"', (text, rate) => {
    expect(parseRate(text)).toBe(rate);
  });
  it.each(['0', '101', '9,555', 'nueve', '-1', '9,5,1'])('rechaza "%s"', (text) => {
    expect(parseRate(text)).toBeUndefined();
  });
  it('el porcentaje que se financia no puede ser menor que 1', () => {
    expect(parseRate('70', 1)).toBe(70);
    expect(parseRate('0,5', 1)).toBeUndefined();
  });
  it('muestra la coma decimal y sin ceros de más', () => {
    expect(formatRate('9.50')).toBe('9,5');
    expect(formatRate('9.00')).toBe('9');
    expect(formatRate(null)).toBe('');
  });
});
