export const SECONDS_PER_DAY = 15;
export const DAYS_PER_WEEK = 7;
export const DAYS_PER_MONTH = 28;
export const DAYS_PER_YEAR = 12 * DAYS_PER_MONTH;
export const days = (value: number) => value * SECONDS_PER_DAY;
export const SECONDS_PER_YEAR = days(DAYS_PER_YEAR);
export const HOUSE_RECOVERY_SECONDS = days(4);
export const GESTATION = days(12);
export const JUVENILE = days(24);
export const POSTPARTUM = days(20);
export const BREEDING_INTERVAL = GESTATION + POSTPARTUM;
export const animalJuvenileAge = (_kind?: unknown) => JUVENILE;
export function calendarLifeCycle<
  T extends { gestation: number; juvenile: number; breedRecovery: number },
>(traits: T): T {
  return Object.assign(traits, {
    gestation: GESTATION,
    juvenile: JUVENILE,
    breedRecovery: BREEDING_INTERVAL,
  });
}
const plural = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n >= 2 && n <= 4 ? few : many}`;
export function formatDuration(seconds: number) {
  const total = Math.ceil(Math.max(0, Number.isFinite(seconds) ? seconds : 0) / SECONDS_PER_DAY);
  if (total < DAYS_PER_WEEK) return plural(total, 'den', 'dny', 'dní');
  const unit = total < DAYS_PER_MONTH ? DAYS_PER_WEEK : DAYS_PER_MONTH,
    n = Math.floor(total / unit);
  const label =
    unit === DAYS_PER_WEEK
      ? plural(n, 'týden', 'týdny', 'týdnů')
      : plural(n, 'měsíc', 'měsíce', 'měsíců');
  return total % unit ? `víc než ${label}` : label;
}
export function formatDate(seconds: number) {
  const total = Math.floor(Math.max(0, Number.isFinite(seconds) ? seconds : 0) / SECONDS_PER_DAY);
  const year = Math.floor(total / DAYS_PER_YEAR) + 1;
  const date = `${Math.floor((total % DAYS_PER_YEAR) / DAYS_PER_MONTH) + 1}. měsíc, ${Math.floor((total % DAYS_PER_MONTH) / DAYS_PER_WEEK) + 1}. týden, ${(total % DAYS_PER_WEEK) + 1}. den`;
  return year > 1 ? `${year}. rok, ${date}` : date;
}
export class GameCalendar {
  elapsed = 0;
  advance(seconds: number) {
    if (Number.isFinite(seconds) && seconds > 0) this.elapsed += seconds;
    return formatDate(this.elapsed);
  }
  reset() {
    this.elapsed = 0;
    return formatDate(0);
  }
}
