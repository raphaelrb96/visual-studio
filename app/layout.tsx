import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from './lib/AuthContext';

export const metadata: Metadata = {
  title: 'Vídeo Turbo | Estúdio de Produção de Vídeos',
  description: 'Plataforma modular de planejamento, identidade visual, biblioteca de mídias e geração de vídeos profissionais.',
  icons: {
    icon: '/brand/logo.jpg',
    apple: '/brand/logo.jpg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="pt-BR"
      className="dark"
      style={
        {
          '--font-space-grotesk': "'Space Grotesk', system-ui, sans-serif",
          '--font-jetbrains-mono': "'JetBrains Mono', monospace",
        } as React.CSSProperties
      }
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#040406] text-zinc-100 antialiased selection:bg-gold-500 selection:text-black font-[family-name:var(--font-space-grotesk),system-ui,sans-serif]">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
