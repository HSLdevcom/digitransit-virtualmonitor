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

describe('intermediate stops', () => {
  const tripStop = (id: string) => ({ ...stop, gtfsId: id });
  const viaDeparture = {
    ...departure,
    stop: tripStop('matka:A'),
    stops: [
      tripStop('matka:A'),
      tripStop('matka:FSR:Quay:33714'),
      tripStop('matka:FSR:Quay:33732'),
      tripStop('matka:unknown'),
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
