// 공통게시판 관련 API 처리 (게시판 목록 / 카테고리 / 게시글 CRUD)
// ※ free.js · info.js · notice.js 를 대체하는 통합 게시판 API
//    게시판은 DB 로 정의되므로 boardId 를 받아 동작한다 (메뉴·경로 하드코딩 금지)
import axiosInstance from '@/apis/axiosInstance';

// ─────────────────────────── 게시판 ───────────────────────────

// 1. 사이드바 게시판 목록 (GET /api/user/boards) [MEMBER]
//    응답: [{ boardId, boardName, displayOrder, ..., allowPostScope }]
//    allowPostScope=true 인 게시판만 글별 공개 범위(readScope)를 쓴다 — 글쓰기 선택·목록 필터·전용 글 표시
//    현재 로그인한 사람이 열람 가능한 게시판만 내려온다 — FE 메뉴는 이 API 로 그린다
//    displayOrder 오름차순으로 정렬해서 돌려준다 (서버 순서에 기대지 않는다)
export const getBoards = async () => {
  const response = await axiosInstance.get('/api/user/boards');
  const boards = Array.isArray(response.data) ? response.data : [];
  return [...boards].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
};

// 2. 게시판 카테고리 목록 (GET /api/user/boards/{boardId}/categories) [MEMBER]
//    응답: [{ categoryId, name, code, notifiable }]
//    '중요'(code=PINNED) 카테고리는 관리자에게만 노출된다
//    notifiable=true 면 관리자가 그 카테고리로 글을 올릴 때 알림을 고를 수 있다 — '중요'는 늘, 그 밖에는 '회보' 같은 알림 카테고리
export const getBoardCategories = async (boardId) => {
  const response = await axiosInstance.get(`/api/user/boards/${boardId}/categories`);
  return response.data;
};

// ─────────────────────────── 게시글 목록 ───────────────────────────

// 3. 게시글 목록 (GET /api/user/boards/{boardId}/posts) [MEMBER]
//    쿼리: page, size, categoryId, keyword, sort(created|viewCount),
//          readScope(MEMBER|STUDENT|ALUMNI — 공개 범위 필터, 생략하면 볼 수 있는 글 전부)
//    응답: { totalPages, totalCount, posts: [{ postId, title, authorName, likeCount,
//           viewCount, commentCount, categoryName, isPinned, isAnonymous,
//           hasAttachment, hasImage, readScope, created }] }
//    readScope: MEMBER(전체 공개) / STUDENT(재학생 전용) / ALUMNI(동문회 전용).
//      내가 볼 수 없는 범위의 글은 서버가 아예 내려주지 않는다 (상세는 404)
//    익명글 authorName 은 서버가 '익명'으로 마스킹한다
//    hasAttachment(클립 아이콘)는 첨부 목록 파일만 기준 — 본문 인라인 이미지는 제외
//    hasImage(이미지 아이콘)는 본문에 넣은 이미지가 살아 있을 때만 true (PM 2026-12-09)
export const getBoardPosts = async (boardId, params = {}) => {
  const response = await axiosInstance.get(`/api/user/boards/${boardId}/posts`, { params });
  return response.data;
};

// 4. 상단 N개 게시글 (GET /api/user/boards/{boardId}/posts/top/{num}) [MEMBER]
//    경로변수: num = 1~50 (범위 밖이면 400)
//    응답: [{ postId, title, isPinned }] — 중요(isPinned) 글 우선, 그다음 최신순
export const getTopPosts = async (boardId, num) => {
  const response = await axiosInstance.get(`/api/user/boards/${boardId}/posts/top/${num}`);
  return response.data;
};

// ─────────────────────────── 게시글 상세 / 작성 ───────────────────────────

// 5. 게시글 상세 (GET /api/user/boards/{boardId}/posts/{postId}) [MEMBER]
//    응답: { postId, boardId, title, content, userId, authorName, categoryName,
//           isAnonymous, isPinned, readScope, viewCount, likeCount, isLiked, commentCount,
//           created, updated, prevPost, nextPost, attachments, attachmentCount }
//    댓글 본문은 내려오지 않는다 → comment.js 의 목록 API 로 따로 조회
//    prevPost/nextPost 는 첫 글·마지막 글이면 null
//    attachments 에 본문 삽입 이미지(usage=inline)는 포함되지 않는다
//    attachments[].fileUrl 은 인증형 API 주소 → file.js 로 fetch 후 blob 표시
export const getBoardPost = async (boardId, postId, sort = 'created') => {
  const response = await axiosInstance.get(`/api/user/boards/${boardId}/posts/${postId}`, {
    params: { sort },
  });
  return response.data;
};

// 6. 게시글 등록 (POST /api/user/boards/{boardId}/posts) [MEMBER]
//    multipart/form-data: title(필수, 200자), content(필수, 마크다운),
//                         categoryId, isAnonymous,
//                         attachmentIds[](선업로드 파일 연결 — 권장),
//                         files[](이 요청에 함께 올리는 첨부 — 기존 방식),
//                         draftId(임시저장을 발행할 때만)
//    응답: { message, postId }
//    상단 고정은 isPinned 요청이 아니라 '중요' 카테고리 선택으로 서버가 결정한다
//    draftId 를 보내면 발행 성공과 같은 트랜잭션에서 해당 초안이 삭제된다
export const createBoardPost = async (boardId, formData) => {
  const response = await axiosInstance.post(`/api/user/boards/${boardId}/posts`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// 7. 게시글 수정 (PUT /api/user/boards/{boardId}/posts/{postId}) [MEMBER · 작성자/관리자]
//    multipart/form-data: title, content, categoryId, isAnonymous,
//                         deleteAttachmentIds[](삭제할 기존 첨부만),
//                         attachmentIds[](수정 중 새로 선업로드한 파일),
//                         files[]
//    응답: { message } — 수정 후 상세를 다시 GET 하므로 객체를 반환하지 않는다
//    유지할 기존 첨부는 아무것도 보내지 않는다 (증분 방식)
//    본문에서 지운 인라인 이미지는 서버가 함께 삭제한다 (마크다운이 기준)
export const updateBoardPost = async (boardId, postId, formData) => {
  const response = await axiosInstance.put(`/api/user/boards/${boardId}/posts/${postId}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// 8. 게시글 삭제 (PATCH /api/user/boards/{boardId}/posts/{postId}/delete) [MEMBER · 본인만]
//    응답: { message } — 소프트 삭제
export const deleteBoardPost = async (boardId, postId) => {
  const response = await axiosInstance.patch(`/api/user/boards/${boardId}/posts/${postId}/delete`);
  return response.data;
};

// 9. 좋아요 토글 (PATCH /api/user/boards/{boardId}/posts/{postId}/like) [MEMBER]
//    응답: { message } — '좋아요 +1' 또는 '좋아요 취소'
export const toggleBoardPostLike = async (boardId, postId) => {
  const response = await axiosInstance.patch(`/api/user/boards/${boardId}/posts/${postId}/like`);
  return response.data;
};

// 게시글 투표 (PM 2026-12-09) — 투표 만들기·고치기는 글 등록·수정의 poll.* 로 보낸다.
// 투표하기·바꾸기·거두기(빈 목록) (PUT .../posts/{postId}/poll/vote) [그 게시판을 읽을 수 있는 회원]
//    요청: { optionIds: [12] }  응답: 상세의 poll 과 같은 모양
export const voteBoardPostPoll = async (boardId, postId, optionIds) => {
  const response = await axiosInstance.put(`/api/user/boards/${boardId}/posts/${postId}/poll/vote`, { optionIds });
  return response.data;
};

// 선택지 보태기 (POST .../posts/{postId}/poll/options) [글쓴이가 선택지 추가를 허용한 투표 — canAddOption]
//    요청: { label: '일요일 점심' }  응답: poll (보탠 선택지가 맨 뒤, 자동 투표 없음)
export const addBoardPostPollOption = async (boardId, postId, label) => {
  const response = await axiosInstance.post(`/api/user/boards/${boardId}/posts/${postId}/poll/options`, { label });
  return response.data;
};

// 투표 마감 (PATCH .../posts/{postId}/poll/close) [글쓴이만]  응답: poll (closed=true)
export const closeBoardPostPoll = async (boardId, postId) => {
  const response = await axiosInstance.patch(`/api/user/boards/${boardId}/posts/${postId}/poll/close`);
  return response.data;
};
