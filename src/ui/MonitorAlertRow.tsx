import React, {
  FC,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import cx from 'classnames';
import {
  getServiceAlertDescription,
  getServiceAlertHeader,
} from '../util/alertUtils';
import type { IAlert } from '../util/Interfaces';
import MonitorAlertRowStatic from './MonitorAlertRowStatic';

interface IProps {
  alerts: IAlert[];
  languages: string[];
  preview: boolean;
  alertOrientation: string;
  alertSpan?: number;
}

const orientations = ['static', 'vertical', 'horizontal'];
const languageOrder = ['fi', 'sv', 'en'];
const rowClasses = { 2: 'two-rows', 3: 'three-rows', 4: 'four-rows' };

const getText = (alert: IAlert, language: string): string =>
  getServiceAlertDescription(alert, language) ||
  getServiceAlertHeader(alert, language);

interface IScrollingProps {
  messages: string[][];
  vertical: boolean;
  preview: boolean;
}

const ScrollingAlert: FC<IScrollingProps> = ({
  messages,
  vertical,
  preview,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const measure = () => {
      const distance = vertical ? track.scrollHeight : track.scrollWidth;
      // Vertical entry padding also scales with width outside the fixed preview.
      const extent = preview ? (vertical ? 370 : 640) : window.innerWidth;
      const duration = (distance / extent) * (vertical ? 30 : 8);
      track.style.setProperty('--alert-distance', `${distance}px`);
      track.style.setProperty('--alert-duration', `${Math.round(duration)}s`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    // The flex track itself stays the same width when a font loads.
    for (const child of track.children) {
      observer.observe(child);
    }
    return () => observer.disconnect();
  }, [vertical, preview]);

  return (
    <div className={cx('grid-row alert', vertical ? 'vertical' : 'horizontal')}>
      <div className="grid-cols alert-row">
        <div className="alert-text" ref={trackRef}>
          {messages.map((translations, i) => (
            <React.Fragment key={i}>
              {vertical && i > 0 && <div className="alert-separator" />}
              {translations.map((text, j) => (
                <span key={j} className="single-alert">
                  {text}
                </span>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};

const MonitorAlertRow: FC<IProps> = ({
  preview,
  alerts,
  languages,
  alertOrientation,
  alertSpan,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);
  const [demoOrientation, setDemoOrientation] = useState<string>();
  const [overflowKey, setOverflowKey] = useState<string | null>(null);
  const demo = process.env.NODE_ENV !== 'production';
  const configured = demoOrientation ?? alertOrientation;
  const texts =
    configured === 'static'
      ? alerts.flatMap(alert =>
          languages.map(language => getText(alert, language)),
        )
      : [];
  const contentKey = JSON.stringify(texts);
  const onOverflow = useCallback(
    () => setOverflowKey(contentKey),
    [contentKey],
  );
  const overflowing = configured === 'static' && overflowKey === contentKey;
  const orientation = overflowing ? 'horizontal' : configured;

  // Retry static mode when the available space changes, not on each loop.
  useLayoutEffect(() => {
    if (!overflowing || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const row = rowRef.current;
    const { clientWidth, clientHeight } = row;
    const observer = new ResizeObserver(() => {
      if (
        row.clientWidth !== clientWidth ||
        row.clientHeight !== clientHeight
      ) {
        setOverflowKey(null);
      }
    });
    observer.observe(row);
    return () => observer.disconnect();
  }, [overflowing]);

  let content;
  if (orientation === 'static') {
    content = (
      <MonitorAlertRowStatic
        key={contentKey}
        texts={texts}
        onOverflow={onOverflow}
      />
    );
  } else {
    const sorted = [...languages].sort(
      (a, b) => languageOrder.indexOf(a) - languageOrder.indexOf(b),
    );
    const messages = alerts.map(alert =>
      alert.alertDescriptionTextTranslations ||
      alert.alertHeaderTextTranslations
        ? sorted.map(language => getText(alert, language))
        : [getText(alert, 'fi')],
    );
    content = (
      <ScrollingAlert
        key={JSON.stringify(messages)}
        messages={messages}
        vertical={orientation === 'vertical'}
        preview={preview}
      />
    );
  }

  return (
    <div
      ref={rowRef}
      className={cx(
        'row-with-separator alert',
        orientation,
        rowClasses[alertSpan],
      )}
    >
      {demo && (
        <span
          className="demo-button"
          onClick={() => {
            const next =
              (orientations.indexOf(configured) + 1) % orientations.length;
            setDemoOrientation(orientations[next]);
            setOverflowKey(null);
          }}
        />
      )}
      <div className="separator" />
      {content}
    </div>
  );
};

export default MonitorAlertRow;
