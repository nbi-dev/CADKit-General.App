import type { Metadata } from 'next';
import { MapWorkspace } from '@/components/MapWorkspace';
import { Footer } from '@/components/Footer';

export const metadata: Metadata = {
  title: 'CADKit Map — Realbau-GIS & 90-%-Polygon-Wächter',
  description:
    'Prüfe Einsatzgebiets-Polygone gegen das 90-%-Flächenbudget, finde reale OpenStreetMap-Wachen und prüfe Fahrzeit-Isochronen.',
};

export default function MapPage() {
  return (
    <>
      <main className="flex-1">
        <MapWorkspace />
      </main>
      <Footer />
    </>
  );
}
