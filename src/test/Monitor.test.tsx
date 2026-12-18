import React from 'react';
import { render } from '@testing-library/react';
import Monitor from '../ui/Monitor';
import { ConfigContext, MonitorContext } from '../contexts';
import { departure } from './data/monitor';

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

const view = (layout: number) => ({
  id: 1,
  layout,
  duration: 10,
  title: {},
  columns: {
    left: {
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
    right: { stops: [] },
  },
});

const renderMonitor = (layout: number, isPreview: boolean) => {
  const v = view(layout);
  const { container } = render(
    <ConfigContext.Provider value={config}>
      <MonitorContext.Provider value={{ cards: [v] }}>
        <Monitor
          view={v}
          departures={[[dep('1'), dep('1234')], []]}
          currentLang="fi"
          isPreview={isPreview}
          alertState={0}
          alertComponent={undefined}
          alertRowSpan={0}
          closedStopViews={[]}
        />
      </MonitorContext.Provider>
    </ConfigContext.Provider>,
  );
  const style = (container.firstChild as HTMLElement).style;
  return parseFloat(style.getPropertyValue('--routecode-col-width'));
};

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
    expect(renderMonitor(12, false)).toBeCloseTo(175);
  });

  it('sizes the column from the preview font size in a portrait preview', () => {
    // Layout 12: preview font size = 24px, 24 / 1.6 * 4 chars
    expect(renderMonitor(12, true)).toBeCloseTo(60);
  });
});
