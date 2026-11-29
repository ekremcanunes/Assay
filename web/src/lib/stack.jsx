/*
  Teknoloji listesi — landing'deki teknoloji bölümü ve mobil teknoloji sayfası bu listeyi kullanır.
  Her teknolojinin kısa anlatımı lib/techBrief.js'te, aynı slug ile.

  İşaretler stilize geometrik çizimlerdir, resmi marka varlıkları değildir.
*/

const s = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  viewBox: '0 0 32 32',
  'aria-hidden': true,
}

export const TECH = [
  {
    slug: 'react', name: 'React 19', role: 'ARAYÜZ',
    icon: (
      <svg {...s}><circle cx="16" cy="16" r="2.6" fill="currentColor" stroke="none" />
        <ellipse cx="16" cy="16" rx="13" ry="5.2" />
        <ellipse cx="16" cy="16" rx="13" ry="5.2" transform="rotate(60 16 16)" />
        <ellipse cx="16" cy="16" rx="13" ry="5.2" transform="rotate(120 16 16)" /></svg>),
  },
  {
    slug: 'vite', name: 'Vite', role: 'BUILD',
    icon: (
      <svg {...s}><path d="M16 3 L28 7.5 L24.5 25 L16 29 L7.5 25 L4 7.5 Z" strokeLinejoin="round" />
        <path d="M17.5 8 L13 17.5 h4 L14.5 24 L20 14 h-4 z" fill="currentColor" stroke="none" /></svg>),
  },
  {
    slug: 'tailwind', name: 'Tailwind v4', role: 'STİL',
    icon: (
      <svg {...s}><path d="M4 13 c2.5-5 5-6.5 7.5-4.5 1.7 1.3 2 3 4.5 3 2.5 0 3.5-2 3.5-2 -2.5 5-5 6.5-7.5 4.5 -1.7-1.3-2-3-4.5-3 -2.5 0-3.5 2-3.5 2 z" fill="currentColor" stroke="none" />
        <path d="M12.5 22 c2.5-5 5-6.5 7.5-4.5 1.7 1.3 2 3 4.5 3 2.5 0 3.5-2 3.5-2 -2.5 5-5 6.5-7.5 4.5 -1.7-1.3-2-3-4.5-3 -2.5 0-3.5 2-3.5 2 z" fill="currentColor" stroke="none" /></svg>),
  },
  {
    slug: 'auth-visual', name: 'Giriş görseli', role: 'CANVAS + SVG',
    icon: (
      <svg {...s}><path d="M9 5 v6 M9 22 v5 M16 3 v4 M16 18 v6 M23 8 v4 M23 21 v5" />
        <rect x="6.5" y="11" width="5" height="11" />
        <rect x="13.5" y="7" width="5" height="11" fill="currentColor" stroke="none" />
        <rect x="20.5" y="12" width="5" height="9" /></svg>),
  },
  {
    slug: 'dotnet', name: '.NET 9', role: 'SERVİSLER',
    icon: (
      <svg {...s}><path d="M6 8 h20 v16 a2 2 0 0 1-2 2 H8 a2 2 0 0 1-2-2 Z" strokeLinejoin="round" />
        <path d="M6 13 h20 M6 18 h20" /><path d="M11 5 v3 M21 5 v3" /></svg>),
  },
  {
    slug: 'postgresql', name: 'PostgreSQL', role: 'KALICI VERİ',
    icon: (
      <svg {...s}><ellipse cx="16" cy="8" rx="11" ry="4" />
        <path d="M5 8 v16 c0 2.2 4.9 4 11 4 s11-1.8 11-4 V8" />
        <path d="M5 16 c0 2.2 4.9 4 11 4 s11-1.8 11-4" /></svg>),
  },
  {
    slug: 'redis', name: 'Redis', role: 'CACHE',
    icon: (
      <svg {...s}><path d="M4 10 L16 5 L28 10 L16 15 Z" strokeLinejoin="round" />
        <path d="M4 16 L16 21 L28 16" /><path d="M4 22 L16 27 L28 22" /></svg>),
  },
  {
    slug: 'kratos', name: 'Ory Kratos', role: 'KİMLİK',
    icon: (
      <svg {...s}><path d="M16 3 L27 8 v8 c0 7-5 11.5-11 13 -6-1.5-11-6-11-13 V8 Z" strokeLinejoin="round" />
        <path d="M11.5 16 l3.2 3.2 L21 12.5" /></svg>),
  },
  {
    slug: 'docker', name: 'Docker', role: 'ÇALIŞTIRMA',
    icon: (
      <svg {...s}><rect x="4" y="17" width="5" height="5" /><rect x="10.5" y="17" width="5" height="5" />
        <rect x="17" y="17" width="5" height="5" /><rect x="10.5" y="10.5" width="5" height="5" />
        <rect x="17" y="10.5" width="5" height="5" />
        <path d="M22 19.5 c4 0 6-1.5 6-1.5 0 4.5-3.5 8.5-9 8.5 -7 0-11-4.5-11-4.5" /></svg>),
  },
  {
    slug: 'nginx', name: 'nginx', role: 'GİRİŞ KAPISI',
    icon: (
      <svg {...s}><path d="M5 26 V9 L16 26 V9" strokeLinejoin="round" />
        <path d="M21 12 h6 M24 9 v6" opacity=".55" /></svg>),
  },
  {
    slug: 'aws', name: 'AWS', role: 'BULUT — SIRADA',
    icon: (
      <svg {...s}><path d="M6 14 a5 5 0 0 1 4.6-5 6.4 6.4 0 0 1 12 1.6 A4.4 4.4 0 0 1 26 19 H9 a4 4 0 0 1-3-5 z" strokeLinejoin="round" />
        <path d="M6 24 c4 1.8 8 2.6 10 2.6 s6-.8 10-2.6" strokeLinecap="round" />
        <path d="M24 22.6 l2.4 1.4 -1 2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>),
  },
  {
    slug: 'github-actions', name: 'GitHub Actions', role: 'CI/CD',
    icon: (
      <svg {...s}><circle cx="16" cy="16" r="11" /><path d="M16 9 v7 l5 3" />
        <path d="M25 7 l2.5-2.5 M27.5 4.5 v4 M27.5 4.5 h-4" opacity=".55" /></svg>),
  },
  {
    slug: 'tanstack-query', name: 'TanStack Query', role: 'SUNUCU VERİSİ',
    icon: (
      <svg {...s}><rect x="4" y="6" width="24" height="20" rx="2" strokeLinejoin="round" />
        <path d="M4 11 h24" /><path d="M9 17 h6 M9 21 h10" /><circle cx="21.5" cy="17.5" r="2.5" /></svg>),
  },
]

export const DEFAULT_TECH = 'nginx'
