import React from 'react';
import { render } from '@testing-library/react';
import Monitor from '../ui/Monitor';
import { ConfigContext, MonitorContext } from '../contexts';
import { departure } from './data/monitor';
import { IView } from '../util/Interfaces';

jest.mock('../ui/MonitorRowContainer', () => () => null);
jest.mock('../ui/MonitorTitleBar', () => () => null);
jest.mock('../ui/MonitorOverlay', () => () => null);
jest.mock('../MonitorMapContainer', () => () => null);

const NOW = new Date(2026, 11, 18, 9, 0);
const config = { lineCodeMaxLength: 7, colors: {} };

const dep = (shortName: string) => ({
  ...departure,
  serviceDay: new Date(2026, 11, 18).getTime() / 1000,
  realtimeDeparture: 12 * 3600,
  trip: {
    ...departure.trip,
    route: { ...departure.trip.route, shortName },
  },
});

const title = { fi: '', sv: '', en: '' };
const view = (layout: number): IView => ({
  layout,
  duration: 10,
  title,
  columns: {
    left: {
      title,
      stops: [
        {
          gtfsId: 'HSL:1',
          locationType: 'STOP',
          mode: 'BUS',
          lat: 60,
          lon: 24,
        },
      ],
    },
    right: { title, stops: [] },
  },
});

const renderMonitor = (
  layout: number,
  isPreview: boolean,
  {
    departures = [dep('1'), dep('1234')],
    alertComponent = undefined,
    alertRowSpan = 0,
  }: {
    departures?: ReturnType<typeof dep>[];
    alertComponent?: React.ReactNode;
    alertRowSpan?: number;
  } = {},
) => {
  const v = view(layout);
  const { container } = render(
    <ConfigContext.Provider value={config}>
      <MonitorContext.Provider value={{ cards: [v] }}>
        <Monitor
          view={v}
          departures={[departures, []]}
          currentLang="fi"
          isPreview={isPreview}
          alertState={0}
          alertComponent={alertComponent}
          alertRowSpan={alertRowSpan}
          closedStopViews={[]}
        />
      </MonitorContext.Provider>
    </ConfigContext.Provider>,
  );
  return (container.firstChild as HTMLElement).style;
};
const widthPx = (layout: number, isPreview: boolean) =>
  parseFloat(
    renderMonitor(layout, isPreview).getPropertyValue('--routecode-col-width'),
  );
const widthEm = (...args: Parameters<typeof renderMonitor>) =>
  renderMonitor(...args).getPropertyValue('--routecode-col-width-em');

describe('Monitor route code column width', () => {
  const originalHeight = window.innerHeight;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: 1500,
    });
  });

  afterEach(() => {
    jest.useRealTimers();
    Object.defineProperty(window, 'innerHeight', {
      configurable: true,
      value: originalHeight,
    });
  });

  it('sizes the column from the window height on a portrait monitor', () => {
    // Layout 12: font size = 1500 * 0.7 / 15 = 70px, 70 / 1.6 * 4 chars
    expect(widthPx(12, false)).toBeCloseTo(175);
  });

  it('sizes the column from the preview font size in a portrait preview', () => {
    // Layout 12: preview font size = 24px, 24 / 1.6 * 4 chars
    expect(widthPx(12, true)).toBeCloseTo(60);
  });

  it('sets the width in em for landscape layouts, whose font size comes from CSS', () => {
    // Layout 2: 4 chars / 1.6
    expect(widthEm(2, false)).toBe('2.5em');
  });

  it('ignores departures hidden behind a landscape alert', () => {
    const departures = ['1', '2', '3', '4', '5', '6', '123456'].map(dep);
    expect(widthEm(2, false, { departures })).toBe('3.75em');
    expect(
      widthEm(2, false, {
        departures,
        alertComponent: <div />,
        alertRowSpan: 2,
      }),
    ).toBe('1.875em');
  });
});
