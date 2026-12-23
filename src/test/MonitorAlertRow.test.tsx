import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import { useQuery } from '@apollo/client';
import { ConfigContext, MonitorContext } from '../contexts';
import { GetDeparturesForStopsDocument } from '../generated';
import CarouselContainer from '../ui/CarouselContainer';
import CarouselDataContainer from '../ui/CarouselDataContainer';
import MonitorAlertRow from '../ui/MonitorAlertRow';

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useQuery: jest.fn(),
}));
jest.mock('../util/mqttUtils', () => ({
  getMqttTopics: () => [],
  setMqttTopics: jest.fn(),
  startMqtt: jest.fn(),
  stopMqtt: jest.fn(),
}));
jest.mock('../MonitorMapContainer', () => () => <div>Map</div>);
jest.mock('../ui/MonitorTitleBar', () => () => null);

const alert = (name: string, id = name) => ({
  id,
  alertHeaderText: name,
  alertSeverityLevel: 'WARNING',
  alertHeaderTextTranslations: [{ language: 'fi', text: `${name} FI` }],
  alertDescriptionTextTranslations: [{ language: 'sv', text: `${name} SV` }],
});

const props = {
  alerts: [alert('First'), alert('Second')],
  languages: ['sv', 'fi'],
  alertOrientation: 'static',
};

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const loopDuration = (track: Element) =>
  parseFloat(
    (track as HTMLElement).style.getPropertyValue('--alert-duration'),
  ) * 1000;

it('rotates static alerts in fi, sv, en order and wraps after the last alert', () => {
  jest.useFakeTimers();
  const { container } = render(<MonitorAlertRow {...props} />);
  expect(container.textContent).toBe('First FI');
  for (const text of ['First SV', 'Second FI', 'Second SV', 'First FI']) {
    act(() => jest.advanceTimersByTime(5000));
    expect(container.textContent).toBe(text);
  }
});

it('keeps the current static message and its deadline when the list changes', () => {
  jest.useFakeTimers();
  const row = (...names: string[]) => (
    <MonitorAlertRow
      {...props}
      languages={['fi']}
      alerts={names.map(name => alert(name))}
    />
  );
  const { container, rerender } = render(row('A', 'B'));
  act(() => jest.advanceTimersByTime(14800));
  expect(container.textContent).toBe('A FI');
  rerender(row('A', 'B', 'C'));
  expect(container.textContent).toBe('A FI');
  act(() => jest.advanceTimersByTime(200));
  expect(container.textContent).toBe('B FI');
  rerender(row('B', 'C'));
  expect(container.textContent).toBe('B FI');
  act(() => jest.advanceTimersByTime(5000));
  expect(container.textContent).toBe('C FI');
});

it('keeps the static deadline when the current or another translation is updated', () => {
  jest.useFakeTimers();
  const { container, rerender } = render(<MonitorAlertRow {...props} />);
  act(() => jest.advanceTimersByTime(4800));
  const updated = {
    ...props.alerts[0],
    alertHeaderTextTranslations: [{ language: 'fi', text: 'Updated FI' }],
    alertDescriptionTextTranslations: [{ language: 'sv', text: 'Updated SV' }],
  };
  rerender(<MonitorAlertRow {...props} alerts={[updated, props.alerts[1]]} />);
  expect(container.textContent).toBe('Updated FI');
  act(() => jest.advanceTimersByTime(200));
  expect(container.textContent).toBe('Updated SV');
});

it('counts only visible time when paused partway through a static message', () => {
  jest.useFakeTimers();
  const { container, rerender } = render(<MonitorAlertRow {...props} />);
  act(() => jest.advanceTimersByTime(3000));
  rerender(<MonitorAlertRow {...props} paused />);
  act(() => jest.advanceTimersByTime(12000));
  rerender(<MonitorAlertRow {...props} />);
  act(() => jest.advanceTimersByTime(1999));
  expect(container.textContent).toBe('First FI');
  act(() => jest.advanceTimersByTime(1));
  expect(container.textContent).toBe('First SV');
});

it('does not repeat a text that falls back to another language or is shared by alerts', () => {
  const finnishOnly = (id: string) => ({
    id,
    alertHeaderText: 'Only FI',
    alertSeverityLevel: 'WARNING',
    alertHeaderTextTranslations: [{ language: 'fi', text: 'Only FI' }],
    alertDescriptionTextTranslations: [],
  });
  const { container } = render(
    <MonitorAlertRow
      alerts={[finnishOnly('a'), finnishOnly('b'), alert('Other')]}
      languages={['en', 'fi']}
      alertOrientation="horizontal"
    />,
  );
  expect(
    Array.from(
      container.querySelectorAll('.single-alert'),
      el => el.textContent,
    ),
  ).toEqual(['Only FI', 'Other FI', 'Other']);
});

const mockAnimation = (track: Element, currentTime: number) => {
  const animation = { currentTime };
  Object.defineProperty(track, 'getAnimations', { value: () => [animation] });
  return animation;
};

it('rechecks the overflowing translation on resize without replaying earlier messages', () => {
  jest.useFakeTimers();
  jest.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(1200);
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1200);
  let fits = false;
  jest
    .spyOn(Element.prototype, 'scrollHeight', 'get')
    .mockImplementation(function (this: Element) {
      return !fits && this.textContent === 'First SV' ? 100 : 0;
    });
  const { container } = render(<MonitorAlertRow {...props} />);
  act(() => jest.advanceTimersByTime(5000));
  const track = container.querySelector('.alert-text');
  expect(track).toBeInTheDocument();
  const animation = mockAnimation(track, 7000);
  fireEvent(window, new Event('resize'));
  expect(container.querySelector('.alert-text')).toBe(track);
  expect(animation.currentTime).toBe(7000);
  fits = true;
  fireEvent(window, new Event('resize'));
  expect(container.textContent).toBe('First SV');
  act(() => jest.advanceTimersByTime(5000));
  expect(container.textContent).toBe('Second FI');
});

it('scrolls all translations when a later one overflows and retries static mode for new alerts', () => {
  jest.useFakeTimers();
  jest
    .spyOn(Element.prototype, 'scrollHeight', 'get')
    .mockImplementation(function (this: Element) {
      return this.textContent === 'First SV' ? 100 : 0;
    });
  const languages = ['sv', 'fi'];
  const { container, rerender } = render(
    <MonitorAlertRow {...props} languages={languages} />,
  );
  act(() => jest.advanceTimersByTime(5000));
  expect(container.querySelector('.horizontal .alert-text')?.textContent).toBe(
    'First FIFirst SVSecond FISecond SV',
  );
  expect(languages).toEqual(['sv', 'fi']);
  const track = container.querySelector('.alert-text');
  rerender(
    <MonitorAlertRow {...props} alerts={[alert('First'), alert('Updated')]} />,
  );
  expect(container.querySelector('.alert-text')).toBe(track);
  expect(track.textContent).toContain('Updated FI');
  rerender(<MonitorAlertRow {...props} alerts={[alert('New')]} />);
  expect(container.querySelector('.static .alert-row')?.textContent).toBe(
    'New FI',
  );
});

it('returns to static mode when the overflowing alert is shortened', () => {
  jest.useFakeTimers();
  jest
    .spyOn(Element.prototype, 'scrollHeight', 'get')
    .mockImplementation(function (this: Element) {
      return this.textContent.startsWith('Long') ? 100 : 0;
    });
  const { container, rerender } = render(
    <MonitorAlertRow {...props} alerts={[alert('Long', 'a'), alert('B')]} />,
  );
  expect(container.querySelector('.horizontal .alert-text')).not.toBeNull();
  rerender(
    <MonitorAlertRow {...props} alerts={[alert('Short', 'a'), alert('B')]} />,
  );
  expect(container.querySelector('.horizontal .alert-text')).toBeNull();
  expect(container.querySelector('.static .alert-row')).toHaveTextContent(
    'Short FI',
  );
});

it('scrolls a single-line alert only when it exceeds the available width', () => {
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(640);
  const width = jest.spyOn(Element.prototype, 'scrollWidth', 'get');
  width.mockReturnValue(640);
  const url = `https://example.org/${'a'.repeat(100)}`;
  const { container, rerender } = render(<MonitorAlertRow {...props} />);
  expect(container.querySelector('.static .alert-row')).not.toBeNull();

  width.mockReturnValue(1200);
  rerender(<MonitorAlertRow {...props} alerts={[alert(url)]} />);
  expect(container.querySelector('.horizontal .alert-text')?.textContent).toBe(
    `${url} FI${url} SV`,
  );
  width.mockReturnValue(640);
  rerender(<MonitorAlertRow {...props} />);
  fireEvent(window, new Event('resize'));
  rerender(<MonitorAlertRow {...props} alerts={[alert(url)]} />);
  expect(container.querySelector('.static .alert-row')).toHaveTextContent(url);
});

it('measures the full vertical track and separates alerts, not translations', () => {
  const word = 'a'.repeat(100);
  const height = jest
    .spyOn(Element.prototype, 'clientHeight', 'get')
    .mockReturnValue(138);
  jest
    .spyOn(Element.prototype, 'scrollHeight', 'get')
    .mockImplementation(function (this: Element) {
      return this.classList.contains('alert-text') ? 740 : 0;
    });
  const { container } = render(
    <MonitorAlertRow
      {...props}
      alerts={[alert(word), alert('Second')]}
      alertOrientation="vertical"
    />,
  );
  const track = container.querySelector<HTMLElement>('.vertical .alert-text');
  expect(Array.from(track.children, child => child.textContent)).toEqual([
    `${word} FI`,
    `${word} SV`,
    '',
    'Second FI',
    'Second SV',
  ]);
  expect(track.children[2]).toHaveClass('alert-separator');
  expect(track.style.getPropertyValue('--alert-entry')).toBe('138px');
  expect(track.style.getPropertyValue('--alert-distance')).toBe('740px');
  height.mockReturnValue(90);
  fireEvent(window, new Event('resize'));
  expect(track.style.getPropertyValue('--alert-entry')).toBe('90px');
});

it('detects static overflow on resize without ResizeObserver', () => {
  const height = jest.spyOn(Element.prototype, 'scrollHeight', 'get');
  height.mockReturnValue(0);
  const { container } = render(<MonitorAlertRow {...props} />);
  expect(container.querySelector('.static .alert-row')).toBeInTheDocument();
  height.mockReturnValue(100);
  fireEvent(window, new Event('resize'));
  expect(
    container.querySelector('.horizontal .alert-text'),
  ).toBeInTheDocument();
});

it('keeps the scrolling track across card layouts but retries static mode on viewport resize', () => {
  const height = jest.spyOn(Element.prototype, 'scrollHeight', 'get');
  height.mockReturnValue(100);
  const { container, rerender } = render(
    <MonitorAlertRow {...props} alertSpan={1} />,
  );
  const track = container.querySelector('.alert-text');
  expect(track).not.toBeNull();

  height.mockReturnValue(0);
  rerender(<MonitorAlertRow {...props} alertSpan={2} />);
  expect(container.querySelector('.alert-text')).toBe(track);

  fireEvent(window, new Event('resize'));
  expect(container.querySelector('.static .alert-row')?.textContent).toBe(
    'First FI',
  );
});

it('preserves loop position for partial updates but restarts for entirely new alerts', () => {
  const width = jest.spyOn(Element.prototype, 'scrollWidth', 'get');
  width.mockReturnValue(1200);
  const renderAlert = (...names: string[]) => (
    <MonitorAlertRow
      {...props}
      alertOrientation="horizontal"
      alerts={names.map(name => alert(name))}
    />
  );
  const { container, rerender } = render(renderAlert('First'));
  const track = () => container.querySelector<HTMLElement>('.alert-text');
  const initial = track();
  const animation = mockAnimation(initial, 35000);
  const loop = loopDuration(initial);
  rerender(renderAlert('First'));
  expect(track()).toBe(initial);
  expect(animation.currentTime).toBe(35000);
  width.mockReturnValue(2400);
  rerender(renderAlert('First', 'Second'));
  expect(track()).toBe(initial);
  expect(animation.currentTime).toBeCloseTo(35000 % loop);
  expect(track().style.getPropertyValue('--alert-distance')).toBe('2400px');
  rerender(renderAlert('Third', 'Fourth'));
  expect(track().textContent).toContain('Third FI');
  expect(animation.currentTime).toBe(0);
});

it.each(['horizontal', 'vertical'])(
  'keeps the visible %s text in place when a preceding alert disappears and returns',
  alertOrientation => {
    const vertical = alertOrientation === 'vertical';
    const size = vertical ? 370 : 640;
    jest
      .spyOn(
        Element.prototype,
        vertical ? 'scrollHeight' : 'scrollWidth',
        'get',
      )
      .mockImplementation(function (this: Element) {
        return this.querySelectorAll('span').length * size;
      });
    jest
      .spyOn(
        Element.prototype,
        vertical ? 'clientHeight' : 'clientWidth',
        'get',
      )
      .mockReturnValue(size);
    jest
      .spyOn(
        HTMLElement.prototype,
        vertical ? 'offsetTop' : 'offsetLeft',
        'get',
      )
      .mockImplementation(function (this: HTMLElement) {
        return this.previousElementSibling ? size : 0;
      });
    jest
      .spyOn(
        HTMLElement.prototype,
        vertical ? 'offsetHeight' : 'offsetWidth',
        'get',
      )
      .mockReturnValue(size);
    const renderAlerts = (...names: string[]) => (
      <MonitorAlertRow
        {...props}
        languages={['fi']}
        alertOrientation={alertOrientation}
        alerts={names.map(name => alert(name))}
      />
    );
    const { container, rerender } = render(renderAlerts('First', 'Second'));
    const track = container.querySelector('.alert-text');
    const both = loopDuration(track);
    // A quarter of the way into the second alert.
    const animation = mockAnimation(track, both * 0.75);
    rerender(renderAlerts('Second'));
    expect(animation.currentTime).toBeCloseTo(loopDuration(track) * 0.5);
    rerender(renderAlerts('First', 'Second'));
    expect(animation.currentTime).toBeCloseTo(both * 0.75);

    animation.currentTime = both * 0.25;
    rerender(renderAlerts('Second'));
    expect(animation.currentTime).toBe(0);
  },
);

it('keeps the same part of a scrolling message visible when its font shrinks', () => {
  const width = jest.spyOn(Element.prototype, 'scrollWidth', 'get');
  const textWidth = jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get');
  width.mockReturnValue(2000);
  textWidth.mockReturnValue(1600);
  jest.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockReturnValue(400);
  const { container } = render(
    <MonitorAlertRow
      {...props}
      languages={['fi']}
      alerts={[alert('Long')]}
      alertOrientation="horizontal"
    />,
  );
  const track = container.querySelector('.alert-text');
  // 400px of entry space and half of the original message have passed.
  const animation = mockAnimation(track, loopDuration(track) * 0.6);
  width.mockReturnValue(1200);
  textWidth.mockReturnValue(800);
  fireEvent(window, new Event('resize'));
  expect(animation.currentTime).toBeCloseTo((800 / 1200) * loopDuration(track));
});

const setupAlertPolls = (alertOrientation = 'horizontal') => {
  const active = (name: string, id = name) => ({
    ...alert(name, id),
    effectiveEndDate: Date.now() / 1000 + 3600,
  });
  const stop = { gtfsId: 'stop', locationType: 'STOP', mode: 'BUS' };
  const station = { gtfsId: 'station', locationType: 'STATION', mode: 'BUS' };
  const cards = [
    {
      layout: 2,
      duration: 5,
      columns: { left: { stops: [stop, station] }, right: { stops: [] } },
    },
  ];
  const stopData = (...names: string[]) => ({
    stops: [
      {
        ...stop,
        alerts: names.map(name => active(name)),
        routes: [],
        stoptimesForPatterns: [],
      },
    ],
  });
  const stationData = (...names: string[]) => ({
    stations: [
      {
        ...station,
        stops: [{ alerts: names.map(name => active(name)), routes: [] }],
        stoptimesForPatterns: [],
      },
    ],
  });
  let stops: ReturnType<typeof stopData> = { stops: [] };
  let stations: ReturnType<typeof stationData> = { stations: [] };
  if (!jest.isMockFunction(useQuery))
    throw new Error('Expected mocked useQuery');
  useQuery.mockImplementation(query => ({
    data: query === GetDeparturesForStopsDocument ? stops : stations,
  }));
  const carousel = () => (
    <ConfigContext.Provider value={{ alertOrientation, colors: {} }}>
      <MonitorContext.Provider value={{ cards, languages: ['fi'] }}>
        <CarouselDataContainer initTime={0} preview />
      </MonitorContext.Provider>
    </ConfigContext.Provider>
  );
  const { container, rerender } = render(carousel());
  const poll = (
    stopResponse: typeof stops,
    stationResponse: typeof stations,
  ) => {
    stops = stopResponse;
    stations = stationResponse;
    rerender(carousel());
  };
  const messages = () =>
    Array.from(
      container.querySelectorAll('.single-alert'),
      el => el.textContent,
    );
  return { container, poll, active, stopData, stationData, messages };
};

it('keeps scrolling when a displayed alert is updated and restarts only for new alerts', () => {
  jest.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(3200);
  const { container, poll, active, stopData, stationData } = setupAlertPolls();
  const update = (name: string, id: string) => {
    const stops = stopData();
    stops.stops[0].alerts = [active(name, id)];
    poll(stops, stationData());
  };
  update('Original', 'alert');
  const track = container.querySelector('.alert-text');
  const animation = mockAnimation(track, 15000);
  update('Updated', 'alert');
  expect(container.querySelector('.alert-text')).toBe(track);
  expect(track.textContent).toBe('Updated FI');
  expect(animation.currentTime).toBe(15000);
  update('Updated', 'other');
  expect(animation.currentTime).toBe(0);
});

it('keeps the static deadline when an alert moves between stop and station results', () => {
  jest.useFakeTimers();
  const { container, poll, stopData, stationData } = setupAlertPolls('static');
  poll(stopData('Shared'), stationData('Next'));
  act(() => jest.advanceTimersByTime(4800));
  poll(stopData(), stationData('Shared', 'Next'));
  expect(container.querySelector('.static .alert-row')).toHaveTextContent(
    'Shared FI',
  );
  act(() => jest.advanceTimersByTime(200));
  expect(container.querySelector('.static .alert-row')).toHaveTextContent(
    'Next FI',
  );
});

it('keeps the scrolling position while an alert moves between stop, route and station results', () => {
  jest.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(3200);
  const { container, poll, active, stopData, stationData, messages } =
    setupAlertPolls();
  const viaRoute = () => {
    const stops = stopData();
    stops.stops[0].routes = [{ alerts: [active('Shared')] }];
    return stops;
  };
  poll(stopData('Shared'), stationData());
  const track = container.querySelector('.alert-text');
  const animation = mockAnimation(track, 15000);
  for (const { stops, stations } of [
    { stops: stopData(), stations: stationData('Shared') },
    { stops: viaRoute(), stations: stationData('Shared') },
    { stops: viaRoute(), stations: stationData() },
    { stops: stopData('Shared'), stations: stationData('Shared') },
  ]) {
    poll(stops, stations);
    expect(container.querySelector('.alert-text')).toBe(track);
    expect(messages()).toEqual(['Shared FI']);
    expect(animation.currentTime).toBe(15000);
  }
});

it('keeps both alert sources through independent polls without repeating shared alerts', () => {
  const { container, poll, active, stopData, stationData, messages } =
    setupAlertPolls();
  expect(container.querySelector('.no-departures-text')).toBeInTheDocument();
  let stops = stopData('Stop', 'Shared');
  let stations = stationData('Shared', 'Station');
  poll(stops, stations);
  expect(messages()).toEqual(['Stop FI', 'Shared FI', 'Station FI']);
  stops = stopData();
  poll(stops, stations);
  expect(messages()).toEqual(['Shared FI', 'Station FI']);
  poll(stops, stationData('Updated'));
  expect(messages()).toEqual(['Updated FI']);
  poll(stops, { stations: [] });
  expect(messages()).toEqual([]);

  const disruption = (text: string) => ({
    ...active('Disruption', text),
    alertDescriptionTextTranslations: [{ language: 'fi', text }],
  });
  stops = stopData();
  stops.stops[0].alerts = [disruption('Route 1')];
  stations = stationData();
  stations.stations[0].stops[0].alerts = [
    disruption('Route 1'),
    disruption('Route 2'),
    disruption('Route 3'),
  ];
  poll(stops, stations);
  expect(messages()).toEqual(['Route 1', 'Route 2', 'Route 3']);
});

const renderCarousel = () => {
  const cards = [
    {
      duration: 5,
      layout: 2,
      columns: {
        left: { stops: [{ mode: 'BUS', locationType: 'STOP' }] },
        right: { stops: [] },
      },
    },
    { duration: 5, type: 'map', layout: 2 },
  ];
  const departures = cards.map(() => [[], []]);
  return render(
    <ConfigContext.Provider value={{ alertOrientation: 'static', colors: {} }}>
      <MonitorContext.Provider value={{ cards, languages: ['fi'] }}>
        <CarouselContainer
          stationDepartures={departures}
          stopDepartures={departures}
          alerts={props.alerts}
          closedStopViews={[]}
          mqttProps={{}}
          preview
        />
      </MonitorContext.Provider>
    </ConfigContext.Provider>,
  );
};

const advanceCard = () => {
  act(() => jest.advanceTimersByTime(2500));
  act(() => jest.advanceTimersByTime(2500));
};

it('rechecks overflow when the viewport resized during a map card', () => {
  jest.useFakeTimers();
  const height = jest.spyOn(Element.prototype, 'scrollHeight', 'get');
  height.mockReturnValue(100);
  const { container, getByText } = renderCarousel();
  expect(
    container.querySelector('.horizontal .alert-text'),
  ).toBeInTheDocument();
  advanceCard();
  expect(getByText('Map')).toBeInTheDocument();
  height.mockReturnValue(0);
  fireEvent(window, new Event('resize'));
  advanceCard();
  expect(container.querySelector('.static .alert-row')).toHaveTextContent(
    'First FI',
  );
});

it('pauses the same scrolling track across repeated map cards', () => {
  jest.useFakeTimers();
  jest.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(100);
  const { getByText, container } = renderCarousel();
  const track = container.querySelector<HTMLElement>('.alert-text');
  for (let cycle = 0; cycle < 2; cycle++) {
    advanceCard();
    expect(getByText('Map')).toBeInTheDocument();
    expect(track).toBeInTheDocument();
    expect(track.style.animationPlayState).toBe('paused');
    advanceCard();
    expect(container.querySelector('.alert-text')).toBe(track);
    expect(track.style.animationPlayState).toBe('running');
  }
});

it('advances static alerts across five-second map interruptions', () => {
  jest.useFakeTimers();
  const { getByText } = renderCarousel();
  expect(getByText('First FI')).toBeInTheDocument();
  advanceCard();
  expect(getByText('Map')).toBeInTheDocument();
  advanceCard();
  expect(getByText('Second FI')).toBeInTheDocument();
});
