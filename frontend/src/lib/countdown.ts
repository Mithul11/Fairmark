import type { T } from './prefs';

/** Where a day falls in the bank's 30 days and the 90 that follow. Only for days 0 to 120. */
export function countdown(day: number, t: T) {
  const left = day <= 30 ? 30 - day : 120 - day;
  return {
    time: left === 0 ? t('sealLast') : left === 1 ? t('sealOne') : t('sealLeft', { n: left }),
    action: t(day <= 30 ? 'sealBank' : 'sealYou'),
  };
}
