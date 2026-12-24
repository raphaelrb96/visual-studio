import React from 'react';
import { CodeGraphExplorer } from '@/components/admin/CodeGraphExplorer';

export default function AdminCodeGraphPage() {
  return (
    <div className="fixed inset-0 z-40 w-screen h-screen overflow-hidden bg-[#050508]">
      <CodeGraphExplorer />
    </div>
  );
}
