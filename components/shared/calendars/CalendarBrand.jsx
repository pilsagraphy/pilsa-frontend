// 캘린더 브랜드 — 구글·네이버·카카오·애플의 색과 로고, 그리고 그 모양의 버튼.
// [내 캘린더에 구독] 창(PM 2026-10-12)과 '이 일정만 담기' 창(PM 2026-12-09)이 같이 쓴다.

// 브랜드 로고 (작게, 흰 동그라미 안)
const GoogleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
const NaverLogo = () => <span className="text-[15px] font-extrabold leading-none text-[#03C75A]">N</span>;
const KakaoLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#191919" d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.86 5.31 4.66 6.72L5.5 21.5l4.74-2.98c.58.08 1.17.13 1.76.13 5.52 0 10-3.58 10-8S17.52 3 12 3z" />
  </svg>
);
const AppleLogo = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#111" d="M16.37 12.8c.02-2.36 1.93-3.5 2.02-3.55-1.1-1.61-2.81-1.83-3.42-1.86-1.46-.15-2.84.86-3.58.86-.74 0-1.88-.84-3.09-.82-1.59.02-3.06.93-3.88 2.35-1.65 2.87-.42 7.12 1.19 9.45.79 1.14 1.72 2.42 2.95 2.37 1.19-.05 1.64-.77 3.07-.77 1.44 0 1.84.77 3.1.74 1.28-.02 2.09-1.16 2.87-2.3.9-1.32 1.27-2.6 1.29-2.66-.03-.01-2.48-.95-2.52-3.81zM14.02 5.86c.65-.79 1.09-1.89.97-2.99-.94.04-2.07.63-2.74 1.42-.6.7-1.13 1.82-.99 2.89 1.05.08 2.11-.53 2.76-1.32z" />
  </svg>
);

export const CALENDAR_BRANDS = {
  google: { key: 'google', label: '구글', calendarLabel: '구글 캘린더', Logo: GoogleLogo, bg: 'bg-white', fg: 'text-[#1f1f1f]', border: 'border-[#dadce0]' },
  naver: { key: 'naver', label: '네이버', calendarLabel: '네이버 캘린더', Logo: NaverLogo, bg: 'bg-[#03C75A]', fg: 'text-white', border: 'border-[#03C75A]' },
  kakao: { key: 'kakao', label: '카카오', calendarLabel: '카카오 톡캘린더', Logo: KakaoLogo, bg: 'bg-[#FEE500]', fg: 'text-[#191919]', border: 'border-[#FEE500]' },
  ios: { key: 'ios', label: '아이폰', calendarLabel: '아이폰 캘린더', Logo: AppleLogo, bg: 'bg-[#f2f2f7]', fg: 'text-[#111]', border: 'border-[#d1d1d6]' },
};

// 브랜드 버튼 — 선택 화면과 2단계 실행 버튼이 같은 모양
export function BrandButton({ option, children, sub, onClick, disabled }) {
  const o = option;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-[52px] w-full items-center gap-3 rounded-[6px] border px-3 text-left transition hover:brightness-95 disabled:opacity-60 ${o.bg} ${o.fg} ${o.border}`}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.15)]">
        <o.Logo />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold leading-[1.3]">{children}</span>
        {sub && <span className="block text-[11px] leading-[1.3] opacity-80">{sub}</span>}
      </span>
    </button>
  );
}
