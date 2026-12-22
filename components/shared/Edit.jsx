'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import BoardWriteForm from '@/components/shared/board/boardWrite/BoardWriteForm';
import useBoard from '@/hooks/useBoard';
import { appendPollToFormData, toEditablePoll, validatePoll } from '@/lib/poll';
import useBoardWriteStore from '@/stores/useBoardWriteStore';
import useAuthStore from '@/stores/useAuthStore';
import { getBoardPost, getBoardCategories, updateBoardPost } from '@/apis/board';
import { getErrorMessage } from '@/apis/auth';
import { pinnedNotifyState } from '@/lib/audience';
import { ROUTES } from '@/constants/routes';
import { alertDialog, confirmDialog } from '@/stores/useDialogStore';
import { POST_SCOPE_MEMBER, boardForNotify, isPostScope } from '@/constants/postScope';

const MESSAGE_CLASS = 'py-20 text-center text-ink-3';

// 공통게시판 게시글 수정. 글쓰기 폼(BoardWriteForm)을 재사용하고 기존 값으로 채운다.
export default function Edit({ boardId, postId }) {
  const router = useRouter();
  const { board, boards, error: boardError } = useBoard(boardId);

  const {
    title,
    content,
    categoryId,
    isAnonymous,
    readScope,
    notifyPinned,
    notifyPinnedSides,
    files,
    deleteAttachmentIds,
    setForm,
    resetForm,
  } = useBoardWriteStore();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = useAuthStore((s) => s.adminLevel) >= 1;
  // 카테고리를 안 쓰는 게시판(공지사항)이라도 관리자에게는 '중요'(상단 고정)가 있다 — 글쓰기 폼과 같은 기준.
  // 예전엔 board.categoryMode 만 봐서 공지사항 수정 때 '중요'를 골라도 서버로 보내지 않았다 (2026-09-21)
  const categoryMode = Boolean(board?.categoryMode) || isAdmin;
  // 게시판 정책(플래그)이 확정된 뒤에 상세를 불러온다.
  // 먼저 불러오면 categoryMode 가 나중에 true 로 바뀌며 이 effect 가 재실행되고,
  // setForm 이 사용자가 그사이 고친 내용을 서버 값으로 덮어써 버린다.
  const boardReady = Boolean(board);

  useEffect(() => {
    if (!boardId || !postId || !boardReady) return;

    let isMounted = true;

    const fetchEditData = async () => {
      try {
        setLoading(true);

        const [detail, categoryData] = await Promise.all([
          getBoardPost(boardId, postId),
          categoryMode ? getBoardCategories(boardId) : Promise.resolve([]),
        ]);

        if (!isMounted) return;

        const categories = Array.isArray(categoryData) ? categoryData : [];
        // 이름으로 맞추되, 고정 글인데 이름이 비어 있으면 '중요'(PINNED) 로 맞춘다
        const matched =
          categories.find((c) => c.name === detail?.categoryName) ??
          (detail?.isPinned ? categories.find((c) => c.code === 'PINNED') : null);

        setForm({
          title: detail?.title ?? '',
          content: detail?.content ?? '',
          categoryId: matched?.categoryId ? String(matched.categoryId) : '',
          isAnonymous: Boolean(detail?.isAnonymous),
          readScope: isPostScope(detail?.readScope) ? detail.readScope : POST_SCOPE_MEMBER,
          // 이미 중요·알림 카테고리('회보' 등)인 글은 기본으로 알림을 끈다 (고칠 때마다 전원에게 가면 안 된다).
          // 새로 중요·알림 카테고리를 붙이면 켜진 채로 시작
          notifyPinned: !(detail?.isPinned || matched?.notifiable),
          notifyPinnedSides: null,
          files: [],
          // 이미 붙어 있는 첨부를 폼에 실어 화면에 보여주고, 지울 것만 골라내게 한다
          existingAttachments: Array.isArray(detail?.attachments) ? detail.attachments : [],
          deleteAttachmentIds: [],
          // 투표 (PM 2026-12-09) — 누군가 투표했으면 잠근다. 안 만지면 그대로 둔다(pollDirty=false)
          poll: toEditablePoll(detail?.poll),
          pollLocked: Boolean(detail?.pollLocked),
          pollDirty: false,
        });
      } catch (error) {
        if (!isMounted) return;
        await alertDialog(getErrorMessage(error, '게시글 정보를 불러오지 못했습니다.'));
        router.push(ROUTES.BOARD(boardId));
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchEditData();

    return () => {
      isMounted = false;
    };
  }, [boardId, postId, boardReady, categoryMode, setForm, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!title?.trim()) {
      alertDialog('제목을 입력해주세요.');
      return;
    }
    if (!content?.trim()) {
      alertDialog('내용을 입력해주세요.');
      return;
    }
    // 카테고리는 선택 사항이다 — 고르지 않으면 categoryId 없이 보낸다.
    const { poll, pollDirty, pollLocked } = useBoardWriteStore.getState();
    const sendPoll = pollDirty && !pollLocked;
    const pollError = sendPoll ? validatePoll(poll) : null;
    if (pollError) {
      alertDialog(pollError);
      return;
    }

    try {
      setSubmitting(true);

      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('content', content.trim());
      if (categoryId) formData.append('categoryId', String(categoryId));
      // '중요' 글 알림 — 고른 쪽(재학생/동문회/전체)에 "(수정)" 알림이 간다
      if (categoryId) {
        const { memberType, adminLevel } = useAuthStore.getState();
        const { target } = pinnedNotifyState(
          boardForNotify(board, readScope),
          memberType,
          adminLevel,
          notifyPinned,
          notifyPinnedSides
        );
        formData.append('notify', String(target !== 'NONE'));
        formData.append('notifyTarget', target);
      }
      if (board?.allowAnonymous) formData.append('isAnonymous', String(Boolean(isAnonymous)));
      // 공개 범위 — 값을 바꾸지 않았으면 서버가 기존 값을 그대로 둔다
      if (board?.allowPostScope) formData.append('readScope', readScope || POST_SCOPE_MEMBER);
      // 첨부는 증분 방식이다 — 유지할 기존 첨부는 아무것도 보내지 않고,
      // 지울 기존 첨부만 deleteAttachmentIds 로, 새로 올릴 파일만 files 로 보낸다.
      if (board?.allowAttachment) {
        deleteAttachmentIds.forEach((id) => {
          formData.append('deleteAttachmentIds', String(id));
        });

        if (Array.isArray(files)) {
          files.forEach((file) => {
            if (file) formData.append('files', file);
          });
        }
      }

      // 투표 — 만졌을 때만 보낸다: 뺐으면 removePoll, 바꿨으면 새 투표 (표가 생긴 투표는 서버가 409)
      if (sendPoll) {
        if (poll) appendPollToFormData(formData, poll);
        else formData.append('removePoll', 'true');
      }

      await updateBoardPost(boardId, postId, formData);

      await alertDialog('수정이 완료되었습니다.');
      resetForm();
      // 수정 화면은 상세의 '수정' 버튼으로만 들어오므로 뒤로가기가 곧 상세다. replace 로 상세를 새로 쌓으면
      // [상세, 상세] 가 되어 목록까지 뒤로가기를 두 번 눌러야 했다 (PM, 2026-09-21). 직접 열었으면(히스토리 없음) 상세로 대체
      if (window.history.length > 1) router.back();
      else router.replace(ROUTES.BOARD_POST(boardId, postId));
    } catch (error) {
      alertDialog(getErrorMessage(error, '게시글 수정에 실패했습니다.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (await confirmDialog('수정을 취소하시겠습니까?', { cancelText: '계속 수정', confirmText: '취소하기' })) {
      resetForm();
      router.back();
    }
  };

  // 게시판 목록 조회가 실패하면 플래그를 모르는 상태로 폼을 그리게 되므로 먼저 걸러낸다.
  if (boardError) {
    return <div className={MESSAGE_CLASS}>{boardError}</div>;
  }

  if (boards && !board) {
    return <div className={MESSAGE_CLASS}>존재하지 않는 게시판입니다.</div>;
  }

  // 게시판 플래그 대기 + 상세 조회 대기 (boardReady 전에는 loading 이 계속 true 다)
  if (!boards || loading) {
    return <div className={MESSAGE_CLASS}>불러오는 중입니다.</div>;
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto flex max-w-[1000px] flex-col gap-[20px] p-8">
      <div className="flex w-full flex-col gap-[36px]">
        <h1 className="text-[24px] leading-[1.5] tracking-[-0.48px] font-bold text-ink">{board?.boardName ?? ''} 글 수정</h1>

        <BoardWriteForm boardId={boardId} board={board} isEdit />
      </div>

      {/* 수정 완료 · 취소를 한 줄에 — 글 작성 화면(BoardWrite)과 같은 배치. 폰에서 세로로 쌓이던 것을 가로로 (PM, 2026-09-24) */}
      <div className="mt-4 flex w-full flex-row gap-2 lg:gap-[12px]">
        <button
          type="submit"
          disabled={submitting}
          className="flex h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[4px] bg-inverse px-2 text-[14px] tracking-[-0.28px] text-inverse-fg transition-colors hover:bg-inverse-hover disabled:opacity-60 lg:h-[52px] lg:text-[16px] lg:tracking-[-0.32px]"
        >
          {submitting ? '수정 중...' : '수정 완료'}
        </button>

        <button
          type="button"
          onClick={handleCancel}
          disabled={submitting}
          className="flex h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[4px] border border-line-strong bg-surface px-2 text-[14px] tracking-[-0.28px] text-ink transition-colors hover:bg-surface-2 disabled:opacity-60 lg:h-[52px] lg:text-[16px] lg:tracking-[-0.32px]"
        >
          취소
        </button>
      </div>
    </form>
  );
}
