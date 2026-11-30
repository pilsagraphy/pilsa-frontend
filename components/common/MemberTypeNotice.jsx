'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserRoundCheck } from 'lucide-react';
import useAuthStore from '@/stores/useAuthStore';
import { getToastList, readToast } from '@/apis/notification';
import { getIcsFeed } from '@/apis/calendarScope';
import { isIOS } from '@/lib/platform';
import { ROUTES } from '@/constants/routes';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from '@/components/ui/dialog';

// 회원 구분(재학생 ↔ 동문회)이 바뀐 뒤 처음 접속할 때 한 번 띄우는 안내 (PM 2026-11-30).
//
// 서버가 신분을 바꾸면서 연동 캘린더(구글·네이버·카카오·전용 구독)를 새 신분에 맞추고, 무엇을 바꿨는지 MEMBER_TYPE 알림으로 남긴다.
// 여기서는 안 읽은 그 알림을 찾아 창으로 보여 주고 읽음 처리한다 — 어느 기기든 먼저 연 곳에서 한 번.
// 서버가 못 바꾸는 것(예전 공개 주소로 아이폰에 해 둔 구독)은 서버가 알 수 없어서, 아이폰에서 열었고 전용 구독이 없을 때만 덧붙인다.
export default function MemberTypeNotice() {
  const router = useRouter();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const [notice, setNotice] = useState(null);
  const [showIosLine, setShowIosLine] = useState(false);
  const checkedFor = useRef(null);

  useEffect(() => {
    const userId = useAuthStore.getState().user?.userId ?? null;
    if (!isLoggedIn || !userId) {
      checkedFor.current = null;
      return;
    }
    if (checkedFor.current === userId) return; // 같은 로그인에서는 한 번만 확인
    checkedFor.current = userId;

    let alive = true;
    getToastList()
      .then((data) => {
        const found = (data?.toasts ?? []).find((item) => item.type === 'MEMBER_TYPE' && !item.isRead);
        if (!alive || !found) return;
        setNotice(found);
        // 동문회가 됐는데 아이폰이고 전용 구독이 없으면 — 예전 공개 주소 구독엔 동문회 일정이 안 들어간다고 알려 준다
        if (isIOS() && String(found.title ?? '').includes('동문회')) {
          getIcsFeed()
            .then((feed) => alive && setShowIosLine(!feed?.linked))
            .catch(() => alive && setShowIosLine(true));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [isLoggedIn]);

  const close = async (goSettings) => {
    const toastId = notice?.toastId;
    setNotice(null);
    if (toastId != null) {
      try {
        await readToast(toastId);
      } catch {
        /* 읽음 처리를 못 해도 다음 접속에 한 번 더 뜰 뿐이다 */
      }
    }
    if (goSettings) router.push(ROUTES.MY_PAGE_SETTINGS);
  };

  return (
    <Dialog open={Boolean(notice)} onOpenChange={(next) => !next && close(false)}>
      <DialogContent hideCloseButton className="max-w-[380px] gap-[18px] rounded-[4px] border-line p-[24px]">
        <DialogTitle className="flex items-center justify-center gap-2 text-center text-[18px] font-semibold leading-[1.5] tracking-[-0.36px] text-ink [word-break:keep-all]">
          <UserRoundCheck size={18} aria-hidden />
          {notice?.title}
        </DialogTitle>
        <DialogDescription asChild>
          <div className="flex flex-col gap-[10px] text-[14px] leading-[1.7] tracking-[-0.28px] text-ink-2 [word-break:keep-all]">
            <p>{notice?.message}</p>
            {showIosLine && (
              <p className="rounded-[6px] bg-surface-2 px-[12px] py-[10px] text-[13px]">
                예전에 아이폰 캘린더로 &apos;구독&apos;해 두었다면 그 구독엔 동문회 일정이 들어가지 않아요. 아이폰 설정 &gt; 캘린더 &gt;
                계정에서 옛 구독을 지우고, 일정 달력의 &apos;내 캘린더에 구독&apos;에서 다시 구독해 주세요.
              </p>
            )}
          </div>
        </DialogDescription>
        <DialogFooter className="flex flex-col gap-[8px] sm:flex-col sm:space-x-0">
          <Button
            type="button"
            onClick={() => close(true)}
            className="h-[48px] w-full rounded-[4px] bg-inverse text-[16px] text-inverse-fg hover:bg-inverse-2"
          >
            캘린더 연동 설정 보기
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => close(false)}
            className="h-[48px] w-full rounded-[4px] border-line-strong text-[16px] text-ink"
          >
            확인
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
