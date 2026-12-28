import type { ReactNode } from 'react';
import Link from 'next/link';
import { BrandLockup, Icon } from '@/components/StitchUI';

const AUTH_HIGHLIGHTS = [
  { icon: 'track_changes', label: 'Understand the habits shaping your credit health' },
  { icon: 'tune', label: 'Simulate score moves before you act' },
  { icon: 'auto_awesome', label: 'Follow a personalised, educational action plan' },
];

/** Ocean Glass auth frame: deep-blue brand panel + frosted auth card. */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)] text-on-background relative overflow-x-hidden">
      <div className="pointer-events-none fixed -top-24 right-[-6rem] w-[22rem] h-[22rem] rounded-full bg-clear-blue/25 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none fixed bottom-[-8rem] left-[-6rem] w-[20rem] h-[20rem] rounded-full bg-ocean-blue/20 blur-3xl" aria-hidden="true" />
      {/* Brand panel */}
      <aside className="ocean-hero relative hidden lg:flex flex-col justify-between p-lg xl:p-xl 2xl:p-2xl overflow-hidden">
        <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-sky/30 blur-3xl" aria-hidden="true" />
        <div className="absolute -bottom-28 -left-16 w-80 h-80 rounded-full bg-primary/50 blur-3xl" aria-hidden="true" />
        <Link href="/" className="relative inline-flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70" aria-label="CreditCompass home">
          <BrandLockup size={36} light wordmarkClass="font-headline text-headline-sm" tagline />
        </Link>

        <div className="relative max-w-md xl:max-w-lg flex flex-col gap-md xl:gap-lg py-lg xl:py-xl">
          <span className="ocean-pill self-start px-md py-xs font-label text-label-md">
            <Icon name="shield" className="text-[16px]" />
            Educational credit health platform
          </span>
          <h2 className="font-headline text-[30px] leading-[36px] xl:text-[38px] xl:leading-[46px] 2xl:text-[42px] 2xl:leading-[50px] font-bold tracking-[-0.5px] text-white">
            Navigate better credit, clearly.
          </h2>
          <p className="font-body text-body-md xl:text-body-lg text-white/80 max-w-md">
            Track your self-reported credit profile, understand the factors that shape it, and follow calm,
            educational steps towards healthier habits.
          </p>
          <ul className="flex flex-col gap-xs xl:gap-sm pt-xs">
            {AUTH_HIGHLIGHTS.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-sm rounded-full border border-white/20 bg-white/10 px-md py-xs xl:py-sm font-body text-body-sm xl:text-body-md text-white/90 backdrop-blur-md"
              >
                <Icon name={item.icon} className="text-[17px] xl:text-[19px] text-white shrink-0" />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative font-body text-body-sm text-white/60">
          Private by design · No hard credit pulls · Not a credit bureau
        </p>
      </aside>

      {/* Form side */}
      <div className="relative flex flex-col justify-between px-md py-sm sm:px-lg sm:py-md lg:px-xl lg:py-md min-h-screen">
        <header className="w-full max-w-[460px] mx-auto flex items-center justify-between py-xs">
          <Link
            href="/"
            className="lg:hidden inline-flex items-center gap-sm rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            aria-label="CreditCompass home"
          >
            <BrandLockup size={32} tagline />
          </Link>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-xs rounded-full glass-strong backdrop-blur-2xl px-md py-xs min-h-[34px] font-label text-label-md text-on-surface-variant hover:text-on-surface transition-colors"
          >
            <Icon name="arrow_back" className="text-[15px]" />
            <span>Back to home</span>
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center py-sm lg:py-md">
          <div className="w-full max-w-[460px] flex flex-col gap-md">
            <div className="flex flex-col gap-1 px-xs">
              <h1 className="font-headline text-[24px] leading-[30px] sm:text-[26px] sm:leading-[32px] xl:text-[28px] xl:leading-[34px] tracking-[-0.3px] text-primary">{title}</h1>
              <p className="font-body text-body-sm sm:text-body-md text-on-surface-variant">{subtitle}</p>
            </div>

            <div className="glass-strong backdrop-blur-2xl rounded-2xl p-md sm:p-lg flex flex-col gap-sm sm:gap-md">{children}</div>

            {footer && (
              <div className="text-center font-body text-body-sm sm:text-body-md text-on-surface-variant">{footer}</div>
            )}
          </div>
        </main>

        <footer className="w-full max-w-[460px] mx-auto text-center pt-xs pb-xs">
          <p className="font-body text-[11px] sm:text-body-sm text-on-surface-variant">
            Educational credit-improvement platform · Signing in never triggers a credit enquiry.
          </p>
        </footer>
      </div>
    </div>
  );
}
