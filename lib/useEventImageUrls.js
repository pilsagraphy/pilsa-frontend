'use client';

import { useEffect, useState } from 'react';
import axiosInstance from '@/apis/axiosInstance';
import { apiUrl } from '@/lib/apiBase';

// 일정 이미지 주소 목록.
// 재학생·전체 일정의 이미지는 비로그인 공개라 <img src> 에 주소를 그대로 넣는다.
// 동문회 전용 일정의 이미지는 서버가 로그인한 동문회 회원·관리자에게만 내주는데, <img src> 로는 토큰이 실리지 않는다 —
// 그래서 axios(+토큰)로 받아 blob 주소로 바꾼다. 받는 동안은 null (그 자리는 그리지 않는다).
export default function useEventImageUrls(images, audience) {
  const needsAuth = audience === 'ALUMNI';
  const list = Array.isArray(images) ? images : [];
  const key = list.map((image) => image.url).join('|');
  const [blobUrls, setBlobUrls] = useState({});

  useEffect(() => {
    if (!needsAuth || !list.length) return undefined;
    let alive = true;
    const created = [];
    Promise.all(
      list.map((image) =>
        axiosInstance
          .get(image.url, { responseType: 'blob' })
          .then((response) => {
            const url = URL.createObjectURL(response.data);
            created.push(url);
            return [image.url, url];
          })
          .catch(() => [image.url, null])
      )
    ).then((pairs) => {
      if (alive) setBlobUrls(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
      created.forEach((url) => URL.revokeObjectURL(url));
    };
    // key 가 같으면 같은 이미지들이다 (배열 참조는 렌더마다 바뀐다)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsAuth, key]);

  return list.map((image) => (needsAuth ? blobUrls[image.url] ?? null : apiUrl(image.url)));
}
