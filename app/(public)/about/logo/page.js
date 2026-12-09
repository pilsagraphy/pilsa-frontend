import { redirect } from 'next/navigation';

import { ROUTES } from '@/constants/routes';

// 브랜드CI 메뉴는 없어졌다 — 내용은 동아리 소개의 조직도 밑으로 옮겼다 (PM 2026-12-09).
// 북마크·공유된 옛 주소로 들어오면 소개 페이지의 브랜드 CI 자리로 넘긴다.
export default function BrandCIRedirectPage() {
  redirect(ROUTES.ABOUT_BRAND_CI);
}
