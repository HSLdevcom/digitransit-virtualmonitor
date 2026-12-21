import React from 'react';
import { render } from '@testing-library/react';
import { Router, MemoryRouter, Link } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import userEvent from '@testing-library/user-event';
import { ConfigContext } from '../contexts';
import MonitorRowContainer from '../ui/MonitorRowContainer';
import { IDeparture } from '../ui/MonitorRow';

const mockConfig = {
  login: {
    inUse: false,
    frontPageContent: [],
  },
};

const mockProps = {
  viewId: 1,
  departuresLeft: [
    {
      stop: {
        gtfsId: 'HSL:2631202',
        code: 'E6302',
        platformCode: '2',
        parentStation: null,
      },
      realtime: true,
      pickupType: 'SCHEDULED',
      serviceDay: Math.floor(Date.now() / 1000),
      scheduledDeparture: 34860,
      realtimeDeparture: 34885,
      realtimeState: 'UPDATED',
      headsign: 'Myyrmäki',
      headsignfi: 'Myyrmäki',
      headsignsv: 'Myrbacka',
      headsignen: 'Myyrmäki',
      showStopNumber: false,
      showVia: false,
      vehicleMode: 'BUS',
      trip: {
        tripHeadsign: 'Myyrmäki',
        tripHeadsignfi: 'Myyrmäki',
        tripHeadsignsv: 'Myrbacka',
        tripHeadsignen: 'Myyrmäki',
        directionId: '0',
        gtfsId: 'HSL:5530_20250703_Pe_1_0913',
        route: {
          longNamefi: 'Matinkylä (M)-Finnoo (M)-Espoon keskus-Myyrmäki',
          longNamesv: 'Mattby (M)-Finno (M)-Esbo centrum-Myrbacka',
          longNameen: 'Matinkylä (M)-Finnoo (M)-Espoon keskus-Myyrmäki',
          longName: 'Matinkylä (M)-Finnoo (M)-Espoon keskus-Myyrmäki',
          shortName: '530',
          gtfsId: 'HSL:5530',
          alerts: [],
        },
      },
      combinedPattern: 'HSL:5530:530:Myyrmäki:0',
      renameID: 'Myyrmäki',
      stops: [
        {
          name: 'Matinkylä (M)',
          gtfsId: 'HSL:2314215',
          direction: null,
          code: '2145',
          platformCode: '1',
          parentStation: null,
        },
      ],
      route: {
        longName: 'Matinkylä (M)-Finnoo (M)-Espoon keskus-Myyrmäki',
        shortName: '530',
        gtfsId: 'HSL:5530',
        alerts: [],
      },
    },
  ],
  showStopNumber: false,
  showVia: false,
  departuresRight: [],
  rightStops: [],
  leftStops: [
    {
      name: 'Jorvi',
      gtfsId: 'HSL:2631202',
      locationType: 'STOP',
      parentStation: null,
      mode: 'BUS-EXPRESS',
      code: 'E6302',
      locality: 'Espoo',
      lat: 60.223356,
      lon: 24.689578,
    },
  ],
  layout: 2,
  isLandscape: true,
  alertState: 0,
  alertRowSpan: 2,
  showMinutes: 10,
  closedStopViews: [],
  preview: false,
  mapSettings: {
    hideTimeTable: false,
    showMapDisplay: true,
    mapLanguage: 'fi',
  },
};
const withContext = (lang: 'fi' | 'sv' | 'en') => {
  return (
    <ConfigContext.Provider value={mockConfig}>
      <MonitorRowContainer
        {...mockProps}
        alertComponent={undefined}
        alertRowSpan={0}
        closedStopViews={[]}
        preview={false}
        currentLang={lang}
      />
    </ConfigContext.Provider>
  );
};
it('should render the headers', () => {
  const screen = render(<MemoryRouter>{withContext('fi')}</MemoryRouter>);
  expect(screen.getByText('lineId')).toBeInTheDocument();
  expect(screen.getByText('destination')).toBeInTheDocument();
  expect(screen.getByText('departureTime')).toBeInTheDocument();
});

it('should render the Myyrmäki row  fi', () => {
  const screen = render(<MemoryRouter>{withContext('fi')}</MemoryRouter>);
  expect(screen.getByText('Myyrmäki')).toBeInTheDocument();
});

it('should render the Myyrmäki row sv', () => {
  const screen = render(<MemoryRouter>{withContext('sv')}</MemoryRouter>);
  expect(screen.getByText('Myrbacka')).toBeInTheDocument();
});

it('should render the Myyrmäki row  en', () => {
  const screen = render(<MemoryRouter>{withContext('en')}</MemoryRouter>);
  expect(screen.getByText('Myyrmäki')).toBeInTheDocument();
});

describe('column data formatting', () => {
  // Wednesday 10.6.2026, so "tomorrow" is Thursday 11.6.2026
  const NOW = new Date(2026, 5, 10, 9, 0);
  const TOMORROW_FI = 'day: Torstai 11.6.2026';

  const createDeparture = (line: string, dayOffset = 0): IDeparture => {
    const route = { shortName: line, gtfsId: `HSL:${line}`, alerts: [] };
    return {
      realtimeState: 'SCHEDULED',
      serviceDay: new Date(2026, 5, 10 + dayOffset).getTime() / 1000,
      realtimeDeparture: 12 * 3600,
      scheduledDeparture: 12 * 3600,
      realtime: false,
      pickupType: 'SCHEDULED',
      headsign: 'Kamppi',
      headsignfi: 'Kamppi',
      headsignsv: 'Kampen',
      headsignen: 'Kamppi',
      trip: {
        tripHeadsign: 'Kamppi',
        tripHeadsignfi: 'Kamppi',
        tripHeadsignsv: 'Kampen',
        tripHeadsignen: 'Kamppi',
        gtfsId: `HSL:${line}_trip`,
        route,
      },
      route,
      stop: {
        gtfsId: 'HSL:1',
        code: 'H1',
        platformCode: '1',
        parentStation: { gtfsId: 'HSL:1000' },
      },
      stops: [],
      showStopNumber: false,
      showVia: false,
      vehicleMode: 'BUS',
    };
  };

  const renderColumns = ({
    layout,
    departuresLeft,
    departuresRight = [],
    leftStops = [{ gtfsId: 'HSL:1', settings: {} }],
    rightStops = [],
    alertComponent = undefined,
    alertRowSpan = 0,
    currentLang = 'fi',
  }: {
    layout: number;
    departuresLeft: IDeparture[];
    departuresRight?: IDeparture[];
    leftStops?: Array<{ gtfsId: string; settings: object }>;
    rightStops?: Array<{ gtfsId: string; settings: object }>;
    alertComponent?: React.ReactNode;
    alertRowSpan?: number;
    currentLang?: string;
  }) =>
    render(
      <ConfigContext.Provider value={{ useTilde: false, lineCodeMaxLength: 7 }}>
        <MonitorRowContainer
          viewId={1}
          departuresLeft={departuresLeft}
          departuresRight={departuresRight}
          leftStops={leftStops}
          rightStops={rightStops}
          currentLang={currentLang}
          layout={layout}
          isLandscape
          alertState={0}
          alertComponent={alertComponent}
          alertRowSpan={alertRowSpan}
          closedStopViews={[]}
          preview={false}
        />
      </ConfigContext.Provider>,
    );

  const getRows = (column: Element) =>
    Array.from(column.children).filter(row =>
      row.classList.contains('row-with-separator'),
    );

  // Describes each rendered row as its line number, day divider or 'empty'
  const readColumns = (container: HTMLElement) =>
    Array.from(container.querySelectorAll('.grid-rows')).map(column =>
      getRows(column).map(row => {
        const dayRow = row.querySelector('.day-row');
        if (dayRow) {
          return `day: ${dayRow.textContent}`;
        }
        return row.querySelector('.grid-col.line')?.textContent ?? 'empty';
      }),
    );

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('keeps mixed rows aligned without displaying hidden codes', () => {
    const platform = { ...createDeparture('1'), showStopNumber: true };
    const stop = { ...createDeparture('2'), showStopNumber: true };
    stop.stop.platformCode = '';
    const hidden = createDeparture('3');
    hidden.stop.platformCode = 'Hidden';
    const { container } = renderColumns({
      layout: 2,
      departuresLeft: [platform, hidden, stop],
    });

    expect(container.querySelector('.platform-code')).toHaveTextContent(
      'platform-or-stop',
    );
    expect(
      Array.from(
        container.querySelectorAll('.grid-col.code'),
        el => el.textContent,
      ),
    ).toEqual(['1', '', 'H1']);
  });

  it('uses only visible codes for each continuation column heading', () => {
    const departures = ['1', '2', '3', '4', '5'].map(line => ({
      ...createDeparture(line),
      showStopNumber: true,
    }));
    departures[4].stop.platformCode = '';
    const { container } = renderColumns({
      layout: 4,
      departuresLeft: departures,
    });
    expect(
      Array.from(
        container.querySelectorAll('.platform-code'),
        el => el.textContent,
      ),
    ).toEqual(['platform', 'stop']);
  });

  it('continues departures from the left column in the right column of a single view', () => {
    const { container } = renderColumns({
      layout: 4,
      departuresLeft: ['1', '2', '3', '4', '5', '6'].map(line =>
        createDeparture(line),
      ),
    });

    expect(readColumns(container)).toEqual([
      ['1', '2', '3', '4'],
      ['5', '6', 'empty', 'empty'],
    ]);
  });

  it('adds a day divider before the first departure of the next day', () => {
    const { container } = renderColumns({
      layout: 4,
      departuresLeft: [
        createDeparture('1'),
        createDeparture('2', 1),
        createDeparture('3', 1),
      ],
    });

    expect(readColumns(container)).toEqual([
      ['1', TOMORROW_FI, '2', '3'],
      ['empty', 'empty', 'empty', 'empty'],
    ]);
  });

  it('marks the first row of a column and the row after a day divider as first', () => {
    const { container } = renderColumns({
      layout: 4,
      departuresLeft: [
        createDeparture('1'),
        createDeparture('2', 1),
        createDeparture('3', 1),
      ],
    });

    const [leftColumn] = container.querySelectorAll('.grid-rows');
    const firstFlags = getRows(leftColumn).map(
      row => row.querySelector('.separator.first') !== null,
    );
    expect(firstFlags).toEqual([true, false, true, false]);
  });

  it('moves a day divider that would be on the last row to the top of the right column', () => {
    const { container } = renderColumns({
      layout: 4,
      departuresLeft: [
        createDeparture('1'),
        createDeparture('2'),
        createDeparture('3'),
        createDeparture('4', 1),
      ],
    });

    expect(readColumns(container)).toEqual([
      ['1', '2', '3', 'empty'],
      [TOMORROW_FI, '4', 'empty', 'empty'],
    ]);
  });

  it('leaves the last row empty instead of showing a day divider when there is no next column', () => {
    const { container } = renderColumns({
      layout: 1,
      departuresLeft: [
        createDeparture('1'),
        createDeparture('2'),
        createDeparture('3'),
        createDeparture('4', 1),
      ],
    });

    expect(readColumns(container)).toEqual([['1', '2', '3', 'empty']]);
  });

  it('formats both columns of a double view independently from today', () => {
    const { container } = renderColumns({
      layout: 9,
      departuresLeft: [createDeparture('1'), createDeparture('2', 1)],
      departuresRight: [createDeparture('3', 1)],
      rightStops: [{ gtfsId: 'HSL:2', settings: {} }],
    });

    expect(readColumns(container)).toEqual([
      ['1', TOMORROW_FI, '2', 'empty'],
      [TOMORROW_FI, '3', 'empty', 'empty'],
    ]);
  });

  it('reserves alert rows from the left column and continues in the right column', () => {
    const { container } = renderColumns({
      layout: 4,
      departuresLeft: ['1', '2', '3', '4', '5'].map(line =>
        createDeparture(line),
      ),
      alertComponent: <div className="alert" />,
      alertRowSpan: 1,
    });

    expect(readColumns(container)).toEqual([
      ['1', '2', '3'],
      ['4', '5', 'empty', 'empty'],
    ]);
  });

  it('formats the day divider in the monitor language', () => {
    const { container } = renderColumns({
      layout: 4,
      departuresLeft: [createDeparture('1'), createDeparture('2', 1)],
      currentLang: 'en',
    });

    expect(readColumns(container)[0]).toEqual([
      '1',
      'day: Thursday 11.6.2026',
      '2',
      'empty',
    ]);
  });

  describe('route code column width', () => {
    const routeCodeLength = (container: HTMLElement) =>
      container
        .querySelector<HTMLElement>('.monitor-container')
        ?.style.getPropertyValue('--routecode-length');
    const departures = (...lines: string[]) =>
      lines.map(line => createDeparture(line));

    it('is sized from the longest route code on screen', () => {
      // Layout 1: 4 rows, so 12345 is not shown
      const { container } = renderColumns({
        layout: 1,
        departuresLeft: departures('1', '1234', '2', '3', '12345'),
      });
      expect(routeCodeLength(container)).toBe('4');
    });

    it('ignores departures in rows covered by an alert', () => {
      // Layout 2: 8 rows, of which the alert covers 2
      const departuresLeft = departures('1', '2', '3', '4', '5', '6', '123456');
      const withoutAlert = renderColumns({ layout: 2, departuresLeft });
      const withAlert = renderColumns({
        layout: 2,
        departuresLeft,
        alertComponent: <div className="alert" />,
        alertRowSpan: 2,
      });
      expect(routeCodeLength(withoutAlert.container)).toBe('6');
      expect(routeCodeLength(withAlert.container)).toBe('3');
    });

    it('counts the right column of a double view', () => {
      const { container } = renderColumns({
        layout: 9,
        departuresLeft: departures('1'),
        departuresRight: departures('12345'),
        rightStops: [{ gtfsId: 'HSL:2', settings: {} }],
      });
      expect(routeCodeLength(container)).toBe('5');
    });

    it('ignores a departure pushed off screen by a day divider', () => {
      const { container } = renderColumns({
        layout: 1,
        departuresLeft: [
          ...departures('1', '2'),
          createDeparture('3', 1),
          createDeparture('123456', 1),
        ],
      });
      expect(readColumns(container)).toEqual([['1', '2', TOMORROW_FI, '3']]);
      expect(routeCodeLength(container)).toBe('3');
    });

    it('counts departures continuing in the right column of a single view', () => {
      const { container } = renderColumns({
        layout: 4,
        departuresLeft: departures('1', '2', '3', '4', '12345'),
      });
      expect(routeCodeLength(container)).toBe('5');
    });

    it.each(['left', 'right'])(
      'ignores a hidden %s route column in a double view',
      side => {
        const hideLeft = side === 'left';
        const { container } = renderColumns({
          layout: 9,
          departuresLeft: departures(hideLeft ? '1234567' : '1234'),
          departuresRight: departures(hideLeft ? '1234' : '1234567'),
          leftStops: [
            { gtfsId: 'HSL:1', settings: { showRouteColumn: !hideLeft } },
          ],
          rightStops: [
            { gtfsId: 'HSL:2', settings: { showRouteColumn: hideLeft } },
          ],
        });
        expect(container.querySelectorAll('.grid-header.line')).toHaveLength(1);
        expect(container.querySelectorAll('.grid-col.line')).toHaveLength(1);
        expect(container.querySelector('.grid-col.line')).toHaveTextContent(
          /^1234$/,
        );
        expect(routeCodeLength(container)).toBe('4');
      },
    );
  });
});
