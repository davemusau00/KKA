export const NAIROBI_TIME_ZONE = 'Africa/Nairobi';

const localParts = new Intl.DateTimeFormat('en-KE', {
  timeZone: NAIROBI_TIME_ZONE,
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export function nairobiDateTimeInput(instant: string | Date = new Date()): string {
  const parts = Object.fromEntries(localParts.formatToParts(new Date(instant)).map(part => [part.type, part.value]));
  return `${parts.year.padStart(4, '0')}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function nairobiDate(instant: string | Date = new Date()): string {
  return nairobiDateTimeInput(instant).slice(0, 10);
}

export function parseNairobiDateTime(value: string): string {
  const invalid = () => new Error('Enter a valid date and time in Nairobi time.');
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw invalid();
  const wallTime = Date.parse(`${value}:00Z`);
  if (!Number.isFinite(wallTime)) throw invalid();
  const projectedWallTime = Date.parse(`${nairobiDateTimeInput(new Date(wallTime))}:00Z`);
  const zoneOffset = projectedWallTime - wallTime;
  const instant = new Date(wallTime - zoneOffset);
  if (nairobiDateTimeInput(instant) !== value) throw invalid();
  return instant.toISOString();
}

export function nairobiTimeLabel(instant: string): string {
  return nairobiDateTimeInput(instant).slice(11);
}
