'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, X } from 'lucide-react';
import { toast } from '@/lib/toast';

import { getErrorMessage } from '@/apis/auth';
import { createSuggestion, uploadSuggestionFile } from '@/apis/suggestion';
import BoardRichEditor from '@/components/shared/board/boardWrite/BoardRichEditor';
import BoardWriteBox from '@/components/shared/board/boardWrite/BoardWriteBox';
import BoardWriteToolbar from '@/components/shared/board/boardWrite/BoardWriteToolbar';
import { ROUTES } from '@/constants/routes';
import { SUGGESTION_AUDIENCES, SUGGESTION_CATEGORIES, SUGGESTION_TITLE_MAX } from '@/constants/suggestion';
import { useMinWidthMd } from '@/lib/useMinWidthMd';
import { confirmDialog } from '@/stores/useDialogStore';
import useAuthStore from '@/stores/useAuthStore';

// 게시판 글쓰기(BoardWrite · BoardWriteForm)와 같은 라벨 · 입력칸 · 버튼
const mobileLabelClass = 'text-[14px] tracking-[-0.28px] text-ink-2';
const mobileInputClass =
  'h-[40px] w-full rounded-[4px] border border-line-strong bg-surface px-[14px] text-[14px] tracking-[-0.28px] text-ink outline-none placeholder:text-ink-3 focus:border-ink';
const buttonBase =
  'flex h-[44px] flex-1 cursor-pointer items-center justify-center rounded-[4px] px-2 text-[14px] tracking-[-0.28px] transition-colors disabled:opacity-60 lg:h-[52px] lg:text-[16px] lg:tracking-[-0.32px]';
const PLACEHOLDER = '필사그래피의 발전을 위한 소중한 의견 부탁드립니다.';

// 드롭박스 한 칸 — 폰은 게시판 모바일 글쓰기의 카테고리 칸(40px), PC 는 BoardWriteBox(52px)
function SelectField({ id, label, value, onChange, isMdUp, children }) {
  const select = (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={
        isMdUp
          ? 'relative z-10 h-full w-full min-w-0 cursor-pointer appearance-none bg-transparent pl-[16px] pr-[40px] text-[16px] tracking-[-0.32px] text-ink outline-none'
          : 'h-full w-full min-w-0 cursor-pointer appearance-none bg-transparent pl-[14px] pr-[34px] text-[14px] tracking-[-0.28px] text-ink outline-none'
      }
    >
      {children}
    </select>
  );
  if (isMdUp) {
    return (
      <BoardWriteBox label={label}>
        {select}
        <ChevronDown className="pointer-events-none absolute right-[16px] text-ink" size={15} strokeWidth={2} />
      </BoardWriteBox>
    );
  }
  return (
    <div className="flex min-w-0 flex-col gap-[8px]">
      <label htmlFor={id} className={mobileLabelClass}>
        {label}
      </label>
      <div className="relative flex h-[40px] w-full items-center rounded-[4px] border border-line-strong bg-surface focus-within:border-ink">
        {select}
        <ChevronDown className="pointer-events-none absolute right-[12px] text-ink" size={15} strokeWidth={2} />
      </div>
    </div>
  );
}

// 건의하기 (PM 2026-12-09) — 게시판 글쓰기와 같은 틀
//  - PC: 제목 → [건의 대상 · 분류 · 툴바] 한 줄(2.5 : 2.5 : 5) → 첨부 → 본문 편집기
//  - 폰: 제목 → [건의 대상 · 분류] 좌우 → 툴바 → 첨부 → 본문 편집기 (폭이 좁아 툴바만 아래로)
//  - 본문은 게시판 글과 같은 편집기(서식 · 본문 이미지) + 첨부파일. 투표는 없다
//  - 건의 대상(재학생/동문회): 내 신분 쪽이 목록 맨 위 + 기본값 (PM 2026-12-10), 그 쪽 신분의 관리자가 맡는다. 목록 · 상세에는 표시하지 않는다
//  - 등록하면 고치거나 지울 수 없다 (PM 2026-12-09) — 보내기 전에 한 번 확인한다
//  - 첨부는 보낼 때 하나씩 올린 뒤(usage=attachment) id 로 붙인다. 본문 이미지는 넣는 즉시 올라간다
export default function SuggestionFormSection() {
  const router = useRouter();
  const isMdUp = useMinWidthMd();
  const memberType = useAuthStore((s) => s.memberType);

  const [audience, setAudience] = useState(memberType === 'ALUMNI' ? 'ALUMNI' : 'STUDENT');
  const [category, setCategory] = useState('');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [files, setFiles] = useState([]);
  const [editor, setEditor] = useState(null);
  const [saving, setSaving] = useState(false);

  // 기본 대상은 내 신분 — 로그인 정보가 늦게 오면 그때 맞춘다
  useEffect(() => {
    if (memberType) setAudience(memberType === 'ALUMNI' ? 'ALUMNI' : 'STUDENT');
  }, [memberType]);

  const removeFileAt = (index) => setFiles((prev) => prev.filter((_, i) => i !== index));

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!title.trim()) {
      toast.error('제목을 입력해 주세요.');
      return;
    }
    if (!category) {
      toast.error('분류를 골라 주세요.');
      return;
    }
    if (!content.trim()) {
      toast.error('내용을 입력해 주세요.');
      return;
    }
    // 확인 창은 설명 칸이 없어 제목에 줄바꿈으로 넣는다 (다른 화면과 같은 방식)
    const ok = await confirmDialog('건의를 보낼까요?\n등록한 뒤에는 수정하거나 삭제할 수 없어요.', {
      confirmText: '보내기',
      cancelText: '취소',
    });
    if (!ok) return;

    setSaving(true);
    try {
      const attachmentIds = [];
      for (const file of files) {
        // eslint-disable-next-line no-await-in-loop
        const uploaded = await uploadSuggestionFile(file, 'attachment');
        if (uploaded?.attachmentId) attachmentIds.push(uploaded.attachmentId);
      }
      const saved = await createSuggestion({
        audience,
        category,
        title: title.trim(),
        content: content.trim(),
        attachmentIds,
      });
      toast.success('건의를 보냈어요. 답변이 달리면 알림으로 알려 드릴게요.');
      router.replace(ROUTES.ABOUT_SUGGESTION(saved.suggestionId));
    } catch (err) {
      toast.error(getErrorMessage(err, '건의를 보내지 못했습니다.'));
      setSaving(false);
    }
  };

  // 게시판 글쓰기처럼 '취소'는 한 번 묻는다 (쓴 게 있을 때만)
  const cancel = async () => {
    const dirty = title.trim() || content.trim() || category || files.length > 0;
    if (dirty && !(await confirmDialog('작성을 취소하시겠습니까?', { cancelText: '계속 쓰기', confirmText: '취소하기' }))) {
      return;
    }
    router.push(ROUTES.ABOUT_SUGGESTIONS);
  };

  const myAudience = memberType === 'ALUMNI' ? 'ALUMNI' : 'STUDENT';
  const audienceOptions = [
    ...SUGGESTION_AUDIENCES.filter((opt) => opt.value === myAudience),
    ...SUGGESTION_AUDIENCES.filter((opt) => opt.value !== myAudience),
  ].map((opt) => (
    <option key={opt.value} value={opt.value}>
      {opt.label}
    </option>
  ));
  const categoryOptions = [
    <option key="" value="">
      분류
    </option>,
    ...SUGGESTION_CATEGORIES.map((opt) => (
      <option key={opt.value} value={opt.value}>
        {opt.label}
      </option>
    )),
  ];

  const toolbar = <BoardWriteToolbar editor={editor} files={files} onFilesChange={setFiles} allowAttachment />;
  const richEditor = (
    <BoardRichEditor
      value={content}
      onChange={setContent}
      allowUpload
      uploadImage={(file) => uploadSuggestionFile(file, 'inline')}
      onEditorReady={setEditor}
      placeholder={PLACEHOLDER}
    />
  );

  return (
    <form onSubmit={submit} className="mx-auto flex max-w-[1000px] flex-col gap-[20px] px-4 py-4 sm:px-6 sm:py-7 lg:p-8">
      <div className="flex w-full flex-col gap-6 lg:gap-[36px]">
        <h1 className="text-[24px] font-bold leading-[1.5] tracking-[-0.48px] text-ink">건의하기</h1>

        {isMdUp ? (
          // PC — 게시판 글쓰기(BoardWriteForm 데스크톱)와 같은 52px 칸 · 16px 라벨
          <div className="flex w-full flex-col gap-[12px]">
            <BoardWriteBox label="제목">
              <input
                type="text"
                value={title}
                maxLength={SUGGESTION_TITLE_MAX}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="제목을 입력하세요."
                className="h-full w-full bg-transparent px-[16px] text-[16px] tracking-[-0.32px] outline-none"
              />
            </BoardWriteBox>

            {/* 제목 밑 한 줄: 건의 대상 · 분류 · 툴바 = 2.5 : 2.5 : 5 (PM 2026-12-09).
                게시판 글쓰기의 '툴바 · 카테고리' 줄처럼 본문이 길어져도 화면 위에 붙어 따라온다 */}
            <div className="sticky top-0 z-30 grid w-full grid-cols-[1fr_1fr_2fr] gap-[12px] bg-surface pb-[4px]">
              <SelectField id="suggestion-audience" label="건의 대상" value={audience} onChange={setAudience} isMdUp>
                {audienceOptions}
              </SelectField>
              <SelectField id="suggestion-category" label="분류" value={category} onChange={setCategory} isMdUp>
                {categoryOptions}
              </SelectField>
              <BoardWriteBox label="툴바">{toolbar}</BoardWriteBox>
            </div>

            {files.length > 0 && (
              <div className="flex flex-col gap-[6px] px-[4px]">
                {files.map((file, index) => (
                  <div key={`${file?.name}-${index}`} className="flex items-center gap-[8px]">
                    <span className="min-w-0 flex-1 truncate text-[14px] tracking-[-0.28px] text-ink-3">{file?.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFileAt(index)}
                      disabled={saving}
                      className="shrink-0 text-[14px] tracking-[-0.28px] text-ink-3 underline transition-colors hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      제거
                    </button>
                  </div>
                ))}
              </div>
            )}

            <BoardWriteBox label="내용" heightClass="min-h-[560px] !items-stretch">
              {richEditor}
            </BoardWriteBox>
          </div>
        ) : (
          // 폰 — 게시판 모바일 글쓰기와 같은 40px 칸 · 14px 라벨
          <div className="flex w-full flex-col gap-[16px]">
            <div className="flex flex-col gap-[8px]">
              <label htmlFor="suggestion-title" className={mobileLabelClass}>
                제목
              </label>
              <input
                id="suggestion-title"
                type="text"
                value={title}
                maxLength={SUGGESTION_TITLE_MAX}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="제목을 입력하세요."
                className={mobileInputClass}
              />
            </div>

            {/* 제목 밑: 건의 대상 · 분류 — 폰에서도 좌우 두 칸 (PM 2026-12-09) */}
            <div className="grid grid-cols-2 gap-[8px]">
              <SelectField id="suggestion-audience" label="건의 대상" value={audience} onChange={setAudience} isMdUp={false}>
                {audienceOptions}
              </SelectField>
              <SelectField id="suggestion-category" label="분류" value={category} onChange={setCategory} isMdUp={false}>
                {categoryOptions}
              </SelectField>
            </div>

            <div className="sticky top-0 z-30 flex h-[42px] w-full items-center rounded-[4px] border border-line-strong bg-surface focus-within:border-ink">
              {toolbar}
            </div>

            {files.length > 0 && (
              <div className="flex w-full flex-row flex-wrap items-center gap-[6px]">
                {files.map((file, index) => (
                  <button
                    key={`${file?.name}-${index}`}
                    type="button"
                    onClick={() => removeFileAt(index)}
                    disabled={saving}
                    className="flex h-[27px] items-center gap-[8px] rounded-full bg-line px-[12px] text-[13px] text-ink"
                  >
                    <span className="max-w-[180px] truncate">{file?.name}</span>
                    <X size={10} strokeWidth={2} className="shrink-0" />
                  </button>
                ))}
              </div>
            )}

            <div className="relative flex min-h-[360px] w-full items-stretch rounded-[4px] border border-line-strong bg-surface focus-within:border-ink">
              {richEditor}
            </div>
          </div>
        )}
      </div>

      <p className="text-[13px] tracking-[-0.26px] text-ink-3 lg:text-[14px] lg:tracking-[-0.28px]">
        운영진에게만 보여요. 등록한 뒤에는 수정하거나 삭제할 수 없어요.
      </p>

      {/* 게시판 글쓰기와 같은 버튼줄 — 보내기(검정) · 취소(흰 테두리) */}
      <div className="flex w-full flex-row gap-2 lg:gap-[12px]">
        <button type="submit" disabled={saving} className={`${buttonBase} bg-inverse text-inverse-fg hover:bg-inverse-hover`}>
          {saving ? '보내는 중...' : '건의하기'}
        </button>
        <button
          type="button"
          onClick={cancel}
          disabled={saving}
          className={`${buttonBase} border border-line-strong bg-surface text-ink hover:bg-surface-2`}
        >
          취소
        </button>
      </div>
    </form>
  );
}
