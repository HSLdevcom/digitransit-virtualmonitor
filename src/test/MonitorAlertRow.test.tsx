import React from 'react';
import { act, fireEvent, render } from '@testing-library/react';
import MonitorAlertRow from '../ui/MonitorAlertRow';

const alert = (name: string) => ({
  alertHeaderText: name,
  alertSeverityLevel: 'WARNING',
  alertHeaderTextTranslations: [{ language: 'fi', text: `${name} FI` }],
  alertDescriptionTextTranslations: [{ language: 'sv', text: `${name} SV` }],
});

const props = {
  alerts: [alert('First'), alert('Second')],
  languages: ['sv', 'fi'],
  alertOrientation: 'static',
  preview: true,
};

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('rotates static alerts in configured language order and wraps after the last alert', () => {
  jest.useFakeTimers();
  const { container } = render(<MonitorAlertRow {...props} />);
  expect(container.textContent).toBe('First SV');
  for (const text of ['First FI', 'Second SV', 'Second FI', 'First SV']) {
    act(() => jest.advanceTimersByTime(5000));
    expect(container.textContent).toBe(text);
  }
});

it('scrolls all translations when a later one overflows and retries static mode for new alerts', () => {
  jest.useFakeTimers();
  jest
    .spyOn(Element.prototype, 'scrollHeight', 'get')
    .mockImplementation(function (this: Element) {
      return this.textContent === 'First FI' ? 100 : 0;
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
  rerender(<MonitorAlertRow {...props} alerts={[alert('New')]} />);
  expect(container.querySelector('.static .alert-row')?.textContent).toBe(
    'New SV',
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
    'First SV',
  );
});

it('keeps scrolling through identical updates and remeasures changed text before the next loop', () => {
  const width = jest.spyOn(Element.prototype, 'scrollWidth', 'get');
  width.mockReturnValue(1200);
  const renderAlert = (name: string) => (
    <MonitorAlertRow
      {...props}
      alertOrientation="horizontal"
      alerts={[alert(name)]}
    />
  );
  const { container, rerender } = render(renderAlert('First'));
  const track = () => container.querySelector<HTMLElement>('.alert-text');
  const initial = track();
  rerender(renderAlert('First'));
  expect(track()).toBe(initial);
  width.mockReturnValue(2400);
  rerender(renderAlert('Longer replacement'));
  expect(track().style.getPropertyValue('--alert-distance')).toBe('2400px');
});
