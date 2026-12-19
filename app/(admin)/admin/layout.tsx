import { redirect } from 'next/navigation';
import { requireSuperAdminFromCookies } from '@/lib/admin/rbac';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminAuthGuard } from '@/components/admin/AdminAuthGuard';
import { AdminMainWrapper } from '@/components/admin/AdminMainWrapper';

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
        <AdminMainWrapper>{children}</AdminMainWrapper>
      </div>
    </AdminAuthGuard>
  );
}
