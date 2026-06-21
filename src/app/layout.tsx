import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Provider from './_trpc/Provider';

// Optimize fonts using Google Fonts
const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: 'SwapTrack | Automated Vehicle-GPS Swap Management',
  description: 'Technician capture portal and DX approval pipeline for managing vehicle GPS tracker re-assignments with Gemini OCR.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full">
      <body className={`${inter.variable} font-sans bg-slate-950 text-slate-100 antialiased min-h-screen flex flex-col`}>
        {/* Wrap the entire app inside the tRPC provider */}
        <Provider>
          <div className="flex-grow flex flex-col justify-between">
            {children}
          </div>
        </Provider>
      </body>
    </html>
  );
}
