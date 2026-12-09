import AuthGuard from '@/components/common/AuthGuard';
import SuggestionListSection from '@/components/service/suggestion/SuggestionListSection';

// ABOUT PILSA > 건의사항 (PM 2026-12-09) — 소개 묶음 경로지만 회원 전용이라 로그인을 거친다
export default function SuggestionsPage() {
  return (
    <AuthGuard>
      <SuggestionListSection />
    </AuthGuard>
  );
}
