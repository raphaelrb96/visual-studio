import { CatalogSectionView } from '@/components/admin/catalog/CatalogSectionView';

export default function AdminCatalogModelsPage() {
  return (
    <CatalogSectionView
      collection="video_models"
      title="Catálogo v8.0 — Modelos de Vídeo"
      subtitle="Gerencie os modelos compostos e sequências de cenas."
    />
  );
}
