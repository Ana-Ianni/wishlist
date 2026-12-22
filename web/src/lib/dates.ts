// Fechas "AAAA-MM-DD" para el calendario. Se calculan en UTC para que no las corra el horario.
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);

export function addDaysIso(iso: string, days: number): string {
  const d = utc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

// Mismo día en otro mes; si no existe (31 → abril), el último de ese mes.
export function addMonthsIso(iso: string, months: number): string {
  const [y, m, day] = iso.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
  return toIso(new Date(Date.UTC(y, m - 1 + months, Math.min(day, last))));
}

export const monthOf = (iso: string) => iso.slice(0, 7);

// Lunes = 0 … domingo = 6.
export const weekdayOf = (iso: string) => (utc(iso).getUTCDay() + 6) % 7;

// Semanas del mes "AAAA-MM", con lunes primero y null en los huecos.
export function monthWeeks(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const cells: (string | null)[] = Array.from({ length: weekdayOf(first) }, () => null);
  for (let day = first; monthOf(day) === month; day = addDaysIso(day, 1)) cells.push(day);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  utc(iso).toLocaleDateString('es-AR', { ...options, timeZone: 'UTC' });

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "Vie 20 nov 2026".
export function fieldDate(iso: string): string {
  const part = (o: Intl.DateTimeFormatOptions) => format(iso, o).replace('.', '');
  return capital(`${part({ weekday: 'short' })} ${Number(iso.slice(8))} ${part({ month: 'short' })} ${iso.slice(0, 4)}`);
}

// "viernes, 20 de noviembre de 2026", para lectores de pantalla.
export const spokenDate = (iso: string) => format(iso, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

// "Noviembre 2026".
export const monthTitle = (month: string) => capital(`${format(`${month}-01`, { month: 'long' })} ${month.slice(0, 4)}`);
