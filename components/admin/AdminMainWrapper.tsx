'use client';

import React from 'react';
import { usePathname } from 'next/navigation';

export function AdminMainWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // Detect immersive workbench routes: /admin/catalog/<type>/<id>
  const parts = pathname.split('/').filter(Boolean);
  const isImmersiveEditor =
    parts[0] === 'admin' && parts[1] === 'catalog' && parts.length >= 4;

  if (isImmersiveEditor) {
    return (
      <main className="flex-1 min-w-0 h-screen overflow-hidden bg-[#050505] p-0">
        {children}
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 h-screen overflow-y-auto overflow-x-hidden bg-[#050505] relative">
      {/* Subtle luxury Obsidian & Gold ambient glow */}
      <div className="pointer-events-none fixed top-0 left-64 right-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,0.07),transparent_65%)] z-0" />
      <div className="relative z-10 max-w-[1440px] mx-auto p-6 md:p-8">{children}</div>
    </main>
  );
}
