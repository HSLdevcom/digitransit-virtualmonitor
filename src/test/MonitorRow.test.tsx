import React from 'react';
import { render } from '@testing-library/react';
import { Router, MemoryRouter } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import MonitorRow from '../ui/MonitorRow';
import { departure, stop } from './data/monitor';
import { ConfigContext } from '../contexts';

const defaultProps = {
  alertState: 0,
  currentLang: 'fi',
  dayForDivider: undefined,
  departure: departure,
  isFirst: true,
  isTwoRow: false,
  showMinutes: 15,
  showVia: true,
  stops: [stop],
  withTwoColumns: false,
  withoutRouteColumn: false,
};

const mockConfig = {
  useTilde: true,
  lineCodeMaxLength: 7,
  alertIcon: 'alert',
};

const withContext = prps => {
  return (
    <ConfigContext.Provider value={mockConfig}>
      <MonitorRow {...prps} />
    </ConfigContext.Provider>
  );
};

it('should render a row correctly', () => {
  const { container } = render(withContext(defaultProps));
  // destination
  expect(
    container.getElementsByClassName('destination-row')[0]?.innerHTML,
  ).toEqual('Jyväskylä');
  // shortName
  expect(
    container.getElementsByClassName('grid-col line')[0]?.innerHTML,
  ).toEqual('123');
  // time,
  expect(
    container.getElementsByClassName('grid-col time')[0]?.innerHTML.length,
  ).toBeGreaterThan(0);
});

it('should render a cancelled departure with the text cancelled', () => {
  const dep = {
    ...departure,
    realtimeState: 'CANCELED',
  };

  const props = {
    ...defaultProps,
    departure: dep,
    alertState: 1,
  };

  const { container } = render(withContext(props));
  expect(
    container.getElementsByClassName('cancelled-row')[0]?.innerHTML,
  ).toEqual('cancelled');
});

it('should render a cancelled departure with alert icon and destination', () => {
  const dep = {
    ...departure,
    realtimeState: 'CANCELED',
  };

  const props = {
    ...defaultProps,
    departure: dep,
  };

  const { container } = render(withContext(props));

  expect(
    container.getElementsByClassName('destination-row')[0]?.innerHTML,
  ).toEqual('Jyväskylä');
  expect(
    container.getElementsByClassName('grid-col destination')[0]?.children[0]
      .nodeName,
  ).toEqual('SPAN');
});

it('should do show tilde when realtime is off', () => {
  const dep = {
    ...departure,
    realtime: false,
  };

  const props = {
    ...defaultProps,
    departure: dep,
  };

  const { container } = render(withContext(props));
  expect(
    container.getElementsByClassName('grid-col time')[0]?.innerHTML,
  ).toContain('~');
});

it('should show the stop code when a departure does not have a platform code', () => {
  const dep = {
    ...departure,
    realtime: false,
  };

  const props = {
    ...defaultProps,
    departure: dep,
  };

  const { container } = render(withContext(props));

  expect(
    container.getElementsByClassName('grid-col code')[0]?.innerHTML,
  ).toContain('H1234');
});

// getRouteCodeColumnWidth sizes the column only for codes rendered as text,
// so these rules must match the ones it uses.
describe('line column', () => {
  const renderLine = (shortName: string | undefined, props = {}) =>
    render(
      <ConfigContext.Provider value={{ ...mockConfig, colors: {} }}>
        <MonitorRow
          {...defaultProps}
          {...props}
          departure={{
            ...departure,
            trip: {
              ...departure.trip,
              route: { ...departure.trip.route, shortName },
            },
          }}
        />
      </ConfigContext.Provider>,
    );

  it('renders a code of lineCodeMaxLength characters as text', () => {
    const { container } = renderLine('1234567');
    const line = container.querySelector('.grid-col.line');
    expect(line).toHaveTextContent('1234567');
    expect(line).toHaveClass('len7');
    expect(line).not.toHaveClass('icon');
  });

  it('renders a code longer than lineCodeMaxLength as a vehicle icon', () => {
    const { container } = renderLine('12345678');
    const line = container.querySelector('.grid-col.line');
    expect(line).toHaveClass('icon');
    expect(line).not.toHaveTextContent('12345678');
  });

  it.each([undefined, ''])(
    'renders a vehicle icon when the code is %p',
    shortName => {
      const { container } = renderLine(shortName);
      const lines = container.querySelectorAll('.grid-col.line');
      expect(lines).toHaveLength(1);
      expect(lines[0]).toHaveClass('icon');
    },
  );

  it('renders trailing letters separately and counts them in the length', () => {
    const { container } = renderLine('550B');
    const line = container.querySelector('.grid-col.line');
    expect(line).toHaveClass('len4');
    expect(line?.firstChild?.textContent).toBe('550');
    expect(line?.querySelector('.line-letter')).toHaveTextContent('B');
  });

  it('does not split a code that starts with a letter', () => {
    const { container } = renderLine('M1');
    const line = container.querySelector('.grid-col.line');
    expect(line).toHaveTextContent('M1');
    expect(line?.querySelector('.line-letter')).toBeNull();
  });

  it('omits the line column when the route column is hidden', () => {
    const { container } = renderLine('123', { withoutRouteColumn: true });
    expect(container.querySelector('.grid-col.line')).toBeNull();
    expect(container.querySelector('.grid-row')).toHaveClass(
      'without-route-column',
    );
  });
});

describe('intermediate stops', () => {
  const tripStop = (id: string) => ({ ...stop, gtfsId: id });
  const viaDeparture = {
    ...departure,
    stop: tripStop('matka:A'),
    stops: [
      tripStop('matka:A'),
      tripStop('matka:FSR:Quay:33714'),
      tripStop('matka:unknown'),
      tripStop('matka:FSR:Quay:33732'),
      tripStop('matka:FSR:Quay:28697'),
      tripStop('matka:FSR:Quay:28591'),
    ],
  };
  const renderWith = (config, dep) =>
    render(
      <ConfigContext.Provider value={{ ...mockConfig, ...config }}>
        <MonitorRow {...defaultProps} departure={dep} />
      </ConfigContext.Provider>,
    );

  it('renders mapped stops, collapsing duplicates and skipping the last stop', () => {
    const { container } = renderWith({ showViaStops: true }, viaDeparture);
    const first = container.querySelector('.intermediate-stops-text span');
    expect(first?.textContent).toContain('Hanko\u00A0\u00B7\u00A0Forssa');
    expect(first?.textContent).not.toContain('Fiskars');
    expect(first?.textContent).not.toContain('Hanko\u00A0\u00B7\u00A0Hanko');
  });

  it('starts after the current visit to a repeated stop', () => {
    const { stop, stops } = viaDeparture;
    const { container } = renderWith(
      { showViaStops: true },
      {
        ...viaDeparture,
        stops: [stop, stops[1], stop, stops[4], stops[5]],
        stopPositionInPattern: 2,
      },
    );
    expect(
      container.querySelector('.intermediate-stops-text span span')
        ?.textContent,
    ).toBe('Forssa');
  });

  it('keeps the regular via layout when no intermediate stops map', () => {
    const { container } = renderWith(
      { showViaStops: true },
      {
        ...viaDeparture,
        showVia: true,
        headsignfi: 'Turku via Salo',
        stops: [
          viaDeparture.stop,
          tripStop('matka:unknown'),
          tripStop('matka:B'),
        ],
      },
    );
    expect(container.querySelector('.via-destination')).toHaveTextContent(
      'Salo',
    );
    expect(container.querySelector('.destination-row')).not.toHaveClass(
      'with-intermediate-stops',
    );
  });

  it('places the stops after the via text inside the destination row', () => {
    const { container } = renderWith(
      { showViaStops: true },
      { ...viaDeparture, showVia: true, headsignfi: 'Turku via Salo' },
    );
    const row = container.querySelector('.destination-row');
    const via = row?.querySelector('.via-destination');
    const stops = row?.querySelector('.intermediate-stops-wrapper');
    expect(row?.firstChild?.textContent).toBe('Turku');
    expect(via).toHaveTextContent('Salo');
    expect(stops).not.toBeNull();
    expect(
      via?.compareDocumentPosition(stops as Node) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(row?.lastElementChild).toBe(stops);
  });

  it('places the stops after the via text on the second line in two-row mode', () => {
    const { container } = render(
      <ConfigContext.Provider value={{ ...mockConfig, showViaStops: true }}>
        <MonitorRow
          {...defaultProps}
          isTwoRow
          departure={{ ...viaDeparture, headsignfi: 'Turku via Salo' }}
        />
      </ConfigContext.Provider>,
    );
    const via = container.querySelector('.destination > .via-destination');
    expect(container.querySelector('.destination-row')).not.toContainElement(
      container.querySelector('.intermediate-stops-wrapper') as HTMLElement,
    );
    expect(via?.firstChild?.textContent).toContain('Salo');
    expect(via?.lastElementChild).toHaveClass('intermediate-stops-wrapper');
  });

  it('respects the per-stop opt-out even when the theme enables stops', () => {
    const { container } = renderWith(
      { showViaStops: true },
      { ...viaDeparture, showIntermediateStops: false },
    );
    expect(container.querySelector('.intermediate-stops-wrapper')).toBeNull();
    expect(container.querySelector('.with-intermediate-stops')).toBeNull();
  });

  it('shows a static single copy when the list fits', () => {
    const rect = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ width: 100 } as DOMRect);
    const client = jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(200);
    const { container } = renderWith({ showViaStops: true }, viaDeparture);
    rect.mockRestore();
    client.mockRestore();
    const track = container.querySelector('.intermediate-stops-text');
    expect(track?.classList.contains('scrolling')).toBe(false);
    expect(track?.children).toHaveLength(1);
  });

  it('scrolls when the text would reach the fading edge', () => {
    const rect = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ width: 190 } as DOMRect);
    const client = jest
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockReturnValue(200);
    const { container } = renderWith({ showViaStops: true }, viaDeparture);
    rect.mockRestore();
    client.mockRestore();
    const track = container.querySelector('.intermediate-stops-text');
    expect(track?.classList.contains('scrolling')).toBe(true);
  });

  it('scrolls with repeated copies when the list overflows', () => {
    const spy = jest
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue({ width: 500 } as DOMRect);
    const { container } = renderWith({ showViaStops: true }, viaDeparture);
    spy.mockRestore();
    const track = container.querySelector('.intermediate-stops-text');
    expect(track?.classList.contains('scrolling')).toBe(true);
    expect(track?.children.length).toBeGreaterThan(1);
  });

  it('renders nothing when showViaStops is off', () => {
    const { container } = renderWith({}, viaDeparture);
    expect(container.querySelector('.intermediate-stops-wrapper')).toBeNull();
  });

  it('renders nothing when the current stop is not on the trip', () => {
    const { container } = renderWith(
      { showViaStops: true },
      { ...viaDeparture, stop: tripStop('matka:other') },
    );
    expect(container.querySelector('.intermediate-stops-wrapper')).toBeNull();
  });
});
