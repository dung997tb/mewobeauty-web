import {
  defaultAdjustments,
  defaultBodySettings,
  defaultPortraitSettings,
  isNeutral,
} from '@photoditor-buddy/core';
import type { EditSnapshot, SourceImage } from './types';

/** So sánh sâu qua JSON — settings là object thuần, thứ tự key ổn định từ factory/structuredClone. */
function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function isDefaultPortrait(snapshot: EditSnapshot): boolean {
  return sameJson(snapshot.portrait, defaultPortraitSettings());
}

export function isDefaultBody(snapshot: EditSnapshot): boolean {
  return sameJson(snapshot.body, defaultBodySettings());
}

/**
 * Ảnh có đang khác ảnh gốc không — gồm cả thay source (cắt/xoay/xoá phông
 * qua commitSource), không chỉ slider. Dùng để nút Đặt lại luôn phản hồi:
 * chưa chỉnh gì thì báo "đang ở ảnh gốc" thay vì im lặng như nút disabled.
 */
export function hasEdits(snapshot: EditSnapshot, originalSource: SourceImage | null): boolean {
  return (
    (originalSource !== null && snapshot.source !== originalSource) ||
    !isNeutral(snapshot.adjustments) ||
    snapshot.filter !== null ||
    snapshot.effect !== null ||
    snapshot.overlays.length > 0 ||
    !isDefaultPortrait(snapshot) ||
    !isDefaultBody(snapshot) ||
    snapshot.userLut !== null
  );
}

/** Patch đưa mọi thứ về ảnh gốc, kể cả source trước khi cắt/xoá phông. */
export function resetPatch(originalSource: SourceImage | null): Partial<EditSnapshot> {
  return {
    ...(originalSource ? { source: originalSource } : {}),
    adjustments: defaultAdjustments(),
    filter: null,
    effect: null,
    overlays: [],
    portrait: defaultPortraitSettings(),
    body: defaultBodySettings(),
    userLut: null,
  };
}
