import { getRouteCodeColumnLength } from '../util/getResources';

const lineCodeMaxLength = 7;
const widthInChars = (routeCodes: Array<string | undefined>) =>
  getRouteCodeColumnLength(routeCodes, lineCodeMaxLength);

describe('getRouteCodeColumnLength', () => {
  it('reserves room for at least three characters', () => {
    expect(widthInChars(['1', '12'])).toBe(3);
    expect(widthInChars([])).toBe(3);
  });

  it('uses the longest route code', () => {
    expect(widthInChars(['1', '1234', '550'])).toBe(4);
  });

  it('ignores codes longer than lineCodeMaxLength, which render as icons', () => {
    expect(widthInChars(['1234', '12345678'])).toBe(4);
    expect(widthInChars(['1234567'])).toBe(7);
  });

  it('ignores missing route codes', () => {
    expect(widthInChars([undefined, ''])).toBe(3);
  });
});
