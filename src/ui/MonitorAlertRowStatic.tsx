import React, { FC, useLayoutEffect, useRef, useState } from 'react';
import type { IAlertMessage } from '../util/alertUtils';

interface IProps {
  messages: IAlertMessage[];
  paused: boolean;
  scrolling: boolean;
  onOverflow: (overflow: boolean) => void;
}

const interval = 5000;

const MonitorAlertRowStatic: FC<IProps> = ({
  messages,
  paused,
  scrolling,
  onOverflow,
}) => {
  const [id, setId] = useState(messages[0].id);
  const index = messages.findIndex(message => message.id === id);
  const current = messages[Math.max(0, index)];
  const elapsed = useRef(0);
  const ids = messages.map(message => message.id);
  const sequence = JSON.stringify(ids);
  const rowRef = useRef<HTMLDivElement>(null);
  const [retry, setRetry] = useState(false);

  useLayoutEffect(() => {
    if (index < 0) {
      elapsed.current = 0;
      setId(current.id);
    }
    if (paused || scrolling || messages.length === 1) {
      return;
    }
    const start = Date.now() - elapsed.current;
    const indexAt = (time: number) =>
      (Math.max(0, index) + Math.floor(time / interval)) % ids.length;
    let timer: ReturnType<typeof setTimeout>;
    const rotate = () => {
      const time = Date.now() - start;
      setId(ids[indexAt(time)]);
      timer = setTimeout(rotate, interval - (time % interval));
    };
    rotate();
    return () => {
      clearTimeout(timer);
      elapsed.current = (Date.now() - start) % interval;
    };
  }, [sequence, paused, scrolling]);

  // The message that overflowed was removed or edited, so static may fit now.
  useLayoutEffect(() => {
    if (scrolling) {
      setRetry(true);
    }
  }, [current.id, current.text]);

  useLayoutEffect(() => {
    if (!scrolling) {
      return;
    }
    const recheck = () => setRetry(true);
    window.addEventListener('resize', recheck);
    return () => window.removeEventListener('resize', recheck);
  }, [scrolling]);

  useLayoutEffect(() => {
    if (paused || (scrolling && !retry)) {
      return;
    }
    const row = rowRef.current;
    const measure = () => {
      onOverflow(
        row.scrollHeight > row.clientHeight ||
          row.scrollWidth > row.clientWidth,
      );
      setRetry(false);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(row.firstElementChild);
    return () => observer.disconnect();
  }, [current.id, paused, scrolling, retry, onOverflow]);

  if (scrolling && !retry) {
    return null;
  }
  return (
    <div className="grid-row alert static">
      <div className="grid-cols alert-row" ref={rowRef}>
        <span>{current.text}</span>
      </div>
    </div>
  );
};

export default MonitorAlertRowStatic;
