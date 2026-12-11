import React from 'react';
import type { Metadata } from 'next';
import { PrinzipienPlatform } from '@/components/PrinzipienPlatform';

export const metadata: Metadata = {
  title: 'Prinzipien & Leitbild | CADKit',
  description:
    'Unabhängigkeit, Kostenfreiheit, Zero-Login-Datenschutz, AGB-Konformität, OpenStreetMap-Lizenzierung und Open-Source-Transparenz von CADKit.',
};

export default function PrinzipienPage() {
  return <PrinzipienPlatform />;
}
