import { setDate } from '../time';
import { IDeparture } from '../ui/MonitorRow';

export interface IDepartureRow {
  departure: IDeparture | null;
  dayDivider: Date | null;
  isFirst: boolean;
}

const isSameDate = (departure: IDeparture, nextDay: Date) => {
  if (!departure) {
    return false;
  }
  const depDate = new Date(
    (departure.realtimeDeparture + departure.serviceDay) * 1000,
  );

  return depDate.getDate() === nextDay.getDate();
};

/*
  Formats rows for a single column
  Returns a list of rows, date of last row and the index of remaining departures
*/
const formatSingleColumnData = (
  departures: IDeparture[],
  nRows: number,
  date: number,
  departuresIndex: number,
) => {
  let lastWasDayDivider = false;
  const rows: IDepartureRow[] = Array(nRows)
    .fill(null)
    .map((_, rowIndex) => {
      const departure = departures[departuresIndex];
      const isFirst = rowIndex === 0 || lastWasDayDivider;
      const isLastRow = rowIndex === nRows - 1;
      if (departure) {
        if (isSameDate(departure, setDate(date))) {
          departuresIndex++;
          lastWasDayDivider = false;
          return { departure, dayDivider: null, isFirst };
        } else if (!isLastRow) {
          // if next departure is on a different day, add day divider
          // unless it's the last row of the column
          date++;
          lastWasDayDivider = true;
          return {
            departure: null,
            dayDivider: setDate(date),
            isFirst,
          };
        }
      }
      // if no more departures, return empty rows
      lastWasDayDivider = false;
      return { departure: null, dayDivider: null, isFirst };
    });
  return { rows, date, departuresIndex };
};

/*
  Distributes departures into the rows shown on the monitor, inserting day
  dividers. In a double view the right column has its own departures,
  otherwise the right column continues where the left one ends.
*/
export const getDepartureRows = (
  departuresLeft: IDeparture[],
  departuresRight: IDeparture[],
  leftColumnSize: number,
  rightColumnSize: number,
  isDoubleView?: boolean,
) => {
  const left = formatSingleColumnData(departuresLeft, leftColumnSize, 0, 0);
  const { rows: rightRows } = isDoubleView
    ? formatSingleColumnData(departuresRight, rightColumnSize, 0, 0)
    : formatSingleColumnData(
        departuresLeft,
        rightColumnSize,
        left.date,
        left.departuresIndex,
      );
  return { leftRows: left.rows, rightRows };
};
