import React, {
  CSSProperties,
  FC,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import cx from 'classnames';
import { viaStopsMap } from '../util/viastops';
import type { IDeparture } from './MonitorRow';

const MIN_COPIES = 2;
const DIVIDER = ' ― ';
const STOP_SEPARATOR = '\u00A0\u00B7\u00A0';
const SECONDS_PER_CHAR = 0.3;
// Width of the fading edge of the destination column (see MonitorRowContainer.scss)
const FADE_WIDTH_PX = 25;

interface IProps {
  departure: IDeparture;
}

const getStopsText = (departure: IDeparture): string => {
  const tripStops = departure.stops ?? [];
  const currentStopIndex = tripStops.findIndex(
    s => s.gtfsId === departure.stop?.gtfsId,
  );
  if (currentStopIndex < 0) {
    return '';
  }
  return (
    tripStops
      .slice(currentStopIndex + 1, tripStops.length - 1)
      .map(s => viaStopsMap.get(s.gtfsId.substring(s.gtfsId.indexOf(':') + 1)))
      // Drop unknown stops and collapse consecutive stops with the same text
      .filter(
        (name, index, names): name is string =>
          !!name && name !== names[index - 1],
      )
      .join(STOP_SEPARATOR)
  );
};

/**
 * Stops between the current stop and the terminus. Shown as static text when
 * it fits the available width, otherwise as a looping marquee. The text is
 * repeated so the track is always wider than the visible area; the CSS
 * animation shifts the track by exactly one copy per loop.
 */
const IntermediateStops: FC<IProps> = ({ departure }) => {
  const text = getStopsText(departure);
  return text ? <StopsTrack text={text} /> : null;
};

const StopsTrack: FC<{ text: string }> = ({ text }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const namesRef = useRef<HTMLSpanElement>(null);
  const [overflowing, setOverflowing] = useState(false);
  const [copies, setCopies] = useState(MIN_COPIES);

  useLayoutEffect(() => {
    const measure = () => {
      if (wrapperRef.current && namesRef.current) {
        const wrapperWidth = wrapperRef.current.clientWidth;
        const textWidth = namesRef.current.getBoundingClientRect().width;
        setOverflowing(textWidth > wrapperWidth - FADE_WIDTH_PX);
        // The loop shifts the track by one copy, so the rest must still cover
        // the whole visible width.
        setCopies(
          textWidth > 0
            ? Math.max(MIN_COPIES, Math.ceil(wrapperWidth / textWidth) + 1)
            : MIN_COPIES,
        );
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, [text]);

  const unitLength = text.length + DIVIDER.length;
  const style = {
    '--scroll-copies': copies,
    '--scroll-duration': `${unitLength * SECONDS_PER_CHAR}s`,
  } as CSSProperties;

  return (
    <div className="intermediate-stops-wrapper" ref={wrapperRef}>
      <span
        className={cx('intermediate-stops-text', { scrolling: overflowing })}
        style={style}
      >
        {Array.from({ length: overflowing ? copies : 1 }, (_, i) => (
          // Only the first copy is exposed to assistive technology
          <span key={i} aria-hidden={i > 0 || undefined}>
            <span ref={i === 0 ? namesRef : undefined}>{text}</span>
            {overflowing && (
              <span className="intermediate-stops-divider" aria-hidden="true">
                {DIVIDER}
              </span>
            )}
          </span>
        ))}
      </span>
    </div>
  );
};

export default IntermediateStops;
