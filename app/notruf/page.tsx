import type { Metadata } from 'next';
import { EmergencyCallTool } from '@/components/EmergencyCallTool';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'CADKit Notruf | Notrufabfrage & Leitstellengespräch',
  description:
    'Interaktive Notrufabfrage für den Leitstellenmodus mit Szenario-Tabs, kopierbaren Chat-Bausteinen, Live-Checkliste, Red Flags und Schnell-Notizblock.',
};

export default function NotrufPage() {
  return (
    <>
      <main className="flex-1">
        <EmergencyCallTool />
      </main>
      <Footer />
    </>
  );
}
