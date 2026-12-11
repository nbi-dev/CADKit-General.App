import React from 'react';
import type { Metadata } from 'next';
import { WikiPlatform } from '@/components/WikiPlatform';

export const metadata: Metadata = {
  title: 'BOS-Wiki & Guide | CADKit',
  description:
    'Interaktive CADKit Wissensbasis mit 2-Ebenen-Suche, Rufnamen-Assistent, Fahrzeugbroschüre (Feuerwehr, Rettungsdienst, Polizei), FMS-Status 0 bis 9 und Notrufabfrage.',
};

export default function WikiPage() {
  return <WikiPlatform />;
}
