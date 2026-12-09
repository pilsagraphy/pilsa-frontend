import AuthGuard from '@/components/common/AuthGuard';
import SuggestionDetailSection from '@/components/service/suggestion/SuggestionDetailSection';

export default async function SuggestionDetailPage({ params }) {
  const { suggestionId } = await params;
  return (
    <AuthGuard>
      <SuggestionDetailSection suggestionId={suggestionId} />
    </AuthGuard>
  );
}
