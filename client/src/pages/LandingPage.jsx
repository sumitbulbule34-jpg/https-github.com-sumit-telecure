import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  ChevronDown,
  HeartPulse,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Stethoscope,
  UserRound,
  UsersRound
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import LanguageSwitcher from '../components/LanguageSwitcher';

const networkRows = [
  { number: '01', titleKey: 'landingTriage', metric: '< 20s', detailKey: 'landingRedFlags' },
  { number: '02', titleKey: 'landingMatch', metric: 'Haversine km', detailKey: 'landingNearestDoctor' },
  { number: '03', titleKey: 'landingEscalate', metric: 'Atomic Lock', detailKey: 'landingAtomicLock' },
  { number: '04', titleKey: 'landingPrescribe', metric: 'QR Rx', detailKey: 'landingInstantVerification' }
];

const accessCards = [
  { code: 'TC-01', titleKey: 'landingPatient', icon: UserRound, copyKey: 'landingPatientCopy' },
  { code: 'TC-02', titleKey: 'landingDoctor', icon: Stethoscope, copyKey: 'landingDoctorCopy' },
  { code: 'TC-03', titleKey: 'landingWorker', icon: UsersRound, copyKey: 'landingWorkerCopy' },
  { code: 'TC-04', titleKey: 'landingAdmin', icon: ShieldCheck, copyKey: 'landingAdminCopy' }
];

const protocol = [
  { time: '00:00', titleKey: 'landingSosRaised' },
  { time: '00:02', titleKey: 'landingRedFlagTriage' },
  { time: '00:20', titleKey: 'landingAutoEscalation' },
  { time: '01:30', titleKey: 'landingAudioConsult' },
  { time: '02:00', titleKey: 'landingAmbulanceEnRoute' }
];

const faqs = [
  {
    questionKey: 'landingFaqPhoneQ',
    answerKey: 'landingFaqPhoneA'
  },
  {
    questionKey: 'landingFaqInternetQ',
    answerKey: 'landingFaqInternetA'
  },
  {
    questionKey: 'landingFaqDoctorQ',
    answerKey: 'landingFaqDoctorA'
  },
  {
    questionKey: 'landingFaqRxQ',
    answerKey: 'landingFaqRxA'
  },
  {
    questionKey: 'landingFaqVerifiedQ',
    answerKey: 'landingFaqVerifiedA'
  }
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [openFaq, setOpenFaq] = useState(0);
  const [holdProgress, setHoldProgress] = useState(0);
  const holdFrame = useRef(null);
  const holdStartedAt = useRef(0);
  const holdCompleted = useRef(false);

  const cancelHold = () => {
    if (holdFrame.current) cancelAnimationFrame(holdFrame.current);
    holdFrame.current = null;
    if (!holdCompleted.current) setHoldProgress(0);
  };

  const startHold = () => {
    holdCompleted.current = false;
    holdStartedAt.current = performance.now();
    setHoldProgress(0);

    const tick = (now) => {
      const next = Math.min(100, ((now - holdStartedAt.current) / 1200) * 100);
      setHoldProgress(next);
      if (next >= 100) {
        holdCompleted.current = true;
        holdFrame.current = null;
        navigate('/login');
        return;
      }
      holdFrame.current = requestAnimationFrame(tick);
    };

    holdFrame.current = requestAnimationFrame(tick);
  };

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#0D1B1E]">
      <header className="border-b border-[#0D1B1E]/20">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between px-5 md:px-8 lg:px-12">
          <Link to="/" className="flex items-center gap-3" aria-label="TeleCure home">
            <span className="grid h-9 w-9 place-items-center border border-[#0D1B1E] bg-[#0F4C5C] text-white">
              <HeartPulse className="h-5 w-5" />
            </span>
            <span className="text-sm font-black tracking-[0.18em]">TELECURE</span>
          </Link>

          <nav className="hidden items-center gap-7 text-[12px] font-bold uppercase tracking-[0.14em] lg:flex" aria-label="Primary navigation">
            <a href="#how-it-works" className="hover:text-[#0F4C5C]">{t('landingNavHow')}</a>
            <a href="#roles" className="hover:text-[#0F4C5C]">{t('landingNavRoles')}</a>
            <a href="#protocol" className="hover:text-[#0F4C5C]">{t('landingNavProtocol')}</a>
            <a href="#faq" className="hover:text-[#0F4C5C]">{t('landingNavFaq')}</a>
          </nav>

          <div className="flex items-center gap-2 md:gap-4">
            <LanguageSwitcher compact />
            <Link
              to="/login"
              className="hidden h-10 items-center border border-[#0D1B1E] px-4 text-xs font-black uppercase tracking-[0.12em] transition-colors hover:bg-[#0D1B1E] hover:text-white sm:inline-flex"
            >
              {t('navLogin')}
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-[1440px] border-x border-[#0D1B1E]/20 px-5 md:px-8 lg:px-12">
          <div className="grid min-h-[620px] lg:min-h-[680px] lg:grid-cols-[1.55fr_.45fr]">
            <div className="flex flex-col justify-between border-b border-[#0D1B1E]/20 py-10 lg:border-b-0 lg:border-r lg:py-14 lg:pr-10">
              <div>
                <div className="mb-8 flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.16em] text-[#0F4C5C]">
                  <span>TC / {t('landingTicker').split('·')[1]?.trim()}</span>
                  <span className="h-px w-12 bg-[#0F4C5C]" />
                  <span>LIVE</span>
                </div>
                <h1 className="max-w-[900px] text-[clamp(3.2rem,8.7vw,9.25rem)] font-black leading-[0.9] tracking-[-0.075em]">
                  {t('landingHeroTitle')}
                </h1>
              </div>

              <div className="mt-12 grid gap-8 md:grid-cols-[280px_1fr] md:items-end lg:max-w-[820px]">
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    onPointerDown={startHold}
                    onPointerUp={cancelHold}
                    onPointerCancel={cancelHold}
                    onPointerLeave={cancelHold}
                    onClick={() => {
                      if (!holdCompleted.current) navigate('/login');
                    }}
                    className="relative h-14 w-full overflow-hidden border border-[#D92626] bg-[#D92626] px-5 text-left text-sm font-black uppercase tracking-[0.08em] text-white"
                    aria-label="Hold for emergency demo. Navigate to sign in."
                  >
                    <motion.span
                      className="absolute inset-y-0 left-0 bg-[#8F1717]"
                      animate={{ width: `${holdProgress}%` }}
                      transition={{ duration: 0 }}
                    />
                    <span className="relative z-10 flex items-center justify-between">
                      <span>{t('landingHoldDemo')}</span>
                      <span className="font-mono tabular-nums">{String(Math.floor(holdProgress)).padStart(3, '0')}</span>
                    </span>
                  </button>
                  <Link
                    to="/login"
                    className="flex h-12 items-center justify-between border border-[#0D1B1E] px-5 text-xs font-black uppercase tracking-[0.12em] transition-colors hover:bg-[#0D1B1E] hover:text-white"
                  >
                    {t('landingOpenApp')} <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <p className="max-w-[430px] text-[15px] leading-7 text-[#3B4B4E] md:text-base">
                  {t('landingHeroDescription')}
                </p>
              </div>
            </div>

            <aside className="hidden lg:flex lg:flex-col lg:justify-between lg:py-14 lg:pl-8">
              <div className="border-b border-[#0D1B1E]/20 pb-6 font-mono text-[11px] leading-5 tracking-[0.12em]">
                <div className="mb-4 flex items-center gap-2 text-[#0F4C5C]">
                  <MapPin className="h-4 w-4" />
                  <span>{t('landingNetwork')}</span>
                </div>
                <p>13.10°N 77.60°E</p>
                <p>{t('landingRegion').split('·')[0].trim()}</p>
              </div>
              <div className="space-y-5">
                <div className="border-l-2 border-[#D92626] pl-4">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D92626]">Critical</p>
                  <p className="mt-1 text-lg font-black leading-tight">Life-threatening emergency?</p>
                </div>
                <a href="tel:108" className="flex h-12 items-center justify-between border border-[#0D1B1E] px-4 text-sm font-black">
                  <span>CALL 108</span>
                  <PhoneCall className="h-4 w-4" />
                </a>
              </div>
            </aside>
          </div>

          <div className="flex min-h-[48px] flex-wrap items-center justify-between gap-3 border-t border-[#0D1B1E]/20 py-3 font-mono text-[10px] uppercase tracking-[0.12em] md:text-[11px]">
            <span>{t('landingRegion')}</span>
            <a href="tel:108" className="font-bold text-[#D92626]">{t('call108Now')}</a>
          </div>
        </section>

        <div className="ticker overflow-hidden border-y border-[#0D1B1E] bg-[#0D1B1E] py-3 text-white" aria-label="TeleCure network status">
          <div className="ticker-track flex w-max items-center whitespace-nowrap font-mono text-[11px] font-bold tracking-[0.14em]">
            {[0, 1].map((copy) => (
              <span key={copy} className="pr-10">
                {t('landingTicker')}
              </span>
            ))}
          </div>
        </div>

        <section id="how-it-works" className="mx-auto max-w-[1440px] border-x border-[#0D1B1E]/20 px-5 md:px-8 lg:px-12">
          <div className="grid border-b border-[#0D1B1E]/20 py-8 md:grid-cols-[220px_1fr] md:items-end">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0F4C5C]">01 / {t('landingNetwork')}</p>
            <h2 className="mt-3 text-4xl font-black tracking-[-0.055em] md:mt-0 md:text-6xl">{t('landingNetwork')}</h2>
          </div>
          <div>
            {networkRows.map((row) => (
              <div key={row.number} className="grid min-h-[92px] items-center border-b border-[#0D1B1E]/20 py-4 md:grid-cols-[100px_1fr_220px_260px]">
                <p className="font-mono text-[11px] tracking-[0.14em] text-[#0F4C5C]">{row.number}</p>
                <h3 className="text-2xl font-black tracking-[-0.04em] md:text-3xl">{t(row.titleKey)}</h3>
                <p className="mt-2 font-mono text-sm font-bold md:mt-0">{row.metric}</p>
                <p className="mt-1 text-sm text-[#3B4B4E] md:mt-0">{t(row.detailKey)}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="protocol" className="mx-auto grid max-w-[1440px] border-x border-[#0D1B1E]/20 px-5 md:px-8 lg:grid-cols-[300px_1fr] lg:px-12">
          <div className="border-b border-[#0D1B1E]/20 py-10 lg:border-b-0 lg:border-r lg:py-14 lg:pr-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0F4C5C]">02 / {t('landingResponseProtocol')}</p>
            <h2 className="mt-5 text-4xl font-black leading-[0.92] tracking-[-0.055em] md:text-5xl">{t('landingResponseProtocol')}</h2>
          </div>
          <div className="py-8 lg:py-14 lg:pl-12">
            {protocol.map((item, index) => (
              <div key={item.time} className="grid grid-cols-[64px_24px_1fr] items-start">
                <p className="pt-1 font-mono text-[11px] font-bold tabular-nums">{item.time}</p>
                <div className="relative flex h-full justify-center">
                  <span className={`z-10 mt-1 h-3 w-3 border border-[#0D1B1E] ${index === 0 ? 'bg-[#D92626]' : 'bg-[#F6F7F4]'}`} />
                  {index < protocol.length - 1 && <span className="absolute top-4 h-full w-px bg-[#0D1B1E]/30" />}
                </div>
                <p className="pb-9 text-xl font-black tracking-[-0.035em] md:text-2xl">{t(item.titleKey)}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="roles" className="mx-auto max-w-[1440px] border-x border-[#0D1B1E]/20 px-5 md:px-8 lg:px-12">
          <div className="border-b border-[#0D1B1E]/20 py-8">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0F4C5C]">03 / Access</p>
            <h2 className="mt-3 text-4xl font-black tracking-[-0.055em] md:text-6xl">{t('landingNavRoles')}</h2>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-4">
            {accessCards.map((card, index) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.code}
                  to="/login"
                  className={`group flex min-h-[300px] flex-col justify-between p-5 transition-colors hover:bg-[#0F4C5C] hover:text-white md:p-6 ${index < 3 ? 'border-b border-[#0D1B1E]/20 md:border-r' : 'border-b border-[#0D1B1E]/20'} lg:border-b-0`}
                >
                  <div className="flex items-start justify-between">
                    <span className="font-mono text-[11px] tracking-[0.14em]">{card.code}</span>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-black tracking-[-0.04em]">{t(card.titleKey)}</h3>
                    <p className="mt-3 max-w-[220px] text-sm leading-6 opacity-70">{t(card.copyKey)}</p>
                    <ArrowRight className="mt-6 h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section id="faq" className="mx-auto max-w-[1440px] border-x border-[#0D1B1E]/20 px-5 md:px-8 lg:px-12">
          <div className="grid lg:grid-cols-[300px_1fr]">
            <div className="border-b border-[#0D1B1E]/20 py-10 lg:border-b-0 lg:border-r lg:py-14 lg:pr-8">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#0F4C5C]">04 / {t('landingNavFaq')}</p>
              <h2 className="mt-5 text-4xl font-black tracking-[-0.055em] md:text-5xl">{t('landingNavFaq')}</h2>
            </div>
            <div className="lg:pl-12">
              {faqs.map((faq, index) => {
                const open = openFaq === index;
                return (
                  <div key={faq.questionKey} className="border-b border-[#0D1B1E]/20 first:lg:border-t-0">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? -1 : index)}
                      className="flex w-full items-start justify-between py-6 text-left"
                      aria-expanded={open}
                    >
                      <span className="pr-6 text-lg font-black tracking-[-0.025em] md:text-xl">{t(faq.questionKey)}</span>
                      <ChevronDown className={`mt-1 h-5 w-5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>
                    <motion.div
                      initial={false}
                      animate={{ height: open ? 'auto' : 0, opacity: open ? 1 : 0 }}
                      transition={{ duration: 0.24, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <p className="max-w-[680px] pb-6 pr-10 text-sm leading-7 text-[#3B4B4E] md:text-base">{t(faq.answerKey)}</p>
                    </motion.div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-16 border-t border-[#0D1B1E]/20">
        <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 md:grid-cols-[1fr_auto] md:px-8 lg:px-12">
          <div>
            <p className="text-lg font-black tracking-[0.12em]">TELECURE</p>
            <p className="mt-2 text-sm text-[#3B4B4E]">Telemedicine and Emergency Link</p>
            <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.12em]">BMSIT & Management Societal Project · 1BSOP308</p>
          </div>
          <nav className="grid grid-cols-2 gap-x-8 gap-y-3 text-xs font-bold uppercase tracking-[0.12em] md:grid-cols-3" aria-label="Footer navigation">
            <a href="#how-it-works">{t('landingNavHow')}</a>
            <a href="#roles">{t('landingNavRoles')}</a>
            <a href="#protocol">{t('landingNavProtocol')}</a>
            <a href="#faq">{t('landingNavFaq')}</a>
            <Link to="/login">{t('navLogin')}</Link>
            <a href="tel:108" className="text-[#D92626]">{t('call108Now')}</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
