import { EffectAdminEditor } from '@/components/admin/studio/editors/EffectAdminEditor';

export default function AdminEditEffectPage({ params }: { params: { id: string } }) {
  return <EffectAdminEditor id={decodeURIComponent(params.id)} />;
}
