'use client';

import React from 'react';
import { Github, ArrowUpRight } from 'lucide-react';
import { useAppTransition } from '@/components/AppTransitionProvider';

interface DocGithubTriggerProps {
  label?: string;
}

export function DocGithubTrigger({
  label = 'Repository nbi-dev/CADKit-General.App im Explorer öffnen',
}: DocGithubTriggerProps) {
  const { openGithubExplorer } = useAppTransition();

  return (
    <button
      type="button"
      onClick={openGithubExplorer}
      className="inline-flex items-center gap-2 rounded-xl border border-[var(--kc-border-strong)] bg-[var(--kc-surface-tile)] px-4 py-2.5 text-[13px] font-medium text-[var(--kc-text-primary)] transition-colors hover:border-[var(--kc-accent-blue-border)] hover:bg-[var(--kc-accent-blue-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
    >
      <Github className="h-4 w-4 shrink-0" strokeWidth={1.6} />
      <span>{label}</span>
      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-75" strokeWidth={1.75} />
    </button>
  );
}
