import type { Metadata } from 'next';
import { WachplanerWorkspace } from '@/components/WachplanerWorkspace';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'CADKit Wachplaner | Standort- & Fahrzeugplaner',
  description:
    'Plane optimale Wachenstandorte, schließe Abdeckungslücken per Lücken-Finder und stelle passende Fahrzeugkonzepte pro Stellplatz zusammen.',
};

export default function WachplanerPage() {
  return (
    <>
      <main className="flex-1">
        <WachplanerWorkspace />
      </main>
      <Footer />
    </>
  );
}
