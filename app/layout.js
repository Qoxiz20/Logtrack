import './globals.css';
import { Public_Sans } from 'next/font/google';
import Providers from '@/components/Providers';

const sans = Public_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-sans', display: 'swap' });

export const metadata = {
  title: 'LHG Wheels — Dispatch',
  description: 'Log deliveries and flag errors. Rewards live in LHG Journey.',
  manifest: '/manifest.json',
};

export const viewport = { viewportFit: 'cover', themeColor: '#F2F4F3' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="font-sans text-ink bg-canvas">
        {/* Providers = pop-up messages + the login / permission check for every page */}
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
