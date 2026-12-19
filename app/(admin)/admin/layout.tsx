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
      <div className="h-screen w-screen overflow-hidden flex bg-[#050505] text-zinc-100 selection:bg-gold-500 selection:text-black">
        <AdminSidebar
          adminName={session.name || session.email || 'Super Admin'}
          adminRole={session.role}
        />
        <AdminMainWrapper>{children}</AdminMainWrapper>
      </div>
    </AdminAuthGuard>
  );
}
