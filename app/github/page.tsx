import React from 'react';
import type { Metadata } from 'next';
import { GitHubExplorerView } from '@/components/GitHubExplorerModal';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'GitHub Repository Explorer | CADKit',
  description:
    'Live-Einblick in das öffentliche Open-Source-Repository nbi-dev/CADKit-General.App direkt in CADKit.',
};

export default function GithubPage() {
  return (
    <>
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <GitHubExplorerView mode="page" />
      </main>
      <Footer />
    </>
  );
}
