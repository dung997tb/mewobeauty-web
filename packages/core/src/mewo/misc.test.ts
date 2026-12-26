// @ts-nocheck — module MewoBeauty viết độc lập, kiểm chứng bằng test riêng; noUncheckedIndexedAccess của repo nền quá chặt cho vòng lặp pixel.
/**
 * Test cho phần thuần của draft.ts / presets.ts / booth.ts.
 *
 * KHÔNG test ở đây (cần môi trường trình duyệt thật):
 * - IndexedDB trong draft.ts (saveDraft/loadDraft/deleteDraft/hasDraft):
 *   jsdom/node không có IndexedDB thật; cần test tích hợp trên trình duyệt
 *   hoặc fake-indexeddb khi đội tích hợp đưa module vào app.
 * - Vẽ canvas trong booth.ts (renderBooth/renderGrid): cần Canvas 2D thật
 *   để kiểm tra pixel; ở đây chỉ kiểm tra tính hợp lệ của dữ liệu template
 *   và layout mà hàm vẽ sẽ tiêu thụ.
 *
 * localStorage được giả lập bằng stub trên globalThis (các module đọc
 * `globalThis.localStorage` mỗi lần gọi nên stub có hiệu lực ngay).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseEditState, serializeEditState } from './draft';
import {
  BEAUTY_PRESETS,
  DEFAULT_PRESET,
  MAX_RECENT_FILTERS,
  MAX_USER_PRESETS,
  applyPresetToState,
  deleteUserPreset,
  hasSeenGuide,
  loadFavorites,
  loadRecents,
  loadUserPresets,
  markGuideSeen,
  pushRecentFilter,
  saveUserPreset,
  toggleFavoriteFilter,
  type BeautyEditState,
} from './presets';
import { boothTemplates, getGridLayoutsForCount, gridLayouts } from './booth';

/** localStorage giả lập tối thiểu, đủ giao diện Storage mà module dùng. */
class FakeStorage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
}

beforeEach(() => {
  vi.stubGlobal('localStorage', new FakeStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('presets sẵn', () => {
  it('có ít nhất 8 preset, id không trùng, tên tiếng Việt', () => {
    expect(BEAUTY_PRESETS.length).toBeGreaterThanOrEqual(8);
    const ids = BEAUTY_PRESETS.map((preset) => preset.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const preset of BEAUTY_PRESETS) {
      expect(preset.name.trim()).not.toBe('');
      expect(preset.description.trim()).not.toBe('');
    }
  });

  it('preset mặc định Tự nhiên nhẹ: mọi cường độ chuẩn hoá ≤ 0.35', () => {
    expect(DEFAULT_PRESET.name).toBe('Tự nhiên');
    // Thông số neo theo yêu cầu: mịn da ~25, sáng da ~10, thon mặt ~12.
    expect(DEFAULT_PRESET.skin.smooth).toBe(25);
    expect(DEFAULT_PRESET.skin.whiten).toBe(10);
    expect(DEFAULT_PRESET.reshape.faceSlim).toBe(12);
    // Tổng cường độ thấp: không mục nào vượt 35/100 (reshape thang 60 nên ≤ 21).
    for (const value of Object.values(DEFAULT_PRESET.skin)) {
      expect(value).toBeLessThanOrEqual(35);
    }
    for (const value of Object.values(DEFAULT_PRESET.reshape)) {
      expect(Math.abs(value) / 60).toBeLessThanOrEqual(0.35);
    }
    for (const value of Object.values(DEFAULT_PRESET.adjustments)) {
      expect(Math.abs(value)).toBeLessThanOrEqual(35);
    }
    for (const layer of Object.values(DEFAULT_PRESET.makeup)) {
      expect(layer.opacity).toBeLessThanOrEqual(35);
    }
    expect(DEFAULT_PRESET.filterIntensity ?? 0).toBeLessThanOrEqual(35);
  });

  it('mọi preset nằm trong thang đo an toàn', () => {
    for (const preset of BEAUTY_PRESETS) {
      for (const value of Object.values(preset.skin)) {
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(100);
      }
      for (const value of Object.values(preset.reshape)) {
        expect(value).toBeGreaterThanOrEqual(-60);
        expect(value).toBeLessThanOrEqual(60);
      }
      for (const value of Object.values(preset.body)) {
        expect(value).toBeGreaterThanOrEqual(-60);
        expect(value).toBeLessThanOrEqual(60);
      }
      for (const value of Object.values(preset.adjustments)) {
        expect(value).toBeGreaterThanOrEqual(-100);
        expect(value).toBeLessThanOrEqual(100);
      }
      for (const layer of Object.values(preset.makeup)) {
        expect(layer.opacity).toBeGreaterThanOrEqual(0);
        expect(layer.opacity).toBeLessThanOrEqual(70);
        expect(layer.color).toMatch(/^#[0-9a-fA-F]{6}$/);
      }
      if (preset.filterId !== undefined) {
        // filterId chỉ được là mã tự đặt dạng mewo-*.
        expect(preset.filterId).toMatch(/^mewo-/);
        expect(preset.filterIntensity).toBeGreaterThanOrEqual(0);
        expect(preset.filterIntensity).toBeLessThanOrEqual(100);
      }
    }
  });
});

describe('applyPresetToState', () => {
  const current: BeautyEditState & { cropRatio: string } = {
    filterId: 'mewo-cu',
    filterIntensity: 80,
    adjustments: { brightness: 30, sharpness: 15 },
    skin: { smooth: 60, whiten: 40, evenTone: 0, glow: 0, rosy: 0, teeth: 0, eyes: 0 },
    reshape: { faceSlim: 40, waistNote: 5 },
    makeup: { blush: { color: '#000000', opacity: 60 } },
    body: { waistSlim: 20 },
    cropRatio: '4:5',
  };

  it('không mutate state hiện tại và trả object mới sâu', () => {
    const snapshot = structuredClone(current);
    const next = applyPresetToState(DEFAULT_PRESET, current);
    expect(current).toEqual(snapshot);
    expect(next).not.toBe(current);
    expect(next.adjustments).not.toBe(current.adjustments);
    expect(next.skin).not.toBe(current.skin);
    expect(next.makeup).not.toBe(current.makeup);
    expect(next.makeup.blush).not.toBe(current.makeup.blush);
  });

  it('gộp đúng: preset ghi đè key của nó, key khác giữ nguyên', () => {
    const next = applyPresetToState(DEFAULT_PRESET, current);
    expect(next.skin.smooth).toBe(25);
    expect(next.reshape.faceSlim).toBe(12);
    expect(next.adjustments.brightness).toBe(DEFAULT_PRESET.adjustments.brightness);
    // Key preset không nhắc tới thì giữ nguyên.
    expect(next.adjustments.sharpness).toBe(15);
    expect(next.reshape.waistNote).toBe(5);
    expect(next.body.waistSlim).toBe(20);
    expect(next.cropRatio).toBe('4:5');
    // Preset mặc định không có filterId => gỡ filter hiện tại.
    expect(next.filterId).toBeUndefined();
    expect(next.filterIntensity).toBe(0);
  });

  it('preset có filterId thì đặt filter + cường độ, và kẹp giá trị quá tay', () => {
    const wild = {
      ...DEFAULT_PRESET,
      filterId: 'mewo-test',
      filterIntensity: 250,
      skin: { ...DEFAULT_PRESET.skin, smooth: 999 },
      reshape: { faceSlim: -999 },
      makeup: { blush: { color: '#f28bab', opacity: 999 } },
    };
    const next = applyPresetToState(wild, current);
    expect(next.filterId).toBe('mewo-test');
    expect(next.filterIntensity).toBe(100);
    expect(next.skin.smooth).toBe(100);
    expect(next.reshape.faceSlim).toBe(-60);
    expect(next.makeup.blush?.opacity).toBe(70);
  });
});

describe('preset người dùng (localStorage giả lập)', () => {
  it('round-trip: lưu rồi đọc lại đúng nội dung', () => {
    const saved = saveUserPreset('Kiểu của tôi', {
      description: 'Tự lưu để dùng lại',
      filterId: 'mewo-clear-day',
      filterIntensity: 40,
      adjustments: { brightness: 8 },
      skin: { smooth: 30, whiten: 12, evenTone: 10, glow: 5, rosy: 8, teeth: 10, eyes: 10 },
      reshape: { faceSlim: 14 },
      makeup: { lipstick: { color: '#d97b7b', opacity: 20 } },
      body: {},
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]?.name).toBe('Kiểu của tôi');
    expect(saved[0]?.id).toMatch(/^user-/);

    const loaded = loadUserPresets();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]?.name).toBe('Kiểu của tôi');
    expect(loaded[0]?.skin.smooth).toBe(30);
    expect(loaded[0]?.makeup.lipstick?.opacity).toBe(20);
    expect(loaded[0]?.isUserPreset).toBe(true);
  });

  it('tên rỗng bị từ chối bằng lỗi tiếng Việt', () => {
    expect(() =>
      saveUserPreset('   ', {
        description: '',
        adjustments: {},
        skin: { smooth: 0, whiten: 0, evenTone: 0, glow: 0, rosy: 0, teeth: 0, eyes: 0 },
        reshape: {},
        makeup: {},
        body: {},
      }),
    ).toThrow(/đặt tên/);
  });

  it('tối đa 24 preset: preset thứ 25 bị từ chối, ghi đè id cũ vẫn được', () => {
    const base = {
      description: '',
      adjustments: {},
      skin: { smooth: 10, whiten: 0, evenTone: 0, glow: 0, rosy: 0, teeth: 0, eyes: 0 },
      reshape: {},
      makeup: {},
      body: {},
    };
    for (let i = 0; i < MAX_USER_PRESETS; i += 1) {
      saveUserPreset({ ...base, id: `user-${i}`, name: `Preset ${i}` });
    }
    expect(loadUserPresets()).toHaveLength(MAX_USER_PRESETS);
    expect(() => saveUserPreset({ ...base, id: 'user-moi', name: 'Preset mới' })).toThrow(
      /tối đa 24/,
    );
    // Ghi đè một id đã có thì không tính là preset mới.
    const after = saveUserPreset({ ...base, id: 'user-0', name: 'Đã sửa tên' });
    expect(after).toHaveLength(MAX_USER_PRESETS);
    expect(after[0]?.name).toBe('Đã sửa tên');
  });

  it('xoá preset theo id', () => {
    saveUserPreset({ ...DEFAULT_PRESET, id: 'user-xoa', name: 'Sẽ xoá' });
    expect(deleteUserPreset('user-xoa')).toBe(true);
    expect(loadUserPresets()).toHaveLength(0);
    expect(deleteUserPreset('user-khong-co')).toBe(false);
  });

  it('dữ liệu localStorage hỏng thì trả danh sách rỗng, không crash', () => {
    localStorage.setItem('mewobeauty.userPresets.v1', '{không phải json');
    expect(loadUserPresets()).toEqual([]);
    localStorage.setItem('mewobeauty.userPresets.v1', JSON.stringify([{ rác: true }]));
    expect(loadUserPresets()).toEqual([]);
  });
});

describe('yêu thích / gần đây / hướng dẫn', () => {
  it('toggle yêu thích bật rồi tắt', () => {
    expect(toggleFavoriteFilter('mewo-clear-day')).toBe(true);
    expect(loadFavorites()).toEqual(['mewo-clear-day']);
    expect(toggleFavoriteFilter('mewo-warm-glow')).toBe(true);
    expect(loadFavorites()).toEqual(['mewo-warm-glow', 'mewo-clear-day']);
    expect(toggleFavoriteFilter('mewo-clear-day')).toBe(false);
    expect(loadFavorites()).toEqual(['mewo-warm-glow']);
  });

  it('gần đây: mới nhất trước, bỏ trùng, tối đa 12', () => {
    pushRecentFilter('mewo-a');
    pushRecentFilter('mewo-b');
    expect(pushRecentFilter('mewo-a')).toEqual(['mewo-a', 'mewo-b']);
    for (let i = 0; i < 20; i += 1) pushRecentFilter(`mewo-${i}`);
    const recents = loadRecents();
    expect(recents).toHaveLength(MAX_RECENT_FILTERS);
    expect(recents[0]).toBe('mewo-19');
    expect(new Set(recents).size).toBe(recents.length);
  });

  it('cờ đã xem hướng dẫn', () => {
    expect(hasSeenGuide()).toBe(false);
    markGuideSeen();
    expect(hasSeenGuide()).toBe(true);
    expect(hasSeenGuide('booth')).toBe(false);
    markGuideSeen('booth');
    expect(hasSeenGuide('booth')).toBe(true);
    expect(hasSeenGuide()).toBe(true);
  });
});

describe('booth template và grid layout', () => {
  it('có ít nhất 6 template, cạnh dài ≥ 1800px để in được', () => {
    expect(boothTemplates.length).toBeGreaterThanOrEqual(6);
    const ids = boothTemplates.map((template) => template.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const template of boothTemplates) {
      expect(Math.max(template.width, template.height)).toBeGreaterThanOrEqual(1800);
      expect(template.slots.length).toBeGreaterThanOrEqual(1);
      expect(template.name.trim()).not.toBe('');
    }
  });

  it('mọi slot và decoration nằm trong khung 0..1', () => {
    for (const template of boothTemplates) {
      for (const slot of template.slots) {
        expect(slot.x).toBeGreaterThanOrEqual(0);
        expect(slot.y).toBeGreaterThanOrEqual(0);
        expect(slot.w).toBeGreaterThan(0);
        expect(slot.h).toBeGreaterThan(0);
        expect(slot.x + slot.w).toBeLessThanOrEqual(1);
        expect(slot.y + slot.h).toBeLessThanOrEqual(1);
        expect(slot.radius).toBeGreaterThanOrEqual(0);
        expect(slot.radius).toBeLessThanOrEqual(0.5);
      }
      for (const decoration of template.decorations) {
        expect(decoration.x).toBeGreaterThanOrEqual(0);
        expect(decoration.y).toBeGreaterThanOrEqual(0);
        expect(decoration.x + decoration.w).toBeLessThanOrEqual(1);
        expect(decoration.y + decoration.h).toBeLessThanOrEqual(1);
        if (decoration.kind === 'text') {
          expect(decoration.text?.trim()).not.toBe('');
        }
      }
    }
  });

  it('đủ các kiểu khung yêu cầu: dải 4 ô, 2x2, polaroid, 3 ô dọc, sinh nhật, đen trắng', () => {
    const slotCounts = boothTemplates.map((template) => template.slots.length);
    expect(slotCounts).toContain(4); // dải dọc 4 ô và/hoặc lưới 2x2
    expect(slotCounts).toContain(1); // polaroid 1 ảnh
    expect(slotCounts).toContain(3); // 3 ô dọc/ngang
    const allText = boothTemplates
      .flatMap((template) => template.decorations)
      .map((decoration) => decoration.text ?? '')
      .join(' ');
    expect(allText).toMatch(/sinh nhật/i);
    expect(boothTemplates.some((template) => /đen trắng/i.test(template.name))).toBe(true);
  });

  it('grid layout phủ đủ 1–9 ảnh và rows*cols chứa được count', () => {
    for (let count = 1; count <= 9; count += 1) {
      expect(getGridLayoutsForCount(count).length).toBeGreaterThanOrEqual(1);
    }
    for (const layout of gridLayouts) {
      expect(layout.count).toBeGreaterThanOrEqual(1);
      expect(layout.count).toBeLessThanOrEqual(9);
      expect(layout.rows * layout.cols).toBeGreaterThanOrEqual(layout.count);
      expect(layout.gap).toBeGreaterThanOrEqual(0);
      expect(layout.radius).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('serialize / parse trạng thái chỉnh sửa', () => {
  it('round-trip giữ nguyên dữ liệu và gắn version', () => {
    const state = {
      filterId: 'mewo-clear-day',
      skin: { smooth: 25 },
      stickers: [{ id: 'a', x: 0.5, y: 0.25 }],
    };
    const json = serializeEditState(state);
    expect(parseEditState(json)).toEqual({ ...state, version: 1 });
  });

  it('state đã có version đúng thì giữ nguyên', () => {
    const json = serializeEditState({ version: 1, brightness: 10 });
    expect(parseEditState(json)).toEqual({ version: 1, brightness: 10 });
  });

  it('JSON hỏng hoặc version không hỗ trợ thì trả null', () => {
    expect(parseEditState('{hỏng')).toBeNull();
    expect(parseEditState('')).toBeNull();
    expect(parseEditState(JSON.stringify({ version: 999, a: 1 }))).toBeNull();
    expect(parseEditState(JSON.stringify({ version: 'một', a: 1 }))).toBeNull();
  });

  it('serialize state version lạ thì ném lỗi tiếng Việt', () => {
    expect(() => serializeEditState({ version: 999 })).toThrow(/không được hỗ trợ/);
    expect(() => serializeEditState(undefined)).toThrow(/đang trống/);
  });
});
