import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Bot, Globe2, Layers3, Newspaper, Search, Sparkles } from 'lucide-react';
import ModernLayout from '@/app/components/modern/ModernLayout';

const SITE_URL = 'https://www.weilai.wang';
const LOGO_URL = `${SITE_URL}/uploads/upload-1769093322120-723992915.png`;

export const metadata: Metadata = {
  title: 'Weilai — Chinese AI Portal and AI Solutions for SMBs',
  description:
    'Weilai is a Chinese AI portal for small and medium-sized businesses, covering AI news, enterprise RAG knowledge bases, GEO, omnichannel AI, and AI-powered websites.',
  keywords: [
    'Weilai',
    'Chinese AI portal',
    'AI news',
    'RAG knowledge base',
    'generative engine optimization',
    'GEO',
    'AI-powered websites',
    'SMB AI solutions',
  ],
  alternates: {
    canonical: `${SITE_URL}/en`,
    languages: {
      'en': `${SITE_URL}/en`,
      'zh-CN': SITE_URL,
      'x-default': `${SITE_URL}/`,
    },
  },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/en`,
    title: 'Weilai — Chinese AI Portal and AI Solutions for SMBs',
    description:
      'Explore Chinese AI news and practical AI solutions for SMBs, including enterprise RAG knowledge bases, GEO, omnichannel AI, and intelligent websites.',
    siteName: 'Weilai AI Portal',
    locale: 'en_US',
    images: [
      {
        url: LOGO_URL,
        alt: 'Weilai AI Portal logo',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Weilai — Chinese AI Portal and AI Solutions for SMBs',
    description:
      'Chinese AI news and practical RAG, GEO, omnichannel, and AI website solutions for small and medium-sized businesses.',
    images: [LOGO_URL],
  },
};

const services = [
  {
    title: 'Enterprise Knowledge Bases',
    description:
      'Turn company documents, product information, and internal expertise into a searchable RAG knowledge base that gives grounded, useful answers.',
    href: '/gallery/22',
    cta: 'Explore RAG knowledge bases',
    icon: Layers3,
  },
  {
    title: 'GEO & AI-Powered Websites',
    description:
      'Build intelligent websites and improve generative engine optimization (GEO), helping your business become easier to discover and understand in AI answers.',
    href: '/gallery/24',
    cta: 'See GEO and smart sites',
    icon: Search,
  },
  {
    title: 'Omnichannel AI',
    description:
      'Connect website, social, and service channels with AI experiences that keep customer conversations consistent across touchpoints.',
    href: '/gallery/18',
    cta: 'View omnichannel solutions',
    icon: Bot,
  },
];

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Weilai — Chinese AI Portal and AI Solutions for SMBs',
  url: `${SITE_URL}/en`,
  inLanguage: 'en',
  description:
    'An English introduction to Weilai, a Chinese AI portal covering AI news, enterprise RAG knowledge bases, GEO, omnichannel AI, and AI-powered websites for SMBs.',
  about: {
    '@type': 'Organization',
    name: 'Weilai AI Portal',
    url: SITE_URL,
    logo: LOGO_URL,
  },
};

export default function EnglishLandingPage() {
  return (
    <ModernLayout className="bg-[#02103d] text-slate-100">
    <div className="site-english-page relative min-h-screen overflow-hidden bg-[#02103d] text-slate-100 md:pt-20">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgba(34,211,238,0.18),transparent_32%),radial-gradient(circle_at_85%_12%,rgba(99,102,241,0.22),transparent_30%),linear-gradient(180deg,#02103d_0%,#04183f_45%,#020817_100%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-20 [background-image:linear-gradient(rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.08)_1px,transparent_1px)] [background-size:48px_48px]" />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <header className="english-page-header relative z-10 border-b border-white/10 bg-[#02103d]/80 backdrop-blur-xl">
        <div className="mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-6 px-5 pr-28 sm:px-8 sm:pr-28 md:pr-8">
          <Link href="/en" className="flex items-center gap-3 md:hidden" aria-label="Weilai English home">
            <img
              src={LOGO_URL}
              alt="Weilai AI Portal logo"
              width="44"
              height="44"
              className="h-11 w-11 rounded-xl border border-cyan-300/30 bg-white/10 object-cover shadow-lg shadow-cyan-950/40"
            />
            <span>
              <span className="block text-base font-semibold tracking-wide text-white">WEILAI.WANG</span>
              <span className="block text-xs text-cyan-200/80">Chinese AI Portal</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-7 text-sm text-slate-300 md:flex" aria-label="English navigation">
            <a href="#solutions" className="transition-colors hover:text-cyan-200">Solutions</a>
            <Link href="/about" className="transition-colors hover:text-cyan-200">About</Link>
            <Link href="/contact" className="transition-colors hover:text-cyan-200">Contact</Link>
          </nav>

          <div className="hidden items-center gap-2 sm:gap-3 md:flex">
            <Link
              href="/contact"
              className="english-talk-cta inline-flex min-h-11 items-center rounded-full border border-cyan-300/40 bg-cyan-300/10 px-4 text-sm font-semibold text-cyan-100 transition hover:border-cyan-200 hover:bg-cyan-300/20"
            >
              Talk to us
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        <section className="mx-auto grid max-w-7xl gap-12 px-5 pb-20 pt-20 sm:px-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:pb-28 lg:pt-28">
          <div>
            <div className="english-hero-eyebrow mb-6 inline-flex items-center gap-2 rounded-full border border-cyan-300/25 bg-cyan-300/10 px-4 py-2 text-sm text-cyan-100">
              <Sparkles aria-hidden="true" className="h-4 w-4" />
              Practical AI for growing businesses
            </div>
            <h1 className="max-w-4xl text-4xl leading-tight text-white sm:text-5xl lg:text-6xl lg:leading-[1.08]">
              Understand Chinese AI.
              <span className="mt-2 block bg-gradient-to-r from-cyan-300 via-blue-300 to-violet-300 bg-clip-text text-transparent">
                Put it to work for your business.
              </span>
            </h1>
            <p className="mt-7 max-w-3xl text-lg leading-8 text-slate-300 sm:text-xl">
              Weilai is a Chinese AI portal for small and medium-sized businesses. We cover important AI news and turn emerging technology into practical solutions—from enterprise knowledge bases using retrieval-augmented generation (RAG) to generative engine optimization (GEO), omnichannel AI, and AI-powered websites.
            </p>
            <div className="mt-9 flex flex-col gap-4 sm:flex-row">
              <a
                href="#solutions"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-400 to-blue-500 px-6 font-semibold text-slate-950 shadow-lg shadow-cyan-950/40 transition hover:brightness-110"
              >
                Explore our solutions <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </a>
              <Link
                href="/"
                hrefLang="zh-CN"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 bg-white/5 px-6 font-semibold text-white transition hover:border-white/35 hover:bg-white/10"
              >
                Browse the Chinese portal
              </Link>
            </div>
          </div>

          <div className="relative rounded-3xl border border-white/15 bg-white/[0.07] p-6 shadow-2xl shadow-blue-950/50 backdrop-blur-xl sm:p-8">
            <div className="absolute -right-10 -top-12 h-36 w-36 rounded-full bg-violet-500/20 blur-3xl" />
            <p className="english-feature-title text-sm font-semibold uppercase tracking-[0.2em] text-cyan-200">What you will find</p>
            <div className="mt-6 space-y-5">
              {[
                { label: 'AI intelligence', text: 'Curated developments from China and around the world', icon: Newspaper },
                { label: 'Business-ready RAG', text: 'Knowledge systems grounded in your own information', icon: Layers3 },
                { label: 'GEO visibility', text: 'Content and sites designed for the age of AI search', icon: Globe2 },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="english-feature-card flex gap-4 rounded-2xl border border-white/10 bg-slate-950/30 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-300/10 text-cyan-200">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-white">{item.label}</h2>
                      <p className="mt-1 text-sm leading-6 text-slate-400">{item.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section id="solutions" className="english-solutions-section border-y border-white/10 bg-slate-950/25 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-3xl">
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">AI solutions for SMBs</p>
              <h2 className="mt-4 text-3xl text-white sm:text-4xl">From useful information to measurable capability</h2>
              <p className="mt-5 text-lg leading-8 text-slate-300">
                We help teams move beyond AI experimentation. Each solution is designed around real business content, customer journeys, and discoverability—not technology for its own sake.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {services.map((service) => {
                const Icon = service.icon;
                return (
                  <article key={service.title} className="group flex flex-col rounded-3xl border border-white/10 bg-white/[0.06] p-7 transition hover:-translate-y-1 hover:border-cyan-300/35 hover:bg-white/[0.09]">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-300/20 to-blue-500/20 text-cyan-200 ring-1 ring-cyan-200/20">
                      <Icon aria-hidden="true" className="h-6 w-6" />
                    </div>
                    <h3 className="mt-6 text-2xl text-white">{service.title}</h3>
                    <p className="mt-4 flex-1 leading-7 text-slate-300">{service.description}</p>
                    <Link href={service.href} className="mt-7 inline-flex min-h-11 items-center gap-2 font-semibold text-cyan-200 transition group-hover:text-cyan-100">
                      {service.cta} <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-12 px-5 py-20 sm:px-8 sm:py-24 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">A bridge to China&apos;s AI ecosystem</p>
            <h2 className="mt-4 text-3xl text-white sm:text-4xl">Context, implementation, and a local point of view</h2>
          </div>
          <div className="space-y-5 text-lg leading-8 text-slate-300">
            <p>
              China&apos;s AI market moves quickly, with its own platforms, products, and customer behaviors. Weilai follows these developments in Chinese and makes the most relevant ideas accessible to teams looking for practical direction.
            </p>
            <p>
              Whether you need a reliable enterprise knowledge base, stronger visibility in generative search, or an intelligent website that can support customers around the clock, we focus on solutions that fit the realities of an SMB.
            </p>
            <div className="flex flex-wrap gap-4 pt-2">
              <Link href="/about" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-5 font-semibold text-white transition hover:bg-white/10">About Weilai</Link>
              <Link href="/contact" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-cyan-300/30 bg-cyan-300/10 px-5 font-semibold text-cyan-100 transition hover:bg-cyan-300/20">Contact us <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
            </div>
          </div>
        </section>

        <section className="border-t border-white/10 bg-gradient-to-r from-cyan-500/10 via-blue-500/10 to-violet-500/10 py-16">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-5 sm:px-8 lg:flex-row lg:items-center">
            <div>
              <h2 className="text-3xl text-white">Ready to make AI useful?</h2>
              <p className="mt-3 max-w-2xl text-lg text-slate-300">Tell us what your business is trying to improve. We will help identify a focused, practical next step.</p>
            </div>
            <Link href="/contact" className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-white px-6 font-semibold text-[#02103d] transition hover:bg-cyan-100">
              Start a conversation <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/10 bg-[#020817] py-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 text-sm text-slate-400 sm:px-8 md:flex-row md:items-center md:justify-between">
          <p>© 2024–2026 Weilai AI Portal. All rights reserved.</p>
          <nav className="flex flex-wrap gap-x-6 gap-y-3" aria-label="Footer navigation">
            <Link href="/" hrefLang="zh-CN" className="transition-colors hover:text-cyan-200">Chinese homepage</Link>
            <Link href="/about" className="transition-colors hover:text-cyan-200">About</Link>
            <Link href="/contact" className="transition-colors hover:text-cyan-200">Contact</Link>
          </nav>
        </div>
      </footer>
    </div>
    </ModernLayout>
  );
}
