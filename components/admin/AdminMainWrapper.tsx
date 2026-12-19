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
      <main className="flex-1 min-w-0 h-screen overflow-hidden bg-zinc-950 p-3">
        {children}
      </main>
    );
  }

  return (
    <main className="flex-1 min-w-0 overflow-y-auto bg-zinc-900/40">
      <div className="max-w-[1440px] mx-auto p-6 md:p-8">{children}</div>
    </main>
  );
}
