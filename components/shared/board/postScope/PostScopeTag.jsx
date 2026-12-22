import { Lock } from 'lucide-react';

import { getRestrictedScopeLabel } from '@/constants/postScope';
import { cn } from '@/lib/utils';

// '재학생 전용' / '동문회 전용' 글 표시. 전체 공개 글에는 아무것도 그리지 않는다.
//
// 카테고리 배지(둥근 알약, 검정 채움)와 헷갈리지 않도록 자물쇠 + 회색 글자로만 둔다 —
// 분류가 아니라 '누가 볼 수 있는가'라는 다른 종류의 정보이기 때문이다.
export default function PostScopeTag({ readScope, className }) {
  const label = getRestrictedScopeLabel(readScope);
  if (!label) return null;

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center gap-[3px] whitespace-nowrap text-[13px] leading-none tracking-[-0.02em] text-ink-3',
        className
      )}
    >
      <Lock size={13} strokeWidth={1.8} aria-hidden />
      {label}
    </span>
  );
}
