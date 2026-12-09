import Image from 'next/image';
import { BRAND_CI_TEXT } from '@/constants/brandCI';
import BrandLogoDownloadButton from './BrandLogoDownloadButton';

// 동아리 소개 > 브랜드 CI — 예전 '브랜드CI' 메뉴(/about/logo)를 조직도 밑으로 옮겼다 (PM 2026-12-09).
// 단독 페이지에서는 '왼쪽 글 + 오른쪽 견본 상자' 였는데, 소개 흐름(제목 + 문단이 위아래로 이어진다)에 끼우면
// 오른쪽 상자 두 개만 떠 보였다. 그래서 로고 · 컬러를 좌우 두 칸으로 나누고, 칸마다 '견본 카드 → 제목 → 설명' 순으로 쌓는다.
// 폰(md 미만)에서는 두 칸이 위아래로 이어진다. 두 견본 카드는 같은 비율이라 나란히 두면 높이가 맞는다.
export default function IntroBrandCI() {
  // 컬러 설명의 첫 줄('#212121 흑연색')은 견본 카드 아래 이름표와 같은 내용이라 설명에서는 뺀다
  const colorParagraphs = BRAND_CI_TEXT.color.slice(1);

  return (
    <div id="brand-ci" className="flex w-full scroll-mt-[96px] flex-col gap-5">
      <h3 className="text-[18px] font-semibold leading-[1.6] tracking-[-0.02em] text-ink">
        브랜드 CI
        <span className="ml-[6px] text-[14px] font-medium text-ink-3">필사그래피의 로고와 브랜드 컬러</span>
      </h3>

      <div className="grid grid-cols-1 gap-10 md:grid-cols-2 md:gap-8">
        {/* 로고 */}
        <section className="flex flex-col gap-4">
          {/* 저작권 문구는 로고 바로 밑 (PM 2026-12-09) — 카드 밖에 두면 왼쪽 칸만 길어져 옆 칸과 제목 높이가 어긋나므로 카드 안 아래쪽에.
              카드는 흰색으로 꽉 채운다 — 로고 이미지 자체가 흰 바탕이라 회색 카드면 흰 네모가 떠 보였다. 다크모드에서도 흰색 그대로(글자·아이콘도 고정색) */}
          <figure className="relative flex aspect-[4/3] w-full flex-col items-center gap-3 border border-line bg-white px-4 pb-3 pt-6 md:px-5 md:pb-4">
            <div className="relative min-h-0 w-full flex-1">
              <Image
                src="/images/brandCI/logo.png"
                alt="필사그래피 로고"
                fill
                className="object-contain"
                sizes="(min-width: 768px) 440px, 90vw"
              />
            </div>
            <figcaption className="w-full text-center text-[11px] leading-[1.5] tracking-[-0.02em] text-[#767676] md:text-[12px]">
              *본 로고는 필사그래피의 로고이며 허가 없이 무단 복제, 배포, 전송 및 상업적 목적으로 사용하는 행위를 금지합니다.
              (필사그래피 회장 승인 이후 사용 가능합니다.)
            </figcaption>
            {/* 누르면 사용 안내 팝업 → '다운로드'를 눌러야 받는다 */}
            <BrandLogoDownloadButton className="absolute right-2 top-2 inline-flex h-10 w-10 items-center justify-center rounded-[4px] text-[#555555] hover:bg-[#f0f0f0] hover:text-[#212121]" />
          </figure>
          <h4 className="text-[16px] font-semibold leading-[1.6] text-ink">로고</h4>
          <div className="space-y-3 text-[15px] leading-[1.7] tracking-[-0.02em] text-ink-2">
            {BRAND_CI_TEXT.logo.map((text, index) => (
              <p key={index}>{text}</p>
            ))}
          </div>
        </section>

        {/* 브랜드 컬러 */}
        <section className="flex flex-col gap-4">
          {/* 견본은 테마 토큰(bg-inverse)이 아니라 브랜드 색 그대로 — 토큰이면 다크모드에서 흰색으로 뒤집혀
              '#212121' 이 흰 칸으로 보였다 (테스터 제보 10/11). 글자도 다크모드와 무관하게 흰색 */}
          <figure className="flex aspect-[4/3] w-full flex-col justify-end border border-line-strong bg-[#212121] p-5 text-white">
            <span className="text-[20px] font-semibold tracking-[0.02em]">#212121</span>
            <span className="text-[14px] text-white/70">흑연색</span>
          </figure>
          <h4 className="text-[16px] font-semibold leading-[1.6] text-ink">브랜드 컬러</h4>
          <div className="space-y-3 text-[15px] leading-[1.7] tracking-[-0.02em] text-ink-2">
            {colorParagraphs.map((text, index) => (
              <p key={index}>{text}</p>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
