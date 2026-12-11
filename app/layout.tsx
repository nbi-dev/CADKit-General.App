import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { ThemeProvider } from '@/components/ThemeProvider';
import { AppShell } from '@/components/AppTransitionProvider';
import { CadkitStoreProvider } from '@/context/CadkitStoreContext';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CADKit Hub: Unabhängige Planungs- und Rechen-Tools für Rescue Operator',
  description:
    'Kostenlose, werbefreie Web-Tools für Realbau, 90-%-Polygon-Budget, Insolvenz-Stresstest, Notrufabfrage und Bestandsauswertung, direkt im Browser für deinen Zweitmonitor.',
  openGraph: {
    title: 'CADKit Hub: Präzise Planung für deinen Zweitmonitor',
    description:
      'Unabhängige, kostenlose und werbefreie Planungs- und Rechen-Tools für Rescue Operator, ohne Login und ohne Tracking.',
    type: 'website',
    locale: 'de_DE',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'CADKit Hub: Präzise Planung für deinen Zweitmonitor',
    description:
      'Unabhängige, kostenlose und werbefreie Web-Tools für Realbau, Polygon-Budget und Einsatzkalkulation.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="de"
      data-theme="dark"
      className={`${inter.variable} ${jetbrainsMono.variable} dark`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-blue-600/30 selection:text-white">
        <ThemeProvider>
          <CadkitStoreProvider>
            <AppShell>{children}</AppShell>
          </CadkitStoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
