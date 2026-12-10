import { toJalaali } from 'jalaali-js';

export type Locale = 'fa' | 'en';
export type ThemeMode = 'light' | 'dark' | 'system';

export function toPersianDigits(input: string | number): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/\d/g, (d) => map[Number(d)] ?? d);
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === 'fa' ? 'fa-IR' : 'en-US').format(value);
}

export function formatToman(amountToman: number, locale: Locale): string {
  if (amountToman === 0) {
    return locale === 'fa' ? 'رایگان' : 'Free';
  }
  const num = formatNumber(amountToman, locale);
  return locale === 'fa' ? `${num} تومان` : `${num} Toman`;
}

export function formatDateTime(isoOrDate: string | Date, locale: Locale): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '—';

  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');

  if (locale === 'fa') {
    const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const months = [
      'فروردین',
      'اردیبهشت',
      'خرداد',
      'تیر',
      'مرداد',
      'شهریور',
      'مهر',
      'آبان',
      'آذر',
      'دی',
      'بهمن',
      'اسفند',
    ];
    const dateStr = `${toPersianDigits(j.jd)} ${months[j.jm - 1]} ${toPersianDigits(j.jy)}`;
    return `${dateStr} · ${toPersianDigits(`${hh}:${mm}`)}`;
  }

  return `${d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })} · ${hh}:${mm}`;
}

export function formatDuration(seconds: number, locale: Locale): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const raw =
    hrs > 0
      ? `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
      : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  return locale === 'fa' ? toPersianDigits(raw) : raw;
}

export const COPY = {
  fa: {
    brand: 'VornRoom',
    navHome: 'خانه',
    navClasses: 'کلاس آنلاین',
    navWebinars: 'وبینار و جلسه',
    navPricing: 'قیمت‌ها',
    navHelp: 'راهنما',
    navAbout: 'درباره ما',
    startFree: 'شروع رایگان',
    signIn: 'ورود',
    dashboard: 'داشبورد',
    startSession: 'شروع جلسه',
    joinRoom: 'ورود به اتاق',
    leaveRoom: 'خروج',
    endSession: 'پایان برای همه',
    capacityLimitNote: 'برای کلاس و وبینار زنده، ظرفیت اتاق انعطاف‌پذیر است',
    tomanUnit: 'تومان',
    monthly: 'ماهانه',
    annual: 'سالانه (۲۰٪ تخفیف)',
    sandboxNotice: 'این پرداخت آزمایشی است؛ بعد از تأیید درگاه، پلن فعال می‌شود.',
    aiMachineNotice: 'این متن را هوش مصنوعی نوشته؛ قبل از پخش بخونش.',
    privacyConsentNote: 'هوش مصنوعی فقط وقتی روشن می‌شه که میزبان اجازه بده.',
  },
  en: {
    brand: 'VornRoom',
    navHome: 'Home',
    navClasses: 'Online Classes',
    navWebinars: 'Webinars & Meetings',
    navPricing: 'Pricing',
    navHelp: 'Help',
    navAbout: 'About',
    startFree: 'Start Free',
    signIn: 'Sign In',
    dashboard: 'Dashboard',
    startSession: 'Start Session',
    joinRoom: 'Join Room',
    leaveRoom: 'Leave',
    endSession: 'End for All',
    capacityLimitNote: 'Flexible room capacity for classes and live webinars',
    tomanUnit: 'Toman',
    monthly: 'Monthly',
    annual: 'Annual (20% off)',
    sandboxNotice: 'Sandbox billing — paid plans activate only after verified callback.',
    aiMachineNotice: 'AI-generated output — review before sharing.',
    privacyConsentNote: 'AI transcription and summaries run only with host consent.',
  },
} as const;
