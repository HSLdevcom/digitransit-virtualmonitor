/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { FC, useContext } from 'react';
import MonitorRow, { IDeparture } from './MonitorRow';
import cx from 'classnames';
import { formatDate, formattedDateTimeFromSeconds } from '../time';
import { getLayout, getRouteCodeColumnLength } from '../util/getResources';
import { getDepartureRows } from '../util/departureRows';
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
  alertComponent: any;
  alertRowSpan: number;
  showMinutes?: number;
  closedStopViews: Array<IClosedStop>;
  preview: boolean;
}

const isWithoutRouteColumn = (stops: Array<any>) =>
  stops.length > 0 && stops.every(s => s.settings?.showRouteColumn === false);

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
    />
  ));
  const headers = (
    columns: number,
    stops: Array<any>,
    withoutRouteColumn: boolean,
  ) => {
    const withStopCode = stops.some(s => s.settings?.showStopNumber);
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
            { 'with-stop-code': withStopCode },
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
          {withStopCode && (
            <div className={cx('grid-header', 'platform-code')}>
              {t('platform-or-stop', { lng: currentLang })}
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
        className={cx('grid', {
          portrait: !isLandscape,
          'two-cols': withTwoColumns,
        })}
      >
        {headers(leftColumnCount, leftStops, leftWithoutRouteColumn)}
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
          {!isClosedStopOnLeft && !noKnownDeparturesLeft ? (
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
      {isLandscape && rightColumnCount > 0 && (
        <>
          <div className="divider" />
          {true && (
            <div className={cx('grid', { 'two-cols': withTwoColumns })}>
              {headers(
                rightColumnCount,
                isDoubleView ? rightStops : leftStops,
                rightWithoutRouteColumn,
              )}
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
