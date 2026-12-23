import React, { FC, useLayoutEffect, useRef, useState } from 'react';
import cx from 'classnames';
import { getAlertMessages, IAlertMessage } from '../util/alertUtils';
import type { IAlert } from '../util/Interfaces';
import MonitorAlertRowStatic from './MonitorAlertRowStatic';

interface ITrack {
  vertical: boolean;
  distance: number;
  duration: number;
  viewport: number;
  messages: Map<string, { start: number; end: number }>;
}

interface IProps {
  alerts: IAlert[];
  languages: string[];
  alertOrientation: string;
  alertSpan?: number;
  paused?: boolean;
}

const orientations = ['static', 'vertical', 'horizontal'];
const rowClasses = { 2: 'two-rows', 3: 'three-rows' };
// Font heights per second. Matches the earlier screen-width based speed on a
// 1920x1080 landscape monitor and keeps that reading pace on portrait
// monitors and in the preview.
const speed = { horizontal: 2.85, vertical: 1 };

interface IScrollingProps {
  messages: IAlertMessage[][];
  paused: boolean;
  vertical: boolean;
}

const resumeTime = (previous: ITrack, next: ITrack, time: number) => {
  if (previous.vertical !== next.vertical || !time) {
    return 0;
  }
  const offset = (time / previous.duration) * previous.distance;
  let shared = false;
  let visible = false;
  for (const [id, message] of previous.messages) {
    const inView =
      message.end > offset && message.start < offset + previous.viewport;
    visible ||= inView;
    const match = next.messages.get(id);
    if (!match) {
      continue;
    }
    shared = true;
    if (inView && next.distance) {
      // Entry padding differs for the first message. Anchor the text, not its box.
      const passed = offset - message.start;
      const length = message.end - message.start;
      const position =
        match.start +
        (passed > 0 && length > 0
          ? (passed / length) * (match.end - match.start)
          : passed);
      return (Math.max(0, position) / next.distance) * next.duration;
    }
  }
  // If the visible message disappeared, its old offset could skip the next one.
  return shared && !visible ? time : 0;
};

const ScrollingAlert: FC<IScrollingProps> = ({
  messages,
  paused,
  vertical,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const lastTrack = useRef<ITrack>();
  const messageKey = JSON.stringify(messages.flat().map(message => message.id));

  useLayoutEffect(() => {
    if (paused) {
      return;
    }
    const track = trackRef.current;

    const measure = () => {
      const viewport = vertical
        ? track.parentElement.clientHeight
        : track.clientWidth;
      if (vertical) {
        track.style.setProperty('--alert-entry', `${viewport}px`);
      }
      // A horizontal track also scrolls past the row's left padding.
      const margin = vertical
        ? 0
        : parseFloat(getComputedStyle(track.parentElement).paddingLeft || '0');
      const distance =
        (vertical ? track.scrollHeight : track.scrollWidth) + margin;
      const fontSize = parseFloat(getComputedStyle(track).fontSize) || 16;
      const seconds = Math.max(
        1,
        distance / (fontSize * speed[vertical ? 'vertical' : 'horizontal']),
      );
      const previous = lastTrack.current;
      const animation = previous && track.getAnimations?.()[0];
      track.style.setProperty('--alert-distance', `${distance}px`);
      track.style.setProperty('--alert-duration', `${seconds}s`);
      const next: ITrack = {
        vertical,
        distance,
        duration: seconds * 1000,
        viewport,
        messages: new Map(
          Array.from(track.querySelectorAll<HTMLElement>('[data-id]'), span => {
            const style = getComputedStyle(span);
            const padding = vertical ? style.paddingTop : style.paddingLeft;
            const start = vertical ? span.offsetTop : span.offsetLeft;
            return [
              span.dataset.id,
              {
                start: start + parseFloat(padding || '0'),
                end: start + (vertical ? span.offsetHeight : span.offsetWidth),
              },
            ];
          }),
        ),
      };
      if (animation && previous) {
        const time = Number(animation.currentTime) % previous.duration;
        animation.currentTime = resumeTime(previous, next, time);
      }
      lastTrack.current = next;
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    if (vertical) {
      observer.observe(track.parentElement);
    }
    // The flex track itself stays the same width when a font loads.
    for (const child of track.children) {
      observer.observe(child);
    }
    return () => observer.disconnect();
  }, [vertical, messageKey, paused]);

  return (
    <div className={cx('grid-row alert', vertical ? 'vertical' : 'horizontal')}>
      <div className="grid-cols alert-row">
        <div
          className="alert-text"
          ref={trackRef}
          style={{ animationPlayState: paused ? 'paused' : 'running' }}
        >
          {messages.map((translations, i) => (
            <React.Fragment key={translations[0].id}>
              {vertical && i > 0 && <div className="alert-separator" />}
              {translations.map(({ id, text }) => (
                <span key={id} data-id={id} className="single-alert">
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
  alerts,
  languages,
  alertOrientation,
  alertSpan,
  paused = false,
}) => {
  const [demoOrientation, setDemoOrientation] = useState<string>();
  const [overflowing, setOverflowing] = useState(false);
  const demo = process.env.NODE_ENV !== 'production';
  const configured = demoOrientation ?? alertOrientation;
  const automatic = configured === 'static';
  const orientation = automatic && overflowing ? 'horizontal' : configured;
  const messages = getAlertMessages(alerts, languages);
  if (!messages.length || !languages.length) {
    return null;
  }

  return (
    <div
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
            setOverflowing(false);
          }}
        />
      )}
      <div className="separator" />
      {automatic && (
        <MonitorAlertRowStatic
          messages={messages.flat()}
          paused={paused}
          scrolling={overflowing}
          onOverflow={setOverflowing}
        />
      )}
      {orientation !== 'static' && (
        <ScrollingAlert
          messages={messages}
          paused={paused}
          vertical={orientation === 'vertical'}
        />
      )}
    </div>
  );
};

export default MonitorAlertRow;
