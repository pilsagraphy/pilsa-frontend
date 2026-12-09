import AuthGuard from '@/components/common/AuthGuard';
import SuggestionFormSection from '@/components/service/suggestion/SuggestionFormSection';

export default function SuggestionWritePage() {
  return (
    <AuthGuard>
      <SuggestionFormSection />
    </AuthGuard>
  );
}
