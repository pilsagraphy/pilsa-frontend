'use client';

import { Download } from 'lucide-react';

import { confirmDialog } from '@/stores/useDialogStore';

const LOGO_SRC = '/images/brandCI/logo.png';

// 브랜드 CI 로고 다운로드 — 바로 받지 않고 사용 안내 팝업을 먼저 띄운다. '다운로드'를 눌러야 받는다 (PM 2026-12-09, 2단계)
export default function BrandLogoDownloadButton({ className = '' }) {
  const download = async () => {
    // 확인 창은 설명 칸을 그리지 않아 안내문을 제목 줄바꿈으로 넣는다 (다른 화면과 같은 방식)
    const ok = await confirmDialog(
      '본 로고는 필사그래피의 로고이며 허가 없이 무단 복제, 배포, 전송 및 상업적 목적으로 사용하는 행위를 금지합니다.\n(필사그래피 회장 승인 이후 사용 가능합니다.)\n\n로고를 다운로드할까요?',
      { confirmText: '다운로드', cancelText: '취소' },
    );
    if (!ok) return;
    const anchor = document.createElement('a');
    anchor.href = LOGO_SRC;
    anchor.download = 'pilsagraphy-logo.png';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  return (
    <button type="button" onClick={download} aria-label="로고 다운로드" title="로고 다운로드" className={className}>
      <Download size={18} strokeWidth={2} aria-hidden />
    </button>
  );
}
