'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '@/apis/auth';
import { deleteGalleryPhoto, getGallery, updateMyGalleryPhoto } from '@/apis/gallery';
import { updateGalleryPhotoMeta } from '@/apis/admin/gallery';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import GalleryMenu from './GalleryMenu';
import AppLoading from '@/components/common/AppLoading';
import ConfirmModal from '@/components/common/ConfirmModal';
import SemesterJump, { scrollToSemester, semesterAnchorId, useActiveSemester } from '@/components/shared/SemesterJump';
import { ROUTES } from '@/constants/routes';
import { apiUrl } from '@/lib/apiBase';
import { toast } from '@/lib/toast';
import useAuthStore from '@/stores/useAuthStore';
import GalleryTile from './GalleryTile';
import GalleryUploadModal from './GalleryUploadModal';
import GalleryYearRail from './GalleryYearRail';

// 활동 사진 — 서버(gallery_photos)에서 학기별로 받아 한 페이지에 이어 붙인다 (PM 2026-10-10 밤).
// 로그인 회원은 누구나 올리고, 본인·관리자는 지운다(관리자가 지우면 숨김). 관리자에겐 관리 페이지 버튼.
// 아래로 내리면 지난 학기를 더 불러오고, 드롭다운은 보고 있는 학기를 보여 주며 고르면 그 구간으로 스크롤한다.
//
// 사진을 줄로 묶어, 각 줄이 화면 폭을 정확히 채우게 한다 (정렬 격자 / justified rows).
// 한 줄에 들어갈 사진을 비율의 합으로 정하고 각 사진이 제 비율만큼 폭을 나눠 갖는다 — 줄은 언제나 좌우 끝까지 꽉 찬다.
// 줄마다 장수가 비슷하면 밋밋해서 줄 목표치를 번갈아 준다.
const ROW_TARGETS_MOBILE = [1.5, 2.6, 2.0, 3.2];
const ROW_TARGETS_DESKTOP = [2.6, 4.8, 3.6, 5.6];
const MIN_ROW_ASPECT = 1.35;

function buildRows(photos, targets) {
  const rows = [];
  let current = [];
  let sum = 0;
  let rowIndex = 0;
  const targetFor = (i) => targets[i % targets.length];
  photos.forEach((photo) => {
    current.push(photo);
    sum += photo.ratio;
    if (sum >= targetFor(rowIndex)) {
      rows.push(current);
      current = [];
      sum = 0;
      rowIndex += 1;
    }
  });
  if (current.length) {
    const last = rows[rows.length - 1];
    const leftoverRatio = current.reduce((acc, photo) => acc + photo.ratio, 0);
    if (last && leftoverRatio < MIN_ROW_ASPECT) last.push(...current);
    else rows.push(current);
  }
  return rows;
}

// 서버 사진 → 타일·라이트박스가 쓰는 모양. imageUrl 이 /api/.. 면 API 도메인을 붙인다
const toTile = (p) => ({
  ...p,
  imageSrc: p.imageUrl?.startsWith('/api/') ? apiUrl(p.imageUrl) : p.imageUrl,
  ratio: Number(p.ratio) > 0 ? Number(p.ratio) : 1,
});

// manageMine: ⋮ 메뉴의 [내가 올린 사진 관리]를 켰을 때만 내 사진에 ✎·× 가 뜬다. 관리자도 남의 사진은 여기서 손대지 않는다 — 사진 관리 메뉴에서 (PM 2026-10-12)
function GalleryRows({ rows, activeSrc, onActivate, allPhotos, onDelete, onEdit, manageMine }) {
  return rows.map((row, rowIndex) => {
    const aspect = Math.max(
      MIN_ROW_ASPECT,
      row.reduce((sum, photo) => sum + photo.ratio, 0)
    );
    return (
      <div key={rowIndex} className="flex w-full gap-1" style={{ aspectRatio: String(aspect) }}>
        {row.map((photo) => (
          <div key={photo.photoId} className="group relative min-w-0" style={{ flex: `${photo.ratio} 1 0%` }}>
            <GalleryTile
              photo={photo}
              activeSrc={activeSrc}
              onActivate={onActivate}
              gallery={allPhotos}
              index={allPhotos.findIndex((x) => x.photoId === photo.photoId)}
            />
            {/* 내 사진: 제목·해시태그 고치기 — ⋮ 메뉴 [내가 올린 사진 관리]를 켰을 때만. 관리자의 남의 사진 수정은 사진 관리 메뉴에서 (PM 2026-10-12) */}
            {manageMine && photo.isMine && photo.state === 'normal' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(photo);
                }}
                aria-label="사진 정보 고치기"
                title="제목·해시태그 고치기"
                className={`absolute right-[32px] top-1 z-10 flex h-[26px] w-[26px] items-center justify-center rounded-full bg-black/55 text-[12px] leading-none text-white hover:bg-black/75 md:opacity-0 md:group-hover:opacity-100 ${activeSrc === photo.imageSrc ? 'opacity-90' : 'max-md:hidden'}`}
              >
                ✎
              </button>
            )}
            {manageMine && photo.isMine && photo.state === 'normal' && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(photo);
                }}
                aria-label="사진 지우기"
                title="내 사진 지우기"
                className={`absolute right-1 top-1 z-10 flex h-[26px] w-[26px] items-center justify-center rounded-full bg-black/55 text-[14px] leading-none text-white hover:bg-black/75 md:opacity-0 md:group-hover:opacity-100 ${activeSrc === photo.imageSrc ? 'opacity-90' : 'max-md:hidden'}`}
              >
                ×
              </button>
            )}
          </div>
        ))}
      </div>
    );
  });
}

// 숨긴 사진은 관리자에게도 활동 사진 화면에서 빼고 그린다 — 서버는 관리자에게 숨긴 사진도 내려 주는데, 섞어 그렸더니
// '숨김' 딱지 붙은 사진이 줄 배치·장수·크게 보기 넘기기에 끼어들었다 (PM 2026-10-12). 숨긴 사진은 메뉴 관리 > 활동 사진 관리에서 본다
const visibleTiles = (photos) => (photos ?? []).filter((p) => p.state !== 'hidden').map(toTile);

const Gallery = () => {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const [activeSrc, setActiveSrc] = useState(null);
  const [meta, setMeta] = useState(null); // { currentSemester, semesters, maxFilesPerUpload }
  const [photosBySemester, setPhotosBySemester] = useState({});
  const [visibleCount, setVisibleCount] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [pendingJump, setPendingJump] = useState(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [manageMine, setManageMine] = useState(false); // ⋮ 메뉴 [내가 올린 사진 관리]
  const [deleting, setDeleting] = useState(null);
  const sentinelRef = useRef(null);

  const fetchSemester = useCallback(async (label) => {
    const res = await getGallery(label);
    setPhotosBySemester((prev) => ({ ...prev, [res.semester]: visibleTiles(res.photos) }));
    return res;
  }, []);

  // 처음부터 다시 — 첫 조회는 사진이 있는 가장 최근 학기(이번 학기에 없으면 그 전)부터 온다. 올린 뒤에도 이걸로 새 학기 구간을 받는다
  const loadFromStart = useCallback(async () => {
    const res = await getGallery();
    setMeta({ currentSemester: res.currentSemester, semesters: res.semesters, maxFilesPerUpload: res.maxFilesPerUpload });
    setPhotosBySemester({ [res.semester]: visibleTiles(res.photos) });
    setVisibleCount(1);
    return res;
  }, []);

  useEffect(() => {
    let alive = true;
    loadFromStart().catch((err) => {
      if (alive) setError(getErrorMessage(err, '활동 사진을 불러오지 못했어요.'));
    });
    return () => {
      alive = false;
    };
  }, [loadFromStart]);

  const semesters = meta?.semesters ?? [];
  const visibleSemesters = semesters.slice(0, visibleCount);
  const [activeSemester, setActiveSemester] = useActiveSemester(visibleSemesters);

  // 공개 화면이라 첫 조회가 로그인 복원보다 먼저 나갈 수 있다 → 로그인 상태가 바뀌면 받은 학기를 다시 받아 지우기 버튼을 맞춘다
  const loadedLabelsRef = useRef([]);
  loadedLabelsRef.current = Object.keys(photosBySemester);
  useEffect(() => {
    if (!meta) return;
    loadedLabelsRef.current.forEach((label) => fetchSemester(label).catch(() => {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);
  // 크게 보기(라이트박스)의 앞·뒤 넘기기 순서 — 펼친 학기의 사진을 위에서부터 이어 붙인 것
  const allPhotos = visibleSemesters.flatMap((label) => photosBySemester[label] ?? []);

  const revealUpTo = useCallback(
    async (count) => {
      const target = Math.min(count, semesters.length);
      setLoadingMore(true);
      try {
        for (let i = visibleCount; i < target; i += 1) {
          const label = semesters[i];
          if (!photosBySemester[label]) await fetchSemester(label); // eslint-disable-line no-await-in-loop
        }
        setVisibleCount(target);
      } catch (err) {
        toast.error(getErrorMessage(err, '지난 학기를 불러오지 못했어요.'));
      } finally {
        setLoadingMore(false);
      }
    },
    [semesters, visibleCount, photosBySemester, fetchSemester]
  );

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !meta || loadingMore || visibleCount >= semesters.length) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) revealUpTo(visibleCount + 1);
      },
      { rootMargin: '400px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [meta, loadingMore, visibleCount, semesters.length, revealUpTo]);

  // 고른 학기로 내려가는 동안에는 지나치는 학기들이 차례로 '보고 있는 학기'로 잡힌다 — 드롭다운·연도 표시가 그동안 깜빡이지 않게
  // 고른 값을 붙잡아 두었다가 스크롤이 멈추면 놓는다(scrollend 가 없는 브라우저·스크롤이 안 일어난 경우는 타이머로)
  const [lockedSemester, setLockedSemester] = useState(null);
  const lockTimerRef = useRef(null);
  const lockSemester = (label, ms) => {
    setLockedSemester(label);
    clearTimeout(lockTimerRef.current);
    lockTimerRef.current = setTimeout(() => setLockedSemester(null), ms);
  };
  useEffect(() => {
    const release = () => setLockedSemester(null);
    window.addEventListener('scrollend', release);
    return () => {
      window.removeEventListener('scrollend', release);
      clearTimeout(lockTimerRef.current);
    };
  }, []);
  const shownSemester = lockedSemester ?? activeSemester;

  const jump = async (label) => {
    const idx = semesters.indexOf(label);
    if (idx < 0) return;
    setActiveSemester(label);
    lockSemester(label, 8000);
    if (idx >= visibleCount) await revealUpTo(idx + 1);
    setPendingJump(label);
  };
  useEffect(() => {
    if (!pendingJump) return;
    if (semesters.indexOf(pendingJump) >= visibleCount) return;
    lockSemester(pendingJump, 'onscrollend' in window ? 5000 : 1500);
    scrollToSemester(pendingJump);
    setPendingJump(null);
  }, [pendingJump, visibleCount, semesters]);

  // 연도 바로가기 — 그해의 가장 최근 학기 구간으로 내려간다. 연도 목록은 사진이 있는 학기 라벨(2026-2학기)의 앞 네 자리에서 뽑는다.
  // 화면의 연도 레일(GalleryYearRail, PM 2026-12-22)과 /gallery?year=2021 주소(동문회보 링크)가 같이 쓴다
  const years = [...new Set(semesters.map((l) => l.slice(0, 4)))];
  const activeYear = (shownSemester ?? semesters[0])?.slice(0, 4) ?? null; // 맨 위에서는 아직 걸린 구간이 없다 — 학기 드롭다운처럼 첫 학기로
  const [yearBusy, setYearBusy] = useState(false);
  const jumpYear = async (year) => {
    const label = semesters.find((l) => l.startsWith(`${year}-`));
    if (!label) return;
    setYearBusy(true);
    try {
      await jump(label);
    } finally {
      setYearBusy(false);
    }
  };
  // 주소의 year 는 처음 학기 목록을 받았을 때 한 번만 본다
  const yearJumpCheckedRef = useRef(false);
  useEffect(() => {
    if (!meta || yearJumpCheckedRef.current) return;
    yearJumpCheckedRef.current = true;
    const year = new URLSearchParams(window.location.search).get('year');
    if (!/^\d{4}$/.test(year ?? '')) return;
    jumpYear(year);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta]);

  const refresh = (label) => fetchSemester(label ?? meta?.currentSemester).catch(() => {});

  // 사진 고치기 — 제목·해시태그만 (학기·올린 사람은 관리자가 활동 사진 관리에서).
  // 내 사진은 회원 API, 남의 사진은 관리자 API(활동 사진 관리와 같은 PUT /api/admin/gallery/photos/{id})
  const [editing, setEditing] = useState(null); // { photo, title, hashtags }
  const [savingEdit, setSavingEdit] = useState(false);
  const openEdit = (photo) => setEditing({ photo, title: photo.title ?? '', hashtags: (photo.hashtags ?? []).join(', ') });
  const saveEdit = async () => {
    if (!editing) return;
    if (!editing.title.trim()) {
      toast.error('제목을 적어 주세요.');
      return;
    }
    if (!editing.hashtags.trim()) {
      toast.error('해시태그를 하나 이상 적어 주세요.');
      return;
    }
    setSavingEdit(true);
    try {
      const body = { title: editing.title.trim(), hashtags: editing.hashtags.trim() };
      if (editing.photo.isMine) await updateMyGalleryPhoto(editing.photo.photoId, body);
      else await updateGalleryPhotoMeta(editing.photo.photoId, body);
      toast.success('고쳤어요.');
      const label = editing.photo.semesterLabel;
      setEditing(null);
      refresh(label);
    } catch (err) {
      toast.error(getErrorMessage(err, '고치지 못했어요.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDelete = async () => {
    const photo = deleting;
    setDeleting(null);
    try {
      await deleteGalleryPhoto(photo.photoId);
      toast.success('지웠어요.');
      refresh(photo.semesterLabel);
    } catch (err) {
      toast.error(getErrorMessage(err, '지우지 못했어요.'));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[1016px] flex-col gap-8 bg-surface px-4 py-4 sm:px-6 sm:py-7 md:gap-[40px] md:p-10">
      <header className="flex flex-col gap-[8px] border-b-[1.5px] border-line pb-6 md:gap-[12px] md:pb-[40px]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-semibold text-[20px] leading-[1.5] tracking-[-0.02em] text-ink md:text-[24px]">활동 사진</h2>
          <div className="flex flex-wrap items-center gap-2">
            <SemesterJump semesters={semesters} value={shownSemester} onJump={jump} />
            {/* 사진 올리기 · 내가 올린 사진 관리 · 관리자 메뉴 — 버튼이 많아 ⋮ 하나에 모았다 (PM 2026-10-12) */}
            {isLoggedIn && meta && <GalleryMenu manageMine={manageMine} onUpload={() => setUploadOpen(true)} onToggleManage={() => setManageMine((v) => !v)} />}
          </div>
        </div>
        <p className="text-[14px] leading-[1.6] tracking-[-0.02em] text-ink-3 md:text-[16px]">
          {manageMine
            ? '내가 올린 사진을 터치하면 고치기(✎)·지우기(×)가 가능해요. 끝나면 ⋮ 메뉴에서 [관리 끝내기]를 눌러주세요.'
            : '우리가 함께한 모든 순간들'}
        </p>
      </header>

      {!meta && !error && <AppLoading />}
      {error && <p className="py-10 text-center text-[14px] text-ink-3">{error}</p>}

      {meta && (
        // 태블릿~1339px 는 오른쪽 빈 칸이 없어 연도 레일 자리(46px)를 사진 옆에 내준다. 그보다 넓으면 레일이 본문 밖 빈 칸에 서고, 폰은 레일 없이 스크롤할 때만 연도가 뜬다
        <div className={`relative flex flex-col gap-8 md:gap-[40px] ${years.length > 1 ? 'tablet:pr-[46px] min-[1340px]:pr-0' : ''}`}>
          <GalleryYearRail years={years} activeYear={activeYear} busy={yearBusy} onJump={jumpYear} />
          {visibleSemesters.map((label) => {
          const photos = photosBySemester[label] ?? [];
          const isCurrent = label === meta.currentSemester;
          const mobileRows = buildRows(photos, ROW_TARGETS_MOBILE);
          const desktopRows = buildRows(photos, ROW_TARGETS_DESKTOP);
          return (
            // 태블릿 이상은 헤더(160px)가 따라 내려오므로 그 아래로 도착하게 한다
            <section key={label} id={semesterAnchorId(label)} className="flex scroll-mt-[72px] flex-col gap-3 tablet:scroll-mt-[176px]">
              <h3 className="flex items-baseline gap-2 text-[16px] font-semibold tracking-[-0.02em] text-ink md:text-[18px]">
                {label}
                {isCurrent && <span className="rounded-full bg-inverse px-2 py-[1px] text-[10px] font-medium text-inverse-fg">이번 학기</span>}
                <span className="text-[12px] font-normal text-ink-3">{photos.length}장</span>
              </h3>
              {photos.length === 0 ? (
                <p className="py-6 text-center text-[13px] text-[#a3a09a]">
                  {isCurrent ? '아직 올라온 사진이 없어요. 첫 사진을 올려 주세요.' : '이 학기에는 사진이 없어요.'}
                </p>
              ) : (
                <>
                  <div className="flex w-full flex-col gap-1 md:hidden">
                    <GalleryRows rows={mobileRows} activeSrc={activeSrc} onActivate={setActiveSrc} allPhotos={allPhotos} onDelete={setDeleting} onEdit={openEdit} manageMine={manageMine} />
                  </div>
                  <div className="hidden w-full flex-col gap-1 md:flex">
                    <GalleryRows rows={desktopRows} activeSrc={activeSrc} onActivate={setActiveSrc} allPhotos={allPhotos} onDelete={setDeleting} onEdit={openEdit} manageMine={manageMine} />
                  </div>
                </>
              )}
            </section>
          );
          })}
        </div>
      )}

      <div ref={sentinelRef} className="h-px" aria-hidden />
      {meta && visibleCount < semesters.length ? (
        <p className="text-center text-[12px] text-ink-4">{loadingMore ? '지난 학기를 불러오는 중...' : '아래로 내리면 지난 학기 사진이 더 나와요'}</p>
      ) : (
        meta && semesters.length > 1 && <p className="text-center text-[12px] text-ink-4">마지막 학기까지 다 봤어요</p>
      )}

      <GalleryUploadModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        maxFiles={meta?.maxFilesPerUpload ?? 10}
        currentSemester={meta?.currentSemester ?? ''}
        onUploaded={() => {
          // 이번 학기 구간이 새로 생겼을 수 있으니(첫 사진) 학기 목록부터 다시 받고 맨 위로
          loadFromStart()
            .then(() => window.scrollTo({ top: 0, behavior: 'smooth' }))
            .catch(() => {});
        }}
      />
      <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && !savingEdit && setEditing(null)}>
        <DialogContent hideCloseButton className="max-w-[420px] gap-3 rounded-[8px] border-line p-4">
          <DialogTitle className="text-[16px] font-semibold text-ink">내 사진 고치기</DialogTitle>
          <DialogDescription className="text-[12px] text-ink-3">제목과 해시태그만 고칠 수 있어요. 학기는 운영진에게 말해 주세요.</DialogDescription>
          <input
            type="text"
            value={editing?.title ?? ''}
            maxLength={100}
            onChange={(e) => setEditing((prev) => ({ ...prev, title: e.target.value }))}
            placeholder="제목 (필수)"
            className="h-[36px] w-full rounded-[6px] border border-line bg-surface px-3 text-[13px] text-ink outline-none transition-colors focus:border-ink-3"
          />
          <input
            type="text"
            value={editing?.hashtags ?? ''}
            onChange={(e) => setEditing((prev) => ({ ...prev, hashtags: e.target.value }))}
            placeholder="해시태그 (필수, 쉼표로 구분)"
            className="h-[36px] w-full rounded-[6px] border border-line bg-surface px-3 text-[13px] text-ink outline-none transition-colors focus:border-ink-3"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} disabled={savingEdit} className="h-[36px] rounded-[6px] border border-line bg-surface px-4 text-[13px] text-ink-2">
              취소
            </button>
            <button type="button" onClick={saveEdit} disabled={savingEdit} className="h-[36px] rounded-[6px] bg-inverse px-4 text-[13px] text-inverse-fg disabled:opacity-50">
              {savingEdit ? '고치는 중…' : '고치기'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
      <ConfirmModal
        open={Boolean(deleting)}
        title="내가 올린 사진을 지울까요?"
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
};

export default Gallery;
