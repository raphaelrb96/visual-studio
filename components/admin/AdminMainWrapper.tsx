'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

export function AdminMainWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const parts = pathname.split('/').filter(Boolean);
  const isImmersiveEditor =
    (parts[0] === 'admin' && parts[1] === 'catalog' && parts.length >= 4) ||
    (parts[0] === 'admin' && parts[1] === 'create' && parts.length >= 2) ||
    (parts[0] === 'admin' && parts[1] === 'engine' && parts.length >= 3) ||
    (parts[0] === 'admin' && parts[1] === 'code-graph');

  const isFixedViewport =
    (parts[0] === 'admin' && parts[1] === 'engine' && parts.length >= 3) ||
    (parts[0] === 'admin' && parts[1] === 'code-graph');

  if (isImmersiveEditor) {
    return (
      <main
        className={`flex-1 min-w-0 h-screen bg-[#050505] p-0 ${
          isFixedViewport ? 'overflow-hidden flex flex-col' : 'overflow-y-auto overflow-x-hidden'
        }`}
      >
        {children}
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 h-screen overflow-y-auto overflow-x-hidden bg-[#050505] relative">
      {/* Subtle luxury Obsidian & Gold ambient glow */}
      <div className="pointer-events-none fixed top-0 left-64 right-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.07),transparent_65%)] z-0" />
      <div className="max-w-[1440px] mx-auto px-6 py-6 md:px-8 md:py-8">{children}</div>
    </main>
  );
}
