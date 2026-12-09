'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Share2 } from 'lucide-react';
import { toast } from '@/lib/toast';

import { getErrorMessage } from '@/apis/auth';
import { getSuggestion, getSuggestionAttachment } from '@/apis/suggestion';
import AppLoading from '@/components/common/AppLoading';
import AdminPageLink from '@/components/shared/AdminPageLink';
import BoardAttachments from '@/components/shared/board/boardDetail/BoardAttachments';
import BoardContent from '@/components/shared/board/boardDetail/BoardContent';
import BoardHead from '@/components/shared/board/boardDetail/BoardHead';
import MuteToggle from '@/components/shared/board/boardDetail/MuteToggle';
import { ROUTES } from '@/constants/routes';
import { SuggestionStatusBadge, formatSuggestionDate } from './SuggestionBadges';
import SuggestionInfo, { SuggestionMeta } from './SuggestionInfo';

// 건의사항 상세 (PM 2026-12-09) — 내 건의 본문 + 운영진 답변. 관리자끼리의 의견은 여기 나오지 않는다.
// 틀은 게시판 상세(BoardDetailView)와 같다:
//  - 머리: BoardHead 그대로 (폰은 제목 밑 '목록으로 돌아가기', PC 는 오른쪽 검은 '목록' 버튼, 그 사이 폭은 버튼줄의 '목록')
//  - 글 정보: BoardInfo 와 같은 구분선 · 높이 — 제목줄엔 분류 태그, 아랫줄엔 등록일 · 진행 상태 (재학생/동문회는 안 보인다)
//  - 첨부파일(BoardAttachments) → 본문(BoardContent, 마크다운 · 본문 이미지) — 게시판과 같은 순서
//  - 버튼줄: 공유 · (맡는 관리자) 관리 페이지 · (작성자) 답변 알림 끄기. 건의는 등록 뒤 수정·삭제가 없다 (PM 2026-12-09)
//  - 공유 링크는 작성자 본인과 그 건의를 맡는 관리자만 열린다
export default function SuggestionDetailSection({ suggestionId }) {
  const router = useRouter();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    getSuggestion(suggestionId)
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(getErrorMessage(err, '건의사항을 불러오지 못했습니다.')));
    return () => {
      alive = false;
    };
  }, [suggestionId]);

  const share = async () => {
    const url = `${window.location.origin}${ROUTES.ABOUT_SUGGESTION(suggestionId)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: data?.title ?? '건의사항', url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success('링크를 복사했습니다.');
    } catch (e) {
      if (e?.name !== 'AbortError') toast.error('공유하지 못했습니다.');
    }
  };

  return (
    // 틀·여백은 게시판 상세(BoardDetailView)와 같게 — 그래야 '목록' 버튼이 같은 자리에 온다
    <section className="mx-auto flex w-full max-w-[920px] flex-col gap-8 px-4 pb-12 pt-4 lg:gap-[60px] lg:px-0 lg:pb-16 lg:pt-10">
      <BoardHead label="건의사항" listPath={ROUTES.ABOUT_SUGGESTIONS} />

      {error ? (
        <p className="py-10 text-center text-[14px] text-ink-3">{error}</p>
      ) : !data ? (
        <AppLoading />
      ) : (
        <div className="flex flex-col gap-8 lg:gap-[60px]">
          <div className="flex flex-col gap-2 lg:gap-[15px]">
            <div className="flex flex-col">
              <SuggestionInfo
                category={data.category}
                title={data.title}
                left={
                  <SuggestionMeta label="등록일">
                    <span className="leading-none text-ink-2">{formatSuggestionDate(data.createdAt)}</span>
                  </SuggestionMeta>
                }
                status={<SuggestionStatusBadge status={data.status} />}
              />
              <BoardAttachments attachments={data.attachments} fetchFile={getSuggestionAttachment} />
            </div>

            <div className="flex flex-col">
              <BoardContent content={data.content} />

              <div className="mt-2 h-px w-full bg-line lg:mt-[15px]" />

              {/* 버튼줄 — 게시판 상세(BoardActions)와 같은 크기 · 색 */}
              <div className="mt-2 flex w-full items-center justify-between gap-2 lg:mt-[15px]">
                <div className="flex items-center gap-[4px] lg:gap-5">
                  <button
                    type="button"
                    onClick={share}
                    aria-label="공유"
                    className="flex h-[40px] w-[40px] items-center justify-center gap-[6px] rounded-[4px] border border-line-strong bg-surface text-[15px] text-ink transition-colors hover:bg-surface-2 lg:h-[52px] lg:w-[135px] lg:text-[16px]"
                  >
                    <Share2 width={18} height={18} strokeWidth={1.5} aria-hidden="true" />
                    <span className="hidden lg:inline">공유</span>
                  </button>
                  {/* 태블릿 폭: 위 머리에 '목록' 버튼이 없어서 게시판처럼 버튼줄에 둔다 (폰은 제목 밑 링크, PC 는 머리 버튼) */}
                  <button
                    type="button"
                    onClick={() => router.push(ROUTES.ABOUT_SUGGESTIONS)}
                    className="hidden h-[40px] w-[64px] items-center justify-center rounded-[4px] bg-inverse text-[14px] text-inverse-fg md:flex lg:hidden"
                  >
                    목록
                  </button>
                  {data.canManage && <AdminPageLink href={ROUTES.ADMIN_SUGGESTION(data.suggestionId)} label="건의사항 관리" />}
                </div>

                {/* 이 건의의 답변 알림 끄기 — 작성자에게만 (게시글의 종과 같은 자리) */}
                {data.isMine && (
                  <MuteToggle
                    targetType="suggestion"
                    targetId={data.suggestionId}
                    iconOnly
                    className="flex h-[40px] w-[40px] items-center justify-center rounded-[4px] border border-line-strong bg-surface text-ink disabled:opacity-60 lg:h-[52px] lg:w-[52px]"
                  />
                )}
              </div>
            </div>
          </div>

          {/* 운영진 답변 — 회원에게 보이는 유일한 운영진 글. 게시판 댓글 자리 */}
          <section className="flex w-full flex-col">
            <div className="flex items-end justify-between gap-2 pb-3">
              <h3 className="text-[18px] leading-[1.6] tracking-[-0.02em] text-ink">운영진 답변</h3>
              {data.answeredAt && (
                <span className="text-[13px] text-ink-3 lg:text-[14px]">{formatSuggestionDate(data.answeredAt)}</span>
              )}
            </div>
            <div className="h-px w-full bg-line-strong" />
            {data.answer ? (
              <p className="select-text whitespace-pre-wrap break-words py-5 text-[15px] leading-[1.7] tracking-[-0.02em] text-ink lg:text-[16px]">
                {data.answer}
              </p>
            ) : (
              <p className="py-8 text-center text-[14px] leading-[1.6] text-ink-3">
                아직 답변이 없어요.{data.isMine && ' 답변이 달리면 알림으로 알려 드릴게요.'}
              </p>
            )}
            <div className="h-px w-full bg-line" />
          </section>
        </div>
      )}
    </section>
  );
}
