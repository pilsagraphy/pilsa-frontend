'use client';

import ScheduleDetailTitle from '@/components/shared/calendars/ScheduleDetailTitle';
import ScheduleDetailCategory from '@/components/shared/calendars/ScheduleDetailCategory';
import ScheduleDetailDateTime from '@/components/shared/calendars/ScheduleDetailDateTime';
import ScheduleDetailContent from '@/components/shared/calendars/ScheduleDetailContent';
import { CALENDAR_DETAIL_MAX_W } from '@/components/shared/calendars/calendarLayout';
import ScheduleDetailRow from '@/components/shared/calendars/ScheduleDetailRow';
import ImageCarousel from '@/components/shared/ImageCarousel';
import useEventImageUrls from '@/lib/useEventImageUrls';
import { AUDIENCE_OPTION_LABEL } from '@/lib/audience';

// 월별 일정에서 고른 일정 하나의 상세.
// 고른 일정이 없으면(목록에서 다시 눌러 접었을 때) 아무것도 그리지 않는다.
//
// fullWidth: 위 달력 블록과 같은 폭으로 늘린다. (관리자 화면 — 수정 폼과 폭을 맞추기 위함)
//            기본값은 시안 폭 785px.
// showAudience: '대상' 줄을 보인다 (관리자 · 다른 쪽 일정을 섞어 볼 때)
export default function ScheduleDetail({ schedule, fullWidth = false, showAudience = false }) {
  // 동문회 전용 일정의 이미지는 토큰을 실어 받아야 한다 (훅은 schedule 이 없어도 늘 같은 순서로 부른다)
  const imageUrls = useEventImageUrls(schedule?.images, schedule?.audience);
  if (!schedule) return null;
  const carouselImages = (schedule.images ?? [])
    .map((image, index) => ({ src: imageUrls[index], alt: image.fileName ?? '일정 이미지' }))
    .filter((image) => image.src);

  return (
    <section
      className={`w-full border-t border-line pt-6 md:pt-[30px] ${fullWidth ? '' : CALENDAR_DETAIL_MAX_W}`}
    >
      <ScheduleDetailTitle title={schedule.title} />

      <dl className="mt-4 flex flex-col gap-[6px] px-1 md:mt-[14px] md:px-[26px]">
        {showAudience && (
          <ScheduleDetailRow label="대상">{AUDIENCE_OPTION_LABEL[schedule.audience] ?? AUDIENCE_OPTION_LABEL.STUDENT}</ScheduleDetailRow>
        )}
        <ScheduleDetailCategory category={schedule.category} />
        <ScheduleDetailDateTime
          startDate={schedule.startDate}
          endDate={schedule.endDate}
          startTime={schedule.startTime}
          endTime={schedule.endTime}
        />
      </dl>

      <div className="mt-6 px-1 md:mt-[40px] md:px-[26px]">
        <ScheduleDetailContent content={schedule.content} />
      </div>

      {/* 일정 이미지(포스터·안내 사진). 여러 장이면 옆으로 넘기고, 누르면 크게 본다. PC 는 가운데 (PM, 2026-09-21) */}
      {carouselImages.length > 0 && (
        <div className="mt-6 px-1 md:mt-[28px] md:px-[26px]">
          <ImageCarousel className="mx-auto max-w-[640px]" images={carouselImages} />
        </div>
      )}
    </section>
  );
}
