// 건의사항 — 회원 화면 (ABOUT PILSA > 건의사항, PM 2026-12-09)
// 회원은 자기 건의와 그 답변만 본다(작성자 기준 — 신분이 바뀌어도 내 건의는 전부). 관리자 의견은 회원 API 어디에도 나오지 않는다.
// 등록한 건의는 고치거나 지울 수 없다 (지우기는 관리 레벨 3 만 — apis/admin/suggestions.js). 관리는 apis/admin/suggestions.js
import axiosInstance from '@/apis/axiosInstance';

// 파일 전송은 공통 타임아웃으로는 모자라다 (apis/file.js 와 같은 값)
const FILE_TIMEOUT_MS = 5 * 60 * 1000;

// 1. 내 건의사항 목록 (GET /api/user/suggestions?category=&keyword=&page=&size=) — category · keyword 선택
//    응답: { totalPages, totalCount, suggestions: [{ suggestionId, audience, category, title, status, hasAnswer,
//            hasImage, hasAttachment, createdAt, answeredAt }] }
//    status: RECEIVED(접수) | IN_PROGRESS(진행 중) | ANSWERED(답변 완료) | ON_HOLD(보류)
//    category: OPERATION | PARTY | MT | MEETING | STUDY | CURATION | INSTAGRAM | HOMEPAGE | ETC
//    hasImage · hasAttachment: 게시판 목록처럼 제목 뒤 아이콘
export const getMySuggestions = async ({ page = 1, size = 10, category, keyword } = {}) => {
  const response = await axiosInstance.get('/api/user/suggestions', { params: { page, size, category, keyword } });
  return response.data;
};

// 2. 건의사항 상세 (GET /api/user/suggestions/{id})
//    응답: { suggestionId, audience, category, title, content(마크다운), attachments: [{ attachmentId, originName, fileSize, isImage, url }],
//           status, answer, answeredAt, createdAt, updatedAt, isMine, canManage }
//    작성자 본인과 그 건의를 맡는 관리자만 열린다. 그 밖은 404 {"message":"존재하지 않는 건의사항입니다."}
//    isMine = 종 아이콘(답변 알림 끄기)을 보일지, canManage = '관리자 페이지로' 버튼
export const getSuggestion = async (suggestionId) => {
  const response = await axiosInstance.get(`/api/user/suggestions/${encodeURIComponent(suggestionId)}`);
  return response.data;
};

// 3. 건의사항 작성 (POST /api/user/suggestions) — 등록하면 고치거나 지울 수 없다
//    본문 { audience, category, title(100자), content(마크다운, 20000자), attachmentIds: [선업로드한 첨부 · 본문 이미지 id] } → 201 + 상세
//    등록되면 그 쪽을 맡는 관리자에게 알림(SUGGESTION_NEW)
export const createSuggestion = async (payload) => {
  const response = await axiosInstance.post('/api/user/suggestions', payload);
  return response.data;
};

// 4. 본문 이미지 · 첨부 선업로드 (POST /api/user/suggestions/files, multipart: file, usage=inline|attachment)
//    응답: { attachmentId, url, originName, fileSize, isImage, usageType, markdown } — 게시판 uploadFile 과 같은 모양
//    건의에 붙지 않은 파일은 하루 뒤 새벽 배치가 지운다
export const uploadSuggestionFile = async (file, usage) => {
  const formData = new FormData();
  formData.append('file', file);
  if (usage) formData.append('usage', usage);
  const response = await axiosInstance.post('/api/user/suggestions/files', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: FILE_TIMEOUT_MS,
  });
  return response.data;
};

// 5. 본문 이미지 · 첨부 받기 (GET /api/user/suggestions/files/{attachmentId}) → Blob
//    작성자 본인과 맡는 관리자만. img 태그는 헤더를 못 붙이므로 blob 으로 받아 그린다 (AuthedImage · BoardAttachments)
export const getSuggestionAttachment = async (attachmentId) => {
  const response = await axiosInstance.get(`/api/user/suggestions/files/${encodeURIComponent(attachmentId)}`, {
    responseType: 'blob',
    timeout: FILE_TIMEOUT_MS,
  });
  return response.data;
};

// 답변 알림 끄기는 글/댓글과 같은 API — apis/notification.js 의 getNotificationMute / setNotificationMute 에 targetType 'suggestion'
