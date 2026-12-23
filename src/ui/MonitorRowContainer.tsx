/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { FC, useContext, useLayoutEffect, useRef } from 'react';
import MonitorRow, { IDeparture } from './MonitorRow';
import cx from 'classnames';
import { formatDate, formattedDateTimeFromSeconds } from '../time';
import { getLayout, getRouteCodeColumnLength } from '../util/getResources';
import { getDepartureRows, IDepartureRow } from '../util/departureRows';
import { IClosedStop } from '../util/Interfaces';
import { useTranslation } from 'react-i18next';
import { stoptimeSpecificDepartureId } from '../util/monitorUtils';
import { ConfigContext } from '../contexts';

interface IProps {
  viewId: number;
  departuresLeft: Array<IDeparture>;
  departuresRight: Array<IDeparture>;
  rightStops: Array<any>;
  leftStops: Array<any>;
  currentLang: string;
  layout: any;
  isLandscape: boolean;
  alertState: number;
  alertComponent: React.ReactNode;
  paused?: boolean;
  alertRowSpan: number;
  showMinutes?: number;
  closedStopViews: Array<IClosedStop>;
  preview: boolean;
}

const isWithoutRouteColumn = (stops: Array<any>) =>
  stops.length > 0 && stops.every(s => s.settings?.showRouteColumn === false);

const getStopHeading = (rows: IDepartureRow[]) => {
  const numbered = rows.filter(row => row.departure?.showStopNumber);
  const hasPlatform = numbered.some(row => row.departure.stop?.platformCode);
  const hasStop = numbered.some(
    row => !row.departure.stop?.platformCode && row.departure.stop?.code,
  );
  if (hasPlatform && hasStop) return 'platform-or-stop';
  if (hasPlatform) return 'platform';
  if (hasStop) return 'stop';
  return null;
};

const widestCell = (cells: NodeListOf<Element>) =>
  Math.max(0, ...Array.from(cells, cell => cell.getBoundingClientRect().width));

// Each row is a separate grid. Share the widest rendered values and
// headings across all rows, including both halves of tightened views.
const useColumnWidths = () => {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const grid = ref.current;
    if (!grid) return;
    const stops = grid.querySelectorAll('.platform-code, .grid-col.code');
    const times = grid.querySelectorAll('.grid-header.time, .grid-col.time');
    const measure = () => {
      const stopWidth = widestCell(stops);
      const timeWidth = widestCell(times);
      grid.style.setProperty('--stop-width', `${stopWidth}px`);
      grid.style.setProperty('--time-width', `${timeWidth}px`);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    stops.forEach(cell => observer.observe(cell));
    times.forEach(cell => observer.observe(cell));
    return () => observer.disconnect();
  });
  return ref;
};

const MonitorRowContainer: FC<IProps> = ({
  viewId,
  departuresLeft,
  departuresRight,
  rightStops,
  leftStops,
  currentLang,
  layout,
  isLandscape,
  alertState,
  alertComponent,
  paused,
  alertRowSpan,
  showMinutes,
  closedStopViews,
  preview,
}) => {
  const [t] = useTranslation();
  const config = useContext(ConfigContext);
  const DATE_FORMAT = 'dd.MM.yyyy HH:mm';
  const { leftColumnCount, rightColumnCount, isDoubleView, tighten } =
    getLayout(layout);

  const isTighten = tighten !== undefined;
  const leftWithoutRouteColumn = isWithoutRouteColumn(leftStops);
  // In a single view, the right column continues the left column's departures.
  const rightWithoutRouteColumn = isDoubleView
    ? isWithoutRouteColumn(rightStops)
    : leftWithoutRouteColumn;
  const withTwoColumns = isLandscape && rightColumnCount > 0;
  let leftColumnCountWithAlerts = leftColumnCount;
  if (alertComponent && layout < 12) {
    leftColumnCountWithAlerts -= alertRowSpan;
  }
  const { leftRows, rightRows } = getDepartureRows(
    departuresLeft,
    departuresRight,
    leftColumnCountWithAlerts,
    rightColumnCount,
    isDoubleView,
  );
  const leftGrid = useColumnWidths();
  const rightGrid = useColumnWidths();
  const leftHeading = getStopHeading(leftRows);
  const rightHeading = getStopHeading(rightRows);
  const visibleRouteRows = [
    ...(leftWithoutRouteColumn ? [] : leftRows),
    ...(withTwoColumns && !rightWithoutRouteColumn ? rightRows : []),
  ];
  const routeCodeLength = getRouteCodeColumnLength(
    visibleRouteRows.map(row => row.departure?.trip?.route?.shortName),
    config.lineCodeMaxLength,
  );
  const formatDayDivider = (dayDivider: Date | null) =>
    dayDivider ? formatDate(dayDivider, currentLang) : undefined;

  const leftColumn = leftRows.map(({ departure, dayDivider, isFirst }, i) => (
    <MonitorRow
      key={departure ? stoptimeSpecificDepartureId(departure) : `row_l${i}`}
      departure={departure}
      isFirst={isFirst}
      showVia={
        layout < 4 ||
        layout === 12 ||
        (layout === 16 && i < 4) ||
        leftColumnCount === 4
      }
      isTwoRow={
        leftColumnCount === 4 || layout === 12 || (layout === 16 && i < 4)
      }
      withTwoColumns={withTwoColumns}
      alertState={alertState}
      stops={leftStops}
      currentLang={currentLang}
      dayForDivider={formatDayDivider(dayDivider)}
      showMinutes={showMinutes || 0}
      withoutRouteColumn={leftWithoutRouteColumn}
      withStopColumn={!!leftHeading}
    />
  ));

  const rightColumn = rightRows.map(({ departure, dayDivider, isFirst }, i) => (
    <MonitorRow
      key={departure ? stoptimeSpecificDepartureId(departure) : `row_r${i}`}
      departure={departure}
      isFirst={isFirst}
      showVia={
        layout < 4 ||
        layout === 12 ||
        (layout === 16 && i < 4) ||
        leftColumnCount === 4
      }
      isTwoRow={
        leftColumnCount === 4 || layout === 12 || (layout === 16 && i < 4)
      }
      withTwoColumns={withTwoColumns}
      alertState={alertState}
      stops={isDoubleView ? rightStops : leftStops}
      currentLang={currentLang}
      dayForDivider={formatDayDivider(dayDivider)}
      showMinutes={showMinutes || 0}
      withoutRouteColumn={rightWithoutRouteColumn}
      withStopColumn={!!rightHeading}
    />
  ));
  const headers = (
    columns: number,
    stopHeading: ReturnType<typeof getStopHeading>,
    withoutRouteColumn: boolean,
  ) => {
    return (
      <div
        className={cx(
          'grid-headers',
          `rows${isTighten ? tighten[0] : columns}`,
          {
            tightened: isTighten,
            portrait: !isLandscape,
            'two-cols': withTwoColumns,
          },
        )}
      >
        <div
          className={cx(
            'grid-row',
            { 'with-stop-code': !!stopHeading },
            { 'without-route-column': withoutRouteColumn },
          )}
        >
          {!withoutRouteColumn && (
            <div className={cx('grid-header', 'line')}>
              {t('lineId', { lng: currentLang })}
            </div>
          )}
          <div className={cx('grid-header', 'destination')}>
            {t('destination', { lng: currentLang })}
          </div>
          {stopHeading && (
            <div className={cx('grid-header', 'platform-code')}>
              {t(stopHeading, { lng: currentLang })}
            </div>
          )}
          <div className={cx('grid-header', 'time')}>
            {t('departureTime', { lng: currentLang })}
          </div>
        </div>
      </div>
    );
  };

  const closedStopIndex = closedStopViews.findIndex(s => s.viewId === viewId);
  const isClosedStopOnLeft =
    closedStopIndex !== -1 &&
    closedStopViews[closedStopIndex].column === 'left';
  const isClosedStopOnRight =
    closedStopIndex !== -1 &&
    closedStopViews[closedStopIndex].column === 'right';

  const noKnownDeparturesLeft =
    !departuresLeft.length &&
    !leftStops.every(s => s.settings?.allRoutesHidden);
  const noKnownDeparturesRight =
    !departuresRight.length &&
    !rightStops.every(s => s.settings?.allRoutesHidden);

  return (
    <div
      className={cx('monitor-container', {
        'map-paused': paused,
        preview: preview,
        portrait: !isLandscape,
        'two-cols': withTwoColumns,
        tightened: isTighten,
      })}
      style={
        {
          '--routecode-length': routeCodeLength,
        } as React.CSSProperties
      }
    >
      <div
        ref={leftGrid}
        className={cx('grid', {
          portrait: !isLandscape,
          'two-cols': withTwoColumns,
        })}
      >
        {!paused &&
          headers(leftColumnCount, leftHeading, leftWithoutRouteColumn)}
        {isTighten && departuresLeft.length > 0 && (
          <div
            className={cx('grid-rows portrait tightened', `rows${tighten[0]}`)}
          >
            {leftColumn.slice(0, tighten[0])}
          </div>
        )}
        <div
          className={cx(
            'grid-rows',
            `rows${isTighten ? tighten[1] : leftColumnCount}`,
            {
              portrait: !isLandscape,
              'two-cols': withTwoColumns,
              tightened: isTighten,
              'no-departures': isClosedStopOnLeft || noKnownDeparturesLeft,
            },
          )}
        >
          {paused ? null : !isClosedStopOnLeft && !noKnownDeparturesLeft ? (
            <>{isTighten ? leftColumn.slice(tighten[0]) : leftColumn}</>
          ) : (
            <div className="no-departures-text-container">
              <div
                className={cx('no-departures-text', {
                  'closed-stop': isClosedStopOnLeft,
                })}
              >
                {isClosedStopOnLeft
                  ? t('closedStopWithRange', {
                      lng: currentLang,
                      name: closedStopViews[closedStopIndex].name,
                      code: closedStopViews[closedStopIndex].code,
                      startTime: formattedDateTimeFromSeconds(
                        closedStopViews[closedStopIndex].startTime,
                        DATE_FORMAT,
                      ),
                      endTime: formattedDateTimeFromSeconds(
                        closedStopViews[closedStopIndex].endTime,
                        DATE_FORMAT,
                      ),
                    })
                  : t('no-departures', { lng: currentLang })}
              </div>
            </div>
          )}
          {alertComponent}
        </div>
      </div>
      {!paused && isLandscape && rightColumnCount > 0 && (
        <>
          <div className="divider" />
          {true && (
            <div
              ref={rightGrid}
              className={cx('grid', { 'two-cols': withTwoColumns })}
            >
              {headers(rightColumnCount, rightHeading, rightWithoutRouteColumn)}
              <div
                className={cx('grid-rows', `rows${rightColumnCount}`, {
                  'two-cols': withTwoColumns,
                  'no-departures':
                    isClosedStopOnRight || noKnownDeparturesRight,
                })}
              >
                {isClosedStopOnRight || noKnownDeparturesRight ? (
                  <>
                    <div className="no-departures-text-container">
                      <div
                        className={cx('no-departures-text', {
                          'closed-stop': isClosedStopOnRight,
                        })}
                      >
                        {isClosedStopOnRight
                          ? t('closedStopWithRange', {
                              lng: currentLang,
                              name: closedStopViews[closedStopIndex].name,
                              code: closedStopViews[closedStopIndex].code,
                              startTime: formattedDateTimeFromSeconds(
                                closedStopViews[closedStopIndex].startTime,
                                DATE_FORMAT,
                              ),
                              endTime: formattedDateTimeFromSeconds(
                                closedStopViews[closedStopIndex].endTime,
                                DATE_FORMAT,
                              ),
                            })
                          : t('no-departures', { lng: currentLang })}
                      </div>
                    </div>
                    {alertComponent && <div className="alert-padding"></div>}
                  </>
                ) : (
                  <>{rightColumn}</>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default MonitorRowContainer;
