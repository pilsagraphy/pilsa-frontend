'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, MessagesSquare } from 'lucide-react';
import { toast } from '@/lib/toast';

import { getErrorMessage } from '@/apis/auth';
import {
  deleteAdminSuggestion,
  getAdminSuggestion,
  saveSuggestionAnswer,
  transferSuggestion,
  updateSuggestionStatus,
} from '@/apis/admin/suggestions';
import { getSuggestionAttachment } from '@/apis/suggestion';
import AdminUserPopover from '@/components/shared/admin/AdminUserPopover';
import BoardAttachments from '@/components/shared/board/boardDetail/BoardAttachments';
import BoardContent from '@/components/shared/board/boardDetail/BoardContent';
import { SuggestionStatusBadge, formatSuggestionDate } from '@/components/service/suggestion/SuggestionBadges';
import SuggestionInfo, { SuggestionMeta } from '@/components/service/suggestion/SuggestionInfo';
import { ROUTES } from '@/constants/routes';
import { SUGGESTION_ANSWER_MAX, suggestionAudienceLabel, suggestionStatusLabel } from '@/constants/suggestion';
import { confirmDialog } from '@/stores/useDialogStore';
import SuggestionNoteChat from './SuggestionNoteChat';
import SuggestionStatusDialog from './SuggestionStatusDialog';

const MESSAGE_CLASS = 'px-4 py-12 text-center text-sm text-ink-3 md:py-20 md:text-base';
// 게시판 상세의 '댓글 N개' 머리와 같은 18px 소제목
const SECTION_TITLE = 'text-[18px] leading-[1.6] tracking-[-0.36px] text-ink-2';
// 게시판 상세 버튼줄(BoardActions)과 같은 크기 — 폰 40px · PC 52px. 흰 테두리(수정 자리) / 검정(삭제 자리)
const BUTTON_BASE =
  'flex h-[40px] shrink-0 items-center justify-center rounded-[4px] px-4 text-[14px] tracking-[-0.28px] transition-colors disabled:opacity-50 lg:h-[52px] lg:min-w-[135px] lg:text-[16px]';
const WHITE_BUTTON = `${BUTTON_BASE} border border-line-strong bg-surface text-ink hover:bg-surface-2`;
const BLACK_BUTTON = `${BUTTON_BASE} bg-inverse text-inverse-fg hover:bg-inverse-hover`;

// 건의사항 관리 상세 (PM 2026-12-09) — 관리자 게시글 상세(PostDetailSection)와 같은 틀.
//  - 머리: '건의사항 관리' + '건의사항 관리로 돌아가기'
//  - 왼쪽: 게시판 상세와 같은 글 정보(분류 · 제목 / 등록일 · 작성자 · 진행 상태) → 첨부 → 본문 →
//          버튼줄: 진행 상태 변경(창에서 고르고 한 번 더 확인) · (레벨 3) 이관 · 삭제
//  - 오른쪽(폰은 아래): 의견란(관리자끼리, 회원에게 안 보임). 아랫줄 전체 폭: 운영진 답변 (PM 2026-12-09)
//  - 답변은 한 번만 — 등록하면 '답변 완료'로 바뀌고 답변 · 진행 상태 · 이관이 모두 잠긴다
//  - 재학생/동문회 표시는 없다 — 관리자는 자기 신분 쪽 건의만 본다. 이관하면 다른 쪽 운영진에게 넘어가 내 목록에서 사라진다
export default function AdminSuggestionDetailSection({ suggestionId }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [statusOpen, setStatusOpen] = useState(false);
  const [busy, setBusy] = useState(''); // 'status' | 'answer' | 'transfer' | 'delete' | ''
  const [answer, setAnswer] = useState('');
  const [chatOpen, setChatOpen] = useState(false); // 폰: 의견란 전체 화면

  // 폰에서 의견란을 열면: 뒤 화면 스크롤을 막고, 안드로이드 뒤로가기는 '의견란 닫기'가 되게 표시용 기록을 하나 쌓는다
  // (사이드바 메뉴와 같은 방식). 닫기 버튼으로 닫으면 그 기록을 치운다. PC 폭이 되면 그냥 닫는다.
  useEffect(() => {
    if (!chatOpen) return undefined;
    const wide = window.matchMedia('(min-width: 1024px)');
    if (wide.matches) {
      setChatOpen(false);
      return undefined;
    }
    let closedByBack = false;
    const onPop = () => {
      closedByBack = true;
      setChatOpen(false);
    };
    const onWide = (e) => e.matches && setChatOpen(false);
    window.history.pushState({ ...window.history.state, pilsaSuggestionChat: true }, '', window.location.href);
    window.addEventListener('popstate', onPop);
    wide.addEventListener('change', onWide);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('popstate', onPop);
      wide.removeEventListener('change', onWide);
      document.body.style.overflow = prevOverflow;
      if (!closedByBack && window.history.state?.pilsaSuggestionChat) window.history.back();
    };
  }, [chatOpen]);

  useEffect(() => {
    let alive = true;
    getAdminSuggestion(suggestionId)
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(getErrorMessage(err, '건의사항을 불러오지 못했습니다.')));
    return () => {
      alive = false;
    };
  }, [suggestionId]);

  // 상태 · 답변 응답에는 의견도 들어 있지만, 그 사이 내가 쓴 의견을 덮지 않게 화면의 의견은 그대로 둔다
  const keepNotes = (res) => setData((prev) => ({ ...res, notes: prev?.notes ?? res.notes }));

  // 진행 상태 — 창에서 고른 뒤 창을 닫고 한 번 더 묻는다 (PM "정말 수정하시겠습니까")
  const changeStatus = async (next) => {
    setStatusOpen(false);
    if (!data || next === data.status) return;
    const ok = await confirmDialog(`진행 상태를 '${suggestionStatusLabel(next)}'(으)로 수정하시겠습니까?`, {
      confirmText: '수정',
      cancelText: '취소',
    });
    if (!ok) return;
    setBusy('status');
    try {
      keepNotes(await updateSuggestionStatus(suggestionId, next));
      toast.success(`'${suggestionStatusLabel(next)}'(으)로 바꿨어요.`);
    } catch (err) {
      toast.error(getErrorMessage(err, '진행 상태를 바꾸지 못했습니다.'));
    } finally {
      setBusy('');
    }
  };

  // 답변 — 한 번만. 등록하면 '답변 완료', 그 뒤로는 고칠 수 없다
  const saveAnswer = async () => {
    const text = answer.trim();
    if (!text || busy) return;
    const ok = await confirmDialog("답변을 등록하시겠습니까?\n등록하면 '답변 완료'로 바뀌고, 답변은 고칠 수 없어요.", {
      confirmText: '등록',
      cancelText: '취소',
    });
    if (!ok) return;
    setBusy('answer');
    try {
      keepNotes(await saveSuggestionAnswer(suggestionId, { answer: text }));
      setAnswer('');
      toast.success('답변을 등록했어요.');
    } catch (err) {
      toast.error(getErrorMessage(err, '답변을 등록하지 못했습니다.'));
    } finally {
      setBusy('');
    }
  };

  // 이관 (레벨 3) — 재학생 ↔ 동문회. 옮기면 그쪽 운영진이 맡고 내 목록에서 사라진다
  const transfer = async () => {
    if (!data || busy) return;
    const to = data.audience === 'ALUMNI' ? 'STUDENT' : 'ALUMNI';
    const toLabel = suggestionAudienceLabel(to);
    const ok = await confirmDialog(
      `${toLabel}로 이관하시겠습니까?\n${toLabel} 운영진이 맡게 되고, 내 관리 목록에서는 사라져요.`,
      { confirmText: '이관', cancelText: '취소' },
    );
    if (!ok) return;
    setBusy('transfer');
    try {
      const res = await transferSuggestion(suggestionId, to);
      toast.success(res?.message ?? `${toLabel}로 이관했습니다.`);
      router.replace(ROUTES.ADMIN_SUGGESTIONS);
    } catch (err) {
      toast.error(getErrorMessage(err, '이관하지 못했습니다.'));
      setBusy('');
    }
  };

  // 삭제 (레벨 3) — 회원 화면 · 관리 화면에서 모두 사라진다
  const remove = async () => {
    if (busy) return;
    const ok = await confirmDialog('건의사항을 강제 삭제하시겠습니까?\n건의한 회원의 목록과 관리 화면에서 모두 사라져요.', {
      confirmText: '강제 삭제',
      cancelText: '취소',
    });
    if (!ok) return;
    setBusy('delete');
    try {
      await deleteAdminSuggestion(suggestionId);
      toast.success('건의사항을 삭제했습니다.');
      router.replace(ROUTES.ADMIN_SUGGESTIONS);
    } catch (err) {
      toast.error(getErrorMessage(err, '삭제하지 못했습니다.'));
      setBusy('');
    }
  };

  const head = (
    <div className="flex flex-col gap-[8px]">
      <h1 className="text-[20px] font-semibold tracking-[-0.48px] text-ink md:text-[24px]">건의사항 관리</h1>
      <Link
        href={ROUTES.ADMIN_SUGGESTIONS}
        className="inline-flex items-center gap-[4px] self-start text-[15px] tracking-[-0.3px] text-ink-3 transition-colors hover:text-ink"
      >
        <ChevronLeft size={16} strokeWidth={2} aria-hidden />
        건의사항 관리로 돌아가기
      </Link>
    </div>
  );

  const sectionClass =
    'mx-auto flex w-full max-w-[1320px] flex-col gap-8 px-4 pb-12 pt-4 sm:px-6 md:gap-[40px] lg:px-10 lg:pb-[60px] lg:pt-10';

  if (error || !data) {
    return (
      <section className={sectionClass}>
        {head}
        <p className={MESSAGE_CLASS}>{error || '불러오는 중입니다.'}</p>
      </section>
    );
  }

  const hasAttachments = Array.isArray(data.attachments) && data.attachments.length > 0;
  const showActions = data.canChangeStatus || data.canTransfer || data.canDelete;
  const noteCount = (data.notes ?? []).length;

  return (
    <section className={sectionClass}>
      {head}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* 글 — 게시판 상세와 같은 묶음 · 간격 */}
        <div className="flex min-w-0 flex-col gap-2 lg:gap-[15px]">
          <div className="flex flex-col">
            <SuggestionInfo
              category={data.category}
              title={data.title}
              left={
                <div className="flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
                  <SuggestionMeta label="등록일">
                    <span className="leading-none text-ink-2">{formatSuggestionDate(data.createdAt, true)}</span>
                  </SuggestionMeta>
                  <SuggestionMeta label="작성자">
                    {data.authorId != null ? (
                      <AdminUserPopover
                        userId={data.authorId}
                        name={data.authorName ?? ''}
                        className="min-w-0 break-all leading-none text-ink-2"
                      />
                    ) : (
                      <span className="leading-none text-ink-2">{data.authorName}</span>
                    )}
                  </SuggestionMeta>
                </div>
              }
              status={<SuggestionStatusBadge status={data.status} />}
            />
            {/* 첨부가 없으면 BoardAttachments 가 선까지 안 그려서 선만 대신 그린다 (관리자 게시글 상세와 같다) */}
            {hasAttachments ? (
              <BoardAttachments attachments={data.attachments} fetchFile={getSuggestionAttachment} />
            ) : (
              <div className="h-px w-full bg-line" />
            )}
          </div>

          <div className="flex flex-col">
            <BoardContent content={data.content} />
            <div className="mt-2 h-px w-full bg-line lg:mt-[15px]" />

            {/* 버튼줄 — 왼쪽 진행 상태 변경(답변 전만), 오른쪽 (레벨 3) 이관(답변 전만) · 삭제 */}
            {showActions && (
              <div className="mt-2 flex items-center justify-between gap-2 lg:mt-[15px]">
                <div>
                  {data.canChangeStatus && (
                    <button type="button" onClick={() => setStatusOpen(true)} disabled={Boolean(busy)} className={WHITE_BUTTON}>
                      진행 상태 변경
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2 lg:gap-5">
                  {data.canTransfer && (
                    <button type="button" onClick={transfer} disabled={Boolean(busy)} className={WHITE_BUTTON}>
                      {busy === 'transfer' ? '이관 중...' : '이관'}
                    </button>
                  )}
                  {data.canDelete && (
                    <button type="button" onClick={remove} disabled={Boolean(busy)} className={BLACK_BUTTON}>
                      {busy === 'delete' ? '삭제 중...' : '강제 삭제'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 오른쪽(폰은 아래): 의견란 — 높이 고정. 본문이 길면 스크롤을 따라 헤더(160px) 밑에 붙어 내려오고,
            본문 칸이 끝나면 거기서 멈춘다(그리드 안에서만 붙는다) (PM 2026-12-09) */}
        {/*   폰은 본문만 보이고 의견란은 숨긴다 — 오른쪽 아래 둥근 버튼을 누르면 전체 화면으로 열린다 */}
        <div
          className={`${
            chatOpen ? 'fixed inset-0 z-[70] flex h-[100dvh] flex-col bg-surface pb-[env(safe-area-inset-bottom)]' : 'hidden'
          } min-w-0 lg:sticky lg:inset-auto lg:top-[184px] lg:z-auto lg:block lg:h-auto lg:self-start lg:bg-transparent lg:pb-0`}
        >
          <SuggestionNoteChat
            suggestionId={suggestionId}
            notes={data.notes ?? []}
            // 목록을 통째로 주거나, 투표처럼 한 의견만 바꿀 때는 업데이터 함수를 준다 (연달아 눌러도 앞 결과를 덮지 않게)
            onChange={(next) =>
              setData((prev) => ({ ...prev, notes: typeof next === 'function' ? next(prev?.notes ?? []) : next }))
            }
            onClose={() => setChatOpen(false)}
          />
        </div>
      </div>

      {/* 아랫줄 전체 폭: 운영진 답변 — 회원에게 보이는 유일한 운영진 글. 한 번 등록하면 고칠 수 없다.
          그리드 밖에 둬야 위의 의견란이 본문 칸 안에서만 따라 움직이고 답변을 가리지 않는다 */}
      <section className="flex min-w-0 flex-col">
        <div className="flex items-end justify-between gap-2 pb-3">
          <h3 className={SECTION_TITLE}>운영진 답변</h3>
          {data.answeredAt && (
            <span className="text-[13px] tracking-[-0.26px] text-ink-3 lg:text-[14px]">
              {data.answeredByName ?? '관리자'} · {formatSuggestionDate(data.answeredAt, true)}
            </span>
          )}
        </div>
        {data.answer ? (
          <>
            <div className="h-px w-full bg-line-strong" />
            <p className="select-text whitespace-pre-wrap break-words py-5 text-[15px] leading-[1.7] tracking-[-0.02em] text-ink lg:text-[16px]">
              {data.answer}
            </p>
            <div className="h-px w-full bg-line" />
          </>
        ) : (
          <div className="flex flex-col gap-3">
            <textarea
              value={answer}
              maxLength={SUGGESTION_ANSWER_MAX}
              onChange={(e) => setAnswer(e.target.value)}
              rows={5}
              placeholder="건의한 회원에게 보낼 답변을 적어 주세요."
              className="min-h-[140px] w-full resize-y rounded-[4px] border border-line-strong bg-surface px-4 py-3 text-[15px] leading-[1.6] tracking-[-0.3px] text-ink outline-none placeholder:text-ink-3 focus:border-ink lg:text-[16px]"
            />
            <div className="flex justify-end">
              <button type="button" onClick={saveAnswer} disabled={Boolean(busy) || !answer.trim()} className={BLACK_BUTTON}>
                {busy === 'answer' ? '등록 중...' : '답변 등록'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 폰·태블릿: 의견란 여는 떠 있는 둥근 버튼 (건의 목록의 글쓰기 버튼과 같은 자리·크기) + 의견 수 */}
      {!chatOpen && (
        <button
          type="button"
          onClick={() => setChatOpen(true)}
          aria-label={`의견란 열기 (의견 ${noteCount}개)`}
          className="fixed bottom-[calc(24px_+_var(--bottom-bar,0px))] right-4 z-40 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-inverse text-inverse-fg shadow-lg lg:hidden"
        >
          <MessagesSquare size={26} strokeWidth={1.8} aria-hidden />
          {noteCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border border-ink bg-surface px-[5px] text-[11px] font-semibold leading-none text-ink">
              {noteCount > 99 ? '99+' : noteCount}
            </span>
          )}
        </button>
      )}

      <SuggestionStatusDialog
        open={statusOpen}
        current={data.status}
        onClose={() => setStatusOpen(false)}
        onSubmit={changeStatus}
      />
    </section>
  );
}
