'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Image as ImageIcon, MessagesSquare, Paperclip, Search } from 'lucide-react';

import { getErrorMessage } from '@/apis/auth';
import { getAdminSuggestions } from '@/apis/admin/suggestions';
import PaginationWithEllipsis from '@/components/shared/PaginationWithEllipsis';
import { listSectionClass, listTitleClass } from '@/components/shared/admin/CommunityListStyles';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  SuggestionCategoryTag,
  SuggestionStatusBadge,
  formatSuggestionDate,
} from '@/components/service/suggestion/SuggestionBadges';
import { ROUTES } from '@/constants/routes';
import {
  SUGGESTION_CATEGORIES,
  SUGGESTION_STATUSES,
  suggestionCategoryLabel,
  suggestionStatusLabel,
} from '@/constants/suggestion';
import { useMinWidthMd } from '@/lib/useMinWidthMd';

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;
const ALL = 'all';
// 필터 · 검색 한 줄의 칸 — 폰 40px · PC 52px (게시판 목록 컨트롤 높이)
const CONTROL =
  'flex h-[40px] w-full min-w-0 items-center rounded-[4px] border border-line-strong bg-surface text-[13px] text-ink lg:h-[52px] lg:text-[16px]';
const ROW_TEXT = 'text-[14px] leading-[1.6] tracking-[-0.02em] text-ink-2 lg:text-[16px]';

// 제목 뒤 아이콘 — 게시판 목록처럼 본문 이미지 → 첨부, 그 뒤 의견란 개수(관리자만 보는 화면이라 둔다)
function TitleIcons({ item }) {
  return (
    <>
      {item.hasImage && <ImageIcon size={16} className="shrink-0 text-ink-3" aria-label="이미지" />}
      {item.hasAttachment && <Paperclip size={16} className="shrink-0 text-ink-3" aria-label="첨부파일" />}
      {item.noteCount > 0 && (
        <span className="inline-flex shrink-0 items-center gap-[3px] text-[12px] text-ink-3" title="의견란 의견 수">
          <MessagesSquare size={14} strokeWidth={1.8} aria-hidden />
          {item.noteCount}
        </span>
      )}
    </>
  );
}

// 메뉴 관리 > 건의사항 관리 (PM 2026-12-09). 관리자는 레벨과 무관하게 자기 신분 쪽 건의만 본다 (재학생 관리자 = 재학생 건의).
// 틀은 회원 건의 목록 · 게시판 목록과 같다: [진행 상태 · 분류 · 검색] 한 줄(2.5 : 2.5 : 5) + 표(PC) / 두 줄 목록(폰) + 쪽 번호.
//  - 회원 목록엔 필터가 없지만 관리 화면엔 진행 상태 · 분류 필터를 둔다 (PM 2026-12-09)
//  - 재학생/동문회 표시는 없다 (PM "의미 없다"). 의견란 개수는 관리자 화면이라 제목 옆에 둔다
//  - 폰은 게시판처럼 두 줄: 윗줄 분류 + 제목 + 진행 상태, 아랫줄 작성자 · 등록일 (PM "여러 줄에 걸쳐 보이는 거 싫어")
export default function AdminSuggestionListSection() {
  const router = useRouter();
  const isMdUp = useMinWidthMd();
  const [status, setStatus] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setKeyword(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const pick = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const changeSearch = (value) => {
    setSearchInput(value);
    setPage(1);
  };

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    getAdminSuggestions({
      status: status === ALL ? undefined : status,
      category: category === ALL ? undefined : category,
      keyword: keyword || undefined,
      page,
      size: PAGE_SIZE,
    })
      .then((res) => alive && setData(res))
      .catch((err) => alive && setError(getErrorMessage(err, '건의사항을 불러오지 못했습니다.')))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [status, category, keyword, page]);

  const items = data?.suggestions ?? [];
  const filtered = status !== ALL || category !== ALL || Boolean(keyword);
  const empty = filtered ? '조건에 맞는 건의가 없어요.' : '건의사항이 없어요.';
  const message = loading && !data ? '불러오는 중입니다.' : error || (!items.length ? empty : null);
  const open = (id) => router.push(ROUTES.ADMIN_SUGGESTION(id));

  return (
    <section className={listSectionClass}>
      <h1 className={listTitleClass}>건의사항 관리</h1>
      <p className="-mt-2 text-[13px] leading-[1.6] text-ink-3 lg:text-[14px]">
        의견란은 건의한 회원에게 보이지 않고, 운영진 답변만 보여요.
      </p>

      {/* 진행 상태 · 분류 · 검색 = 2.5 : 2.5 : 5 (PM 2026-12-09) */}
      <div className="mb-4 mt-4 grid grid-cols-[1fr_1fr_2fr] gap-2 lg:mt-6 lg:gap-[12px]">
        <Select value={status} onValueChange={pick(setStatus)}>
          <SelectTrigger
            aria-label="진행 상태"
            className={`${CONTROL} justify-between px-3 shadow-none [&>span]:truncate lg:px-4`}
          >
            {/* 폰은 칸이 좁아 '진행 상태'가 잘리므로 '상태'로 줄인다 */}
            <span className="truncate">
              {status === ALL ? (
                <>
                  <span className="lg:hidden">상태</span>
                  <span className="hidden lg:inline">진행 상태</span>
                </>
              ) : (
                suggestionStatusLabel(status)
              )}
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL}>전체</SelectItem>
              {SUGGESTION_STATUSES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select value={category} onValueChange={pick(setCategory)}>
          <SelectTrigger aria-label="분류" className={`${CONTROL} justify-between px-3 shadow-none [&>span]:truncate lg:px-4`}>
            <span className="truncate">{category === ALL ? '분류' : suggestionCategoryLabel(category)}</span>
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value={ALL}>전체</SelectItem>
              {SUGGESTION_CATEGORIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <div className={`${CONTROL} gap-2 px-3 focus-within:border-ink lg:px-4`}>
          <input
            value={searchInput}
            onChange={(e) => changeSearch(e.target.value)}
            placeholder="제목 · 내용 · 작성자"
            aria-label="검색"
            className="min-w-0 flex-1 bg-transparent leading-none text-ink outline-none placeholder:text-ink-3"
          />
          <Search size={18} className="shrink-0 text-ink" aria-hidden />
        </div>
      </div>

      {isMdUp ? (
        <div className="overflow-x-auto border-t border-ink">
          <Table className="w-full min-w-0 table-fixed lg:min-w-[640px]">
            <TableHeader>
              <TableRow className="h-12 border-b border-line-strong text-[13px] leading-[1.6] tracking-[-0.02em] text-ink-3 lg:h-14 lg:text-[16px]">
                <TableHead className="w-[104px] text-center lg:w-[120px]">진행 상태</TableHead>
                <TableHead className="min-w-0 text-left">제목</TableHead>
                <TableHead className="w-[110px] text-center lg:w-[130px]">작성자</TableHead>
                <TableHead className="w-[88px] text-center lg:w-[100px]">등록일</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {message ? (
                <TableRow className={`h-12 lg:h-14 ${ROW_TEXT}`}>
                  <TableCell colSpan={4} className="text-center text-muted-foreground">
                    {message}
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow
                    key={item.suggestionId}
                    onClick={() => open(item.suggestionId)}
                    className={`h-12 cursor-pointer border-b border-line-strong hover:bg-muted/50 lg:h-14 ${ROW_TEXT} ${loading ? 'opacity-60' : ''}`}
                  >
                    <TableCell className="text-center">
                      <SuggestionStatusBadge status={item.status} />
                    </TableCell>
                    <TableCell className="min-w-0 text-left">
                      <div className="flex min-w-0 items-center gap-2">
                        <SuggestionCategoryTag category={item.category} />
                        <Link
                          href={ROUTES.ADMIN_SUGGESTION(item.suggestionId)}
                          onClick={(e) => e.stopPropagation()}
                          className="min-w-0 truncate"
                        >
                          {item.title}
                        </Link>
                        <TitleIcons item={item} />
                      </div>
                    </TableCell>
                    <TableCell className="truncate text-center">{item.authorName}</TableCell>
                    <TableCell className="text-center">{formatSuggestionDate(item.createdAt)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div>
          {message ? (
            <div className="border-t border-line py-8 text-center text-[14px] text-muted-foreground">{message}</div>
          ) : (
            items.map((item) => (
              <Link
                key={item.suggestionId}
                href={ROUTES.ADMIN_SUGGESTION(item.suggestionId)}
                className={`flex flex-col gap-[6px] border-t border-line pb-2 pt-3 transition-colors active:bg-surface-2 ${loading ? 'opacity-60' : ''}`}
              >
                <div className="flex min-w-0 items-center gap-[10px] px-5">
                  <SuggestionCategoryTag category={item.category} />
                  <span className="flex min-w-0 flex-1 items-center gap-[6px]">
                    <span className="min-w-0 truncate text-[16px] font-medium leading-[1.6] tracking-[-0.04em] text-ink-2">
                      {item.title}
                    </span>
                    <TitleIcons item={item} />
                  </span>
                  <span className="shrink-0 pl-[8px]">
                    <SuggestionStatusBadge status={item.status} />
                  </span>
                </div>
                <div className="flex items-center gap-3 px-6 text-[13px] leading-[1.6] text-ink-3">
                  <span className="min-w-0 truncate">{item.authorName}</span>
                  <span className="ml-auto shrink-0">{formatSuggestionDate(item.createdAt)}</span>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      <div className="mt-6 flex justify-center">
        <PaginationWithEllipsis currentPage={page} totalPages={Math.max(1, data?.totalPages ?? 1)} onPageChange={setPage} />
      </div>
    </section>
  );
}
