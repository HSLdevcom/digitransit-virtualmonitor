import React, { FC, MutableRefObject, useEffect, useState } from 'react';
import cx from 'classnames';
import {
  getServiceAlertDescription,
  getServiceAlertHeader,
} from '../util/alertUtils';

interface IProps {
  alerts: any;
  languages: any;
  preview: boolean;
  alertRowReference: MutableRefObject<HTMLDivElement | null>;
  onOverflow: () => void;
}

const MonitorAlertRowStatic: FC<IProps> = ({
  alerts,
  languages,
  alertRowReference,
  onOverflow,
}) => {
  const [current, setCurrent] = useState(0);
  const [alertIndex, setAlertIndex] = useState(0);
  const [langIndex, setLangIndex] = useState(0);
  const len = alerts.length * languages.length;
  useEffect(() => {
    const next = (current + 1) % len;
    const id = setTimeout(() => {
      if (langIndex === languages.length - 1) {
        const aNext = (alertIndex + 1) % alerts.length;
        setAlertIndex(aNext);
      }
      setLangIndex((langIndex + 1) % languages.length);
      setCurrent(next);
    }, 5000);
    return () => clearTimeout(id);
  }, [current]);

  const alertObject = alerts[alertIndex] || alerts[0];
  const alertText =
    getServiceAlertDescription(
      alertObject,
      languages[current % languages.length],
    ) ||
    getServiceAlertHeader(alertObject, languages[current % languages.length]);

  // Check every shown text, as later alerts or languages may be longer than the first
  useEffect(() => {
    const el = alertRowReference.current;
    if (el && el.scrollHeight > el.clientHeight) {
      onOverflow();
    }
  }, [alertText]);

  return (
    <div className={cx('grid-row', 'alert static')}>
      <div className={cx('grid-cols', 'alert-row')} ref={alertRowReference}>
        {alertText}
      </div>
    </div>
  );
};

export default MonitorAlertRowStatic;
