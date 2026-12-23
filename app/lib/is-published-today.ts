const SHANGHAI_TIME_ZONE = 'Asia/Shanghai';
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

export function shanghaiCalendarDate(value: Date): string | null {
  if (Number.isNaN(value.getTime())) return null;

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: SHANGHAI_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
  const year = part('year');
  const month = part('month');
  const day = part('day');
  return year && month && day ? `${year}-${month}-${day}` : null;
}

export function formatPublishDateYmd(value: unknown): string {
  if (value instanceof Date) return shanghaiCalendarDate(value) || '';
  if (typeof value !== 'string' || !value.trim()) return '';

  const input = value.trim();
  const dateOnly = DATE_ONLY.exec(input);
  if (dateOnly) return `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`;
  return shanghaiCalendarDate(new Date(input)) || '';
}

export function isPublishedToday(value: unknown, now: Date = new Date()): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;

  const input = value.trim();
  const dateOnly = DATE_ONLY.exec(input);
  const publishedDay = dateOnly
    ? `${dateOnly[1]}-${dateOnly[2]}-${dateOnly[3]}`
    : shanghaiCalendarDate(new Date(input));
  const today = shanghaiCalendarDate(now);

  return publishedDay !== null && today !== null && publishedDay === today;
}
