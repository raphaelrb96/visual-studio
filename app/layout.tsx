import type { Metadata } from 'next';
import { Space_Grotesk, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from './lib/AuthContext';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-space-grotesk',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '700', '800'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Vídeo Turbo | Estúdio de Produção de Vídeos',
  description: 'Plataforma modular de planejamento, identidade visual, biblioteca de mídias e geração de vídeos profissionais.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR" className={`dark ${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#040406] text-zinc-100 antialiased selection:bg-gold-500 selection:text-black font-[family-name:var(--font-space-grotesk),system-ui,sans-serif]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
