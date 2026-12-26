import { describe, expect, it } from 'vitest';
import {
  defaultAdjustments,
  defaultBodySettings,
  defaultPortraitSettings,
} from '@photoditor-buddy/core';
import { hasEdits, isDefaultBody, isDefaultPortrait, resetPatch } from './reset';
import type { EditSnapshot, SourceImage } from './types';

function fakeSource(name: string): SourceImage {
  const canvas = document.createElement('canvas');
  return { full: canvas, preview: canvas, fileName: name, mimeType: 'image/png' };
}

function fresh(source: SourceImage): EditSnapshot {
  return {
    source,
    adjustments: defaultAdjustments(),
    filter: null,
    effect: null,
    overlays: [],
    portrait: defaultPortraitSettings(),
    body: defaultBodySettings(),
    userLut: null,
  };
}

describe('hasEdits / resetPatch (hồi quy nút Đặt lại không phản hồi)', () => {
  it('ảnh mới mở chưa chỉnh: hasEdits=false để UI báo đang ở ảnh gốc', () => {
    const source = fakeSource('a.jpg');
    expect(hasEdits(fresh(source), source)).toBe(false);
  });

  it('kéo slider màu/da/dáng đều tính là đã chỉnh', () => {
    const source = fakeSource('a.jpg');
    const byColor = fresh(source);
    byColor.adjustments = { ...byColor.adjustments, brightness: 30 };
    expect(hasEdits(byColor, source)).toBe(true);

    const bySkin = fresh(source);
    bySkin.portrait = structuredClone(bySkin.portrait);
    bySkin.portrait.skin.smooth = 40;
    expect(hasEdits(bySkin, source)).toBe(true);
    expect(isDefaultPortrait(bySkin)).toBe(false);

    const byBody = fresh(source);
    byBody.body = { ...byBody.body, legLength: 25 };
    expect(hasEdits(byBody, source)).toBe(true);
    expect(isDefaultBody(byBody)).toBe(false);
  });

  it('thay source (cắt/xoá phông) tính là đã chỉnh dù slider đều 0', () => {
    const original = fakeSource('a.jpg');
    const cropped = fresh(fakeSource('a.jpg'));
    expect(hasEdits(cropped, original)).toBe(true);
  });

  it('resetPatch đưa slider về mặc định và khôi phục source gốc', () => {
    const original = fakeSource('a.jpg');
    const edited = fresh(fakeSource('a.jpg'));
    edited.adjustments = { ...edited.adjustments, contrast: 50 };
    edited.body = { ...edited.body, waistSlim: 30 };
    edited.filter = { id: 'x', intensity: 80 };
    const next: EditSnapshot = { ...edited, ...resetPatch(original) };
    expect(next.source).toBe(original);
    expect(hasEdits(next, original)).toBe(false);
    expect(next.adjustments.brightness).toBe(0);
    expect(next.body.waistSlim).toBe(0);
    expect(next.filter).toBeNull();
    expect(next.userLut).toBeNull();
  });
});
