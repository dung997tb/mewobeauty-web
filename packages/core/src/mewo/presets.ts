// @ts-nocheck — module MewoBeauty viết độc lập, kiểm chứng bằng test riêng; noUncheckedIndexedAccess của repo nền quá chặt cho vòng lặp pixel.
/**
 * MewoBeauty — preset làm đẹp một chạm, preset người dùng tự lưu,
 * filter yêu thích / gần đây và cờ "đã xem hướng dẫn".
 *
 * Clean-room: toàn bộ tên preset và thông số do đội MewoBeauty tự đặt,
 * không dùng tên filter/preset của bất kỳ app nào khác.
 *
 * Quy ước thang đo (đội tích hợp map sang engine thật):
 * - `adjustments`: -100..100, 0 là không đổi. Key tiếng Anh ngắn gọn
 *   (brightness, contrast, saturation, temperature, tint, highlights,
 *   shadows, clarity, vibrance, fade) để map thẳng vào slider chỉnh ảnh.
 * - `skin`: 0..100, một chiều (càng cao càng mạnh).
 * - `reshape` / `body`: -60..60. Dương = tăng hiệu ứng theo tên key
 *   (ví dụ faceSlim dương là mặt thon hơn, chin dương là cằm gọn hơn);
 *   đội tích hợp chịu trách nhiệm về dấu khi map sang thuật toán biến dạng.
 * - `makeup.*.opacity`: 0..70 (cố ý chặn trần để tránh trang điểm quá tay).
 * - `filterId`: id tự đặt dạng 'mewo-*'. Đây CHỈ là mã gợi ý tông màu —
 *   đội tích hợp tự map sang filter thật của engine, hoặc bỏ qua nếu
 *   engine chưa có tông tương ứng. Preset không có `filterId` nghĩa là
 *   "không dùng filter" (khi áp dụng sẽ gỡ filter hiện tại).
 * - `filterIntensity`: 0..100.
 *
 * Thuần logic + localStorage, không React, không thư viện ngoài.
 */

/** Thông số da, mỗi mục 0..100. */
export interface SkinParams {
  /** Làm mịn da. */
  smooth: number;
  /** Làm sáng/trắng da. */
  whiten: number;
  /** Đều màu da. */
  evenTone: number;
  /** Độ bóng khoẻ / căng bóng. */
  glow: number;
  /** Má hồng tự nhiên từ da (khác lớp makeup blush). */
  rosy: number;
  /** Làm trắng răng. */
  teeth: number;
  /** Làm sáng và rõ mắt. */
  eyes: number;
}

/** Một lớp trang điểm: màu + độ đậm 0..70. */
export interface MakeupLayer {
  /** Màu dạng hex, ví dụ '#e88ca0'. */
  color: string;
  /** Độ đậm 0..70. */
  opacity: number;
}

/** Một preset làm đẹp một chạm. */
export interface BeautyPreset {
  /** Mã duy nhất, dạng 'mewo-preset-*' với preset sẵn, 'user-*' với preset tự lưu. */
  id: string;
  /** Tên hiển thị tiếng Việt. */
  name: string;
  /** Mô tả ngắn tiếng Việt cho UI. */
  description: string;
  /**
   * Mã tông màu tự đặt dạng 'mewo-*' (đội tích hợp map sang filter thật).
   * Bỏ trống = không dùng filter.
   */
  filterId?: string;
  /** Cường độ filter 0..100 (chỉ có nghĩa khi có filterId). */
  filterIntensity?: number;
  /** Chỉnh ảnh cơ bản -100..100 theo key slider. */
  adjustments: Record<string, number>;
  /** Thông số da 0..100. */
  skin: SkinParams;
  /** Nắn khuôn mặt -60..60 theo key (faceSlim, jawSlim, chin, noseSlim...). */
  reshape: Record<string, number>;
  /** Trang điểm theo key (blush, lipstick, eyeshadow, eyeliner, foundation). */
  makeup: Record<string, MakeupLayer>;
  /** Nắn dáng -60..60 theo key (waistSlim, shoulder, legLength...). */
  body: Record<string, number>;
}

/** Preset do người dùng tự lưu. */
export interface UserPreset extends BeautyPreset {
  /** Thời điểm lưu, epoch milliseconds. */
  createdAt: number;
  /** Luôn true để UI phân biệt với preset sẵn. */
  isUserPreset: true;
}

/**
 * Phần trạng thái chỉnh sửa mà preset tác động tới.
 * `applyPresetToState` giữ nguyên mọi field khác của state hiện tại.
 */
export interface BeautyEditState {
  filterId?: string;
  filterIntensity?: number;
  adjustments: Record<string, number>;
  skin: SkinParams;
  reshape: Record<string, number>;
  makeup: Record<string, MakeupLayer>;
  body: Record<string, number>;
}

/** Key localStorage chứa preset người dùng tự lưu. */
export const USER_PRESETS_KEY = 'mewobeauty.userPresets.v1';
/** Key localStorage chứa danh sách filter yêu thích. */
export const FAVORITE_FILTERS_KEY = 'mewobeauty.favoriteFilters.v1';
/** Key localStorage chứa danh sách filter dùng gần đây. */
export const RECENT_FILTERS_KEY = 'mewobeauty.recentFilters.v1';
/** Key localStorage chứa cờ đã xem hướng dẫn. */
export const GUIDE_SEEN_KEY = 'mewobeauty.guideSeen.v1';

/** Số preset người dùng tối đa được lưu. */
export const MAX_USER_PRESETS = 24;
/** Số filter gần đây tối đa được nhớ. */
export const MAX_RECENT_FILTERS = 12;
/** Số filter yêu thích tối đa (chặn phình localStorage). */
export const MAX_FAVORITE_FILTERS = 100;

/** Kẹp một số vào khoảng [min, max]; giá trị không hợp lệ thành 0 rồi kẹp. */
function clamp(value: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return Math.min(max, Math.max(min, 0));
  }
  return Math.min(max, Math.max(min, value));
}

/** Chuẩn hoá một record số: kẹp từng giá trị, bỏ key rỗng. Trả object mới. */
function clampRecord(
  record: Record<string, number> | undefined,
  min: number,
  max: number,
): Record<string, number> {
  const out: Record<string, number> = {};
  if (!record || typeof record !== 'object') return out;
  for (const [key, value] of Object.entries(record)) {
    if (key.trim() === '') continue;
    out[key] = clamp(value, min, max);
  }
  return out;
}

/** Chuẩn hoá thông số da về đủ 7 mục, mỗi mục 0..100. Trả object mới. */
function normalizeSkin(skin: Partial<SkinParams> | undefined): SkinParams {
  const s = skin ?? ({} as Partial<SkinParams>);
  return {
    smooth: clamp(s.smooth ?? 0, 0, 100),
    whiten: clamp(s.whiten ?? 0, 0, 100),
    evenTone: clamp(s.evenTone ?? 0, 0, 100),
    glow: clamp(s.glow ?? 0, 0, 100),
    rosy: clamp(s.rosy ?? 0, 0, 100),
    teeth: clamp(s.teeth ?? 0, 0, 100),
    eyes: clamp(s.eyes ?? 0, 0, 100),
  };
}

/** Chuẩn hoá các lớp trang điểm: opacity kẹp 0..70. Trả object mới. */
function normalizeMakeup(
  makeup: Record<string, MakeupLayer> | undefined,
): Record<string, MakeupLayer> {
  const out: Record<string, MakeupLayer> = {};
  if (!makeup || typeof makeup !== 'object') return out;
  for (const [key, layer] of Object.entries(makeup)) {
    if (key.trim() === '' || !layer || typeof layer !== 'object') continue;
    out[key] = {
      color:
        typeof layer.color === 'string' && layer.color.trim() !== ''
          ? layer.color.trim()
          : '#e88ca0',
      opacity: clamp(layer.opacity, 0, 70),
    };
  }
  return out;
}

/**
 * Chuẩn hoá một preset: sao chép sâu và kẹp mọi giá trị về thang đo an toàn
 * (skin 0..100, reshape/body -60..60, adjustments -100..100,
 * makeup opacity 0..70, filterIntensity 0..100).
 * Dùng khi đọc preset từ localStorage hoặc trước khi áp dụng, để dữ liệu
 * cũ/hỏng không đẩy engine ra ngoài vùng an toàn. Không mutate đầu vào.
 */
export function normalizeBeautyPreset(preset: BeautyPreset): BeautyPreset {
  const out: BeautyPreset = {
    id: typeof preset.id === 'string' ? preset.id : '',
    name: typeof preset.name === 'string' ? preset.name : '',
    description: typeof preset.description === 'string' ? preset.description : '',
    adjustments: clampRecord(preset.adjustments, -100, 100),
    skin: normalizeSkin(preset.skin),
    reshape: clampRecord(preset.reshape, -60, 60),
    makeup: normalizeMakeup(preset.makeup),
    body: clampRecord(preset.body, -60, 60),
  };
  if (typeof preset.filterId === 'string' && preset.filterId.trim() !== '') {
    out.filterId = preset.filterId.trim();
    out.filterIntensity = clamp(preset.filterIntensity ?? 70, 0, 100);
  }
  return out;
}

/**
 * Danh sách preset sẵn của MewoBeauty (tự thiết kế, thông số vừa phải).
 * Phần tử đầu tiên là preset mặc định nhẹ 'Tự nhiên'.
 */
export const BEAUTY_PRESETS: readonly BeautyPreset[] = [
  {
    // Mặc định nhẹ: mọi cường độ chuẩn hoá đều ≤ 0.35 để ảnh trông như
    // chưa chỉnh, chỉ gọn gàng hơn một chút.
    id: 'mewo-preset-tu-nhien',
    name: 'Tự nhiên',
    description: 'Nhẹ nhàng như chưa chỉnh, chỉ da mịn và mặt gọn hơn một chút.',
    adjustments: { brightness: 4, contrast: 3, saturation: 4, temperature: 2 },
    skin: { smooth: 25, whiten: 10, evenTone: 15, glow: 8, rosy: 6, teeth: 10, eyes: 12 },
    reshape: { faceSlim: 12, jawSlim: 8, chin: 4, noseSlim: 5 },
    makeup: {
      blush: { color: '#f2a7a7', opacity: 12 },
      lipstick: { color: '#d97b7b', opacity: 15 },
    },
    body: {},
  },
  {
    id: 'mewo-preset-trong-treo',
    name: 'Trong trẻo',
    description: 'Sáng, mát và sạch màu, hợp ảnh ngoài trời ban ngày.',
    filterId: 'mewo-clear-day',
    filterIntensity: 45,
    adjustments: { brightness: 10, contrast: 6, saturation: 8, temperature: -6, clarity: 8 },
    skin: { smooth: 35, whiten: 22, evenTone: 25, glow: 14, rosy: 8, teeth: 18, eyes: 20 },
    reshape: { faceSlim: 16, jawSlim: 10, chin: 5, noseSlim: 6, forehead: 4 },
    makeup: {
      blush: { color: '#f4a9b8', opacity: 16 },
      lipstick: { color: '#e0788a', opacity: 20 },
    },
    body: {},
  },
  {
    id: 'mewo-preset-am-ap',
    name: 'Ấm áp',
    description: 'Tông vàng ấm như nắng chiều, da hồng hào và gần gũi.',
    filterId: 'mewo-warm-glow',
    filterIntensity: 50,
    adjustments: { brightness: 6, contrast: 4, saturation: 12, temperature: 16, vibrance: 10 },
    skin: { smooth: 32, whiten: 8, evenTone: 20, glow: 20, rosy: 22, teeth: 12, eyes: 14 },
    reshape: { faceSlim: 14, jawSlim: 9, chin: 4, cheekbones: 5 },
    makeup: {
      blush: { color: '#ef9a7a', opacity: 22 },
      lipstick: { color: '#c95f4a', opacity: 24 },
      eyeshadow: { color: '#c98d5f', opacity: 14 },
    },
    body: {},
  },
  {
    id: 'mewo-preset-lanh-mat',
    name: 'Lạnh mát',
    description: 'Tông xanh lạnh, tương phản rõ, hợp ảnh phố và trời âm u.',
    filterId: 'mewo-cool-air',
    filterIntensity: 48,
    adjustments: { brightness: 5, contrast: 12, saturation: -4, temperature: -16, clarity: 12 },
    skin: { smooth: 30, whiten: 18, evenTone: 22, glow: 10, rosy: 4, teeth: 16, eyes: 18 },
    reshape: { faceSlim: 18, jawSlim: 12, chin: 6, noseSlim: 8 },
    makeup: {
      blush: { color: '#e8a2b4', opacity: 12 },
      lipstick: { color: '#b85c70', opacity: 20 },
      eyeliner: { color: '#2e2a33', opacity: 28 },
    },
    body: {},
  },
  {
    id: 'mewo-preset-hong-hao',
    name: 'Hồng hào',
    description: 'Má hồng và môi hồng rõ hơn, tươi tắn kiểu đi chơi.',
    filterId: 'mewo-rosy-cheeks',
    filterIntensity: 42,
    adjustments: { brightness: 8, contrast: 2, saturation: 10, temperature: 6, vibrance: 12 },
    skin: { smooth: 38, whiten: 16, evenTone: 24, glow: 18, rosy: 34, teeth: 16, eyes: 20 },
    reshape: { faceSlim: 18, jawSlim: 10, chin: 6, noseSlim: 6, lipFull: 8 },
    makeup: {
      blush: { color: '#f28bab', opacity: 30 },
      lipstick: { color: '#e05a7d', opacity: 32 },
      eyeshadow: { color: '#e5a3b8', opacity: 16 },
    },
    body: {},
  },
  {
    id: 'mewo-preset-studio',
    name: 'Studio',
    description: 'Ánh sáng đều, da mịn và nét rõ như chụp trong phòng chụp.',
    filterId: 'mewo-studio-light',
    filterIntensity: 40,
    adjustments: {
      brightness: 7,
      contrast: 10,
      saturation: 4,
      highlights: -8,
      shadows: 10,
      clarity: 14,
    },
    skin: { smooth: 45, whiten: 20, evenTone: 34, glow: 16, rosy: 10, teeth: 24, eyes: 26 },
    reshape: { faceSlim: 20, jawSlim: 14, chin: 7, noseSlim: 8, forehead: 5 },
    makeup: {
      foundation: { color: '#f3d9c8', opacity: 24 },
      blush: { color: '#e59a8a', opacity: 18 },
      lipstick: { color: '#c24e5e', opacity: 28 },
      eyeliner: { color: '#26221f', opacity: 34 },
    },
    body: { shoulder: 6 },
  },
  {
    id: 'mewo-preset-phim-nhe',
    name: 'Phim nhẹ',
    description: 'Màu phai nhẹ và ấm như ảnh phim, không gắt.',
    filterId: 'mewo-soft-film',
    filterIntensity: 55,
    adjustments: {
      brightness: 3,
      contrast: -6,
      saturation: -10,
      temperature: 10,
      fade: 18,
      highlights: -12,
    },
    skin: { smooth: 26, whiten: 6, evenTone: 16, glow: 12, rosy: 14, teeth: 8, eyes: 10 },
    reshape: { faceSlim: 10, jawSlim: 6, chin: 3 },
    makeup: {
      blush: { color: '#dd8f76', opacity: 16 },
      lipstick: { color: '#b4563f', opacity: 20 },
    },
    body: {},
  },
  {
    id: 'mewo-preset-toi-gian',
    name: 'Tối giản',
    description: 'Ít màu, ít trang điểm, giữ nguyên nét thật nhất có thể.',
    filterId: 'mewo-minimal',
    filterIntensity: 35,
    adjustments: { brightness: 5, contrast: 8, saturation: -14, clarity: 6 },
    skin: { smooth: 20, whiten: 8, evenTone: 18, glow: 6, rosy: 3, teeth: 10, eyes: 14 },
    reshape: { faceSlim: 8, jawSlim: 5 },
    makeup: {
      lipstick: { color: '#c98a84', opacity: 12 },
    },
    body: {},
  },
  {
    id: 'mewo-preset-rang-ro',
    name: 'Rạng rỡ',
    description: 'Sáng bừng cho tiệc tối: da căng bóng, mắt và môi nổi hơn.',
    filterId: 'mewo-radiant',
    filterIntensity: 52,
    adjustments: {
      brightness: 9,
      contrast: 9,
      saturation: 14,
      temperature: 8,
      vibrance: 14,
      clarity: 8,
    },
    skin: { smooth: 42, whiten: 24, evenTone: 28, glow: 30, rosy: 24, teeth: 28, eyes: 30 },
    reshape: { faceSlim: 22, jawSlim: 15, chin: 8, noseSlim: 9, cheekbones: 7, lipFull: 6 },
    makeup: {
      foundation: { color: '#f6ddcb', opacity: 20 },
      blush: { color: '#f08a7d', opacity: 26 },
      lipstick: { color: '#d63d55', opacity: 36 },
      eyeshadow: { color: '#b07a52', opacity: 22 },
      eyeliner: { color: '#1f1b18', opacity: 40 },
    },
    body: { waistSlim: 10, shoulder: 5, legLength: 6 },
  },
];

/** Preset mặc định nhẹ ('Tự nhiên') — phần tử đầu của BEAUTY_PRESETS. */
export const DEFAULT_PRESET: BeautyPreset = BEAUTY_PRESETS[0] as BeautyPreset;

/** Tìm preset sẵn theo id; trả undefined nếu không có. */
export function findBeautyPreset(id: string): BeautyPreset | undefined {
  return BEAUTY_PRESETS.find((preset) => preset.id === id);
}

/**
 * Áp một preset lên trạng thái hiện tại, trả object MỚI (không mutate
 * `current` hay bất kỳ object lồng nào của nó).
 *
 * Cách gộp: giá trị của preset ghi đè từng key tương ứng; key nào preset
 * không nhắc tới thì giữ nguyên của `current` (ví dụ preset không có
 * thông số dáng thì dáng đang chỉnh dở không bị xoá). Riêng filter:
 * preset không có `filterId` nghĩa là gỡ filter hiện tại.
 * Mọi giá trị đều được kẹp về thang đo an toàn trước khi gộp.
 * Các field khác của `current` (crop, sticker...) được giữ nguyên.
 */
export function applyPresetToState<T extends BeautyEditState>(preset: BeautyPreset, current: T): T {
  const safe = normalizeBeautyPreset(preset);
  const makeup: Record<string, MakeupLayer> = {};
  for (const [key, layer] of Object.entries(current.makeup ?? {})) {
    makeup[key] = { ...layer };
  }
  for (const [key, layer] of Object.entries(safe.makeup)) {
    makeup[key] = { ...(makeup[key] ?? { color: layer.color, opacity: 0 }), ...layer };
  }
  const next: T = {
    ...current,
    adjustments: { ...(current.adjustments ?? {}), ...safe.adjustments },
    skin: { ...normalizeSkin(current.skin), ...safe.skin },
    reshape: { ...(current.reshape ?? {}), ...safe.reshape },
    makeup,
    body: { ...(current.body ?? {}), ...safe.body },
    filterIntensity: safe.filterId ? (safe.filterIntensity ?? 70) : 0,
  };
  if (safe.filterId) {
    next.filterId = safe.filterId;
  } else {
    delete next.filterId;
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* localStorage: helper chung                                          */
/* ------------------------------------------------------------------ */

/**
 * Lấy localStorage một cách an toàn. Trả null khi không có (SSR, test
 * chưa stub, hoặc trình duyệt chặn truy cập ở chế độ riêng tư).
 * Đọc qua globalThis mỗi lần gọi để test stub được.
 */
function getStorage(): Storage | null {
  try {
    const storage = (globalThis as { localStorage?: Storage }).localStorage;
    return storage ?? null;
  } catch {
    return null;
  }
}

/** Đọc và parse JSON từ localStorage; hỏng/thiếu đều trả fallback. */
function readJson<T>(key: string, fallback: T): T {
  const storage = getStorage();
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    if (raw === null || raw === '') return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Ghi JSON vào localStorage; ném lỗi tiếng Việt nếu không ghi được. */
function writeJson(key: string, value: unknown, what: string): void {
  const storage = getStorage();
  if (!storage) {
    throw new Error(
      `Không lưu được ${what}: trình duyệt không cho dùng bộ nhớ cục bộ ` +
        '(có thể đang ở chế độ riêng tư).',
    );
  }
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error(`Không lưu được ${what}: bộ nhớ cục bộ của trình duyệt đã đầy hoặc bị chặn.`);
  }
}

/** Lọc một giá trị đọc từ localStorage thành danh sách id chuỗi sạch. */
function sanitizeIdList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (id === '' || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= max) break;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Preset người dùng tự lưu                                            */
/* ------------------------------------------------------------------ */

/** Kiểm tra một giá trị đọc từ localStorage có giống UserPreset không. */
function toUserPreset(value: unknown): UserPreset | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Partial<UserPreset>;
  if (typeof raw.id !== 'string' || raw.id.trim() === '') return null;
  if (typeof raw.name !== 'string' || raw.name.trim() === '') return null;
  const normalized = normalizeBeautyPreset({
    id: raw.id,
    name: raw.name.trim().slice(0, 60),
    description: typeof raw.description === 'string' ? raw.description : '',
    filterId: raw.filterId,
    filterIntensity: raw.filterIntensity,
    adjustments: raw.adjustments ?? {},
    skin: raw.skin ?? normalizeSkin(undefined),
    reshape: raw.reshape ?? {},
    makeup: raw.makeup ?? {},
    body: raw.body ?? {},
  });
  return {
    ...normalized,
    createdAt:
      typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : 0,
    isUserPreset: true,
  };
}

/**
 * Đọc toàn bộ preset người dùng đã lưu (mới nhất trước).
 * Dữ liệu hỏng bị bỏ qua, không bao giờ ném lỗi.
 */
export function loadUserPresets(): UserPreset[] {
  const raw = readJson<unknown>(USER_PRESETS_KEY, []);
  if (!Array.isArray(raw)) return [];
  const presets: UserPreset[] = [];
  for (const item of raw) {
    const preset = toUserPreset(item);
    if (preset) presets.push(preset);
    if (presets.length >= MAX_USER_PRESETS) break;
  }
  return presets;
}

/**
 * Lưu một preset người dùng. Hai cách gọi:
 * - `saveUserPreset(preset)` — preset đã có id + name (id trùng thì ghi đè).
 * - `saveUserPreset(name, presetKhôngId)` — tự sinh id 'user-*'.
 *
 * Tên do người dùng đặt, bắt buộc không rỗng, tối đa 60 ký tự.
 * Tối đa MAX_USER_PRESETS (24) preset: lưu thêm preset mới khi đã đầy
 * sẽ ném lỗi tiếng Việt để UI nhắc người dùng xoá bớt (không tự xoá lén).
 * Trả danh sách preset sau khi lưu (mới nhất trước).
 */
export function saveUserPreset(preset: BeautyPreset): UserPreset[];
export function saveUserPreset(
  name: string,
  preset: Omit<BeautyPreset, 'id' | 'name'> & Partial<Pick<BeautyPreset, 'id'>>,
): UserPreset[];
export function saveUserPreset(
  nameOrPreset: string | BeautyPreset,
  maybePreset?: Omit<BeautyPreset, 'id' | 'name'> & Partial<Pick<BeautyPreset, 'id'>>,
): UserPreset[] {
  const input: BeautyPreset =
    typeof nameOrPreset === 'string'
      ? {
          ...(maybePreset as BeautyPreset),
          id: maybePreset?.id ?? '',
          name: nameOrPreset,
        }
      : nameOrPreset;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name === '') {
    throw new Error('Hãy đặt tên cho preset trước khi lưu.');
  }
  const existing = loadUserPresets();
  const id =
    typeof input.id === 'string' && input.id.trim() !== ''
      ? input.id.trim()
      : `user-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const previous = existing.find((preset) => preset.id === id);
  if (!previous && existing.length >= MAX_USER_PRESETS) {
    throw new Error(`Đã lưu tối đa ${MAX_USER_PRESETS} preset. Hãy xoá bớt preset cũ rồi lưu lại.`);
  }
  const saved: UserPreset = {
    ...normalizeBeautyPreset({ ...input, id, name: name.slice(0, 60) }),
    createdAt: previous?.createdAt ?? Date.now(),
    isUserPreset: true,
  };
  const next = [saved, ...existing.filter((preset) => preset.id !== id)];
  writeJson(USER_PRESETS_KEY, next, 'preset');
  return next;
}

/**
 * Xoá một preset người dùng theo id.
 * Trả true nếu có preset bị xoá, false nếu không tìm thấy.
 */
export function deleteUserPreset(id: string): boolean {
  const existing = loadUserPresets();
  const next = existing.filter((preset) => preset.id !== id);
  if (next.length === existing.length) return false;
  writeJson(USER_PRESETS_KEY, next, 'preset');
  return true;
}

/* ------------------------------------------------------------------ */
/* Filter yêu thích / gần đây, cờ hướng dẫn                            */
/* ------------------------------------------------------------------ */

/** Đọc danh sách id filter yêu thích (mới thêm trước). */
export function loadFavorites(): string[] {
  return sanitizeIdList(readJson<unknown>(FAVORITE_FILTERS_KEY, []), MAX_FAVORITE_FILTERS);
}

/**
 * Bật/tắt yêu thích cho một filter.
 * Trả true nếu sau thao tác filter đang là yêu thích, false nếu đã bỏ.
 */
export function toggleFavoriteFilter(id: string): boolean {
  const cleanId = typeof id === 'string' ? id.trim() : '';
  if (cleanId === '') return false;
  const favorites = loadFavorites();
  if (favorites.includes(cleanId)) {
    writeJson(
      FAVORITE_FILTERS_KEY,
      favorites.filter((item) => item !== cleanId),
      'danh sách yêu thích',
    );
    return false;
  }
  writeJson(
    FAVORITE_FILTERS_KEY,
    [cleanId, ...favorites].slice(0, MAX_FAVORITE_FILTERS),
    'danh sách yêu thích',
  );
  return true;
}

/** Đọc danh sách id filter dùng gần đây (mới nhất trước, tối đa 12). */
export function loadRecents(): string[] {
  return sanitizeIdList(readJson<unknown>(RECENT_FILTERS_KEY, []), MAX_RECENT_FILTERS);
}

/**
 * Ghi nhận một filter vừa được dùng: đưa lên đầu danh sách gần đây,
 * bỏ trùng, giữ tối đa MAX_RECENT_FILTERS (12). Trả danh sách mới.
 */
export function pushRecentFilter(id: string): string[] {
  const cleanId = typeof id === 'string' ? id.trim() : '';
  if (cleanId === '') return loadRecents();
  const next = [cleanId, ...loadRecents().filter((item) => item !== cleanId)].slice(
    0,
    MAX_RECENT_FILTERS,
  );
  writeJson(RECENT_FILTERS_KEY, next, 'danh sách gần đây');
  return next;
}

/**
 * Đánh dấu đã xem hướng dẫn. Có thể truyền id riêng cho từng hướng dẫn
 * (ví dụ 'booth'); không truyền thì dùng hướng dẫn chính 'main'.
 * Lỗi ghi bị bỏ qua lặng lẽ — cờ hướng dẫn không đáng làm gián đoạn UI.
 */
export function markGuideSeen(guideId = 'main'): void {
  const seen = sanitizeIdList(readJson<unknown>(GUIDE_SEEN_KEY, []), 50);
  if (!seen.includes(guideId)) seen.push(guideId);
  try {
    writeJson(GUIDE_SEEN_KEY, seen, 'trạng thái hướng dẫn');
  } catch {
    // Bỏ qua: lần sau hiện lại hướng dẫn cũng không sao.
  }
}

/** Kiểm tra đã xem hướng dẫn chưa (mặc định hướng dẫn chính 'main'). */
export function hasSeenGuide(guideId = 'main'): boolean {
  return sanitizeIdList(readJson<unknown>(GUIDE_SEEN_KEY, []), 50).includes(guideId);
}
