export interface ApiMeta {
  requestId: string;
  timestamp: string;
  pagination?: {
    total: number;
    limit: number;
    offset: number;
    hasMore: boolean;
    nextCursor?: string | null;
  };
}

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: ApiMeta;
}

export interface ApiFieldError {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    fieldErrors?: ApiFieldError[];
  };
  meta: {
    requestId: string;
    timestamp: string;
  };
}

export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '');
  let national = digits;
  if (digits.length === 12 && digits.startsWith('91')) {
    national = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    national = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(national) && !/^\d{10}$/.test(national)) {
    return null;
  }
  if (!/^\d{10}$/.test(national)) {
    return null;
  }
  return `+91${national}`;
}

export function stripIndianPrefix(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits.slice(0, 10);
}

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const digits = stripIndianPrefix(phone);
  if (digits.length < 4) return '****';
  return `+91 ******${digits.slice(-4)}`;
}

export function maskEmail(email: string | null | undefined): string {
  if (!email) return '';
  const [local, domain] = email.split('@');
  if (!local || !domain) return '***';
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new Error('Invalid INR amount');
  }
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number | string | bigint): number {
  const value = typeof paise === 'bigint' ? Number(paise) : Number(paise);
  if (!Number.isFinite(value)) return 0;
  return value / 100;
}

export function formatInrFromPaise(paise: number | string | bigint): string {
  const rupees = paiseToRupees(paise);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}

export function formatIstDateTime(isoUtc: string | Date): string {
  const date = typeof isoUtc === 'string' ? new Date(isoUtc) : isoUtc;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export function getLocalBusinessDate(date: Date = new Date(), timeZone = 'Asia/Kolkata'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

/**
 * Neutralize CSV / Excel formula injection by prefixing leading =, +, -, @, tab, or CR
 * and escaping double quotes per RFC 4180.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function toSafeCsv(headers: string[], rows: Array<Record<string, unknown>>): string {
  const headerLine = headers.map((h) => escapeCsvCell(h)).join(',');
  const lines = rows.map((row) => headers.map((h) => escapeCsvCell(row[h])).join(','));
  return [headerLine, ...lines].join('\r\n');
}
