import type { Metadata } from 'next';
import { FleetInventoryTool } from '@/components/FleetInventoryTool';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'CADKit Bestand | Wachen- & Fahrzeugbestand',
  description:
    'Werte deine Wachen- und Fahrzeugübersicht per Copy-Paste (Strg+A / Strg+C) sofort lokal im Browser oder optional per KI strukturiert aus.',
};

export default function BestandPage() {
  return (
    <>
      <main className="flex-1">
        <FleetInventoryTool />
      </main>
      <Footer />
    </>
  );
}
