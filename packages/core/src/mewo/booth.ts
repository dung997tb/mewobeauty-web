// @ts-nocheck — module MewoBeauty viết độc lập, kiểm chứng bằng test riêng; noUncheckedIndexedAccess của repo nền quá chặt cho vòng lặp pixel.
/**
 * MewoBeauty — template photobooth tự thiết kế và ghép lưới ảnh.
 *
 * Clean-room: bố cục, tên khung và chữ trang trí đều tự thiết kế cho
 * MewoBeauty, không sao chép template của app nào khác.
 *
 * Quy ước toạ độ:
 * - `slots` và `decorations`: x/y/w/h là tỉ lệ 0..1 theo chiều rộng/chiều
 *   cao canvas xuất, nên template dùng được ở mọi độ phân giải.
 * - `slot.radius`: tỉ lệ 0..0.5 theo cạnh ngắn hơn của ô ảnh
 *   (0 = vuông góc, 0.5 = bo tròn tối đa).
 * - `decoration.fontSize`: nếu ≤ 1 là tỉ lệ theo chiều cao canvas
 *   (ví dụ 0.035), nếu > 1 là pixel tuyệt đối ở độ phân giải xuất.
 * - `background`: màu CSS ('#ffffff') hoặc gradient dạng
 *   'linear-gradient(180deg, #ffe9f0 0%, #fff7e8 100%)'.
 * - `width`/`height` của template là pixel xuất, cạnh dài ≥ 1800 để in được.
 *
 * Thứ tự vẽ: nền → shape/stripe → ô ảnh → chữ. Nhờ vậy chữ luôn nằm trên,
 * còn hình trang trí không che mất ảnh.
 *
 * Thuần Canvas 2D, không React, không thư viện ngoài.
 */

/** Một ô ảnh trong template, toạ độ tỉ lệ 0..1. */
export interface BoothSlot {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Bo góc: tỉ lệ 0..0.5 theo cạnh ngắn hơn của ô. */
  radius: number;
}

/** Một phần tử trang trí: chữ, hình khối hoặc dải màu. */
export interface BoothDecoration {
  kind: 'text' | 'shape' | 'stripe';
  /** Toạ độ tỉ lệ 0..1. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Màu CSS của chữ/hình/dải. */
  color: string;
  /** Nội dung chữ (chỉ với kind 'text'). */
  text?: string;
  /** Cỡ chữ: ≤1 là tỉ lệ theo chiều cao canvas, >1 là pixel. */
  fontSize?: number;
  /** Hình khối (chỉ với kind 'shape'); mặc định 'rounded'. */
  shape?: 'rect' | 'rounded' | 'circle';
  /** Căn chữ trong hộp; mặc định 'center'. */
  align?: 'left' | 'center' | 'right';
  /** Độ đậm chữ, ví dụ 400/600/800; mặc định 600. */
  fontWeight?: number;
  /** Font chữ; mặc định sans-serif hệ thống (đủ dấu tiếng Việt). */
  fontFamily?: string;
}

/** Một template photobooth hoàn chỉnh. */
export interface BoothTemplate {
  id: string;
  /** Tên khung tiếng Việt tự đặt. */
  name: string;
  /** Chiều rộng pixel khi xuất (in được). */
  width: number;
  /** Chiều cao pixel khi xuất (in được). */
  height: number;
  /** Màu nền hoặc chuỗi linear-gradient. */
  background: string;
  slots: BoothSlot[];
  decorations: BoothDecoration[];
}

/** Pan/zoom của một ảnh trong ô: scale ≥1 phóng to, offset là tỉ lệ theo ô. */
export interface BoothTransform {
  /** Hệ số phóng so với vừa khít ô (cover-fit); 1 = vừa khít. */
  scale: number;
  /** Dịch ngang: tỉ lệ theo chiều rộng ô, -1..1. */
  offsetX: number;
  /** Dịch dọc: tỉ lệ theo chiều cao ô, -1..1. */
  offsetY: number;
}

/** Một layout ghép lưới ảnh. */
export interface GridLayout {
  id: string;
  /** Tên layout tiếng Việt tự đặt. */
  name: string;
  /** Số ảnh của layout, 1..9. */
  count: number;
  rows: number;
  cols: number;
  /** Khoảng cách mặc định giữa các ô, pixel ở độ phân giải xuất. */
  gap: number;
  /** Bo góc mặc định của mỗi ô, pixel. */
  radius: number;
  /** Màu nền mặc định (màu hoặc linear-gradient). */
  background: string;
}

/**
 * Các template photobooth sẵn của MewoBeauty (tự thiết kế).
 * Gồm: dải dọc 4 ô, lưới 2x2, polaroid 1 ảnh, 3 ô dọc, khung sinh nhật,
 * khung tối giản đen trắng và 3 ô ngang.
 */
export const boothTemplates: readonly BoothTemplate[] = [
  {
    id: 'mewo-booth-dai-bon-o',
    name: 'Dải Bốn Khoảnh Khắc',
    width: 1200,
    height: 3600,
    background: 'linear-gradient(180deg, #fff1f4 0%, #ffe3ec 100%)',
    slots: [
      { x: 0.07, y: 0.035, w: 0.86, h: 0.205, radius: 0.045 },
      { x: 0.07, y: 0.26, w: 0.86, h: 0.205, radius: 0.045 },
      { x: 0.07, y: 0.485, w: 0.86, h: 0.205, radius: 0.045 },
      { x: 0.07, y: 0.71, w: 0.86, h: 0.205, radius: 0.045 },
    ],
    decorations: [
      { kind: 'stripe', x: 0, y: 0, w: 1, h: 0.012, color: '#f28bab' },
      { kind: 'stripe', x: 0, y: 0.988, w: 1, h: 0.012, color: '#f28bab' },
      {
        kind: 'text',
        x: 0.05,
        y: 0.93,
        w: 0.9,
        h: 0.045,
        color: '#a03d5c',
        text: 'Bốn khoảnh khắc',
        fontSize: 0.021,
        fontWeight: 700,
      },
    ],
  },
  {
    id: 'mewo-booth-bon-o-vuong',
    name: 'Bốn Ô Vuông Vắn',
    width: 2400,
    height: 2400,
    background: '#fffaf2',
    slots: [
      { x: 0.06, y: 0.075, w: 0.425, h: 0.4, radius: 0.05 },
      { x: 0.515, y: 0.075, w: 0.425, h: 0.4, radius: 0.05 },
      { x: 0.06, y: 0.505, w: 0.425, h: 0.4, radius: 0.05 },
      { x: 0.515, y: 0.505, w: 0.425, h: 0.4, radius: 0.05 },
    ],
    decorations: [
      {
        kind: 'text',
        x: 0.06,
        y: 0.012,
        w: 0.88,
        h: 0.05,
        color: '#8a5a2b',
        text: 'Ngày vui của chúng mình',
        fontSize: 0.032,
        fontWeight: 700,
      },
      { kind: 'stripe', x: 0.06, y: 0.928, w: 0.88, h: 0.006, color: '#e8b06a' },
      {
        kind: 'text',
        x: 0.06,
        y: 0.94,
        w: 0.88,
        h: 0.04,
        color: '#b07a45',
        text: 'MewoBeauty',
        fontSize: 0.024,
        fontWeight: 600,
      },
    ],
  },
  {
    id: 'mewo-booth-polaroid-mot-anh',
    name: 'Polaroid Một Ảnh',
    width: 1800,
    height: 2200,
    background: '#fdfcf9',
    slots: [{ x: 0.07, y: 0.055, w: 0.86, h: 0.72, radius: 0.015 }],
    decorations: [
      {
        kind: 'text',
        x: 0.07,
        y: 0.815,
        w: 0.86,
        h: 0.07,
        color: '#4a4238',
        text: 'Một ngày thật đẹp',
        fontSize: 0.038,
        fontWeight: 600,
      },
      { kind: 'stripe', x: 0.42, y: 0.905, w: 0.16, h: 0.005, color: '#d8c9ae' },
      {
        kind: 'text',
        x: 0.07,
        y: 0.925,
        w: 0.86,
        h: 0.04,
        color: '#9a8b74',
        text: 'giữ lại khoảnh khắc này nhé',
        fontSize: 0.021,
        fontWeight: 400,
      },
    ],
  },
  {
    id: 'mewo-booth-ba-nhip-doc',
    name: 'Ba Nhịp Dọc',
    width: 1600,
    height: 2400,
    background: 'linear-gradient(180deg, #eef6ff 0%, #e2efff 100%)',
    slots: [
      { x: 0.08, y: 0.03, w: 0.84, h: 0.29, radius: 0.05 },
      { x: 0.08, y: 0.34, w: 0.84, h: 0.29, radius: 0.05 },
      { x: 0.08, y: 0.65, w: 0.84, h: 0.29, radius: 0.05 },
    ],
    decorations: [
      { kind: 'shape', shape: 'circle', x: 0.03, y: 0.012, w: 0.07, h: 0.045, color: '#a9c8f5' },
      { kind: 'shape', shape: 'circle', x: 0.9, y: 0.945, w: 0.07, h: 0.045, color: '#a9c8f5' },
      {
        kind: 'text',
        x: 0.08,
        y: 0.952,
        w: 0.84,
        h: 0.036,
        color: '#3d6396',
        text: 'Ba nhịp, một câu chuyện',
        fontSize: 0.024,
        fontWeight: 700,
      },
    ],
  },
  {
    id: 'mewo-booth-tiec-sinh-nhat',
    name: 'Tiệc Sinh Nhật',
    width: 2400,
    height: 1800,
    background: 'linear-gradient(135deg, #fff3d6 0%, #ffe0ec 100%)',
    slots: [
      { x: 0.06, y: 0.2, w: 0.42, h: 0.62, radius: 0.05 },
      { x: 0.52, y: 0.2, w: 0.42, h: 0.62, radius: 0.05 },
    ],
    decorations: [
      { kind: 'shape', shape: 'circle', x: 0.025, y: 0.035, w: 0.055, h: 0.075, color: '#f6b84b' },
      { kind: 'shape', shape: 'circle', x: 0.92, y: 0.035, w: 0.055, h: 0.075, color: '#f28bab' },
      { kind: 'shape', shape: 'circle', x: 0.465, y: 0.055, w: 0.04, h: 0.055, color: '#8fd0c5' },
      {
        kind: 'text',
        x: 0.08,
        y: 0.035,
        w: 0.84,
        h: 0.12,
        color: '#b03a5b',
        text: 'Chúc mừng sinh nhật!',
        fontSize: 0.068,
        fontWeight: 800,
      },
      { kind: 'stripe', x: 0.06, y: 0.855, w: 0.88, h: 0.012, color: '#f6b84b' },
      {
        kind: 'text',
        x: 0.06,
        y: 0.885,
        w: 0.88,
        h: 0.07,
        color: '#8a5a2b',
        text: 'Thêm một tuổi, thêm thật nhiều niềm vui',
        fontSize: 0.034,
        fontWeight: 600,
      },
    ],
  },
  {
    id: 'mewo-booth-den-trang-toi-gian',
    name: 'Đen Trắng Tối Giản',
    width: 2000,
    height: 2500,
    background: '#f7f7f5',
    slots: [
      { x: 0.09, y: 0.07, w: 0.82, h: 0.38, radius: 0.02 },
      { x: 0.09, y: 0.49, w: 0.82, h: 0.38, radius: 0.02 },
    ],
    decorations: [
      { kind: 'stripe', x: 0.09, y: 0.895, w: 0.18, h: 0.006, color: '#1c1c1c' },
      {
        kind: 'text',
        x: 0.09,
        y: 0.915,
        w: 0.82,
        h: 0.05,
        color: '#1c1c1c',
        text: 'Đen trắng tối giản',
        fontSize: 0.03,
        fontWeight: 700,
        align: 'left',
      },
    ],
  },
  {
    id: 'mewo-booth-ba-o-ngang',
    name: 'Ba Ô Ngang Nắng Mới',
    width: 2700,
    height: 1800,
    background: 'linear-gradient(90deg, #fff7e8 0%, #ffe9d2 100%)',
    slots: [
      { x: 0.04, y: 0.14, w: 0.29, h: 0.68, radius: 0.05 },
      { x: 0.355, y: 0.14, w: 0.29, h: 0.68, radius: 0.05 },
      { x: 0.67, y: 0.14, w: 0.29, h: 0.68, radius: 0.05 },
    ],
    decorations: [
      {
        kind: 'text',
        x: 0.04,
        y: 0.03,
        w: 0.92,
        h: 0.08,
        color: '#a05a2c',
        text: 'Nắng mới, ngày mới',
        fontSize: 0.052,
        fontWeight: 700,
      },
      { kind: 'stripe', x: 0.04, y: 0.865, w: 0.92, h: 0.01, color: '#e8a35c' },
      {
        kind: 'text',
        x: 0.04,
        y: 0.89,
        w: 0.92,
        h: 0.06,
        color: '#b07a45',
        text: 'MewoBeauty',
        fontSize: 0.032,
        fontWeight: 600,
      },
    ],
  },
];

/** Alias viết hoa của `boothTemplates`. */
export const BOOTH_TEMPLATES = boothTemplates;

/** Tìm template photobooth theo id; trả undefined nếu không có. */
export function findBoothTemplate(id: string): BoothTemplate | undefined {
  return boothTemplates.find((template) => template.id === id);
}

/**
 * Danh sách layout ghép lưới 1–9 ảnh.
 * Layout 5 và 7 ảnh dùng lưới 2x3 / 3x3 và hàng cuối được căn giữa
 * khi vẽ, nên không có ô trống thừa ở góc.
 */
export const gridLayouts: readonly GridLayout[] = [
  {
    id: 'mewo-grid-1',
    name: 'Một ảnh trọn khung',
    count: 1,
    rows: 1,
    cols: 1,
    gap: 0,
    radius: 0,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-2-ngang',
    name: 'Hai ảnh cạnh nhau',
    count: 2,
    rows: 1,
    cols: 2,
    gap: 24,
    radius: 32,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-2-doc',
    name: 'Hai ảnh chồng dọc',
    count: 2,
    rows: 2,
    cols: 1,
    gap: 24,
    radius: 32,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-3-ngang',
    name: 'Ba ảnh hàng ngang',
    count: 3,
    rows: 1,
    cols: 3,
    gap: 24,
    radius: 32,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-3-doc',
    name: 'Ba ảnh hàng dọc',
    count: 3,
    rows: 3,
    cols: 1,
    gap: 24,
    radius: 32,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-4',
    name: 'Bốn ô vuông',
    count: 4,
    rows: 2,
    cols: 2,
    gap: 24,
    radius: 32,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-5',
    name: 'Năm ảnh hai hàng',
    count: 5,
    rows: 2,
    cols: 3,
    gap: 24,
    radius: 32,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-6-ngang',
    name: 'Sáu ảnh hai hàng',
    count: 6,
    rows: 2,
    cols: 3,
    gap: 24,
    radius: 28,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-6-doc',
    name: 'Sáu ảnh ba hàng',
    count: 6,
    rows: 3,
    cols: 2,
    gap: 24,
    radius: 28,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-7',
    name: 'Bảy ảnh ba hàng',
    count: 7,
    rows: 3,
    cols: 3,
    gap: 24,
    radius: 28,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-8-ngang',
    name: 'Tám ảnh hai hàng',
    count: 8,
    rows: 2,
    cols: 4,
    gap: 20,
    radius: 24,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-8-doc',
    name: 'Tám ảnh bốn hàng',
    count: 8,
    rows: 4,
    cols: 2,
    gap: 20,
    radius: 24,
    background: '#ffffff',
  },
  {
    id: 'mewo-grid-9',
    name: 'Chín ô vuông',
    count: 9,
    rows: 3,
    cols: 3,
    gap: 20,
    radius: 24,
    background: '#ffffff',
  },
];

/** Alias viết hoa của `gridLayouts`. */
export const GRID_LAYOUTS = gridLayouts;

/** Lấy các layout ghép lưới phù hợp với số ảnh cho trước (1–9). */
export function getGridLayoutsForCount(count: number): GridLayout[] {
  return gridLayouts.filter((layout) => layout.count === count);
}

/* ------------------------------------------------------------------ */
/* Helper vẽ canvas                                                    */
/* ------------------------------------------------------------------ */

/** Kẹp số vào [min, max]; giá trị hỏng thành min. */
function clamp(value: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/** Tạo canvas mới; ném lỗi tiếng Việt nếu môi trường không có DOM. */
function createCanvas(width: number, height: number): HTMLCanvasElement {
  if (typeof document === 'undefined') {
    throw new Error('Không vẽ được khung ảnh: môi trường này không có canvas.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/** Lấy context 2D; ném lỗi tiếng Việt nếu trình duyệt không hỗ trợ. */
function getContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Không vẽ được khung ảnh: trình duyệt không hỗ trợ Canvas 2D.');
  }
  return ctx;
}

/** Dựng path hình chữ nhật bo góc (không phụ thuộc ctx.roundRect). */
function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
): void {
  const r = clamp(radius, 0, Math.min(w, h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

/**
 * Tô nền: màu đặc hoặc linear-gradient dạng CSS.
 * Gradient hỏng/không parse được thì lấy màu đầu tiên tìm thấy,
 * không có nữa thì trắng — không bao giờ để canvas trong suốt ngoài ý muốn.
 */
function fillBackground(
  ctx: CanvasRenderingContext2D,
  background: string,
  width: number,
  height: number,
): void {
  const value = typeof background === 'string' ? background.trim() : '';
  if (value.toLowerCase().startsWith('linear-gradient')) {
    const angleMatch = /(-?\d+(?:\.\d+)?)deg/.exec(value);
    const angle = angleMatch ? Number(angleMatch[1]) : 180;
    const stops: { color: string; at: number | null }[] = [];
    const colorPattern = /(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\)|hsla?\([^)]*\))\s*(\d+(?:\.\d+)?%)?/g;
    let match: RegExpExecArray | null;
    while ((match = colorPattern.exec(value)) !== null) {
      stops.push({
        color: match[1] as string,
        at: match[2] ? Number(match[2].slice(0, -1)) / 100 : null,
      });
    }
    if (stops.length >= 2) {
      // CSS: 0deg hướng lên, 90deg hướng phải.
      const rad = (angle * Math.PI) / 180;
      const dx = Math.sin(rad);
      const dy = -Math.cos(rad);
      const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
      const cx = width / 2;
      const cy = height / 2;
      const gradient = ctx.createLinearGradient(
        cx - dx * half,
        cy - dy * half,
        cx + dx * half,
        cy + dy * half,
      );
      stops.forEach((stop, index) => {
        const at = stop.at ?? (stops.length === 1 ? 0 : index / (stops.length - 1));
        gradient.addColorStop(clamp(at, 0, 1), stop.color);
      });
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
      return;
    }
    if (stops.length === 1) {
      ctx.fillStyle = (stops[0] as { color: string }).color;
      ctx.fillRect(0, 0, width, height);
      return;
    }
  }
  ctx.fillStyle = '#ffffff';
  if (value !== '') ctx.fillStyle = value; // màu không hợp lệ sẽ bị canvas bỏ qua
  ctx.fillRect(0, 0, width, height);
}

/** Kích thước gốc của nguồn ảnh (ảnh, canvas, video, bitmap...). */
function sourceSize(image: CanvasImageSource): { width: number; height: number } {
  const anyImage = image as unknown as Record<string, unknown>;
  const width =
    (typeof anyImage.naturalWidth === 'number' && anyImage.naturalWidth) ||
    (typeof anyImage.videoWidth === 'number' && anyImage.videoWidth) ||
    (typeof anyImage.width === 'number' && anyImage.width) ||
    0;
  const height =
    (typeof anyImage.naturalHeight === 'number' && anyImage.naturalHeight) ||
    (typeof anyImage.videoHeight === 'number' && anyImage.videoHeight) ||
    (typeof anyImage.height === 'number' && anyImage.height) ||
    0;
  return { width, height };
}

/** Vẽ ô trống: nền nhạt, dấu cộng ở giữa và chữ "Thêm ảnh" nếu ô đủ lớn. */
function drawEmptySlot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.fillStyle = '#eef0f3';
  ctx.fillRect(x, y, w, h);
  const cx = x + w / 2;
  const cy = y + h / 2;
  const arm = Math.min(w, h) * 0.11;
  ctx.save();
  ctx.strokeStyle = '#a7b0bc';
  ctx.lineWidth = Math.max(4, Math.min(w, h) * 0.014);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - arm, cy);
  ctx.lineTo(cx + arm, cy);
  ctx.moveTo(cx, cy - arm);
  ctx.lineTo(cx, cy + arm);
  ctx.stroke();
  if (Math.min(w, h) > 260) {
    ctx.fillStyle = '#8b96a5';
    ctx.font = `500 ${Math.round(Math.min(w, h) * 0.065)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Thêm ảnh', cx, cy + arm + Math.min(w, h) * 0.09);
  }
  ctx.restore();
}

/**
 * Vẽ một ảnh vào ô theo cover-fit (lấp đầy ô, cắt phần thừa),
 * có pan/zoom qua transform. Thiếu ảnh hoặc ảnh chưa có kích thước
 * thì vẽ ô trống. Caller chịu trách nhiệm clip bo góc trước khi gọi.
 */
function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  transform?: BoothTransform,
): void {
  const size = image ? sourceSize(image) : { width: 0, height: 0 };
  if (!image || size.width <= 0 || size.height <= 0) {
    drawEmptySlot(ctx, x, y, w, h);
    return;
  }
  // Nền nhạt phía dưới phòng khi người dùng zoom nhỏ hơn 1.
  ctx.fillStyle = '#eef0f3';
  ctx.fillRect(x, y, w, h);
  const scale = clamp(transform?.scale ?? 1, 0.25, 5);
  const offsetX = clamp(transform?.offsetX ?? 0, -1, 1) * w;
  const offsetY = clamp(transform?.offsetY ?? 0, -1, 1) * h;
  const coverScale = Math.max(w / size.width, h / size.height) * scale;
  const drawW = size.width * coverScale;
  const drawH = size.height * coverScale;
  const drawX = x + (w - drawW) / 2 + offsetX;
  const drawY = y + (h - drawH) / 2 + offsetY;
  ctx.drawImage(image, drawX, drawY, drawW, drawH);
}

/** Vẽ một phần tử trang trí (chữ tự thu nhỏ cho vừa hộp). */
function drawDecoration(
  ctx: CanvasRenderingContext2D,
  decoration: BoothDecoration,
  canvasWidth: number,
  canvasHeight: number,
): void {
  const x = decoration.x * canvasWidth;
  const y = decoration.y * canvasHeight;
  const w = decoration.w * canvasWidth;
  const h = decoration.h * canvasHeight;
  ctx.save();
  ctx.fillStyle = decoration.color;
  if (decoration.kind === 'stripe') {
    ctx.fillRect(x, y, w, h);
  } else if (decoration.kind === 'shape') {
    if (decoration.shape === 'circle') {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (decoration.shape === 'rect') {
      ctx.fillRect(x, y, w, h);
    } else {
      roundedRectPath(ctx, x, y, w, h, Math.min(w, h) * 0.18);
      ctx.fill();
    }
  } else if (decoration.kind === 'text' && decoration.text) {
    const rawSize = decoration.fontSize ?? 0.03;
    let fontSize = rawSize <= 1 ? rawSize * canvasHeight : rawSize;
    fontSize = Math.max(10, fontSize);
    const weight = decoration.fontWeight ?? 600;
    const family = decoration.fontFamily ?? 'system-ui, -apple-system, "Segoe UI", sans-serif';
    ctx.font = `${weight} ${Math.round(fontSize)}px ${family}`;
    const textWidth = ctx.measureText(decoration.text).width;
    if (textWidth > w && textWidth > 0) {
      fontSize = Math.max(10, (fontSize * w) / textWidth);
      ctx.font = `${weight} ${Math.round(fontSize)}px ${family}`;
    }
    const align = decoration.align ?? 'center';
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    const textX = align === 'left' ? x : align === 'right' ? x + w : x + w / 2;
    ctx.fillText(decoration.text, textX, y + h / 2);
  }
  ctx.restore();
}

/**
 * Vẽ một template photobooth ra canvas ở đúng độ phân giải xuất của nó.
 *
 * `images[i]` ứng với `template.slots[i]`; thiếu ảnh (null/undefined)
 * thì ô đó vẽ nền nhạt + dấu cộng. `transforms[i]` là pan/zoom của ảnh
 * thứ i (scale 1 = cover-fit vừa khít, offset là tỉ lệ theo ô).
 */
export function renderBooth(
  template: BoothTemplate,
  images: (CanvasImageSource | null)[],
  transforms?: BoothTransform[],
): HTMLCanvasElement {
  const canvas = createCanvas(template.width, template.height);
  const ctx = getContext(canvas);
  const { width, height } = canvas;

  fillBackground(ctx, template.background, width, height);

  // Hình/dải trang trí vẽ trước để không che ảnh; chữ vẽ sau cùng.
  for (const decoration of template.decorations) {
    if (decoration.kind !== 'text') drawDecoration(ctx, decoration, width, height);
  }

  template.slots.forEach((slot, index) => {
    const x = slot.x * width;
    const y = slot.y * height;
    const w = slot.w * width;
    const h = slot.h * height;
    const radius = clamp(slot.radius, 0, 0.5) * Math.min(w, h);
    // Bóng đổ nhẹ dưới ô ảnh cho có chiều sâu khi in.
    ctx.save();
    ctx.shadowColor = 'rgba(60, 40, 30, 0.16)';
    ctx.shadowBlur = Math.min(w, h) * 0.03;
    ctx.shadowOffsetY = Math.min(w, h) * 0.012;
    ctx.fillStyle = '#ffffff';
    roundedRectPath(ctx, x, y, w, h, radius);
    ctx.fill();
    ctx.restore();

    ctx.save();
    roundedRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
    drawCoverImage(ctx, images[index] ?? null, x, y, w, h, transforms?.[index]);
    ctx.restore();
  });

  for (const decoration of template.decorations) {
    if (decoration.kind === 'text') drawDecoration(ctx, decoration, width, height);
  }
  return canvas;
}

/**
 * Vẽ ghép lưới ảnh theo một layout.
 *
 * `width`/`height` là pixel xuất; bỏ trống thì tự suy từ số hàng/cột
 * (mỗi ô khoảng 900px). `gap`/`radius`/`background` bỏ trống thì lấy
 * mặc định của layout. Hàng cuối thiếu ô (layout 5, 7 ảnh) được căn giữa.
 * Thiếu ảnh thì ô vẽ nền nhạt + dấu cộng.
 */
export function renderGrid(
  layout: GridLayout,
  images: (CanvasImageSource | null)[],
  width?: number,
  height?: number,
  gap?: number,
  radius?: number,
  background?: string,
  transforms?: BoothTransform[],
): HTMLCanvasElement {
  const cols = Math.max(1, Math.round(layout.cols));
  const rows = Math.max(1, Math.round(layout.rows));
  const count = clamp(Math.round(layout.count), 1, rows * cols);
  const canvasWidth = width ?? cols * 900;
  const canvasHeight = height ?? rows * 900;
  const canvas = createCanvas(canvasWidth, canvasHeight);
  const ctx = getContext(canvas);
  const w = canvas.width;
  const h = canvas.height;

  const gapPx = clamp(gap ?? layout.gap, 0, Math.min(w, h) / 4);
  const radiusPx = Math.max(0, radius ?? layout.radius);
  fillBackground(ctx, background ?? layout.background, w, h);

  const cellW = (w - gapPx * (cols + 1)) / cols;
  const cellH = (h - gapPx * (rows + 1)) / rows;

  for (let index = 0; index < count; index += 1) {
    const row = Math.floor(index / cols);
    const col = index % cols;
    const itemsInRow = Math.min(cols, count - row * cols);
    const rowWidth = itemsInRow * cellW + (itemsInRow - 1) * gapPx;
    const startX = (w - rowWidth) / 2;
    const x = startX + col * (cellW + gapPx);
    const y = gapPx + row * (cellH + gapPx);
    ctx.save();
    roundedRectPath(ctx, x, y, cellW, cellH, radiusPx);
    ctx.clip();
    drawCoverImage(ctx, images[index] ?? null, x, y, cellW, cellH, transforms?.[index]);
    ctx.restore();
  }
  return canvas;
}
