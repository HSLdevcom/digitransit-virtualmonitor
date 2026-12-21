import React, { FC, useEffect, useLayoutEffect, useRef, useState } from 'react';

interface IProps {
  texts: string[];
  onOverflow: () => void;
}

const MonitorAlertRowStatic: FC<IProps> = ({ texts, onOverflow }) => {
  const [current, setCurrent] = useState(0);
  const rowRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (texts.length < 2) {
      return undefined;
    }
    const id = setInterval(() => {
      setCurrent(index => (index + 1) % texts.length);
    }, 5000);
    return () => clearInterval(id);
  }, [texts.length]);

  useLayoutEffect(() => {
    const row = rowRef.current;
    const measure = () => {
      if (
        row.scrollHeight > row.clientHeight ||
        row.scrollWidth > row.clientWidth
      ) {
        onOverflow();
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(textRef.current);
    return () => observer.disconnect();
  }, [current, onOverflow]);

  return (
    <div className="grid-row alert static">
      <div className="grid-cols alert-row" ref={rowRef}>
        <span ref={textRef}>{texts[current]}</span>
      </div>
    </div>
  );
};

export default MonitorAlertRowStatic;
