// 메뉴 관리 > 건의사항 관리 (PM 2026-12-09)
// 관리자는 레벨과 무관하게 자기 신분 쪽 건의만 맡는다 (재학생 관리자 = 재학생 건의, 레벨 3 도 같음). 맡지 않는 건의는 404.
import axiosInstance from '@/apis/axiosInstance';

// 파일이 든 요청은 공통 타임아웃(15초)으로는 모자라다 (apis/file.js 와 같은 값)
const FILE_TIMEOUT_MS = 5 * 60 * 1000;

// 1. 목록 (GET /api/admin/suggestions?audience=&status=&category=&keyword=&page=&size=) — 모든 조건 선택
//    응답: { totalPages, totalCount, statusCounts: { RECEIVED, IN_PROGRESS, ANSWERED, ON_HOLD },
//           audiences: ['STUDENT'] | ['ALUMNI'] (자기 신분 하나),
//           suggestions: [{ suggestionId, audience, category, title, status, authorName, authorMemberType,
//                           noteCount, hasAnswer, createdAt, updatedAt }] }
//    statusCounts 는 상태 필터만 뺀 같은 조건의 건수(탭 숫자)
//    실패: 403 맡지 않는 쪽을 audience 로 고른 경우
export const getAdminSuggestions = async (params = {}) => {
  const response = await axiosInstance.get('/api/admin/suggestions', { params });
  return response.data;
};

// 2. 상세 (GET /api/admin/suggestions/{id})
//    응답: { suggestionId, authorId, authorName, authorMemberType, audience, category, title, content(마크다운), status,
//           answer, answeredByName, answeredAt, createdAt, updatedAt,
//           attachments: [{ attachmentId, originName, fileSize, isImage, url }] (회원 첨부 — 받기는 apis/suggestion.js getSuggestionAttachment),
//           canDelete (관리 레벨 3 — 건의 삭제 버튼),
//           notes: [{ noteId, authorId, authorName, content, createdAt, isMine,
//                     files: [{ fileId, noteId, fileName, fileSize, isImage, url }] }] }
//    notes 는 오래된 순. isMine 이면 오른쪽, 아니면 왼쪽(채팅처럼). 회원에게는 notes 가 보이지 않는다
export const getAdminSuggestion = async (suggestionId) => {
  const response = await axiosInstance.get(`/api/admin/suggestions/${encodeURIComponent(suggestionId)}`);
  return response.data;
};

// 3. 진행 상태 변경 (PATCH /api/admin/suggestions/{id}/status) 본문 { status } → 상세
export const updateSuggestionStatus = async (suggestionId, status) => {
  const response = await axiosInstance.patch(`/api/admin/suggestions/${encodeURIComponent(suggestionId)}/status`, { status });
  return response.data;
};

// 4. 답변 등록 (PUT /api/admin/suggestions/{id}/answer) 본문 { answer } → 상세
//    회원에게 보이는 유일한 글. 한 번만 등록하고 고칠 수 없다 — 등록하면 '답변 완료' (PM 2026-12-09). 작성자에게 알림(SUGGESTION_ANSWER)
//    실패: 409 {"message":"이미 답변한 건의예요. 답변은 고칠 수 없어요."}
export const saveSuggestionAnswer = async (suggestionId, { answer }) => {
  const response = await axiosInstance.put(`/api/admin/suggestions/${encodeURIComponent(suggestionId)}/answer`, { answer });
  return response.data;
};

// 4-1. 건의 삭제 (PATCH /api/admin/suggestions/{id}/delete, 관리 레벨 3 만, 소프트) → { message }
//      회원은 등록한 건의를 고치거나 지울 수 없다. 실패: 403 {"message":"건의사항 삭제는 관리 레벨 3 만 할 수 있어요."}
export const deleteAdminSuggestion = async (suggestionId) => {
  const response = await axiosInstance.patch(`/api/admin/suggestions/${encodeURIComponent(suggestionId)}/delete`);
  return response.data;
};

// 4-2. 이관 (PATCH /api/admin/suggestions/{id}/audience, 관리 레벨 3, 답변 전만) 본문 { audience } → { message }
//      재학생 ↔ 동문회. 옮기면 받는 쪽 운영진이 맡고 내 관리 목록에서 사라진다
export const transferSuggestion = async (suggestionId, audience) => {
  const response = await axiosInstance.patch(`/api/admin/suggestions/${encodeURIComponent(suggestionId)}/audience`, { audience });
  return response.data;
};

// 5. 관리자 의견(의견란) 남기기 (POST /api/admin/suggestions/{id}/notes, multipart) content(선택) + files(여러 개, 10개까지)
//    둘 중 하나는 있어야 한다. 응답: 의견 한 건 (상세의 notes 원소와 같은 모양)
//    실패: 400 허용되지 않는 파일 형식 / 413 용량 초과
export const addSuggestionNote = async (suggestionId, { content, files = [] }) => {
  const formData = new FormData();
  if (content) formData.append('content', content);
  files.forEach((file) => formData.append('files', file));
  const response = await axiosInstance.post(`/api/admin/suggestions/${encodeURIComponent(suggestionId)}/notes`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: FILE_TIMEOUT_MS,
  });
  return response.data;
};

// 의견란 의견은 남기기만 한다 — 고치거나 지우는 API 는 없다 (PM 2026-12-09)

// 의견란 투표 (PM 2026-12-09)
// 투표 올리기 (POST /api/admin/suggestions/{id}/notes/poll, JSON) { question, options, allowMultiple, isAnonymous }
//    응답: 의견 한 건 (notes 원소와 같은 모양, poll 포함)
export const addSuggestionPollNote = async (suggestionId, poll) => {
  const response = await axiosInstance.post(`/api/admin/suggestions/${encodeURIComponent(suggestionId)}/notes/poll`, poll);
  return response.data;
};

// 투표하기·바꾸기·거두기(빈 목록) (PUT .../notes/{noteId}/poll/vote) { optionIds }  응답: poll
export const voteSuggestionNotePoll = async (suggestionId, noteId, optionIds) => {
  const response = await axiosInstance.put(
    `/api/admin/suggestions/${encodeURIComponent(suggestionId)}/notes/${encodeURIComponent(noteId)}/poll/vote`,
    { optionIds },
  );
  return response.data;
};

// 선택지 보태기 (POST .../notes/{noteId}/poll/options) { label } [올린 사람이 선택지 추가를 허용한 투표]  응답: poll
export const addSuggestionNotePollOption = async (suggestionId, noteId, label) => {
  const response = await axiosInstance.post(
    `/api/admin/suggestions/${encodeURIComponent(suggestionId)}/notes/${encodeURIComponent(noteId)}/poll/options`,
    { label },
  );
  return response.data;
};

// 투표 마감 (PATCH .../notes/{noteId}/poll/close) [올린 사람만]  응답: poll (closed=true)
export const closeSuggestionNotePoll = async (suggestionId, noteId) => {
  const response = await axiosInstance.patch(
    `/api/admin/suggestions/${encodeURIComponent(suggestionId)}/notes/${encodeURIComponent(noteId)}/poll/close`,
  );
  return response.data;
};

// 7. 의견 첨부 받기 (GET /api/admin/suggestions/files/{fileId}) → Blob
//    img 태그는 Authorization 헤더를 못 붙이므로 blob 으로 받아 objectURL 로 그린다(게시판 첨부와 같은 방식)
export const getSuggestionFile = async (fileId) => {
  const response = await axiosInstance.get(`/api/admin/suggestions/files/${encodeURIComponent(fileId)}`, {
    responseType: 'blob',
    timeout: FILE_TIMEOUT_MS,
  });
  return response.data;
};
