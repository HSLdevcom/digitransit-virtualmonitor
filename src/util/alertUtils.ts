import { uniqBy } from 'lodash';
import type { IAlert } from './Interfaces';

const getTranslation = (translations, defaultValue, locale) => {
  if (!Array.isArray(translations)) {
    return defaultValue;
  }
  const translation =
    translations.find(t => t.language === locale) ||
    translations.find(t => !t.language && t.text) ||
    translations.find(t => t.language === 'en');
  return translation ? translation.text : defaultValue;
};

const getAlertText = (alert: IAlert, locale: string): string =>
  getTranslation(alert.alertDescriptionTextTranslations, '', locale) ||
  getTranslation(
    alert.alertHeaderTextTranslations,
    alert.alertHeaderText || '',
    locale,
  );

// OTP returns an alert once per affected stop, route and station, always with
// the same id, so the id identifies it across sources and polls.
export const mergeAlerts = (...sources: IAlert[][]): IAlert[] =>
  uniqBy(sources.flat(), 'id');

export interface IAlertMessage {
  id: string;
  text: string;
  language: string;
}

const languageOrder = ['fi', 'sv', 'en'];
const byLanguage = (language: string) => {
  const index = languageOrder.indexOf(language);
  return index < 0 ? languageOrder.length : index;
};

/**
 * Returns the visible messages grouped by alert and ordered fi, sv, en. A text
 * that is already shown is not repeated, e.g. when a missing translation falls
 * back to another language or two alerts say the same thing.
 */
export const getAlertMessages = (
  alerts: IAlert[],
  languages: string[],
): IAlertMessage[][] => {
  const shown = new Set<string>();
  const ordered = [...languages].sort((a, b) => byLanguage(a) - byLanguage(b));
  return alerts
    .map(alert => {
      const locales =
        alert.alertDescriptionTextTranslations ||
        alert.alertHeaderTextTranslations
          ? ordered
          : ['fi'];
      return locales
        .map(language => ({
          id: `${alert.id}:${language}`,
          language,
          text: getAlertText(alert, language),
        }))
        .filter(({ text }) => {
          if (!text || shown.has(text)) {
            return false;
          }
          shown.add(text);
          return true;
        });
    })
    .filter(group => group.length > 0);
};
