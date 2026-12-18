import { getRouteCodeColumnWidth } from '../util/getResources';

const config = { lineCodeMaxLength: 7 };
// fontSize / 1.6 = 10px per character, which keeps expected values readable
const fontSize = 16;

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

describe('getRouteCodeColumnWidth', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('reserves room for at least three characters', () => {
    expect(
      getRouteCodeColumnWidth(
        [deps('1', '12'), []],
        portrait8,
        fontSize,
        config,
      ),
    ).toBe(30);
  });

  it('uses the longest route code on screen', () => {
    expect(
      getRouteCodeColumnWidth(
        [deps('1', '1234', '550'), []],
        portrait8,
        fontSize,
        config,
      ),
    ).toBe(40);
  });

  it('ignores codes longer than lineCodeMaxLength, which render as icons', () => {
    expect(
      getRouteCodeColumnWidth(
        [deps('1234', '12345678'), []],
        portrait8,
        fontSize,
        config,
      ),
    ).toBe(40);
    expect(
      getRouteCodeColumnWidth(
        [deps('1234567'), []],
        portrait8,
        fontSize,
        config,
      ),
    ).toBe(70);
  });

  it('ignores departures without a route code', () => {
    expect(
      getRouteCodeColumnWidth(
        [[dep(undefined), dep(''), { ...dep('1234'), trip: undefined }], []],
        portrait8,
        fontSize,
        config,
      ),
    ).toBe(30);
  });

  it('only counts departures that fit in the layout rows', () => {
    const left = deps('1', '2', '3', '4', '5', '6', '7', '8', '123456');
    expect(
      getRouteCodeColumnWidth([left, []], portrait8, fontSize, config),
    ).toBe(30);
  });

  it('counts the visible right column departures in a double view', () => {
    expect(
      getRouteCodeColumnWidth(
        [deps('1'), deps('12345')],
        doubleView,
        fontSize,
        config,
      ),
    ).toBe(50);
    expect(
      getRouteCodeColumnWidth(
        [deps('1'), deps('1', '2', '3', '4', '123456')],
        doubleView,
        fontSize,
        config,
      ),
    ).toBe(30);
  });

  it('scales with font size', () => {
    expect(
      getRouteCodeColumnWidth([deps('1234'), []], portrait8, 32, config),
    ).toBe(80);
  });

  describe('when departures continue to the next day', () => {
    it('ignores a departure pushed off screen by a day divider', () => {
      // Rows: 1-6, divider, 7. '123456' does not fit.
      const left = [
        ...['1', '2', '3', '4', '5', '6'].map(code => datedDep(code, 0)),
        datedDep('7', 1),
        datedDep('123456', 1),
      ];
      expect(
        getRouteCodeColumnWidth([left, []], portrait8, fontSize, config),
      ).toBe(30);
    });

    it('ignores a next-day departure that would land on the last row', () => {
      // Rows: 1-7, empty (no room for both a divider and the departure).
      const left = [
        ...['1', '2', '3', '4', '5', '6', '7'].map(code => datedDep(code, 0)),
        datedDep('123456', 1),
      ];
      expect(
        getRouteCodeColumnWidth([left, []], portrait8, fontSize, config),
      ).toBe(30);
    });
  });
});
