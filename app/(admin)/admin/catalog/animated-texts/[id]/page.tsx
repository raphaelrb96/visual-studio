import { AnimatedTextAdminEditor } from '@/components/admin/studio/editors/AnimatedTextAdminEditor';

export default function AdminEditAnimatedTextPage({ params }: { params: { id: string } }) {
  return <AnimatedTextAdminEditor id={decodeURIComponent(params.id)} />;
}
