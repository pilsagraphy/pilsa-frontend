'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, Paperclip, Search, SendHorizontal, Vote, X } from 'lucide-react';
import { toast } from '@/lib/toast';

import { getErrorMessage } from '@/apis/auth';
import {
  addSuggestionNote,
  addSuggestionNotePollOption,
  addSuggestionPollNote,
  closeSuggestionNotePoll,
  voteSuggestionNotePoll,
} from '@/apis/admin/suggestions';
import { pollSearchText } from '@/lib/poll';
import PollCard from '@/components/shared/poll/PollCard';
import PollEditorDialog from '@/components/shared/poll/PollEditorDialog';
import { formatSuggestionDate } from '@/components/service/suggestion/SuggestionBadges';
import { SUGGESTION_NOTE_FILES_MAX, SUGGESTION_NOTE_MAX } from '@/constants/suggestion';
import SuggestionNoteFiles from './SuggestionNoteFiles';

// 의견란 — 관리자끼리 논의하는 채팅 (PM 2026-12-09, '관리자 의견' → '의견란'). 건의한 회원에게는 보이지 않는다.
// 내 의견은 오른쪽(검정 말풍선), 다른 관리자 의견은 왼쪽(이름과 함께). 이미지·파일을 붙일 수 있다.
// 남긴 의견은 고치거나 지울 수 없다 — 처리 과정 기록이라서 (PM 2026-12-09)
// 보내기: 버튼 또는 Ctrl/⌘ + Enter (Enter 는 줄바꿈 — 폰 키보드에서 실수로 보내지 않게)
// 높이는 고정이고 의견이 많아지면 안에서 스크롤된다. 머리의 돋보기로 의견란 안을 검색한다 (PM 2026-12-09) —
// 글 · 쓴 사람 · 붙인 파일 이름에 검색어가 들어간 의견만 남기고, 글 속 검색어는 칠해 보여 준다.

// 검색어를 칠해서 보여 준다 (대소문자 무시)
function Highlight({ text, query }) {
  if (!query) return text;
  const lower = text.toLowerCase();
  const q = query.toLowerCase();
  const parts = [];
  let from = 0;
  let at = lower.indexOf(q);
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark key={at} className="rounded-[2px] bg-[#ffe58a] px-[1px] text-[#111]">
        {text.slice(at, at + q.length)}
      </mark>,
    );
    from = at + q.length;
    at = lower.indexOf(q, from);
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

const matches = (note, q) =>
  (note.content ?? '').toLowerCase().includes(q) ||
  (note.authorName ?? '').toLowerCase().includes(q) ||
  (note.files ?? []).some((f) => (f.fileName ?? '').toLowerCase().includes(q)) ||
  pollSearchText(note.poll).toLowerCase().includes(q);

// 폰에서는 상세 화면이 본문만 보여 주고, 떠 있는 둥근 버튼으로 이 창을 전체 화면으로 연다 (PM 2026-12-09).
// onClose 를 주면 폰에서 머리 왼쪽에 '닫기(뒤로)'가 붙는다. PC 는 오른쪽 칸에 늘 떠 있어 닫기가 없다.
export default function SuggestionNoteChat({ suggestionId, notes, onChange, onClose }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  // 투표 올리기 창 (PM 2026-12-09) — 그 건의를 맡는 관리자가 투표하고, 마감은 올린 사람만
  const [pollOpen, setPollOpen] = useState(false);
  const listRef = useRef(null);
  const fileInputRef = useRef(null);

  // 새 의견이 붙으면 맨 아래로
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [notes.length]);

  const pickFiles = (e) => {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!picked.length) return;
    setFiles((prev) => {
      const next = [...prev, ...picked];
      if (next.length > SUGGESTION_NOTE_FILES_MAX) {
        toast.error(`파일은 한 번에 ${SUGGESTION_NOTE_FILES_MAX}개까지 붙일 수 있어요.`);
        return next.slice(0, SUGGESTION_NOTE_FILES_MAX);
      }
      return next;
    });
  };

  const send = async () => {
    if (sending) return;
    const content = text.trim();
    if (!content && files.length === 0) return;
    setSending(true);
    try {
      const note = await addSuggestionNote(suggestionId, { content, files });
      onChange((list) => [...list, note]);
      setText('');
      setFiles([]);
    } catch (err) {
      toast.error(getErrorMessage(err, '의견을 보내지 못했습니다.'));
    } finally {
      setSending(false);
    }
  };

  // 창이 오류 문장을 보여 주도록 Error 로 던진다 (창은 열어 둔다)
  const sendPoll = async (poll) => {
    try {
      const note = await addSuggestionPollNote(suggestionId, poll);
      onChange((list) => [...list, note]);
      setPollOpen(false);
    } catch (err) {
      throw new Error(getErrorMessage(err, '투표를 올리지 못했습니다.'));
    }
  };

  const q = query.trim().toLowerCase();
  const shown = q ? notes.filter((n) => matches(n, q)) : notes;
  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };

  return (
    <section className="flex h-full flex-col overflow-hidden bg-surface lg:h-[520px] lg:rounded-[4px] lg:border lg:border-line-strong">
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-2 border-b border-line px-4">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="의견란 닫기"
            className="-ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-2 lg:hidden"
          >
            <ChevronLeft size={22} aria-hidden />
          </button>
        )}
        {searchOpen ? (
          <>
            <Search size={16} className="shrink-0 text-ink-3" aria-hidden />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && closeSearch()}
              placeholder="의견란에서 찾기"
              aria-label="의견란에서 찾기"
              className="min-w-0 flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-3"
            />
            {q && <span className="shrink-0 text-[12px] text-ink-3">{shown.length}건</span>}
            <button
              type="button"
              onClick={closeSearch}
              aria-label="검색 닫기"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink"
            >
              <X size={16} aria-hidden />
            </button>
          </>
        ) : (
          <>
            <h3 className="mr-auto text-[16px] leading-[1.6] tracking-[-0.32px] text-ink-2">의견란</h3>
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate text-[12px] text-ink-3">건의한 회원에게는 보이지 않아요</span>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="의견란에서 찾기"
                title="의견란에서 찾기"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-surface-2 hover:text-ink"
              >
                <Search size={16} aria-hidden />
              </button>
            </div>
          </>
        )}
      </header>

      <div ref={listRef} className="flex flex-1 flex-col gap-4 overflow-y-auto bg-surface-2 px-3 py-4">
        {notes.length === 0 ? (
          <p className="m-auto text-center text-[13px] leading-[1.6] text-ink-3">
            아직 의견이 없어요.
            <br />
            어떻게 처리할지 관리자끼리 이야기해 보세요.
          </p>
        ) : shown.length === 0 ? (
          <p className="m-auto text-center text-[13px] leading-[1.6] text-ink-3">
            &lsquo;{query.trim()}&rsquo;이(가) 들어간 의견이 없어요.
          </p>
        ) : (
          shown.map((note) => {
            const mine = Boolean(note.isMine);
            return (
              <div key={note.noteId} className={`flex flex-col gap-1 ${mine ? 'items-end' : 'items-start'}`}>
                {!mine && <span className="px-1 text-[12px] font-medium text-ink-2">{note.authorName ?? '관리자'}</span>}
                {note.content && (
                  <p
                    className={`max-w-[85%] whitespace-pre-wrap break-words rounded-[14px] px-3 py-2 text-[14px] leading-[1.6] ${
                      mine
                        ? 'rounded-br-[4px] bg-inverse text-inverse-fg'
                        : 'rounded-bl-[4px] border border-line bg-surface text-ink'
                    }`}
                  >
                    <Highlight text={note.content} query={q} />
                  </p>
                )}
                <SuggestionNoteFiles files={note.files} mine={mine} />
                {note.poll && (
                  <div className="w-[85%] max-w-[340px]">
                    <PollCard
                      compact
                      poll={note.poll}
                      // 바뀐 투표를 의견 목록에 돌려놓는다 — 안 그러면 검색으로 카드가 다시 그려질 때
                      // 처음 받은 투표(마감 전·표 없음)로 돌아가 마감된 투표가 다시 고를 수 있어 보였다
                      onUpdated={(next) =>
                        onChange((list) => list.map((n) => (n.noteId === note.noteId ? { ...n, poll: next } : n)))
                      }
                      onVote={(optionIds) =>
                        voteSuggestionNotePoll(suggestionId, note.noteId, optionIds).catch((err) => {
                          throw new Error(getErrorMessage(err, '투표하지 못했습니다.'));
                        })
                      }
                      onClose={() =>
                        closeSuggestionNotePoll(suggestionId, note.noteId).catch((err) => {
                          throw new Error(getErrorMessage(err, '마감하지 못했습니다.'));
                        })
                      }
                      onAddOption={(label) =>
                        addSuggestionNotePollOption(suggestionId, note.noteId, label).catch((err) => {
                          throw new Error(getErrorMessage(err, '선택지를 보태지 못했습니다.'));
                        })
                      }
                    />
                  </div>
                )}
                <span className="px-1 text-[11px] text-ink-4">{formatSuggestionDate(note.createdAt, true)}</span>
              </div>
            );
          })
        )}
      </div>

      {/* 입력 */}
      <div className="flex flex-col gap-2 border-t border-line p-3">
        {files.length > 0 && (
          <ul className="flex flex-wrap gap-[6px]">
            {files.map((file, index) => (
              <li
                key={`${file.name}-${index}`}
                className="flex max-w-full items-center gap-1 rounded-full border border-line bg-surface-2 py-[2px] pl-3 pr-1 text-[12px] text-ink-2"
              >
                <span className="max-w-[160px] truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => setFiles((prev) => prev.filter((_, i) => i !== index))}
                  aria-label={`${file.name} 빼기`}
                  className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-surface-3"
                >
                  <X size={12} aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="이미지·파일 붙이기"
            title="이미지·파일 붙이기"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[4px] border border-line-strong text-ink-2 hover:bg-surface-2"
          >
            <Paperclip size={18} strokeWidth={1.8} aria-hidden />
          </button>
          <input ref={fileInputRef} type="file" multiple className="hidden" onChange={pickFiles} />
          <button
            type="button"
            onClick={() => setPollOpen(true)}
            aria-label="투표 올리기"
            title="투표 올리기"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[4px] border border-line-strong text-ink-2 hover:bg-surface-2"
          >
            <Vote size={18} strokeWidth={1.8} aria-hidden />
          </button>
          <textarea
            value={text}
            maxLength={SUGGESTION_NOTE_MAX}
            onChange={(e) => {
              setText(e.target.value);
              // 한 줄(44px)에서 시작해 글이 길어지면 160px 까지 늘어난다
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="의견을 남겨 주세요"
            style={text ? undefined : { height: 44 }}
            className="max-h-[160px] min-h-[44px] min-w-0 flex-1 resize-none rounded-[4px] border border-line-strong bg-surface px-3 py-[10px] text-[14px] leading-[22px] text-ink outline-none placeholder:text-ink-4 focus:border-ink"
          />
          <button
            type="button"
            onClick={send}
            disabled={sending || (!text.trim() && files.length === 0)}
            aria-label="보내기"
            className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[4px] bg-inverse text-inverse-fg hover:bg-inverse-hover disabled:opacity-40"
          >
            <SendHorizontal size={18} strokeWidth={1.8} aria-hidden />
          </button>
        </div>
      </div>

      <PollEditorDialog
        open={pollOpen}
        initial={null}
        title="의견란에 투표 올리기"
        submitText="올리기"
        onClose={() => setPollOpen(false)}
        onSubmit={sendPoll}
      />
    </section>
  );
}
