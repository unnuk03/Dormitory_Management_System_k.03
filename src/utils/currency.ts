/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export const CURRENCY_CODE = 'TJS' as const;
export const DEFAULT_MONTHLY_TARIFF_TJS = 3500;

export function formatAmountNumber(amount: number, locale: 'ru' | 'tj' = 'ru'): string {
  if (!Number.isFinite(amount)) {
    return '0';
  }
  const intlLocale = locale === 'tj' ? 'tg-TJ' : 'ru-RU';
  try {
    return amount.toLocaleString(intlLocale);
  } catch {
    return amount.toLocaleString('ru-RU');
  }
}

/**
 * Formats a numeric monetary value in Tajikistani somoni (TJS)
 * without converting the underlying numeric value.
 */
export function formatCurrencyTJS(amount: number, locale: 'ru' | 'tj' = 'ru'): string {
  return `${formatAmountNumber(amount, locale)} ${CURRENCY_CODE}`;
}

/**
 * Formats a receipt total with 2 decimal digits in TJS (e.g. "3 500,00 TJS").
 */
export function formatCurrencyReceiptTJS(amount: number, locale: 'ru' | 'tj' = 'ru'): string {
  if (!Number.isFinite(amount)) {
    return `0,00 ${CURRENCY_CODE}`;
  }
  const fixed = amount.toFixed(2);
  const [intPart, decPart] = fixed.split('.');
  const formattedInt = formatAmountNumber(Number(intPart), locale);
  return `${formattedInt},${decPart} ${CURRENCY_CODE}`;
}
