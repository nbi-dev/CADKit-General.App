import type { Metadata } from 'next';
import { CalcWorkspace } from '@/components/CalcWorkspace';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'CADKit Calc — Insolvenz-, Modul- & Schlauchrechner',
  description:
    'Simuliere Tagesunterhalt, Kreditraten, -50.000-€-Insolvenz-Puffer, Doppelleitungs-Schlauchreichweite und Modulslots.',
};

export default function CalcPage() {
  return (
    <>
      <main className="flex-1">
        <CalcWorkspace />
      </main>
      <Footer />
    </>
  );
}
