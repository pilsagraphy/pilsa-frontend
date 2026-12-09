import AuthGuard from '@/components/common/AuthGuard';
import AdminSuggestionDetailSection from '@/components/service/adminSuggestions/AdminSuggestionDetailSection';

export default async function AdminSuggestionDetailPage({ params }) {
  const { suggestionId } = await params;
  return (
    <AuthGuard>
      <AdminSuggestionDetailSection suggestionId={suggestionId} />
    </AuthGuard>
  );
}
