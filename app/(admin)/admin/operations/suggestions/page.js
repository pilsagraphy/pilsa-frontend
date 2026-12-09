import AuthGuard from '@/components/common/AuthGuard';
import AdminSuggestionListSection from '@/components/service/adminSuggestions/AdminSuggestionListSection';

// 메뉴 관리 > 건의사항 관리 (PM 2026-12-09)
export default function AdminSuggestionsPage() {
  return (
    <AuthGuard>
      <AdminSuggestionListSection />
    </AuthGuard>
  );
}
