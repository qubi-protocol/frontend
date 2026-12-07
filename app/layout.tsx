import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'qubi — Post-quantum encrypted delivery', template: 'qubi — %s' },
  description: 'Explore the qubi delivery mission, run the live SDK, and inspect the V14 public proof evidence.',
  icons: { icon: '/assets/qubi-logo.png' },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#080b17', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className="dark"><body>{children}</body></html>;
}
