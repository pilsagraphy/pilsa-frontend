'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, CalendarDays, Megaphone, X } from 'lucide-react';
import { toast } from '@/lib/toast';
import useAuthStore from '@/stores/useAuthStore';
import {
  getToastList,
  getUnreadCount,
  readToast,
  readAllToasts,
  deleteToast,
} from '@/apis/notification';
import { resolveNotificationUrl } from '@/lib/notificationRoute';

const TYPE_LABELS = {
  COMMENT: '댓글',
  REPLY: '답글',
  NOTICE: '공지',
  PINNED_POST: '중요',
  EVENT: '일정',
  TRENDING: '인기', // 주간 인기 글 (미접속자 재유입, 10/10)
  ADMIN_TASK: '할 일', // 관리 레벨 3 운영 할 일 — 졸업생 신분 변경 · 재등록 · 이 주의 문장 (PM 2026-11-29)
  MEMBER_TYPE: '회원', // 회원 구분(재학생 ↔ 동문회)이 바뀜 — 연동 캘린더 안내 (PM 2026-11-30)
  SUGGESTION_ANSWER: '건의', // 내 건의사항에 답변 (PM 2026-12-09)
  SUGGESTION_NEW: '건의', // 새 건의사항 접수 — 관리자에게
};

// 중요 글·일정 알림은 댓글과 다르게 보인다 (PM, 2026-09-21): 라벨 색 + 아이콘 + 줄 배경 + 왼쪽 띠
const TYPE_STYLES = {
  PINNED_POST: {
    label: 'text-alert',
    row: 'bg-danger-bg border-l-[3px] border-l-alert',
    Icon: Megaphone,
  },
  EVENT: {
    label: 'text-link',
    row: 'bg-link/10 border-l-[3px] border-l-link',
    Icon: CalendarDays,
  },
};

const formatCreatedAt = (value) => {
  if (!value) return '';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);

  const diffMs = Date.now() - date.getTime();

  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;

  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}시간 전`;

  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}.${pad(date.getMonth() + 1)}.${pad(date.getDate())}`;
};

// 헤더 우측 종 아이콘 + 알림함 드롭다운
export default function NotificationBell() {
  const router = useRouter();
  const pathname = usePathname(); // SPA 이동 시 ?toastId= 재검사 트리거
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef(null);

  const applyBadge = useCallback((count) => {
    setUnreadCount(count ?? 0);
    // 앱 배지 (iOS PWA·데스크톱만 지원 — 미지원 환경은 조용히 건너뜀)
    try {
      if ('setAppBadge' in navigator) {
        if (count > 0) navigator.setAppBadge(count);
        else navigator.clearAppBadge();
      }
    } catch {
      // ignore
    }
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const data = await getUnreadCount();
      applyBadge(data?.unreadCount ?? 0);
    } catch {
      applyBadge(0);
    }
  }, [applyBadge]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getToastList();
      const list = data?.toasts ?? [];
      setItems(list);
      if (data?.unreadCount != null) applyBadge(data.unreadCount);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [applyBadge]);

  // 로그인 시 미읽음 뱃지 조회 + 창 포커스 시 갱신
  useEffect(() => {
    if (!isLoggedIn) {
      setUnreadCount(0);
      setItems([]);
      return undefined;
    }
    refreshUnreadCount();
    const onFocus = () => refreshUnreadCount();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [isLoggedIn, refreshUnreadCount]);

  // OS 알림 클릭 진입(?toastId=) 처리 — 읽음 API 호출로 뱃지를 줄인다
  useEffect(() => {
    if (!isLoggedIn) return;
    const params = new URLSearchParams(window.location.search);
    const toastId = params.get('toastId');
    if (!toastId) return;

    (async () => {
      try {
        const data = await readToast(toastId);
        if (data?.unreadCount != null) applyBadge(data.unreadCount);
      } catch {
        // 미배포/이미 삭제된 알림 — 무시
      } finally {
        // 새로고침 시 중복 호출되지 않도록 쿼리 제거 (읽음 API는 멱등이라 안전하지만 URL 정리 목적)
        params.delete('toastId');
        const rest = params.toString();
        window.history.replaceState(null, '', window.location.pathname + (rest ? `?${rest}` : ''));
      }
    })();
  }, [isLoggedIn, pathname, applyBadge]);

  // 서비스 워커 브리지 — 앱을 보는 중 푸시가 오면 배지·알림함을 갱신한다.
  // 알림 자체는 서비스 워커가 OS 알림으로 띄우므로(앱 실행 중에도) 여기서 토스트는 띄우지 않는다.
  useEffect(() => {
    if (!isLoggedIn || !('serviceWorker' in navigator)) return undefined;

    const onMessage = (event) => {
      if (event.data?.type !== 'push-received') return;
      refreshUnreadCount();
    };

    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [isLoggedIn, refreshUnreadCount]);

  // 패널 밖 클릭 시 닫기
  useEffect(() => {
    if (!open) return undefined;
    const onClickOutside = (event) => {
      if (panelRef.current && !panelRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [open]);

  if (!isLoggedIn) return null;

  const togglePanel = () => {
    const next = !open;
    setOpen(next);
    if (next) loadList();
  };

  const handleItemClick = async (item) => {
    setOpen(false);
    try {
      // 읽음 응답 하나로 이동까지 — 목록 재조회 불필요 (계약 확정)
      const data = await readToast(item.toastId);
      if (data?.unreadCount != null) applyBadge(data.unreadCount);
      // 이미 읽음 처리했으므로 ?toastId= 는 붙이지 않는다 (잔존 쿼리 방지)
      router.push(resolveNotificationUrl({ ...data, toastId: undefined }));
    } catch {
      // 읽음 실패 시에도 목록의 정보로 이동은 시도
      router.push(resolveNotificationUrl({ ...item, toastId: undefined }));
    }
  };

  const handleReadAll = async () => {
    try {
      const data = await readAllToasts();
      if (data?.unreadCount != null) applyBadge(data.unreadCount);
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
    } catch {
      toast.error('알림 읽음 처리에 실패했어요.');
    }
  };

  const handleDelete = async (event, item) => {
    event.stopPropagation();
    try {
      const data = await deleteToast(item.toastId);
      if (data?.unreadCount != null) applyBadge(data.unreadCount);
      setItems((prev) => prev.filter((it) => it.toastId !== item.toastId));
    } catch {
      toast.error('알림 삭제에 실패했어요.');
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        aria-label="알림함 열기"
        onClick={togglePanel}
        className="relative grid size-10 place-items-center rounded-full transition hover:bg-surface-2"
      >
        <Bell size={22} className="text-ink" />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 grid min-w-[16px] place-items-center rounded-full bg-alert px-1 text-[10px] font-bold leading-[16px] text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* 종이 헤더 왼쪽으로 옮겨져(PM 10/11) 패널도 왼쪽 기준으로 편다 — 오른쪽 기준이면 화면 왼쪽 밖으로 잘렸다 (테스터 제보 10/11) */}
      {open && (
        <div className="absolute left-[-4px] top-[44px] z-[70] w-[280px] max-w-[calc(100vw-20px)] overflow-hidden rounded-[12px] border border-line bg-elevated shadow-[0_8px_30px_rgba(0,0,0,0.12)] md:left-0 md:top-[48px] md:w-[320px]">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h3 className="text-[15px] font-semibold text-ink">알림</h3>
            <button
              type="button"
              onClick={handleReadAll}
              className="text-[13px] text-ink-3 transition hover:text-ink"
            >
              모두 읽음
            </button>
          </div>

          <div className="max-h-[360px] overflow-y-auto">
            {loading ? (
              <p className="py-10 text-center text-[13px] text-ink-3">불러오는 중...</p>
            ) : items.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-ink-3">새 알림이 없습니다.</p>
            ) : (
              items.map((item) => {
                const style = TYPE_STYLES[item.type];
                const TypeIcon = style?.Icon;
                return (
                <button
                  key={item.toastId}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`group flex w-full items-start gap-2 border-b border-line px-4 py-3 text-left transition hover:bg-surface-2 ${
                    style?.row ?? ''
                  } ${item.isRead ? 'opacity-60' : ''}`}
                >
                  {TypeIcon && (
                    <span className={`mt-[2px] grid size-[28px] shrink-0 place-items-center rounded-full bg-surface ${style.label}`}>
                      <TypeIcon size={16} strokeWidth={2} aria-hidden />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {!item.isRead && (
                        <span className="size-1.5 shrink-0 rounded-full bg-alert" />
                      )}
                      <span className={`text-[12px] font-semibold ${style?.label ?? 'text-ink-3'}`}>
                        {TYPE_LABELS[item.type] ?? '알림'}
                      </span>
                      <span className="ml-auto shrink-0 text-[11px] text-ink-4">
                        {formatCreatedAt(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[13px] font-medium text-ink">
                      {item.title}
                    </p>
                    {item.message && (
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-[1.5] text-ink-3">{item.message}</p>
                    )}
                  </div>
                  <span
                    role="button"
                    tabIndex={-1}
                    aria-label="알림 삭제"
                    onClick={(event) => handleDelete(event, item)}
                    className="mt-0.5 hidden shrink-0 rounded p-0.5 text-ink-4 transition hover:text-ink group-hover:block"
                  >
                    <X size={14} />
                  </span>
                </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
