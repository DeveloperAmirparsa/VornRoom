import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  FileText,
  Mic,
  PenTool,
  Search,
  ShieldCheck,
  Tag,
  ThumbsDown,
  ThumbsUp,
  Ticket,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../context/AppContext.tsx';
import { COPY, formatDateTime, formatNumber, formatToman } from '../shared/i18n.ts';
import type { PlanRecord, PublicWebinarItem, WebinarRegistrationRecord } from '../shared/types.ts';
import { VornLogoIcon } from './VornLogoIcon.tsx';

interface PublicPagesProps {
  onOpenAuth: () => void;
}

const HELP_ARTICLES = [
  {
    id: 'getting-started',
    categoryFa: 'شروع',
    categoryEn: 'Getting Started',
    titleFa: 'چطور اولین کلاس را بسازیم؟',
    titleEn: 'Launch your first live session in 30 seconds',
    bodyFa: 'وارد شوید، دکمه «شروع جلسه» را بزنید و لینک را برای شاگردها بفرستید.',
    bodyEn: 'Sign in, click Start Session from the dashboard, choose a template, and share the join link.',
  },
  {
    id: 'device-setup',
    categoryFa: 'صدا و تصویر',
    categoryEn: 'Device Setup',
    titleFa: 'تست میکروفون و حالت کم‌مصرف',
    titleEn: 'Test mic, camera, and audio-only mode',
    bodyFa: 'پیش از ورود می‌توانید صدا را تست کنید یا در اینترنت ضعیف حالت «فقط صدا» را روشن کنید.',
    bodyEn: 'Before joining, test your camera and mic level or switch on audio-only mode for slow networks.',
  },
  {
    id: 'hosting-class',
    categoryFa: 'کلاس آنلاین',
    categoryEn: 'Hosting a Class',
    titleFa: 'تخته سفید و اجازه نوشتن به شاگردها',
    titleEn: 'Multi-page whiteboard & learner permissions',
    bodyFa: 'تخته سفید برای همه هم‌زمان است. از لیست افراد می‌توانید به هر شاگرد اجازه نوشتن بدهید.',
    bodyEn: 'The multi-page whiteboard stays synced in real time. Grant or revoke drawing rights per learner.',
  },
  {
    id: 'moderation',
    categoryFa: 'مدیریت اتاق',
    categoryEn: 'Moderation',
    titleFa: 'روش‌های ورود و اتاق انتظار',
    titleEn: 'Join policies and waiting lobby',
    bodyFa: 'می‌توانید برای ورود رمز بگذارید، لینک دعوت بدهید یا افراد را از اتاق انتظار تأیید کنید.',
    bodyEn: 'Use open links, invite tokens, passcodes, account-only entry, or a host-approved waiting lobby.',
  },
  {
    id: 'recording',
    categoryFa: 'ضبط',
    categoryEn: 'Recording',
    titleFa: 'ضبط دستی جلسه و دانلود',
    titleEn: 'Manual recording and private downloads',
    bodyFa: 'ضبط فقط با زدن دکمه توسط میزبان شروع می‌شود و به همه اطلاع داده می‌شود.',
    bodyEn: 'Recording starts only when toggled manually by the host, with a clear room indicator.',
  },
  {
    id: 'billing',
    categoryFa: 'تعرفه‌ها',
    categoryEn: 'Billing',
    titleFa: 'تفاوت پلن رایگان و حرفه‌ای',
    titleEn: 'Free vs. paid entitlements in Toman',
    bodyFa: 'پلن پایه تا ۲۵ نفر رایگان است. پلن‌های حرفه‌ای و آموزشگاه ظرفیت بالاتر، ضبط، گروه‌بندی و بلیط‌فروشی وبینار دارند.',
    bodyEn: 'Free supports up to 25 seats. Paid plans unlock higher capacity, recording, breakouts, webinar ticketing, and AI credits.',
  },
  {
    id: 'troubleshooting',
    categoryFa: 'رفع مشکل',
    categoryEn: 'Troubleshooting',
    titleFa: 'اگر صدا قطع شد یا اینترنت رفت چه کنیم؟',
    titleEn: 'Mic permissions and automatic reconnects',
    bodyFa: 'دسترسی میکروفون را در مرورگر چک کنید. با وصل شدن دوباره اینترنت، خودکار وارد اتاق می‌شوید.',
    bodyEn: 'Check browser mic permissions. If network drops, the room reconnects automatically.',
  },
];

const cardReveal = {
  hidden: { opacity: 0, y: 22 },
  visible: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] as const },
  }),
};

export const PublicPages: React.FC<PublicPagesProps> = ({ onOpenAuth }) => {
  const { locale, route, navigate, firebaseUser, isGuest } = useApp();
  const t = COPY[locale];
  const path = route.split('?')[0];
  const isFa = locale === 'fa';
  const DirArrow = isFa ? ArrowLeft : ArrowRight;

  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'annual'>('monthly');
  const [helpQuery, setHelpQuery] = useState('');
  const [helpCategory, setHelpCategory] = useState('all');
  const [feedbackSent, setFeedbackSent] = useState<Record<string, boolean>>({});
  const [contactState, setContactState] = useState({ name: '', email: '', organization: '', message: '' });
  const [contactStatus, setContactStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  // Public Webinars Catalog, Registration, Toman Checkout & Ticket Lookup
  const [webinars, setWebinars] = useState<PublicWebinarItem[]>([]);
  const [webinarsLoading, setWebinarsLoading] = useState(false);
  const [ticketLookupCode, setTicketLookupCode] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const [checkoutWebinar, setCheckoutWebinar] = useState<PublicWebinarItem | null>(null);
  const [checkoutStep, setCheckoutStep] = useState<'details' | 'gateway' | 'ticket'>('details');
  const [selectedTicketId, setSelectedTicketId] = useState<string>('');
  const [regQty, setRegQty] = useState(1);
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regOrgName, setRegOrgName] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [promoSummary, setPromoSummary] = useState<{
    couponCode: string | null;
    subtotalToman: number;
    discountToman: number;
    totalPaidToman: number;
  } | null>(null);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [checkoutSubmitting, setCheckoutSubmitting] = useState(false);
  const [gatewayInfo, setGatewayInfo] = useState<{
    provider: string;
    paymentRef: string;
    amountToman: number;
  } | null>(null);
  const [issuedPass, setIssuedPass] = useState<{
    registration: WebinarRegistrationRecord;
    webinarTitle: string;
    orgName: string;
    joinUrl: string | null;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    // Plans are only rendered on /pricing; do not pay for this request on the landing
    // page, /classes, /webinars, /help or /about.
    if (path !== '/pricing') return;
    let cancelled = false;
    fetch('/api/public/plans')
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && Array.isArray(d.plans)) setPlans(d.plans);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setPlansLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  const openCheckoutForWebinar = (w: PublicWebinarItem) => {
    setCheckoutWebinar(w);
    setCheckoutStep('details');
    setSelectedTicketId(w.tickets[0]?.id || '');
    setRegQty(1);
    setPromoInput('');
    setPromoSummary(null);
    setPromoMsg(null);
    setCheckoutError(null);
    setGatewayInfo(null);
    setIssuedPass(null);
  };

  useEffect(() => {
    if (path !== '/webinars') return;
    setWebinarsLoading(true);
    const qs = route.includes('?') ? route.split('?')[1] : window.location.search.replace(/^\?/, '');
    const eventParam = new URLSearchParams(qs).get('event');

    fetch('/api/public/webinars')
      .then((r) => r.json())
      .then(async (d) => {
        const list: PublicWebinarItem[] = Array.isArray(d.webinars) ? d.webinars : [];
        setWebinars(list);
        if (eventParam) {
          const found = list.find((item) => item.id === eventParam);
          if (found) {
            openCheckoutForWebinar(found);
          } else {
            const det = await fetch(`/api/public/webinars/${eventParam}`);
            if (det.ok) {
              const detJson = await det.json();
              if (detJson.webinar) openCheckoutForWebinar(detJson.webinar);
            }
          }
        }
      })
      .catch(() => {})
      .finally(() => setWebinarsLoading(false));
  }, [path, route]);

  const startAction = () => {
    if (firebaseUser && !isGuest) navigate('/dashboard');
    else onOpenAuth();
  };

  const applyPromoCode = async () => {
    if (!checkoutWebinar || !selectedTicketId) return;
    setPromoMsg(null);
    setCheckoutError(null);
    try {
      const resp = await fetch(`/api/public/webinars/${checkoutWebinar.id}/validate-coupon`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: selectedTicketId,
          quantity: regQty,
          couponCode: promoInput.trim(),
        }),
      });
      const d = await resp.json();
      if (!resp.ok) {
        setPromoSummary(null);
        setPromoMsg(d.error || (isFa ? 'کد تخفیف معتبر نیست.' : 'Invalid coupon code.'));
        return;
      }
      setPromoSummary({
        couponCode: d.couponCode,
        subtotalToman: d.subtotalToman,
        discountToman: d.discountToman,
        totalPaidToman: d.totalPaidToman,
      });
      if (d.couponCode) {
        setPromoMsg(
          isFa
            ? `کد ${d.couponCode} اعمال شد (${formatToman(d.discountToman, locale)} تخفیف).`
            : `Coupon ${d.couponCode} applied.`,
        );
      }
    } catch {
      setPromoMsg(isFa ? 'بررسی کد تخفیف ناموفق بود.' : 'Coupon check failed.');
    }
  };

  const submitWebinarRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutWebinar || !selectedTicketId) return;
    setCheckoutSubmitting(true);
    setCheckoutError(null);
    try {
      const resp = await fetch(`/api/public/webinars/${checkoutWebinar.id}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketId: selectedTicketId,
          quantity: regQty,
          fullName: regName.trim(),
          phone: regPhone.trim(),
          email: regEmail.trim(),
          organizationName: regOrgName.trim(),
          couponCode: promoSummary?.couponCode || promoInput.trim(),
        }),
      });
      const d = await resp.json();
      if (!resp.ok) throw new Error(d.error || 'Registration failed');

      if (d.gatewayRequired && d.gateway) {
        setGatewayInfo(d.gateway);
        setIssuedPass({
          registration: d.registration,
          webinarTitle: checkoutWebinar.title,
          orgName: checkoutWebinar.orgName,
          joinUrl: null,
        });
        setCheckoutStep('gateway');
      } else {
        setIssuedPass({
          registration: d.registration,
          webinarTitle: checkoutWebinar.title,
          orgName: checkoutWebinar.orgName,
          joinUrl: d.joinUrl,
        });
        setCheckoutStep('ticket');
        setWebinars((prev) =>
          prev.map((w) =>
            w.id === checkoutWebinar.id ? { ...w, registeredCount: w.registeredCount + regQty } : w,
          ),
        );
      }
    } catch (err: unknown) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const verifyWebinarGateway = async (outcome: 'verified' | 'failed') => {
    if (!gatewayInfo) return;
    setCheckoutSubmitting(true);
    setCheckoutError(null);
    try {
      const resp = await fetch(`/api/public/webinars/payments/${gatewayInfo.paymentRef}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outcome }),
      });
      const d = await resp.json();
      if (!resp.ok) throw new Error(d.error || 'Verification failed');
      if (outcome === 'failed' || d.registration?.paymentStatus === 'failed') {
        setCheckoutError(isFa ? 'پرداخت در درگاه ناموفق بود. دوباره تلاش کنید.' : 'Gateway payment failed.');
        return;
      }
      setIssuedPass((prev) =>
        prev
          ? {
              ...prev,
              registration: d.registration,
              joinUrl: d.joinUrl,
            }
          : null,
      );
      setCheckoutStep('ticket');
      if (checkoutWebinar) {
        setWebinars((prev) =>
          prev.map((w) =>
            w.id === checkoutWebinar.id ? { ...w, registeredCount: w.registeredCount + regQty } : w,
          ),
        );
      }
    } catch (err: unknown) {
      setCheckoutError(err instanceof Error ? err.message : 'Gateway verification error');
    } finally {
      setCheckoutSubmitting(false);
    }
  };

  const handleLookupTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = ticketLookupCode.trim().toUpperCase();
    if (!code) return;
    setLookingUp(true);
    setLookupError(null);
    try {
      const resp = await fetch(`/api/public/tickets/${encodeURIComponent(code)}`);
      const d = await resp.json();
      if (!resp.ok || !d.ticketPass) {
        setLookupError(d.error || (isFa ? 'بلیط پیدا نشد.' : 'Ticket not found.'));
        return;
      }
      setCheckoutWebinar(null);
      setIssuedPass({
        registration: d.ticketPass.registration,
        webinarTitle: d.ticketPass.webinarTitle,
        orgName: d.ticketPass.orgName,
        joinUrl: d.ticketPass.joinUrl,
      });
      setCheckoutStep('ticket');
    } catch {
      setLookupError(isFa ? 'بررسی بلیط با خطا مواجه شد.' : 'Unable to lookup ticket.');
    } finally {
      setLookingUp(false);
    }
  };

  const sendHelpFeedback = async (articleId: string, helpful: boolean) => {
    setFeedbackSent((prev) => ({ ...prev, [articleId]: true }));
    await fetch('/api/public/help-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ articleId, helpful, locale }),
    }).catch(() => {});
  };

  const submitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus('sending');
    try {
      const resp = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(contactState),
      });
      if (!resp.ok) throw new Error('Invalid contact payload');
      setContactStatus('sent');
      setContactState({ name: '', email: '', organization: '', message: '' });
    } catch {
      setContactStatus('error');
    }
  };

  if (path === '/classes') {
    return (
      <div className="fv-page-container px-4 sm:px-6 py-10 sm:py-14 space-y-14 sm:space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 flex flex-col justify-center space-y-5"
          >
            <div className="text-sm font-semibold text-[#935073] dark:text-[#F6DBC0]">
              {isFa ? 'کلاس آنلاین تعاملی' : 'Interactive Online Classes'}
            </div>
            <h1 className="text-[clamp(1.75rem,3.6vw,3.1rem)] font-bold leading-tight text-balance">
              {isFa ? 'تدریس زنده با تخته سفید و حضور و غیاب خودکار' : 'Teach live with synchronized whiteboards and attendance'}
            </h1>
            <p className="text-base text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'ساخت سریع اتاق، اشتراک فایل PDF، گروه‌بندی شاگردها و صدای شفاف حتی با اینترنت ضعیف.'
                : 'Instant room launch, PDF slide sharing, breakout rooms, and voice-first resilience.'}
            </p>
            <div>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={startAction}
                className="h-12 px-6 rounded-[14px] vd-btn-primary font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{t.startSession}</span>
                <DirArrow className="w-4 h-4" />
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-6"
          >
            <div className="h-full rounded-[28px] p-2 fv-glass">
              <picture className="block w-full h-full">
                <source
                  type="image/webp"
                  srcSet="/assets/images/usecase_online_class-480.webp 480w, /assets/images/usecase_online_class-800.webp 800w, /assets/images/usecase_online_class-1200.webp 1200w"
                  sizes="(min-width: 1024px) 560px, (min-width: 768px) 90vw, 92vw"
                />
                <img
                  src="/assets/images/usecase_online_class-1200.jpg"
                  alt={isFa ? 'کلاس آنلاین VornRoom' : 'Instructor teaching on digital pen display'}
                  width={1200}
                  height={896}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full rounded-[22px] object-cover min-h-[300px]"
                />
              </picture>
            </div>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              titleFa: '۰۱. تخته سفید چندصفحه‌ای',
              titleEn: '01. Multi-page whiteboard',
              descFa: 'قلم، شکل‌ها، متن فارسی و اجازه طراحی به شاگردها.',
              descEn: 'Pen, shapes, RTL text placement, grids, and learner edit permissions.',
            },
            {
              titleFa: '۰۲. اشتراک جزوه و فایل',
              titleEn: '02. Controlled slide sharing',
              descFa: 'نمایش PDF و عکس روی صفحه با کنترل اجازه دانلود.',
              descEn: 'Present PDFs and images with private host drafts and download toggles.',
            },
            {
              titleFa: '۰۳. حضور و غیاب دقیق',
              titleEn: '03. Server-verified attendance',
              descFa: 'ثبت زمان ورود و خروج با ساعت سرور و خروجی اکسل.',
              descEn: 'Accurate join/leave logs with CSV and XLSX export.',
            },
          ].map((card, idx) => (
            <motion.div
              key={card.titleEn}
              custom={idx}
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, amount: 0.25 }}
              variants={cardReveal}
              whileHover={{ y: -5 }}
              className="fv-glass rounded-[22px] p-6 space-y-2.5"
            >
              <h3 className="text-lg font-semibold">{isFa ? card.titleFa : card.titleEn}</h3>
              <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
                {isFa ? card.descFa : card.descEn}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    );
  }

  if (path === '/webinars') {
    const activeTier = checkoutWebinar?.tickets.find((tk) => tk.id === selectedTicketId) || null;
    const baseSubtotal = activeTier ? activeTier.priceToman * regQty : 0;
    const effectiveDiscount =
      promoSummary && promoSummary.subtotalToman === baseSubtotal ? promoSummary.discountToman : 0;
    const effectiveTotal = Math.max(0, baseSubtotal - effectiveDiscount);

    return (
      <div className="fv-page-container px-4 sm:px-6 py-10 sm:py-14 space-y-12 sm:space-y-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 flex flex-col justify-center space-y-5"
          >
            <div className="text-sm font-semibold text-[#935073] dark:text-[#F6DBC0]">
              {isFa ? 'وبینار و فروش بلیط به تومان' : 'Webinars & Toman Ticketing'}
            </div>
            <h1 className="text-[clamp(1.75rem,3.6vw,3.1rem)] font-bold leading-tight text-balance">
              {isFa ? 'ثبت‌نام، فروش بلیط و برگزاری وبینار زنده' : 'Register, ticket in Toman, and host live webinars'}
            </h1>
            <p className="text-base text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'آموزشگاه‌ها بلیط‌های پولی به تومان یا رایگان تعریف می‌کنند و شرکت‌کنندگان با کد اختصاصی وارد وبینار می‌شوند.'
                : 'Institutes issue free or Toman-priced ticket tiers with promo codes and instant room passes.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={startAction}
                className="h-12 px-6 rounded-[14px] vd-btn-primary font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{isFa ? 'ساخت وبینار و فروش بلیط' : 'Host & Sell Tickets'}</span>
                <DirArrow className="w-4 h-4" />
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55 }}
            className="lg:col-span-6"
          >
            <div className="h-full rounded-[28px] p-2 fv-glass-blue">
              <picture className="block w-full h-full">
                <source
                  type="image/webp"
                  srcSet="/assets/images/usecase_webinar_stage-480.webp 480w, /assets/images/usecase_webinar_stage-800.webp 800w, /assets/images/usecase_webinar_stage-1200.webp 1200w"
                  sizes="(min-width: 1024px) 560px, (min-width: 768px) 90vw, 92vw"
                />
                <img
                  src="/assets/images/usecase_webinar_stage-1200.jpg"
                  alt={isFa ? 'استودیو وبینار VornRoom' : 'Webinar broadcast studio desk'}
                  width={1200}
                  height={896}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full rounded-[22px] object-cover min-h-[300px]"
                />
              </picture>
            </div>
          </motion.div>
        </div>

        {/* Ticket Lookup / Recovery Bar */}
        <motion.form
          onSubmit={handleLookupTicket}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="fv-glass rounded-[22px] p-5 sm:p-6 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-[12px] vd-btn-primary inline-flex items-center justify-center shrink-0">
              <Ticket className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                {isFa ? 'پیگیری و ورود با کد بلیط' : 'Ticket Pass Lookup'}
              </h2>
              <p className="text-xs text-[var(--fv-muted)]">
                {isFa
                  ? 'قبلاً بلیط گرفته‌اید؟ کد VR خود را وارد کنید تا کارت ورود نمایش داده شود.'
                  : 'Already registered? Enter your VR ticket code to view your pass and join.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              required
              dir="ltr"
              value={ticketLookupCode}
              onChange={(e) => setTicketLookupCode(e.target.value.toUpperCase())}
              placeholder="VR-XXXXXXXX"
              className="h-11 px-4 rounded-[12px] vd-surface-input text-sm font-mono-tabular uppercase sm:w-52"
            />
            <button
              type="submit"
              disabled={lookingUp}
              className="h-11 px-5 rounded-[12px] vd-btn-primary text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {lookingUp ? (isFa ? 'در حال بررسی...' : 'Checking...') : isFa ? 'نمایش بلیط' : 'Find Ticket'}
            </button>
          </div>
          {lookupError && <div className="text-xs text-rose-500 font-medium">{lookupError}</div>}
        </motion.form>

        {/* Live Public Webinars Catalog */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold">
                {isFa ? 'وبینارها و کارگاه‌های در حال ثبت‌نام' : 'Open Webinars & Ticketed Workshops'}
              </h2>
              <p className="text-sm text-[var(--fv-muted)]">
                {isFa ? 'ثبت‌نام سریع، اعمال کد تخفیف و صدور آنی بلیط ورود.' : 'Instant registration, promo discounts, and immediate pass issuance.'}
              </p>
            </div>
          </div>

          {webinarsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-64 rounded-[24px] fv-glass animate-pulse" />
              ))}
            </div>
          ) : webinars.length === 0 ? (
            <div className="fv-glass rounded-[24px] p-10 text-center space-y-4">
              <Ticket className="w-10 h-10 text-[#935073] dark:text-[#F6DBC0] mx-auto" />
              <h3 className="text-lg font-bold">
                {isFa ? 'در حال حاضر وبینار عمومی فعالی ثبت نشده' : 'No open public webinars right now'}
              </h3>
              <p className="text-sm text-[var(--fv-muted)] max-w-md mx-auto">
                {isFa
                  ? 'اگر آموزشگاه یا مدرس هستید، از داشبورد یک جلسه بسازید و گزینه «ثبت‌نام عمومی و فروش بلیط» را فعال کنید.'
                  : 'Create a session from your dashboard and turn on Public Registration & Ticketing to list it here.'}
              </p>
              <button
                type="button"
                onClick={startAction}
                className="h-11 px-6 rounded-[12px] vd-btn-primary text-sm font-semibold cursor-pointer"
              >
                {isFa ? 'ایجاد اولین وبینار' : 'Create a Webinar'}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {webinars.map((w, idx) => {
                const prices = w.tickets.map((tk) => tk.priceToman);
                const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
                return (
                  <motion.div
                    key={w.id}
                    custom={idx}
                    initial="hidden"
                    animate="visible"
                    variants={cardReveal}
                    whileHover={{ y: -5 }}
                    className="fv-glass rounded-[24px] p-6 flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {w.orgLogoUrl ? (
                            <img
                              src={w.orgLogoUrl}
                              alt={w.orgName}
                              className="w-7 h-7 rounded-[8px] object-cover border border-[var(--fv-border)] shrink-0"
                            />
                          ) : (
                            <VornLogoIcon size="xs" />
                          )}
                          <span className="text-xs font-semibold truncate">{w.orgName}</span>
                        </div>
                        <span className="text-xs font-mono-tabular font-bold text-[#935073] dark:text-[#F6DBC0] shrink-0">
                          {minPrice === 0 ? (isFa ? 'رایگان' : 'Free') : formatToman(minPrice, locale)}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold leading-snug">{w.title}</h3>
                      {w.description && (
                        <p className="text-xs text-[var(--fv-muted)] line-clamp-2 leading-relaxed">
                          {w.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--fv-muted)] font-mono-tabular pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#935073] dark:text-[#F6DBC0]" />
                          {formatDateTime(w.scheduledFor || w.startedAt, locale)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          {formatNumber(w.registeredCount, locale)} {isFa ? 'ثبت‌نام' : 'registered'}
                        </span>
                      </div>

                      {w.tickets.length > 0 && (
                        <div className="space-y-1.5 pt-2 border-t border-[var(--fv-border)]">
                          {w.tickets.slice(0, 3).map((tk) => (
                            <div key={tk.id} className="flex items-center justify-between text-xs">
                              <span className="truncate">{isFa ? tk.titleFa : tk.titleEn}</span>
                              <span className="font-mono-tabular font-semibold shrink-0">
                                {formatToman(tk.priceToman, locale)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.98 }}
                      onClick={() => openCheckoutForWebinar(w)}
                      disabled={w.tickets.length === 0}
                      className="w-full h-11 rounded-[12px] vd-btn-primary text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Ticket className="w-4 h-4" />
                      <span>
                        {w.tickets.length === 0
                          ? isFa
                            ? 'بلیط تعریف نشده'
                            : 'No Tickets Yet'
                          : isFa
                            ? 'ثبت‌نام و دریافت بلیط'
                            : 'Register & Get Ticket'}
                      </span>
                    </motion.button>
                  </motion.div>
                );
              })}
            </div>
          )}
        </section>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="fv-glass rounded-[26px] p-8 grid grid-cols-1 md:grid-cols-2 gap-8"
        >
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">{isFa ? 'پرسش و پاسخ و نظرسنجی' : 'Moderated Q&A & Live Polls'}</h3>
            <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'ارسال سوال ناشناس، رأی دادن به سوالات و نمایش زنده نتایج نظرسنجی.'
                : 'Attendees submit named or anonymous questions while live polls and quizzes update in real time.'}
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-semibold">{isFa ? 'تغییر حالت و اتاق‌های گروهی' : 'Hybrid Switching & Breakouts'}</h3>
            <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'شاگردها را در گروه‌های جداگانه بفرستید و هر زمان به اتاق اصلی برگردانید.'
                : 'Switch modes mid-session, split participants into breakout rooms, and broadcast announcements.'}
            </p>
          </div>
        </motion.div>

        {/* Webinar Checkout / Payment / Ticket Pass Modal */}
        <AnimatePresence>
          {(checkoutWebinar || issuedPass) && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center sm:p-4"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 14 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="fv-glass w-full max-w-xl rounded-t-[26px] sm:rounded-[26px] p-5 sm:p-7 pb-safe space-y-5 max-h-[90dvh] overflow-y-auto fv-palette-scroll"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-[#935073] dark:text-[#F6DBC0]">
                      {checkoutWebinar?.orgName || issuedPass?.orgName}
                    </div>
                    <h3 className="text-lg font-bold">
                      {checkoutWebinar?.title || issuedPass?.webinarTitle}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCheckoutWebinar(null);
                      setIssuedPass(null);
                    }}
                    className="h-9 w-9 rounded-[10px] fv-glass-blue inline-flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {checkoutError && (
                  <div className="p-3 rounded-[12px] bg-rose-500/15 border border-rose-400/40 text-xs text-rose-600 dark:text-rose-200">
                    {checkoutError}
                  </div>
                )}

                {checkoutStep === 'details' && checkoutWebinar && (
                  <form onSubmit={submitWebinarRegistration} className="space-y-4">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold">{isFa ? 'انتخاب نوع بلیط' : 'Select Ticket Tier'}</label>
                      <div className="space-y-2">
                        {checkoutWebinar.tickets.map((tk) => {
                          const selected = tk.id === selectedTicketId;
                          const soldOut = tk.remainingSeats !== null && tk.remainingSeats !== undefined && tk.remainingSeats <= 0;
                          return (
                            <button
                              key={tk.id}
                              type="button"
                              disabled={soldOut}
                              onClick={() => {
                                setSelectedTicketId(tk.id);
                                setPromoSummary(null);
                              }}
                              className={`w-full p-3.5 rounded-[14px] border text-start flex items-center justify-between gap-3 cursor-pointer transition-all disabled:opacity-50 ${
                                selected ? 'vd-btn-primary border-transparent' : 'fv-glass-blue'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-sm font-bold">{isFa ? tk.titleFa : tk.titleEn}</div>
                                {tk.descriptionFa && (
                                  <div className={`text-[11px] truncate ${selected ? 'text-[#F8F4E9]/85' : 'text-[var(--fv-muted)]'}`}>
                                    {isFa ? tk.descriptionFa : tk.descriptionEn}
                                  </div>
                                )}
                              </div>
                              <div className="text-end shrink-0 font-mono-tabular">
                                <div className="text-sm font-bold">{formatToman(tk.priceToman, locale)}</div>
                                {tk.remainingSeats !== null && tk.remainingSeats !== undefined && (
                                  <div className={`text-[10px] ${selected ? 'text-[#F8F4E9]/80' : 'text-[var(--fv-muted)]'}`}>
                                    {soldOut
                                      ? isFa
                                        ? 'تکمیل شد'
                                        : 'Sold out'
                                      : `${formatNumber(tk.remainingSeats, locale)} ${isFa ? 'باقی‌مانده' : 'left'}`}
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder={isFa ? 'نام و نام خانوادگی *' : 'Full Name *'}
                        className="h-10 px-3.5 rounded-[10px] vd-surface-input text-xs"
                      />
                      <input
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder={isFa ? 'شماره موبایل (09...) *' : 'Mobile Phone *'}
                        dir="ltr"
                        className="h-10 px-3.5 rounded-[10px] vd-surface-input text-xs font-mono-tabular"
                      />
                      <input
                        type="email"
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder={isFa ? 'ایمیل (اختیاری)' : 'Email (optional)'}
                        dir="ltr"
                        className="h-10 px-3.5 rounded-[10px] vd-surface-input text-xs"
                      />
                      <div className="flex gap-2">
                        <input
                          value={regOrgName}
                          onChange={(e) => setRegOrgName(e.target.value)}
                          placeholder={isFa ? 'آموزشگاه / شرکت' : 'Institute / Org'}
                          className="flex-1 h-10 px-3 rounded-[10px] vd-surface-input text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          max={10}
                          value={regQty}
                          onChange={(e) => {
                            setRegQty(Math.min(10, Math.max(1, Number(e.target.value) || 1)));
                            setPromoSummary(null);
                          }}
                          title={isFa ? 'تعداد بلیط' : 'Quantity'}
                          className="w-16 h-10 px-2 rounded-[10px] vd-surface-input text-xs font-mono-tabular text-center"
                        />
                      </div>
                    </div>

                    {baseSubtotal > 0 && (
                      <div className="space-y-1.5">
                        <div className="flex gap-2">
                          <input
                            value={promoInput}
                            onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                            placeholder={isFa ? 'کد تخفیف (مثلاً VORN20)' : 'Promo code'}
                            dir="ltr"
                            className="flex-1 h-9 px-3 rounded-[9px] vd-surface-input text-xs font-mono-tabular uppercase"
                          />
                          <button
                            type="button"
                            onClick={() => void applyPromoCode()}
                            className="h-9 px-3.5 rounded-[9px] fv-glass-blue text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Tag className="w-3.5 h-3.5" />
                            <span>{isFa ? 'اعمال کد' : 'Apply'}</span>
                          </button>
                        </div>
                        {promoMsg && <div className="text-[11px] text-[#935073] dark:text-[#F6DBC0]">{promoMsg}</div>}
                      </div>
                    )}

                    <div className="p-3.5 rounded-[14px] fv-glass-blue space-y-1.5 text-xs">
                      <div className="flex justify-between text-[var(--fv-muted)]">
                        <span>{isFa ? 'مبلغ پایه' : 'Subtotal'}</span>
                        <span className="font-mono-tabular">{formatToman(baseSubtotal, locale)}</span>
                      </div>
                      {effectiveDiscount > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                          <span>{isFa ? 'تخفیف' : 'Discount'}</span>
                          <span className="font-mono-tabular">- {formatToman(effectiveDiscount, locale)}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-sm pt-1.5 border-t border-[var(--fv-border)]">
                        <span>{isFa ? 'قابل پرداخت' : 'Total Due'}</span>
                        <span className="font-mono-tabular">{formatToman(effectiveTotal, locale)}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={checkoutSubmitting}
                      className="w-full h-11 rounded-[12px] vd-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {checkoutSubmitting
                        ? isFa
                          ? 'در حال ثبت...'
                          : 'Processing...'
                        : effectiveTotal === 0
                          ? isFa
                            ? 'ثبت‌نام رایگان و دریافت بلیط'
                            : 'Complete Free Registration'
                          : isFa
                            ? 'انتقال به درگاه پرداخت (تومان)'
                            : 'Proceed to Toman Gateway'}
                    </button>
                  </form>
                )}

                {checkoutStep === 'gateway' && gatewayInfo && (
                  <div className="space-y-4">
                    <div className="p-5 rounded-[18px] fv-glass-blue space-y-3 border border-amber-400/35">
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <CreditCard className="w-4 h-4 text-[#935073] dark:text-[#F6DBC0]" />
                        <span>{isFa ? 'درگاه پرداخت تستی زرین‌پال (Sandbox)' : 'Zarinpal Sandbox Payment Gateway'}</span>
                      </div>
                      <div className="text-xs text-[var(--fv-muted)] space-y-1 font-mono-tabular">
                        <div>{isFa ? 'شماره مرجع:' : 'Ref:'} {gatewayInfo.paymentRef}</div>
                        <div className="text-lg font-bold text-[var(--fv-ink)]">
                          {formatToman(gatewayInfo.amountToman, locale)}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={checkoutSubmitting}
                        onClick={() => void verifyWebinarGateway('verified')}
                        className="h-11 rounded-[12px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                      >
                        {isFa ? 'پرداخت موفق (تایید درگاه)' : 'Simulate Successful Payment'}
                      </button>
                      <button
                        type="button"
                        disabled={checkoutSubmitting}
                        onClick={() => void verifyWebinarGateway('failed')}
                        className="h-11 rounded-[12px] border border-rose-400/45 text-rose-600 dark:text-rose-300 text-xs sm:text-sm font-semibold cursor-pointer hover:bg-rose-500/10"
                      >
                        {isFa ? 'انصراف / خطای بانکی' : 'Simulate Failed Payment'}
                      </button>
                    </div>
                  </div>
                )}

                {checkoutStep === 'ticket' && issuedPass && (
                  <div className="space-y-4">
                    <div className="p-5 rounded-[20px] fv-glass-blue border border-emerald-400/40 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 text-emerald-600 dark:text-emerald-300 text-sm font-bold">
                          <CheckCircle2 className="w-5 h-5" />
                          <span>{isFa ? 'بلیط شما صادر شد' : 'Your Ticket Pass Is Ready'}</span>
                        </div>
                        <span className="text-xs font-mono-tabular px-2.5 py-1 rounded-[8px] fv-glass">
                          {issuedPass.registration.paymentStatus === 'free'
                            ? isFa
                              ? 'رایگان'
                              : 'Free'
                            : formatToman(issuedPass.registration.totalPaidToman, locale)}
                        </span>
                      </div>

                      <div className="p-4 rounded-[14px] fv-glass flex items-center justify-between gap-3">
                        <div>
                          <div className="text-[11px] text-[var(--fv-muted)]">{isFa ? 'کد ورود اختصاصی بلیط' : 'Unique Ticket Code'}</div>
                          <div dir="ltr" className="text-xl font-bold font-mono-tabular tracking-wider">
                            {issuedPass.registration.ticketCode}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(issuedPass.registration.ticketCode).catch(() => {});
                            setCopiedCode(true);
                            setTimeout(() => setCopiedCode(false), 2000);
                          }}
                          className="h-9 px-3 rounded-[9px] fv-glass-blue text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedCode ? (isFa ? 'کپی شد' : 'Copied') : isFa ? 'کپی کد' : 'Copy Code'}</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-[var(--fv-muted)]">{isFa ? 'نام: ' : 'Name: '}</span>
                          <span className="font-semibold">{issuedPass.registration.fullName}</span>
                        </div>
                        <div>
                          <span className="text-[var(--fv-muted)]">{isFa ? 'تعداد: ' : 'Qty: '}</span>
                          <span className="font-semibold font-mono-tabular">{formatNumber(issuedPass.registration.quantity, locale)}</span>
                        </div>
                      </div>
                    </div>

                    {issuedPass.joinUrl && (
                      <button
                        type="button"
                        onClick={() => navigate(issuedPass.joinUrl!)}
                        className="w-full h-12 rounded-[12px] vd-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                        <span>{isFa ? 'ورود مستقیم به اتاق وبینار' : 'Enter Live Webinar Room'}</span>
                      </button>
                    )}
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  if (path === '/pricing') {
    return (
      <div className="fv-page-container px-4 sm:px-6 py-10 sm:py-14 space-y-12">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center max-w-2xl mx-auto space-y-4"
        >
          <h1 className="text-[clamp(1.75rem,3.4vw,2.75rem)] font-bold text-balance">
            {isFa ? 'تعرفه‌های شفاف به تومان' : 'Transparent Toman plans'}
          </h1>
          <p className="text-sm sm:text-base text-[var(--fv-muted)]">
            {t.capacityLimitNote}
          </p>

          <div className="inline-flex items-center p-1.5 rounded-[14px] fv-glass mt-2">
            {(['monthly', 'annual'] as const).map((period) => {
              const active = billingPeriod === period;
              return (
                <button
                  key={period}
                  type="button"
                  onClick={() => setBillingPeriod(period)}
                  className={`relative px-4 py-2 rounded-[10px] text-sm font-medium cursor-pointer transition-colors ${
                    active ? 'text-[#F8F4E9]' : 'text-[var(--fv-muted)]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="pricingPeriodPill"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      className="absolute inset-0 rounded-[10px] bg-gradient-to-r from-[#502D55] to-[#935073] -z-10 shadow-sm"
                    />
                  )}
                  <span>{period === 'monthly' ? t.monthly : t.annual}</span>
                </button>
              );
            })}
          </div>
        </motion.div>

        {plansLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-96 rounded-[24px] fv-glass animate-pulse p-7" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan, idx) => {
              const price = billingPeriod === 'annual' ? plan.annualToman : plan.monthlyToman;
              const isFeatured = plan.slug === 'pro_educator';
              return (
                <motion.div
                  key={plan.id}
                  custom={idx}
                  initial="hidden"
                  animate="visible"
                  variants={cardReveal}
                  whileHover={{ y: -6 }}
                  className={`rounded-[26px] p-7 flex flex-col justify-between space-y-6 ${
                    isFeatured
                      ? 'fv-glass ring-2 ring-[#935073] dark:ring-[#F6DBC0]/55'
                      : 'fv-solid-panel'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="space-y-1">
                      <h2 className="text-xl font-bold">{isFa ? plan.nameFa : plan.nameEn}</h2>
                      <p className="text-xs text-[var(--fv-muted)]">
                        {isFa ? plan.targetFa : plan.targetEn}
                      </p>
                    </div>

                    <div className="pt-2 pb-4 border-b border-[var(--fv-border)]">
                      <div className="text-3xl font-bold font-mono-tabular">
                        {formatToman(price, locale)}
                      </div>
                      {price > 0 && (
                        <div className="text-xs text-[var(--fv-muted)] mt-1">
                          {billingPeriod === 'annual'
                            ? isFa
                              ? 'پرداخت سالانه'
                              : 'Billed annually'
                            : isFa
                              ? 'ماهانه'
                              : 'Billed monthly'}
                        </div>
                      )}
                    </div>

                    <ul className="space-y-3 text-sm">
                      <li className="flex items-center justify-between">
                        <span className="text-[var(--fv-muted)]">{isFa ? 'ظرفیت اتاق' : 'Room capacity'}</span>
                        <span className="font-semibold font-mono-tabular">
                          {formatNumber(plan.maxParticipants, locale)} {isFa ? 'نفر' : 'seats'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-[var(--fv-muted)]">{isFa ? 'حداکثر زمان' : 'Max duration'}</span>
                        <span className="font-semibold font-mono-tabular">
                          {formatNumber(plan.maxDurationMinutes, locale)} {isFa ? 'دقیقه' : 'min'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-[var(--fv-muted)]">{isFa ? 'اعضای تیم' : 'Org members'}</span>
                        <span className="font-semibold font-mono-tabular">
                          {formatNumber(plan.maxMembers, locale)}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-[var(--fv-muted)]">{isFa ? 'ضبط و فضا' : 'Recording'}</span>
                        <span className="font-semibold font-mono-tabular">
                          {plan.recordingAllowed
                            ? `${formatNumber(Math.round((plan.storageQuotaMb / 1024) * 10) / 10, locale)} GB`
                            : isFa
                              ? 'ندارد'
                              : 'Off'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-[var(--fv-muted)]">{isFa ? 'اتاق گروهی' : 'Breakouts'}</span>
                        <span className="font-semibold">
                          {plan.breakoutAllowed ? (isFa ? 'دارد' : 'Yes') : isFa ? 'ندارد' : '—'}
                        </span>
                      </li>
                      <li className="flex items-center justify-between">
                        <span className="text-[var(--fv-muted)]">{isFa ? 'اعتبار هوشمند' : 'AI credits'}</span>
                        <span className="font-semibold font-mono-tabular">
                          {formatNumber(plan.aiMonthlyCredits, locale)}
                        </span>
                      </li>
                    </ul>
                  </div>

                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.98 }}
                    onClick={startAction}
                    className={`w-full h-11 rounded-[13px] text-sm font-semibold cursor-pointer transition-all ${
                      isFeatured
                        ? 'vd-btn-primary'
                        : 'fv-glass-blue hover:border-[var(--fv-accent)] text-[var(--fv-ink)]'
                    }`}
                  >
                    {plan.monthlyToman === 0
                      ? t.startFree
                      : isFa
                        ? 'انتخاب پلن'
                        : 'Select Plan'}
                  </motion.button>
                </motion.div>
              );
            })}
          </div>
        )}

        <p className="text-xs text-center text-[var(--fv-muted)]">{t.sandboxNotice}</p>
      </div>
    );
  }

  if (path === '/help') {
    const categories = ['all', ...Array.from(new Set(HELP_ARTICLES.map((a) => a.categoryEn)))];
    const filtered = HELP_ARTICLES.filter((a) => {
      const catMatch = helpCategory === 'all' || a.categoryEn === helpCategory;
      const q = helpQuery.trim().toLowerCase();
      const qMatch =
        !q ||
        a.titleFa.toLowerCase().includes(q) ||
        a.titleEn.toLowerCase().includes(q) ||
        a.bodyFa.toLowerCase().includes(q) ||
        a.bodyEn.toLowerCase().includes(q);
      return catMatch && qMatch;
    });

    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14 space-y-10">
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
          <h1 className="text-3xl sm:text-4xl font-bold">
            {isFa ? 'راهنمای سریع' : 'Help Center'}
          </h1>
          <div className="relative">
            <Search className="w-5 h-5 text-[var(--fv-muted)] absolute top-3.5 start-4" />
            <input
              type="search"
              value={helpQuery}
              onChange={(e) => setHelpQuery(e.target.value)}
              placeholder={isFa ? 'جستجو در راهنما...' : 'Search guides...'}
              className="w-full h-12 ps-12 pe-4 rounded-[14px] vd-surface-input text-sm"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const sample = HELP_ARTICLES.find((a) => a.categoryEn === cat);
              const label =
                cat === 'all' ? (isFa ? 'همه' : 'All') : isFa ? sample?.categoryFa : cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setHelpCategory(cat)}
                  className={`px-3.5 py-2 rounded-[11px] text-xs font-medium cursor-pointer transition-all ${
                    helpCategory === cat
                      ? 'bg-gradient-to-r from-[#502D55] to-[#935073] text-[#F8F4E9] shadow-sm'
                      : 'fv-glass text-[var(--fv-ink)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </motion.div>

        <div className="space-y-4">
          {filtered.map((art, idx) => (
            <motion.article
              key={art.id}
              custom={idx}
              initial="hidden"
              animate="visible"
              variants={cardReveal}
              whileHover={{ y: -2 }}
              className="fv-glass rounded-[20px] p-6 space-y-3"
            >
              <div className="text-xs font-semibold text-[#935073] dark:text-[#F6DBC0]">
                {isFa ? art.categoryFa : art.categoryEn}
              </div>
              <h2 className="text-lg font-semibold">{isFa ? art.titleFa : art.titleEn}</h2>
              <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
                {isFa ? art.bodyFa : art.bodyEn}
              </p>
              <div className="pt-2 flex items-center justify-between border-t border-[var(--fv-border)]">
                <span className="text-xs text-[var(--fv-muted)]">
                  {feedbackSent[art.id]
                    ? isFa
                      ? 'ممنون از نظر شما'
                      : 'Thanks for your feedback'
                    : isFa
                      ? 'مفید بود؟'
                      : 'Helpful?'}
                </span>
                {!feedbackSent[art.id] && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => sendHelpFeedback(art.id, true)}
                      className="px-2.5 py-1 rounded-[9px] fv-solid-panel text-xs inline-flex items-center gap-1 hover:border-[var(--fv-accent)] cursor-pointer"
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      <span>{isFa ? 'بله' : 'Yes'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => sendHelpFeedback(art.id, false)}
                      className="px-2.5 py-1 rounded-[9px] fv-solid-panel text-xs inline-flex items-center gap-1 hover:border-[var(--fv-accent)] cursor-pointer"
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      <span>{isFa ? 'خیر' : 'No'}</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    );
  }

  if (path === '/about') {
    return (
      <div className="fv-page-container px-4 sm:px-6 py-10 sm:py-14 space-y-14 sm:space-y-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-6 space-y-5 flex flex-col justify-center"
          >
            <div dir="ltr" className="inline-flex items-center gap-3.5">
              <VornLogoIcon size="lg" />
              <span className="font-vorn-wordmark text-4xl inline-block">VornRoom</span>
            </div>
            <h1 className="text-[clamp(1.75rem,3.4vw,2.75rem)] font-bold text-balance">
              {isFa
                ? 'ساده، امن و ساخته‌شده برای کلاس‌های آنلاین'
                : 'Built for educators with transparent privacy'}
            </h1>
            <p className="text-base text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'هر آموزشگاه فضای اختصاصی دارد. هیچ جلسه‌ای پنهانی ضبط نمی‌شود و هوش مصنوعی فقط با اجازه میزبان کار می‌کند.'
                : 'Each institute operates in an isolated workspace. No silent recording; AI runs only with explicit host consent.'}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <div className="h-full rounded-[28px] p-2 fv-glass">
              <picture className="block w-full h-full">
                <source
                  type="image/webp"
                  srcSet="/assets/images/about_team_studio-640.webp 640w, /assets/images/about_team_studio-960.webp 960w, /assets/images/about_team_studio-1376.webp 1376w"
                  sizes="(min-width: 1024px) 560px, (min-width: 768px) 90vw, 92vw"
                />
                <img
                  src="/assets/images/about_team_studio-1376.jpg"
                  alt={isFa ? 'تیم VornRoom' : 'VornRoom engineering studio'}
                  width={1376}
                  height={768}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full rounded-[22px] object-cover min-h-[280px]"
                />
              </picture>
            </div>
          </motion.div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-4">
            <h2 className="text-2xl font-bold">{isFa ? 'حریم خصوصی' : 'Privacy & Trust'}</h2>
            <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'اطلاعات کلاس، حضور و غیاب (بدون ردیابی چهره) و فایل‌ها فقط در فضای همان سازمان می‌مانند و قابل حذف هستند.'
                : 'Connection-only attendance, recordings, and AI notes stay isolated per organization and can be deleted anytime.'}
            </p>
          </div>

          <form onSubmit={submitContact} className="lg:col-span-7 fv-glass rounded-[26px] p-7 space-y-4">
            <h2 className="text-xl font-bold">{isFa ? 'تماس با ما' : 'Contact Us'}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                required
                value={contactState.name}
                onChange={(e) => setContactState({ ...contactState, name: e.target.value })}
                placeholder={isFa ? 'نام' : 'Full Name'}
                className="h-11 px-4 rounded-[12px] vd-surface-input text-sm"
              />
              <input
                required
                type="email"
                value={contactState.email}
                onChange={(e) => setContactState({ ...contactState, email: e.target.value })}
                placeholder={isFa ? 'ایمیل' : 'Email'}
                className="h-11 px-4 rounded-[12px] vd-surface-input text-sm"
              />
            </div>
            <input
              value={contactState.organization}
              onChange={(e) => setContactState({ ...contactState, organization: e.target.value })}
              placeholder={isFa ? 'نام آموزشگاه (اختیاری)' : 'Organization (optional)'}
              className="w-full h-11 px-4 rounded-[12px] vd-surface-input text-sm"
            />
            <textarea
              required
              rows={4}
              value={contactState.message}
              onChange={(e) => setContactState({ ...contactState, message: e.target.value })}
              placeholder={isFa ? 'پیام شما...' : 'Your message...'}
              className="w-full p-4 rounded-[12px] vd-surface-input text-sm"
            />
            <div className="flex items-center justify-between gap-4">
              <motion.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                disabled={contactStatus === 'sending'}
                className="h-11 px-6 rounded-[13px] vd-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-60"
              >
                {contactStatus === 'sending'
                  ? isFa
                    ? 'در حال ارسال...'
                    : 'Sending...'
                  : isFa
                    ? 'ارسال پیام'
                    : 'Send'}
              </motion.button>
              {contactStatus === 'sent' && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="text-sm text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1"
                >
                  <Check className="w-4 h-4" />
                  {isFa ? 'پیام ثبت شد.' : 'Inquiry received.'}
                </motion.span>
              )}
              {contactStatus === 'error' && (
                <span className="text-sm text-rose-500">
                  {isFa ? 'اطلاعات را کامل وارد کنید.' : 'Please check your inputs.'}
                </span>
              )}
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Default Home Page ('/')
  return (
    <div className="space-y-16 sm:space-y-24 pb-10">
      {/* Hero Section */}
      <section className="fv-page-container px-4 sm:px-6 pt-8 sm:pt-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 flex flex-col justify-center space-y-5"
          >
            <div className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#935073] dark:text-[#F6DBC0]">
              <VornLogoIcon size="xs" />
              <span>{isFa ? 'کلاس آنلاین، وبینار و فروش بلیط' : 'Live Learning & Webinar Ticketing'}</span>
            </div>
            <h1 className="text-[clamp(1.9rem,4vw,3.15rem)] font-bold leading-[1.2] text-balance tracking-tight">
              {isFa ? 'کلاس و وبینار آنلاین در چند ثانیه' : 'Launch live classes and webinars in seconds'}
            </h1>
            <p className="text-base sm:text-lg text-[var(--fv-muted)] leading-relaxed max-w-xl">
              {isFa
                ? 'با یک کلیک اتاق بسازید، لینک بدهید، روی تخته سفید بنویسید و گزارش حضور بگیرید.'
                : 'Create an instant room, share the link, teach on a live whiteboard, and export verified attendance.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 sm:gap-4 pt-2">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={startAction}
                className="h-12 px-6 sm:px-7 rounded-[14px] vd-btn-primary font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>{firebaseUser && !isGuest ? t.startSession : t.startFree}</span>
                <DirArrow className="w-4 h-4" />
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => navigate('/pricing')}
                className="h-12 px-6 rounded-[14px] fv-glass hover:border-[var(--fv-accent)] text-sm font-semibold cursor-pointer"
              >
                {t.navPricing}
              </motion.button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <div className="h-full rounded-[28px] p-2.5 fv-glass">
              <picture className="block w-full h-full">
                <source
                  type="image/webp"
                  srcSet="/assets/images/hero_persian_classroom-640.webp 640w, /assets/images/hero_persian_classroom-960.webp 960w, /assets/images/hero_persian_classroom-1376.webp 1376w"
                  sizes="(min-width: 1024px) 560px, (min-width: 768px) 90vw, 92vw"
                />
                <img
                  src="/assets/images/hero_persian_classroom-1376.jpg"
                  alt={isFa ? 'استودیو کلاس آنلاین VornRoom' : 'VornRoom online learning studio'}
                  width={1376}
                  height={768}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="w-full h-full rounded-[22px] object-cover min-h-[320px]"
                />
              </picture>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Core Capabilities Asymmetric Bento Grid */}
      <section className="fv-page-container px-4 sm:px-6 space-y-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          className="max-w-2xl space-y-2"
        >
          <h2 className="text-2xl sm:text-3xl font-bold">
            {isFa ? 'همه ابزارهای کلاس زنده در یک جا' : 'One live-room engine built for four real use cases'}
          </h2>
          <p className="text-sm sm:text-base text-[var(--fv-muted)]">
            {isFa ? 'مناسب کلاس، وبینار، جلسه تیمی و کارگاه گروهی.' : 'Online Class, Webinar, Meeting, and Hybrid modes ready to launch.'}
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <motion.div
            custom={0}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            variants={cardReveal}
            whileHover={{ y: -5 }}
            className="md:col-span-2 fv-glass rounded-[26px] p-6 sm:p-7 space-y-3"
          >
            <div className="flex items-center gap-3 text-[#935073] dark:text-[#F6DBC0]">
              <PenTool className="w-5 h-5" />
              <span className="text-sm font-semibold">{isFa ? '۰۱. تخته سفید و فایل‌ها' : '01. Whiteboard & Slides'}</span>
            </div>
            <h3 className="text-xl font-bold">
              {isFa ? 'تخته سفید هم‌زمان با متن فارسی' : 'Multi-page collaborative whiteboard'}
            </h3>
            <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'با قلم، شکل‌ها و نشانگر لیزری درس بدهید و فایل PDF را روی صفحه باز کنید.'
                : 'Draw with smooth pen, shapes, laser pointer, RTL text, and shared PDF slides.'}
            </p>
          </motion.div>

          <motion.div
            custom={1}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            variants={cardReveal}
            whileHover={{ y: -5 }}
            className="fv-solid-panel rounded-[26px] p-6 sm:p-7 space-y-3"
          >
            <div className="flex items-center gap-3 text-[#502D55] dark:text-[#F6DBC0]">
              <Mic className="w-5 h-5" />
              <span className="text-sm font-semibold">{isFa ? '۰۲. اینترنت ضعیف' : '02. Low-Bandwidth Audio'}</span>
            </div>
            <h3 className="text-lg font-bold">
              {isFa ? 'صدا شفاف، حتی با نت ضعیف' : 'Voice continuity & audio-only switch'}
            </h3>
            <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
              {isFa ? 'تست میکروفون قبل از ورود و حالت کم‌مصرف فقط صدا.' : 'Pre-join mic check and one-click audio-only toggle.'}
            </p>
          </motion.div>

          <motion.div
            custom={2}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            variants={cardReveal}
            whileHover={{ y: -5 }}
            className="fv-solid-panel rounded-[26px] p-6 sm:p-7 space-y-3"
          >
            <div className="flex items-center gap-3 text-[#502D55] dark:text-[#F6DBC0]">
              <ShieldCheck className="w-5 h-5" />
              <span className="text-sm font-semibold">{isFa ? '۰۳. مدیریت آموزشگاه' : '03. Workspaces & RBAC'}</span>
            </div>
            <h3 className="text-lg font-bold">
              {isFa ? 'فضای جداگانه و نقش‌های دلخواه' : 'Isolated workspaces & custom roles'}
            </h3>
            <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
              {isFa ? 'افزودن گروهی شاگردها با اکسل و تعیین دسترسی هر همکار.' : 'Bulk CSV/XLSX import and fine-grained permission roles.'}
            </p>
          </motion.div>

          <motion.div
            custom={3}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            variants={cardReveal}
            whileHover={{ y: -5 }}
            className="md:col-span-2 fv-glass-blue rounded-[26px] p-6 sm:p-7 space-y-3"
          >
            <div className="flex items-center gap-3 text-[#935073] dark:text-[#F6DBC0]">
              <Users className="w-5 h-5" />
              <span className="text-sm font-semibold">{isFa ? '۰۴. حضور و غیاب و خلاصه هوشمند' : '04. Attendance & Consent AI'}</span>
            </div>
            <h3 className="text-xl font-bold">
              {isFa ? 'نظرسنجی، گروه‌بندی و گزارش خودکار' : 'Polls, breakouts, attendance exports & AI notes'}
            </h3>
            <p className="text-sm text-[var(--fv-muted)] leading-relaxed">
              {isFa
                ? 'خروجی دقیق حضور و غیاب، به علاوه تبدیل صدا به متن و خلاصه جلسه با اجازه میزبان.'
                : 'Accurate server-timestamped attendance logs plus opt-in Gemini transcripts and summaries.'}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Conversion Strip */}
      <section className="fv-page-container px-4 sm:px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          className="fv-glass rounded-[28px] p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
        >
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl font-bold">
              {isFa ? 'آماده شروع اولین کلاس هستید؟' : 'Ready to launch your first room?'}
            </h2>
            <p className="text-sm text-[var(--fv-muted)]">
              {isFa
                ? 'وارد شوید و همین الان اتاق زنده خود را بسازید.'
                : 'Sign in with Google and launch an instant classroom or webinar.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={startAction}
              className="h-12 px-6 rounded-[14px] vd-btn-primary font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Video className="w-4 h-4" />
              <span>{firebaseUser && !isGuest ? t.dashboard : t.startFree}</span>
            </motion.button>
            <button
              type="button"
              onClick={() => navigate('/help')}
              className="h-12 px-5 rounded-[14px] fv-solid-panel hover:border-[var(--fv-accent)] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>{t.navHelp}</span>
            </button>
          </div>
        </motion.div>
      </section>
    </div>
  );
};
