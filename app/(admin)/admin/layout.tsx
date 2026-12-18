import { redirect } from 'next/navigation';
import { requireSuperAdminFromCookies } from '@/lib/admin/rbac';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminAuthGuard } from '@/components/admin/AdminAuthGuard';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSuperAdminFromCookies();

  if (!session) {
    redirect('/dashboard');
  }

  return (
    <AdminAuthGuard>
      <div className="min-h-screen flex bg-zinc-950 text-zinc-100">
        <AdminSidebar
          adminName={session.name || session.email || 'Admin'}
          adminRole={session.role}
        />
        <main className="flex-1 min-w-0 overflow-y-auto bg-zinc-900/40">
          <div className="max-w-7xl mx-auto p-6 md:p-8">{children}</div>
        </main>
      </div>
    </AdminAuthGuard>
  );
}
