'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Wrench, ShieldCheck, ArrowDown } from 'lucide-react';
import { KitCadLogo } from '@/components/KitCadLogo';
import { BerlinHeroMap } from '@/components/BerlinHeroMap';
import { TransitionLink } from '@/components/AppTransitionProvider';

export function Hero() {
  const scrollToMinitools = () => {
    const el = document.getElementById('hub-minitools');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="relative overflow-hidden pt-[118px] pb-16 sm:pt-[136px] sm:pb-20">
      <BerlinHeroMap />

      <div className="relative z-20 mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          className="mx-auto flex max-w-2xl flex-col items-center text-center"
        >
          {/* Centered CADKit CK-Signet */}
          <div className="mb-5 flex h-14 w-20 items-center justify-center rounded-2xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-glass)] backdrop-blur-xl shadow-sm">
            <KitCadLogo size={28} />
          </div>

          {/* Compact Status Metadata Line */}
          <p className="mb-4 text-[12px] font-medium tracking-[0.04em] text-[var(--kc-text-secondary)]">
            Externes Leitstellen-Toolkit &nbsp;·&nbsp; Kostenlos &nbsp;·&nbsp;
            Zero-Login &nbsp;·&nbsp; Open Data
          </p>

          {/* Primary Headline */}
          <h1 className="text-balance text-3xl font-semibold tracking-[-0.025em] text-[var(--kc-text-primary)] sm:text-[44px] sm:leading-[1.1]">
            Präzise Planung für deinen Zweitmonitor.
          </h1>

          {/* Concise Subtext */}
          <p className="mt-4 max-w-[560px] text-balance text-[15px] leading-relaxed text-[var(--kc-text-secondary)] sm:text-base">
            Der zentrale CADKit-Hub für unabhängige Planungs-, Karten- und
            Rechenwerkzeuge rund um Realbau und Leitstellenbetrieb: direkt im
            Browser, ohne Konto und ohne Werbung.
          </p>

          {/* Two Clear Hub CTAs */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={scrollToMinitools}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--kc-btn-primary-bg)] px-5 text-[14px] font-semibold text-[var(--kc-btn-primary-text)] shadow-sm transition-colors duration-150 hover:bg-[var(--kc-btn-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Wrench className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span>Minitools entdecken</span>
              <ArrowDown className="h-4 w-4 shrink-0 opacity-70" strokeWidth={1.75} />
            </button>

            <TransitionLink
              href="/prinzipien"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-btn-secondary-bg)] px-5 text-[14px] font-medium text-[var(--kc-btn-secondary-text)] backdrop-blur-xl transition-colors duration-150 hover:bg-[var(--kc-btn-secondary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 whitespace-nowrap shrink-0"
            >
              <ShieldCheck
                className="h-4 w-4 shrink-0 text-[var(--kc-text-secondary)]"
                strokeWidth={1.5}
              />
              <span>Prinzipien lesen</span>
            </TransitionLink>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
