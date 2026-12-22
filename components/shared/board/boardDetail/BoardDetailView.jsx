'use client';

import React, { useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';

import useBoard from '@/hooks/useBoard';
import useApiRequest from '@/hooks/useApiRequest';
import { addBoardPostPollOption, closeBoardPostPoll, getBoardPost, voteBoardPostPoll } from '@/apis/board';
import { getErrorMessage } from '@/apis/auth';
import PollCard from '@/components/shared/poll/PollCard';
import { ROUTES } from '@/constants/routes';

import BoardHead from './BoardHead';
import BoardInfo from './BoardInfo';
import BoardAttachments from './BoardAttachments';
import BoardContent from './BoardContent';
import BoardActions from './BoardActions';
import BoardComments from './BoardComments';
import PostPrevNext from '@/components/shared/board/PostPrevNext';
import AppLoading from '@/components/common/AppLoading';

const MESSAGE_CLASS = 'px-4 py-12 text-center text-sm text-ink-3 lg:py-20 lg:text-base';

// 공통게시판 게시글 상세.
// boardId 로 게시판 정책(플래그)을, postId 로 글을 조회한다. 댓글은 별도 API(BoardComments)로 조회.
export default function BoardDetailView({ boardId, postId, sort = 'created', listQuery = '' }) {
  const router = useRouter();
  const { board, boards, error: boardError } = useBoard(boardId);
  const { isLoading, data: post, error, errorStatus, run } = useApiRequest();

  // 목록으로 돌아갈 주소. 넘어올 때 실어 온 상태(페이지·검색어 등)를 그대로 붙여
  // 보고 있던 목록 화면이 복원되게 한다.
  const listPath = listQuery ? `${ROUTES.BOARD(boardId)}?${listQuery}` : ROUTES.BOARD(boardId);

  const fetchDetail = useCallback(
    () =>
      run(() => getBoardPost(boardId, postId, sort), {
        fallbackMessage: '게시글을 불러오지 못했습니다.',
      }),
    [run, boardId, postId, sort],
  );

  useEffect(() => {
    if (boardId && postId) fetchDetail();
  }, [fetchDetail, boardId, postId]);

  if (boardError) {
    return <div className={MESSAGE_CLASS}>{boardError}</div>;
  }

  if (boards && !board) {
    return <div className={MESSAGE_CLASS}>존재하지 않는 게시판입니다.</div>;
  }

  // 아직 요청이 시작되지 않은 첫 렌더도 '로딩'으로 본다.
  // 그러지 않으면 정상 글인데 '존재하지 않는 게시글입니다.' 가 한 프레임 스친다.
  if (!boards || isLoading || (!post && !error)) {
    return <AppLoading />;
  }

  if (!post) {
    // 글이 정말 없는 경우(404 · 403 · 410)에만 "지워진 글" 안내를 한다. 타임아웃·망 끊김·서버 오류는 글이 멀쩡한데
    // 잠깐 못 받은 것이라 '다시 시도' 를 준다 — 예전엔 전부 "작성자가 지웠거나…" 로 뭉뚱그려서 테스터가
    // "글을 눌렀는데 안 넘어가고 오류 화면" 이라고 제보했다 (2026-10-02).
    const isGone = errorStatus === 404 || errorStatus === 403 || errorStatus === 410;
    return (
      <div className="mx-auto flex w-full max-w-[920px] flex-col items-center gap-4 px-4 py-16 text-center md:py-24">
        <p className="text-[16px] leading-[1.6] tracking-[-0.32px] text-ink-2">
          {isGone ? error || '존재하지 않는 게시글입니다.' : '게시글을 불러오지 못했어요.'}
        </p>
        <p className="text-[13px] leading-[1.6] tracking-[-0.26px] text-ink-3">
          {isGone
            ? '작성자가 지웠거나 운영진이 조치한 글은 더 볼 수 없어요.'
            : '네트워크가 잠시 불안정했을 수 있어요. 다시 시도해 주세요.'}
        </p>
        <div className="mt-2 flex gap-2">
          {!isGone && (
            <button
              type="button"
              onClick={fetchDetail}
              className="h-[44px] rounded-[4px] bg-inverse px-6 text-[15px] text-inverse-fg hover:bg-inverse-hover"
            >
              다시 시도
            </button>
          )}
          <button
            type="button"
            onClick={() => router.push(listPath)}
            className="h-[44px] rounded-[4px] border border-line-strong px-6 text-[15px] text-ink hover:bg-surface-2"
          >
            목록으로
          </button>
        </div>
      </div>
    );
  }

  // 카테고리가 있으면 카테고리, 없으면 중요글은 '중요' 배지
  // (익명 마스킹은 서버가 처리하므로 authorName 은 그대로 쓴다)
  const badgeLabel = post.categoryName || (post.isPinned ? '중요' : '');

  // 다른 글로 옮겨가도 목록 상태(페이지·검색어 등)를 계속 들고 다닌다 →
  // 글에서 글로 몇 번을 넘어가도 목록 화살표는 처음 보던 목록으로 돌아간다.
  const postHref = (targetPostId) => {
    if (!targetPostId) return null;
    const href = ROUTES.BOARD_POST(boardId, targetPostId);
    return listQuery ? `${href}?${listQuery}` : href;
  };

  const listButton = (
    <button
      type="button"
      className="h-11 min-w-0 max-w-[120px] flex-1 rounded-[4px] bg-inverse text-[15px] text-inverse-fg"
      onClick={() => router.push(listPath)}
    >
      목록
    </button>
  );

  return (
    // 위 여백은 목록 화면(BoardSection: py-4 · lg:p-10)과 같게 — 목록에서 글로 들어가면 제목이 헤더에 붙어 보였다
    <section className="mx-auto flex w-full max-w-[920px] flex-col gap-8 px-4 pb-12 pt-4 lg:gap-[60px] lg:px-0 lg:pb-0 lg:pt-10">
      <BoardHead label={board?.boardName ?? ''} listPath={listPath} />

      {/* 글 정보(제목·등록일·작성자)와 본문은 한 덩어리로 묶고 사이 간격만 좁게 준다.
          섹션의 일괄 간격(모바일 32px · 데스크톱 60px)을 그대로 쓰면 본문이 너무 멀어진다. */}
      <div className="flex flex-col gap-2 lg:gap-[15px]">
        <div className="flex flex-col">
          {/* '등록일' 칸이므로 created 를 넘긴다.
              updated 를 우선하면 수정된 글에서 목록의 등록일과 값이 어긋난다. */}
          <BoardInfo
            badgeLabel={badgeLabel}
            title={post.title}
            date={post.created}
            viewCount={post.viewCount}
            readScope={post.readScope}
            author={post.authorName}
            authorId={post.userId}
          />
          <BoardAttachments attachments={post.attachments} />
        </div>

        <div className="flex flex-col">
          <BoardContent content={post.content} />

          {/* 투표 (PM 2026-12-09) — 본문 바로 아래. 결과는 마감 전에도 보이고, 마감은 글쓴이만 */}
          {post.poll && (
            <div className="mt-4 lg:mt-6">
              <PollCard
                poll={post.poll}
                onVote={(optionIds) =>
                  voteBoardPostPoll(boardId, post.postId, optionIds).catch((err) => {
                    throw new Error(getErrorMessage(err, '투표하지 못했어요.'));
                  })
                }
                onClose={() =>
                  closeBoardPostPoll(boardId, post.postId).catch((err) => {
                    throw new Error(getErrorMessage(err, '마감하지 못했어요.'));
                  })
                }
                onAddOption={(label) =>
                  addBoardPostPollOption(boardId, post.postId, label).catch((err) => {
                    throw new Error(getErrorMessage(err, '선택지를 보태지 못했어요.'));
                  })
                }
              />
            </div>
          )}

          {/* 본문 아래 여백은 본문 위쪽(글 정보 ↔ 본문) 간격과 같은 값으로 맞춘다 */}
          <div className="mt-2 h-px w-full bg-line lg:mt-[15px]" />

          {/* 구분선 ↔ 좋아요·수정 버튼 간격도 본문 여백과 같은 값으로 맞춘다 */}
          <div className="mt-2 lg:mt-[15px]">
            <BoardActions
              boardId={boardId}
              postId={post.postId}
              authorId={post.userId}
              authorName={post.authorName}
              postTitle={post.title}
              boardLabel={board?.boardName ?? ''}
              likeCount={post.likeCount}
              liked={post.isLiked}
              onDeleted={() => router.push(listPath)}
              afterLikeOnMobile={listButton}
            />
          </div>
        </div>
      </div>

      {board?.allowComment && (
        <BoardComments boardId={boardId} postId={post.postId} board={board} commentCount={post.commentCount} />
      )}

      {/* 서버의 prevPost = 먼저 쓰인(오래된) 글, nextPost = 나중에 쓰인(새) 글. '다음 글' = 더 최신 글 (PM, 10/10). */}
      <PostPrevNext
        boardLabel={`${board?.boardName ?? ''}의 글`}
        listPath={listPath}
        current={{ categoryName: badgeLabel, title: post.title, date: post.created }}
        prev={post.prevPost}
        next={post.nextPost}
        prevHref={postHref(post.prevPost?.postId)}
        nextHref={postHref(post.nextPost?.postId)}
      />
    </section>
  );
}
