export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getNowTimeHHMM(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

export function getMonthKey(dateISO: string): string {
  return dateISO.slice(0, 7); // YYYY-MM
}

export function parseDateISO(dateISO: string): Date {
  const [y, m, d] = dateISO.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateISO: string, delta: number): string {
  const d = parseDateISO(dateISO);
  d.setDate(d.getDate() + delta);
  return formatDateISO(d);
}

export function getLastNDays(endDateISO: string, count: number): string[] {
  const result: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    result.push(addDays(endDateISO, -i));
  }
  return result;
}

export function getWeekDatesAround(centerDateISO: string): string[] {
  const d = parseDateISO(centerDateISO);
  // Start on Monday
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(d);
  monday.setDate(d.getDate() + diffToMonday);
  const res: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday);
    cur.setDate(monday.getDate() + i);
    res.push(formatDateISO(cur));
  }
  return res;
}

const WEEKDAYS_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function getWeekdayShort(dateISO: string): string {
  return WEEKDAYS_SHORT[parseDateISO(dateISO).getDay()];
}

export function getDayNumber(dateISO: string): number {
  return Number(dateISO.slice(8, 10));
}

export function formatDateHuman(dateISO: string, todayISO = getTodayISO()): string {
  if (dateISO === todayISO) return 'Hoy';
  if (dateISO === addDays(todayISO, -1)) return 'Ayer';
  if (dateISO === addDays(todayISO, 1)) return 'Mañana';
  const d = parseDateISO(dateISO);
  const wd = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getDay()];
  return `${wd}, ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function formatShortDayMonth(dateISO: string): string {
  const d = parseDateISO(dateISO);
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
}

export function getDefaultMealSlotForTime(timeHHMM = getNowTimeHHMM()): 'B' | 'L' | 'D' | 'S' {
  const hour = Number(timeHHMM.slice(0, 2));
  if (hour >= 5 && hour < 12) return 'B';
  if (hour >= 12 && hour < 16) return 'L';
  if (hour >= 19 || hour < 5) return 'D';
  return 'S';
}
