import { redirect } from 'next/navigation';

export default function AdminCatalogRootRedirect() {
  redirect('/admin/catalog/models');
}
