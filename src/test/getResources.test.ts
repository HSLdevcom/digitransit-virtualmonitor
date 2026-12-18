import { getRouteCodeColumnWidth } from '../util/getResources';

const config = { lineCodeMaxLength: 7 };
// The width is in em. At 16px, 1em / 1.6 = 10px per character, which keeps
// expected values readable.
const fontSize = 16;
const widthPx = (departures, view, hiddenLeftRows?: number) =>
  getRouteCodeColumnWidth(departures, view, config, hiddenLeftRows) * fontSize;

// Departure dates matter: MonitorRowContainer inserts a day divider row before
// the first departure of the next day, which can push departures off screen.
const now = new Date(2026, 11, 18, 22, 0, 0);
const serviceDay = (daysToAdd: number) =>
  new Date(2026, 11, 18 + daysToAdd).getTime() / 1000;
const datedDep = (shortName: string | undefined, daysToAdd: number) => ({
  serviceDay: serviceDay(daysToAdd),
  realtimeDeparture: 23 * 3600,
  trip: { route: { shortName } },
});
const dep = (shortName?: string) => datedDep(shortName, 0);
const deps = (...codes: Array<string | undefined>) => codes.map(dep);

// Layout 12: portrait, 8 rows, single column
const portrait8 = { layout: 12 };
// Layout 9: double view, 4 + 4 rows
const doubleView = { layout: 9 };
// Layout 2: landscape, 8 rows, single column
const landscape8 = { layout: 2 };

describe('getRouteCodeColumnWidth', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reserves room for at least three characters', () => {
    expect(widthPx([deps('1', '12'), []], portrait8)).toBe(30);
  });

  it('uses the longest route code on screen', () => {
    expect(widthPx([deps('1', '1234', '550'), []], portrait8)).toBe(40);
  });

  it('ignores codes longer than lineCodeMaxLength, which render as icons', () => {
    expect(widthPx([deps('1234', '12345678'), []], portrait8)).toBe(40);
    expect(widthPx([deps('1234567'), []], portrait8)).toBe(70);
  });

  it('ignores departures without a route code', () => {
    expect(
      widthPx(
        [[dep(undefined), dep(''), { ...dep('1234'), trip: undefined }], []],
        portrait8,
      ),
    ).toBe(30);
  });

  it('only counts departures that fit in the layout rows', () => {
    const left = deps('1', '2', '3', '4', '5', '6', '7', '8', '123456');
    expect(widthPx([left, []], portrait8)).toBe(30);
  });

  it('counts the visible right column departures in a double view', () => {
    expect(widthPx([deps('1'), deps('12345')], doubleView)).toBe(50);
    expect(
      widthPx([deps('1'), deps('1', '2', '3', '4', '123456')], doubleView),
    ).toBe(30);
  });

  it('returns the width in em so it scales with the row font size', () => {
    expect(getRouteCodeColumnWidth([deps('1234'), []], portrait8, config)).toBe(
      2.5,
    );
  });

  it('ignores departures in left column rows covered by an alert', () => {
    const left = deps('1', '2', '3', '4', '5', '6', '123456');
    expect(widthPx([left, []], landscape8)).toBe(60);
    expect(widthPx([left, []], landscape8, 2)).toBe(30);
  });

  describe('when departures continue to the next day', () => {
    it('ignores a departure pushed off screen by a day divider', () => {
      // Rows: 1-6, divider, 7. '123456' does not fit.
      const left = [
        ...['1', '2', '3', '4', '5', '6'].map(code => datedDep(code, 0)),
        datedDep('7', 1),
        datedDep('123456', 1),
      ];
      expect(widthPx([left, []], portrait8)).toBe(30);
    });

    it('ignores a next-day departure that would land on the last row', () => {
      // Rows: 1-7, empty (no room for both a divider and the departure).
      const left = [
        ...['1', '2', '3', '4', '5', '6', '7'].map(code => datedDep(code, 0)),
        datedDep('123456', 1),
      ];
      expect(widthPx([left, []], portrait8)).toBe(30);
    });
  });
});
