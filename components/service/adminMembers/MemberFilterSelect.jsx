'use client';

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import { MEMBER_FILTER_ALL } from '@/constants/adminMembers';

// 회원 목록 필터 드롭다운 (신분 · 권한 공용).
//
// 폭은 이 컴포넌트가 정하지 않고 놓이는 자리(그리드 칸)를 꽉 채운다 — 모바일에서는
// 두 필터가 한 줄을 반씩 나눠 갖고, 넓은 화면에서는 옆의 정렬과 같은 폭이 된다.
//
// 고르기 전에는 '전체'가 아니라 필터 이름(label)을 보여준다. 두 필터가 나란히 '전체'라고만
// 적혀 있으면 어느 쪽이 신분이고 어느 쪽이 권한인지 눌러 보기 전에는 알 수 없다.
export default function MemberFilterSelect({ label, value, options, onValueChange }) {
  const selected = options.find((option) => option.value === value);

  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger
        aria-label={`${label} 필터`}
        className="h-12 w-full min-w-0 text-[15px] leading-[1.6] tracking-[-0.02em] text-ink md:h-[52px] md:text-[16px] [&>span]:text-ink"
      >
        <span className="truncate">{selected ? selected.label : label}</span>
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectItem value={MEMBER_FILTER_ALL}>전체</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}
