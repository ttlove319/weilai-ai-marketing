'use client';

import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { Github, Linkedin, Mail, ArrowDown, Sparkles } from 'lucide-react';
import { HeroSection as HeroData, StatItem } from '../data';

interface HeroSectionProps {
  data: HeroData;
  avatar?: string | null;
  stats?: StatItem[];
}

export default function HeroSection({ data, stats = [] }: HeroSectionProps) {
  const reduceMotion = useReducedMotion();
  const visibleSocials = data.socials.map((social, index) => {
    const platform = social.platform.toLowerCase();
    const isDouyin = platform.includes('抖音') || platform.includes('douyin') || index === 0;
    const isXiaohongshu = platform.includes('小红书') || platform.includes('xiaohongshu') || index === 1;
    const invalidUrl = !social.url || social.url === '#';

    // Never send visitors to Douyin's login-dependent "my profile" page.
    // Once the real public /user/<sec_uid> URL is saved in the CMS data it
    // will be rendered automatically without another code change.
    if (isDouyin && (invalidUrl || /douyin\.com\/user\/self/i.test(social.url))) return null;

    return {
      ...social,
      kind: isDouyin ? 'douyin' : isXiaohongshu ? 'xiaohongshu' : 'other',
      label: isDouyin ? '抖音' : isXiaohongshu ? '小红书' : social.platform,
      url: isXiaohongshu && invalidUrl
        ? 'https://www.xiaohongshu.com/user/profile/6477339b000000001c028ee3'
        : social.url,
    };
  }).filter((social): social is NonNullable<typeof social> => Boolean(social));

  const scrollToAbout = () => {
    document.getElementById('about-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const rise = (delay = 0) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 26 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay, ease: [0.2, 0, 0, 1] as const }
  });

  return (
    <section className="relative isolate min-h-screen overflow-hidden px-5 pb-16 pt-28 md:px-8 md:pb-20 md:pt-28 lg:px-12 xl:px-16">
      <div className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(circle_at_78%_32%,rgba(14,165,233,0.18),transparent_34%),radial-gradient(circle_at_42%_64%,rgba(124,58,237,0.13),transparent_42%)]" />
      <div className="author-bottom-fade pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-48 bg-gradient-to-t from-[#02103d] to-transparent" />

      <div className="mx-auto grid w-full max-w-[1600px] grid-cols-1 items-center gap-10 lg:min-h-[calc(100vh-9rem)] lg:grid-cols-12 lg:gap-4">
        <div className="relative z-20 lg:col-span-7 lg:pr-6 xl:pr-12">
          <motion.div {...rise(0)} className="mb-7 flex items-center gap-3 text-xs font-black uppercase tracking-[0.28em] text-cyan-300">
            <span className="h-px w-10 bg-gradient-to-r from-cyan-400 to-blue-500" />
            <Sparkles size={15} />
            About me
          </motion.div>

          <motion.h1 {...rise(0.08)} className="max-w-[900px] text-[clamp(2.65rem,5.1vw,5.8rem)] font-black leading-[0.98] tracking-[-0.055em]">
            <span className="author-greeting block bg-gradient-to-b from-white via-slate-100 to-slate-400 bg-clip-text text-transparent">{data.greeting}</span>
            <span className="mt-2 block bg-[linear-gradient(105deg,#00ffcc_0%,#00e5ff_28%,#168cff_58%,#9b7cff_82%,#e0ffff_100%)] bg-clip-text text-transparent">{data.name}。</span>
          </motion.h1>

          <motion.div {...rise(0.16)} className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-2 text-lg font-bold text-slate-100 md:text-xl">
            {data.titles.map((title, index) => (
              <span key={title} className="flex items-center gap-3">
                {title}
                {index < data.titles.length - 1 && <span className="text-cyan-400/55">•</span>}
              </span>
            ))}
          </motion.div>

          <motion.p {...rise(0.24)} className="mt-6 max-w-3xl text-base leading-8 text-slate-300 md:text-lg md:leading-9">{data.description}</motion.p>

          <motion.div {...rise(0.32)} className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={scrollToAbout} className="group flex items-center gap-3 rounded-full bg-gradient-to-r from-cyan-500 via-blue-500 to-violet-500 px-6 py-3 text-sm font-bold text-white shadow-[0_14px_40px_rgba(14,165,233,0.2)] transition-transform duration-300 hover:-translate-y-1">
              {data.actionText}<ArrowDown size={16} className="transition-transform duration-300 group-hover:translate-y-1" />
            </button>
            <div className="flex items-center gap-2">
              {visibleSocials.map((social) => (
                <a
                  key={social.platform}
                  href={social.url}
                  aria-label={social.label}
                  title={social.label}
                  target={social.kind !== 'other' ? '_blank' : undefined}
                  rel={social.kind !== 'other' ? 'noopener noreferrer' : undefined}
                  className="grid h-11 w-11 place-items-center rounded-full bg-white/[0.055] text-slate-300 ring-1 ring-white/10 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:bg-cyan-400/10 hover:text-cyan-300 hover:ring-cyan-300/30"
                >
                  {social.kind === 'douyin' && (
                    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                      <path d="M14.2 3.2c.45 2.6 1.9 4.15 4.55 4.65v3.05a8.3 8.3 0 0 1-4.5-1.55v6.2a5.65 5.65 0 1 1-4.9-5.6v3.15a2.6 2.6 0 1 0 1.85 2.48V3.2h3Z" fill="currentColor" />
                      <path d="M12.2 3.2v12.35a2.62 2.62 0 0 1-3.45 2.48" fill="none" stroke="#25F4EE" strokeWidth="1.25" strokeLinecap="round" opacity=".9" />
                      <path d="M15.2 4.8a6.6 6.6 0 0 0 3.55 3.05" fill="none" stroke="#FE2C55" strokeWidth="1.25" strokeLinecap="round" opacity=".9" />
                    </svg>
                  )}
                  {social.kind === 'xiaohongshu' && (
                    <svg viewBox="0 0 28 24" className="h-5 w-6" aria-hidden="true">
                      <rect x="1" y="3" width="26" height="18" rx="6" fill="#FF2442" />
                      <path d="M6 8.2h16M7.5 12h13M9 15.8h10" stroke="white" strokeWidth="1.65" strokeLinecap="round" />
                    </svg>
                  )}
                  {social.kind === 'other' && social.icon === 'Github' && <Github size={18} />}
                  {social.kind === 'other' && social.icon === 'Linkedin' && <Linkedin size={18} />}
                  {social.kind === 'other' && social.icon === 'Mail' && <Mail size={18} />}
                </a>
              ))}
            </div>
          </motion.div>

          {stats.length > 0 && (
            <motion.div {...rise(0.4)} className="mt-10 grid max-w-3xl grid-cols-3 border-y border-white/10 py-6">
              {stats.slice(0, 3).map((stat, index) => (
                <div key={stat.label} className={index ? 'border-l border-white/10 px-5 md:px-8' : 'pr-5 md:pr-8'}>
                  <div className="author-stat-value bg-gradient-to-b from-white to-slate-400 bg-clip-text text-3xl font-black text-transparent md:text-4xl">{stat.value}</div>
                  <div className="author-stat-label mt-1 text-xs font-medium tracking-wide text-slate-500 md:text-sm">{stat.label}</div>
                </div>
              ))}
            </motion.div>
          )}
        </div>

        <motion.div initial={reduceMotion ? false : { opacity: 0, x: 42, scale: 0.97 }} animate={{ opacity: 1, x: 0, scale: 1 }} transition={{ duration: 0.9, delay: 0.12, ease: [0.2, 0, 0, 1] }} className="relative z-10 mx-auto h-[560px] w-full max-w-[620px] lg:col-span-5 lg:h-[min(78vh,850px)] lg:max-w-none">
          <div className="absolute inset-[8%_5%_8%_8%] rounded-[45%] bg-cyan-400/18 blur-[90px]" />
          <div className="absolute inset-0 overflow-hidden [mask-image:linear-gradient(to_bottom,transparent_0%,black_8%,black_80%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_8%,black_80%,transparent_100%)]">
            <Image src="/images/author-profile-2026.png" alt={`${data.name}个人照片`} fill priority sizes="(max-width: 1023px) 92vw, 42vw" className="object-cover object-top mix-blend-lighten saturate-[0.92] contrast-[1.03]" />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,#02103d_0%,rgba(2,16,61,0)_18%,rgba(2,16,61,0)_78%,#02103d_100%)] opacity-90" />
            <div className="absolute inset-0 bg-[linear-gradient(to_top,#02103d_0%,rgba(2,16,61,0)_50%,rgba(2,16,61,0.2)_100%)]" />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
