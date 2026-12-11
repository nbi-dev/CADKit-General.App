import React from 'react';
import { Hero } from '@/components/Hero';
import { ToolLaunchpad } from '@/components/ToolLaunchpad';
import { Footer } from '@/components/Footer';

export default function HomePage() {
  return (
    <>
      <main className="flex-1">
        <Hero />
        <ToolLaunchpad />
      </main>
      <Footer />
    </>
  );
}
