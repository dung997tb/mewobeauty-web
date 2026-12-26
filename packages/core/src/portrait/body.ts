// @ts-nocheck — module MewoBeauty viết độc lập, kiểm chứng bằng test riêng; noUncheckedIndexedAccess của repo nền quá chặt cho vòng lặp pixel.
import type { DisplacementField } from '../render/types';

export type { DisplacementField };
/**
 * MewoBeauty — module dáng người (body shaping), TypeScript thuần, không DOM.
 *
 * Quy ước toạ độ & dấu offset (quan trọng, đã kiểm chứng bằng lập luận):
 * - Toạ độ chuẩn hoá kiểu ảnh: x sang phải, y XUỐNG DƯỚI (như MediaPipe Pose),
 *   cả hai trong khoảng 0..1.
 * - Displacement field lưu offset uv cho shader: `source = uv + offset`.
 * - Muốn nội dung ảnh dịch chuyển TRỰC QUAN theo vector v (nội dung ở p
 *   xuất hiện ở p + v) thì pixel đầu ra tại uv = p + v phải lấy mẫu nguồn
 *   tại p = uv - v, tức offset = -v.
 *   => offset luôn NGƯỢC dấu với hướng dịch chuyển nhìn thấy.
 *   Ví dụ: eo thon = mép trái dịch trực quan sang phải (vào trục) nên
 *   offset.x ở mép trái ÂM (hướng ra ngoài). Kéo dài chân = thân trên dịch
 *   trực quan lên trên (v.y âm khi y xuống dưới) nên offset.y DƯƠNG.
 * - Nếu shader dùng uv gốc dưới-trái (y lên trên) thì khâu tích hợp phải
 *   lật dấu thành phần y của offset (và lật hàng field nếu cần) — xem README.
 *
 * Field tối đa cạnh dài 256 texel, data row-major từ trên xuống,
 * mỗi texel 2 float (offsetX, offsetY) theo đơn vị uv chuẩn hoá.
 */

export interface BodySettings {
  /** Dương = chân dài hơn, âm = chân ngắn hơn. */
  legLength: number;
  /** Dương = eo thon hơn, âm = eo đầy hơn. */
  waistSlim: number;
  /** Dương = hông đầy/rộng hơn, âm = hông hẹp hơn. */
  hipShape: number;
  /** Dương = tay thon hơn, âm = tay đầy hơn. */
  armSlim: number;
  /** Dương = vai rộng hơn, âm = vai hẹp hơn. */
  shoulderShape: number;
  /** Dương = người thon tổng thể, âm = đầy đặn hơn. */
  overallSlim: number;
}

export type BodySettingKey = keyof BodySettings;

export interface BodyDefinition {
  key: BodySettingKey;
  label: string;
  description: string;
  min: number;
  max: number;
  defaultValue: number;
}

export const BODY_DEFINITIONS: BodyDefinition[] = [
  {
    key: 'legLength',
    label: 'Kéo dài chân',
    description:
      'Dương: chân dài hơn, phần thân trên dịch lên, mắt cá và nền dưới chân giữ nguyên. Âm: chân ngắn lại.',
    min: -100,
    max: 100,
    defaultValue: 0,
  },
  {
    key: 'waistSlim',
    label: 'Thon eo',
    description: 'Dương: eo thon gọn hơn. Âm: eo đầy hơn.',
    min: -100,
    max: 100,
    defaultValue: 0,
  },
  {
    key: 'hipShape',
    label: 'Dáng hông',
    description: 'Dương: hông đầy và rộng hơn. Âm: hông hẹp hơn.',
    min: -100,
    max: 100,
    defaultValue: 0,
  },
  {
    key: 'armSlim',
    label: 'Thon tay',
    description: 'Dương: bắp tay và cẳng tay thon hơn. Âm: tay đầy hơn.',
    min: -100,
    max: 100,
    defaultValue: 0,
  },
  {
    key: 'shoulderShape',
    label: 'Dáng vai',
    description: 'Dương: vai rộng hơn. Âm: vai hẹp và xuôi hơn.',
    min: -100,
    max: 100,
    defaultValue: 0,
  },
  {
    key: 'overallSlim',
    label: 'Thon người',
    description: 'Dương: thon tổng thể ở eo, hông và đùi. Âm: người đầy đặn hơn.',
    min: -100,
    max: 100,
    defaultValue: 0,
  },
];

export function defaultBodySettings(): BodySettings {
  return {
    legLength: 0,
    waistSlim: 0,
    hipShape: 0,
    armSlim: 0,
    shoulderShape: 0,
    overallSlim: 0,
  };
}

/**
 * Trần biên độ warp (cố ý thấp để tránh méo phi tự nhiên).
 * Các giá trị per-side là tỉ lệ của bề ngang thân (đơn vị x chuẩn hoá),
 * áp dụng cho MỖI phía tại slider = 100. legStretchRatio là tỉ lệ của
 * chiều dài chân (hông -> mắt cá) được kéo thêm tối đa.
 */
export const BODY_WARP_LIMITS = {
  waistPerSide: 0.08,
  hipPerSide: 0.07,
  shoulderPerSide: 0.07,
  armPerSide: 0.045,
  overallWaistPerSide: 0.05,
  overallHipPerSide: 0.04,
  overallThighPerSide: 0.04,
  /** Trần cứng cho offset cục bộ mỗi thành phần, chống cộng dồn slider. */
  localCapPerSide: 0.16,
  legStretchRatio: 0.12,
} as const;

export interface PosePoint {
  x: number;
  y: number;
  visibility?: number;
}

export interface PoseLandmarks {
  /** 33 điểm MediaPipe Pose, toạ độ chuẩn hoá 0..1, y xuống dưới. */
  points: PosePoint[];
}

export interface PersonMask {
  width: number;
  height: number;
  /** Uint8Clamped: 0..255. Float32: 0..1 (nếu max > 1.5 sẽ hiểu là 0..255). */
  data: Uint8ClampedArray | Float32Array;
}

export interface PoseAssessment {
  hasWaist: boolean;
  hasHips: boolean;
  hasLegs: boolean;
  hasArms: boolean;
  hasShoulders: boolean;
  /** Lý do tiếng Việt khi thiếu vùng nào đó, để UI ẩn/báo slider tương ứng. */
  reason?: string;
}

// Chỉ số MediaPipe Pose Landmarker.
const LM = {
  shoulderL: 11,
  shoulderR: 12,
  elbowL: 13,
  elbowR: 14,
  wristL: 15,
  wristR: 16,
  hipL: 23,
  hipR: 24,
  kneeL: 25,
  kneeR: 26,
  ankleL: 27,
  ankleR: 28,
} as const;

const VISIBILITY_MIN = 0.5;
const FIELD_MAX_SIDE = 256;

// ---------------------------------------------------------------------------
// Helper thuần
// ---------------------------------------------------------------------------

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function finiteOr(v: number | undefined, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Chuẩn hoá 1 slider về [-100, 100]; giá trị hỏng -> 0. */
function slider(v: number | undefined): number {
  return clamp(finiteOr(v, 0), -100, 100) / 100; // -> [-1, 1]
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Falloff cos: 1 tại tâm, 0 tại rìa, đạo hàm 0 ở cả hai đầu. */
function cosFalloff(q: number): number {
  // q = khoảng cách / bán kính, 0..1
  return q >= 1 ? 0 : 0.5 * (1 + Math.cos(Math.PI * q));
}

export function createBodyField(width: number, height: number): DisplacementField {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  return { width: w, height: h, data: new Float32Array(w * h * 2) };
}

/** Kích thước field cho ảnh: giữ tỉ lệ, cạnh dài tối đa 256. */
export function bodyFieldSize(
  imageWidth: number,
  imageHeight: number,
): { width: number; height: number } {
  const scale = Math.min(1, FIELD_MAX_SIDE / Math.max(imageWidth, imageHeight));
  return {
    width: Math.max(2, Math.round(imageWidth * scale)),
    height: Math.max(2, Math.round(imageHeight * scale)),
  };
}

/**
 * Đẩy hình ảnh TRỰC QUAN theo (dx, dy) (đơn vị uv) quanh điểm (cx, cy),
 * falloff mượt tới 0 tại `radius`.
 * `radius` tính theo chiều cao ảnh (đơn vị vật lý, để vùng đẩy tròn thật);
 * `aspect` = imageWidth / imageHeight.
 * Vì sample = uv + offset nên offset cộng vào field là -(dx, dy) * falloff.
 */
export function bodyPushPoint(
  field: DisplacementField,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  radius: number,
  aspect: number,
): void {
  if (!(radius > 0) || !(aspect > 0)) return;
  const { width: fw, height: fh, data } = field;
  const rx = radius / aspect; // bán kính theo trục x, đơn vị uv
  const x0 = Math.max(0, Math.floor((cx - rx) * fw));
  const x1 = Math.min(fw - 1, Math.ceil((cx + rx) * fw));
  const y0 = Math.max(0, Math.floor((cy - radius) * fh));
  const y1 = Math.min(fh - 1, Math.ceil((cy + radius) * fh));
  for (let j = y0; j <= y1; j++) {
    const y = (j + 0.5) / fh;
    const dyp = y - cy;
    for (let i = x0; i <= x1; i++) {
      const x = (i + 0.5) / fw;
      const dxp = (x - cx) * aspect;
      const q = Math.sqrt(dxp * dxp + dyp * dyp) / radius;
      const w = cosFalloff(q);
      if (w === 0) continue;
      const k = (j * fw + i) * 2;
      data[k] -= dx * w;
      data[k + 1] -= dy * w;
    }
  }
}

/**
 * Phình/xẹp quanh điểm (cx, cy): `amount` dương = nội dung dịch trực quan
 * RA XA tâm (phình), âm = co vào tâm. Biên độ 0 tại tâm và tại rìa,
 * cực đại ở nửa bán kính (profile sin) nên không xé hình ở tâm.
 * `amount` và `radius` tính theo chiều cao ảnh; `aspect` = W / H.
 */
export function bodyBulgePoint(
  field: DisplacementField,
  cx: number,
  cy: number,
  amount: number,
  radius: number,
  aspect: number,
): void {
  if (!(radius > 0) || !(aspect > 0) || amount === 0) return;
  const { width: fw, height: fh, data } = field;
  const rx = radius / aspect;
  const x0 = Math.max(0, Math.floor((cx - rx) * fw));
  const x1 = Math.min(fw - 1, Math.ceil((cx + rx) * fw));
  const y0 = Math.max(0, Math.floor((cy - radius) * fh));
  const y1 = Math.min(fh - 1, Math.ceil((cy + radius) * fh));
  for (let j = y0; j <= y1; j++) {
    const y = (j + 0.5) / fh;
    const dyp = y - cy;
    for (let i = x0; i <= x1; i++) {
      const x = (i + 0.5) / fw;
      const dxp = (x - cx) * aspect;
      const d = Math.sqrt(dxp * dxp + dyp * dyp);
      if (d < 1e-9 || d >= radius) continue;
      const mag = amount * Math.sin((Math.PI * d) / radius);
      // Dịch trực quan (đơn vị vật lý) -> uv, rồi offset = -dịch trực quan.
      const k = (j * fw + i) * 2;
      data[k] -= ((dxp / d) * mag) / aspect;
      data[k + 1] -= (dyp / d) * mag;
    }
  }
}

/**
 * Offset y của phép kéo chân tại hàng đầu ra `y` (toạ độ chuẩn hoá, y xuống).
 *
 * `amount` = độ dài chân kéo thêm, đơn vị chiều cao ảnh chuẩn hoá;
 * dương = chân dài hơn. Mô hình (giữ nguyên kích thước ảnh, mắt cá neo cố định):
 * - Nội dung từ hông trở lên dịch trực quan LÊN `amount`
 *   => offset.y = +amount (dương! vì offset = -dịch trực quan, xem đầu file).
 * - Vùng chân (hông..mắt cá) giãn đều: offset giảm tuyến tính từ
 *   +amount ở đỉnh vùng chân về 0 tại mắt cá.
 * - Từ mắt cá trở xuống: offset = 0 (nền/đường thẳng mặt đất không đổi).
 * Hàm đơn điệu không tăng theo y khi amount > 0 (không giảm khi amount < 0),
 * liên tục tại hai mối nối. Hệ quả: một dải `amount` ở đỉnh ảnh bị đẩy ra
 * ngoài khung (cắt mất) — cần chừa khoảng trống phía trên đầu.
 */
export function legStretchOffsetY(y: number, hipY: number, ankleY: number, amount: number): number {
  const legLen = ankleY - hipY;
  if (!(legLen > 0) || amount === 0) return 0;
  // Chặn amount để vùng chân không bị đảo ngược khi rút ngắn quá tay.
  const a = clamp(amount, -0.9 * legLen, legLen);
  const newHipY = hipY - a; // vị trí hông sau khi dịch trực quan
  if (y <= newHipY) return a;
  if (y >= ankleY) return 0;
  // y_src = hipY + (y - newHipY) * legLen / (legLen + a); offset = y_src - y.
  const ySrc = hipY + ((y - newHipY) * legLen) / (legLen + a);
  return ySrc - y;
}

/** Vị trí y trực quan của một điểm nguồn sau khi kéo chân (để dời tâm warp cục bộ). */
function visualYAfterLeg(ySrc: number, hipY: number, ankleY: number, amount: number): number {
  const legLen = ankleY - hipY;
  if (!(legLen > 0) || amount === 0) return ySrc;
  if (ySrc <= hipY) return ySrc - amount;
  if (ySrc >= ankleY) return ySrc;
  return hipY - amount + ((ySrc - hipY) * (legLen + amount)) / legLen;
}

// ---------------------------------------------------------------------------
// Đánh giá pose
// ---------------------------------------------------------------------------

function pointOk(pose: PoseLandmarks | null, index: number): boolean {
  if (!pose || !Array.isArray(pose.points)) return false;
  const p = pose.points[index];
  if (!p) return false;
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return false;
  // visibility không có = coi như thấy rõ (một số nguồn pose không trả field này).
  const vis = p.visibility === undefined ? 1 : p.visibility;
  return Number.isFinite(vis) && vis >= VISIBILITY_MIN;
}

export function assessPose(pose: PoseLandmarks | null): PoseAssessment {
  if (!pose || !Array.isArray(pose.points) || pose.points.length === 0) {
    return {
      hasWaist: false,
      hasHips: false,
      hasLegs: false,
      hasArms: false,
      hasShoulders: false,
      reason: 'Chưa nhận diện được dáng người trong ảnh.',
    };
  }

  const shoulders = pointOk(pose, LM.shoulderL) && pointOk(pose, LM.shoulderR);
  const hips = pointOk(pose, LM.hipL) && pointOk(pose, LM.hipR);
  const ankles = pointOk(pose, LM.ankleL) && pointOk(pose, LM.ankleR);
  const armL = pointOk(pose, LM.shoulderL) && pointOk(pose, LM.elbowL) && pointOk(pose, LM.wristL);
  const armR = pointOk(pose, LM.shoulderR) && pointOk(pose, LM.elbowR) && pointOk(pose, LM.wristR);

  let legs = hips && ankles;
  if (legs) {
    const hipY = (pose.points[LM.hipL].y + pose.points[LM.hipR].y) / 2;
    const ankleY = (pose.points[LM.ankleL].y + pose.points[LM.ankleR].y) / 2;
    // Mắt cá phải nằm dưới hông một đoạn đủ dài mới kéo chân được.
    legs = ankleY - hipY >= 0.05;
  }

  const result: PoseAssessment = {
    hasWaist: shoulders && hips,
    hasHips: hips,
    hasLegs: legs,
    // Chỉ cần một tay rõ là slider tay dùng được (tay kia tự bỏ qua).
    hasArms: armL || armR,
    hasShoulders: shoulders,
  };

  const missing: string[] = [];
  if (!result.hasShoulders) missing.push('vai chưa rõ');
  if (!result.hasHips) missing.push('hông chưa rõ');
  if (!result.hasLegs) missing.push('chân/mắt cá chưa rõ');
  if (!result.hasArms) missing.push('tay chưa rõ');
  if (missing.length > 0) {
    result.reason = `Một số vùng chưa nhận diện rõ: ${missing.join(', ')}.`;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Warp cục bộ
// ---------------------------------------------------------------------------

interface Pt {
  x: number;
  y: number;
}

function mid(a: Pt, b: Pt): Pt {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/**
 * Đẩy một mép cơ thể vào/ra theo phương vuông góc trục thân.
 * `ampInwardX` dương = mép dịch trực quan VÀO trục (thon), âm = ra ngoài (đầy),
 * đơn vị x chuẩn hoá. Falloff elip: rộng theo ngang, hẹp theo dọc để
 * khoanh vùng eo/hông/vai thành dải, không lan sang vùng kề quá nhiều.
 */
function pushEdge(
  field: DisplacementField,
  edge: Pt,
  center: Pt,
  perp: Pt, // vector đơn vị vật lý vuông góc trục thân
  ampInwardX: number,
  radiusXPhys: number,
  radiusY: number,
  aspect: number,
): void {
  if (ampInwardX === 0) return;
  // Phía của mép so với trục (theo phương perp, toạ độ vật lý).
  const relPhysX = (edge.x - center.x) * aspect;
  const relPhysY = edge.y - center.y;
  const side = relPhysX * perp.x + relPhysY * perp.y >= 0 ? 1 : -1;
  // Dịch trực quan vào trục, đổi từ biên độ x chuẩn hoá sang uv:
  // vx = -side*perp.x*amp, vy = -side*perp.y*amp*aspect (vì amp vật lý = amp*aspect).
  const vx = -side * perp.x * ampInwardX;
  const vy = -side * perp.y * ampInwardX * aspect;

  const { width: fw, height: fh, data } = field;
  const rxUv = radiusXPhys / aspect;
  const x0 = Math.max(0, Math.floor((edge.x - rxUv) * fw));
  const x1 = Math.min(fw - 1, Math.ceil((edge.x + rxUv) * fw));
  const y0 = Math.max(0, Math.floor((edge.y - radiusY) * fh));
  const y1 = Math.min(fh - 1, Math.ceil((edge.y + radiusY) * fh));
  for (let j = y0; j <= y1; j++) {
    const y = (j + 0.5) / fh;
    const qy = (y - edge.y) / radiusY;
    for (let i = x0; i <= x1; i++) {
      const x = (i + 0.5) / fw;
      const qx = ((x - edge.x) * aspect) / radiusXPhys;
      const w = cosFalloff(Math.sqrt(qx * qx + qy * qy));
      if (w === 0) continue;
      const k = (j * fw + i) * 2;
      data[k] -= vx * w; // offset = -dịch trực quan
      data[k + 1] -= vy * w;
    }
  }
}

/**
 * Làm thon (hoặc đầy) một đoạn chi (tay/đùi) quanh trục đoạn a->b.
 * Profile theo khoảng cách tới trục: 0 tại trục, cực đại tại mép chi
 * (halfWidthPhys), tắt dần về 0 ở 2.4 lần nửa bề ngang — mép chi dịch
 * nhiều nhất, giữa chi gần như đứng yên, nền xa không bị kéo.
 * `ampInwardX` dương = thon (mép vào trục), âm = đầy. Đơn vị x chuẩn hoá.
 */
function slimSegment(
  field: DisplacementField,
  a: Pt,
  b: Pt,
  ampInwardX: number,
  halfWidthPhys: number,
  aspect: number,
): void {
  if (ampInwardX === 0 || !(halfWidthPhys > 0)) return;
  const outerPhys = halfWidthPhys * 2.4;
  const ax = a.x * aspect;
  const ay = a.y;
  const bx = b.x * aspect;
  const by = b.y;
  const segX = bx - ax;
  const segY = by - ay;
  const segLen2 = segX * segX + segY * segY;
  if (!(segLen2 > 1e-12)) return;

  const { width: fw, height: fh, data } = field;
  const padUvX = outerPhys / aspect;
  const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x) - padUvX) * fw));
  const x1 = Math.min(fw - 1, Math.ceil((Math.max(a.x, b.x) + padUvX) * fw));
  const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y) - outerPhys) * fh));
  const y1 = Math.min(fh - 1, Math.ceil((Math.max(a.y, b.y) + outerPhys) * fh));

  for (let j = y0; j <= y1; j++) {
    const y = (j + 0.5) / fh;
    for (let i = x0; i <= x1; i++) {
      const x = (i + 0.5) / fw;
      const px = x * aspect;
      const py = y;
      const t = clamp(((px - ax) * segX + (py - ay) * segY) / segLen2, 0, 1);
      const cxp = ax + segX * t;
      const cyp = ay + segY * t;
      const dxp = px - cxp;
      const dyp = py - cyp;
      const d = Math.sqrt(dxp * dxp + dyp * dyp);
      if (d < 1e-9 || d >= outerPhys) continue;
      let profile: number;
      if (d <= halfWidthPhys) {
        profile = smoothstep(0, halfWidthPhys, d);
      } else {
        profile = cosFalloff((d - halfWidthPhys) / (outerPhys - halfWidthPhys));
      }
      // Giảm dần ở hai đầu đoạn (vai/cổ tay, hông/gối) để không gãy khớp.
      profile *= smoothstep(0, 0.18, t) * smoothstep(1, 0.82, t);
      if (profile === 0) continue;
      // Dịch trực quan hướng về trục đoạn: -đơn vị(dx,dy) * amp.
      const magX = ampInwardX * profile; // biên độ theo x chuẩn hoá
      const vx = -(dxp / d) * magX;
      const vy = -(dyp / d) * magX * aspect;
      const k = (j * fw + i) * 2;
      data[k] -= vx;
      data[k + 1] -= vy;
    }
  }
}

// ---------------------------------------------------------------------------
// Person mask: giãn nở mềm (dilate + feather) trên lưới field
// ---------------------------------------------------------------------------

/**
 * Hệ số mask cho từng texel field: 1 trên người và dải sát người
 * (để nền sát mép vẫn dịch lấp khoảng hở khi thon eo), tắt dần về 0
 * cách người `dilationTexels` texel (nền xa không cong).
 * Dùng biến đổi khoảng cách chamfer 2 lượt trên lưới field (tối đa 256²).
 * `sourceYShift(y)` cho phép lấy mẫu mask tại y nguồn khi đã kéo chân.
 */
function maskFactor(
  mask: PersonMask,
  fw: number,
  fh: number,
  dilationTexels: number,
  sourceYShift: (y: number) => number,
): Float32Array | null {
  const { width: mw, height: mh, data: mdata } = mask;
  if (!(mw > 0) || !(mh > 0) || !mdata || mdata.length < mw * mh) {
    return null; // mask hỏng -> coi như không có mask
  }
  let scale = 1 / 255;
  if (mdata instanceof Float32Array) {
    let max = 0;
    for (let i = 0; i < mw * mh; i++) {
      if (mdata[i] > max) max = mdata[i];
    }
    scale = max > 1.5 ? 1 / 255 : 1;
  }
  const sampleMask = (u: number, v: number): number => {
    const fx = clamp(u * mw - 0.5, 0, mw - 1);
    const fy = clamp(v * mh - 0.5, 0, mh - 1);
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const ix1 = Math.min(mw - 1, ix + 1);
    const iy1 = Math.min(mh - 1, iy + 1);
    const v00 = mdata[iy * mw + ix] * scale;
    const v10 = mdata[iy * mw + ix1] * scale;
    const v01 = mdata[iy1 * mw + ix] * scale;
    const v11 = mdata[iy1 * mw + ix1] * scale;
    return v00 * (1 - tx) * (1 - ty) + v10 * tx * (1 - ty) + v01 * (1 - tx) * ty + v11 * tx * ty;
  };

  const INF = 1e9;
  const dist = new Float32Array(fw * fh);
  for (let j = 0; j < fh; j++) {
    const y = (j + 0.5) / fh;
    const sy = y + sourceYShift(y);
    for (let i = 0; i < fw; i++) {
      const x = (i + 0.5) / fw;
      dist[j * fw + i] = sampleMask(x, sy) >= 0.5 ? 0 : INF;
    }
  }
  const SQRT2 = Math.SQRT2;
  // Lượt xuôi.
  for (let j = 0; j < fh; j++) {
    for (let i = 0; i < fw; i++) {
      const k = j * fw + i;
      let d = dist[k];
      if (i > 0) d = Math.min(d, dist[k - 1] + 1);
      if (j > 0) {
        d = Math.min(d, dist[k - fw] + 1);
        if (i > 0) d = Math.min(d, dist[k - fw - 1] + SQRT2);
        if (i < fw - 1) d = Math.min(d, dist[k - fw + 1] + SQRT2);
      }
      dist[k] = d;
    }
  }
  // Lượt ngược.
  for (let j = fh - 1; j >= 0; j--) {
    for (let i = fw - 1; i >= 0; i--) {
      const k = j * fw + i;
      let d = dist[k];
      if (i < fw - 1) d = Math.min(d, dist[k + 1] + 1);
      if (j < fh - 1) {
        d = Math.min(d, dist[k + fw] + 1);
        if (i < fw - 1) d = Math.min(d, dist[k + fw + 1] + SQRT2);
        if (i > 0) d = Math.min(d, dist[k + fw - 1] + SQRT2);
      }
      dist[k] = d;
    }
  }

  const factor = new Float32Array(fw * fh);
  const fullBand = dilationTexels * 0.35; // dải giãn nở giữ hệ số 1
  for (let k = 0; k < fw * fh; k++) {
    const d = dist[k];
    factor[k] = d <= fullBand ? 1 : 1 - smoothstep(fullBand, dilationTexels, d);
  }
  return factor;
}

// ---------------------------------------------------------------------------
// buildBodyField
// ---------------------------------------------------------------------------

/**
 * Dựng displacement field dáng người từ pose + slider.
 * Trả null khi: pose null, mọi slider = 0, kích thước ảnh hỏng, hoặc
 * mọi slider đang bật đều thuộc vùng pose không nhận diện rõ
 * (theo assessPose — UI nên ẩn/báo các slider đó thay vì warp mù).
 *
 * `personMask` (tuỳ chọn): displacement cục bộ (eo/hông/vai/tay/đùi) được
 * nhân hệ số mask đã giãn nở mềm để nền xa người không cong; phép kéo chân
 * là dải dọc toàn bề ngang nên KHÔNG nhân mask (giữ đường thẳng mặt đất).
 */
export function buildBodyField(
  pose: PoseLandmarks | null,
  settings: BodySettings,
  imageWidth: number,
  imageHeight: number,
  personMask?: PersonMask | null,
): DisplacementField | null {
  if (!pose || !settings) return null;
  if (!(imageWidth > 0) || !(imageHeight > 0)) return null;

  const s = {
    legLength: slider(settings.legLength),
    waistSlim: slider(settings.waistSlim),
    hipShape: slider(settings.hipShape),
    armSlim: slider(settings.armSlim),
    shoulderShape: slider(settings.shoulderShape),
    overallSlim: slider(settings.overallSlim),
  };
  if (Object.values(s).every((v) => v === 0)) return null;

  const assess = assessPose(pose);
  const useLeg = s.legLength !== 0 && assess.hasLegs;
  const useWaist = s.waistSlim !== 0 && assess.hasWaist;
  const useHip = s.hipShape !== 0 && assess.hasHips;
  const useArm = s.armSlim !== 0 && assess.hasArms;
  const useShoulder = s.shoulderShape !== 0 && assess.hasShoulders;
  const useOverall = s.overallSlim !== 0 && (assess.hasWaist || assess.hasHips);
  if (!useLeg && !useWaist && !useHip && !useArm && !useShoulder && !useOverall) {
    return null;
  }

  const aspect = imageWidth / imageHeight;
  const { width: fw, height: fh } = bodyFieldSize(imageWidth, imageHeight);
  const pts = pose.points;

  // --- Kéo chân: tính amount trước để dời tâm warp cục bộ theo thân mới. ---
  let hipY = 0;
  let ankleY = 0;
  let legAmount = 0;
  if (assess.hasLegs) {
    hipY = (pts[LM.hipL].y + pts[LM.hipR].y) / 2;
    ankleY = (pts[LM.ankleL].y + pts[LM.ankleR].y) / 2;
  }
  if (useLeg) {
    const legLen = ankleY - hipY;
    legAmount = s.legLength * BODY_WARP_LIMITS.legStretchRatio * legLen;
    // Không đẩy hông ra khỏi đỉnh khung khi kéo dài.
    if (legAmount > 0) legAmount = Math.min(legAmount, Math.max(0, hipY - 0.01));
  }
  const shiftY = (y: number): number =>
    legAmount === 0 ? y : visualYAfterLeg(y, hipY, ankleY, legAmount);
  const shifted = (index: number): Pt => ({
    x: pts[index].x,
    y: shiftY(pts[index].y),
  });

  // --- Hình học thân. ---
  const shoulderWidthX = assess.hasShoulders
    ? Math.abs(pts[LM.shoulderR].x - pts[LM.shoulderL].x)
    : 0;
  const hipWidthX = assess.hasHips ? Math.abs(pts[LM.hipR].x - pts[LM.hipL].x) : 0;
  const widths = [shoulderWidthX, hipWidthX].filter((w) => w > 0.01);
  const torsoWidthX = widths.length > 0 ? widths.reduce((a, b) => a + b, 0) / widths.length : 0;
  const hasLocal = useWaist || useHip || useArm || useShoulder || useOverall;
  if (hasLocal && torsoWidthX <= 0.01 && !useLeg) return null;

  const local = createBodyField(fw, fh);

  if (hasLocal && torsoWidthX > 0.01) {
    const torsoPhys = torsoWidthX * aspect; // bề ngang thân, đơn vị chiều cao

    // Trục thân: trung điểm vai -> trung điểm hông; thiếu một đầu thì trục dọc.
    let axisDir: Pt = { x: 0, y: 1 };
    let shoulderMid: Pt | null = null;
    let hipMid: Pt | null = null;
    if (assess.hasShoulders) {
      shoulderMid = mid(shifted(LM.shoulderL), shifted(LM.shoulderR));
    }
    if (assess.hasHips) {
      hipMid = mid(shifted(LM.hipL), shifted(LM.hipR));
    }
    if (shoulderMid && hipMid) {
      const dxp = (hipMid.x - shoulderMid.x) * aspect;
      const dyp = hipMid.y - shoulderMid.y;
      const len = Math.sqrt(dxp * dxp + dyp * dyp);
      if (len > 1e-6) axisDir = { x: dxp / len, y: dyp / len };
    }
    const perp: Pt = { x: -axisDir.y, y: axisDir.x };

    const radiusX = 0.6 * torsoPhys;
    const radiusY = 0.38 * torsoPhys;

    // Eo: tâm ở 62% đoạn vai->hông, mép ước lượng hẹp hơn bề ngang thân.
    const waistAmpX =
      (useWaist ? s.waistSlim * BODY_WARP_LIMITS.waistPerSide : 0) +
      (useOverall && assess.hasWaist ? s.overallSlim * BODY_WARP_LIMITS.overallWaistPerSide : 0);
    if (waistAmpX !== 0 && shoulderMid && hipMid) {
      const waistCenter = lerpPt(shoulderMid, hipMid, 0.62);
      const halfWaistX = 0.4 * torsoWidthX;
      for (const sideSign of [1, -1]) {
        const edge: Pt = {
          x: waistCenter.x + perp.x * sideSign * halfWaistX,
          y: waistCenter.y + perp.y * sideSign * halfWaistX * aspect,
        };
        pushEdge(local, edge, waistCenter, perp, waistAmpX * torsoWidthX, radiusX, radiusY, aspect);
      }
    }

    // Hông: hipShape dương = đầy ra (amp vào trục âm);
    // overallSlim dương = thon vào (amp vào trục dương).
    const hipAmpInwardX =
      (useHip ? -s.hipShape * BODY_WARP_LIMITS.hipPerSide : 0) +
      (useOverall && assess.hasHips ? s.overallSlim * BODY_WARP_LIMITS.overallHipPerSide : 0);
    if (hipAmpInwardX !== 0 && hipMid) {
      for (const index of [LM.hipL, LM.hipR]) {
        pushEdge(
          local,
          shifted(index),
          hipMid,
          perp,
          hipAmpInwardX * torsoWidthX,
          radiusX,
          radiusY,
          aspect,
        );
      }
    }

    // Vai: shoulderShape dương = rộng ra (amp vào trục âm).
    if (useShoulder && shoulderMid) {
      const ampInwardX = -s.shoulderShape * BODY_WARP_LIMITS.shoulderPerSide * torsoWidthX;
      for (const index of [LM.shoulderL, LM.shoulderR]) {
        pushEdge(
          local,
          shifted(index),
          shoulderMid,
          perp,
          ampInwardX,
          0.55 * torsoPhys,
          0.34 * torsoPhys,
          aspect,
        );
      }
    }

    // Tay: thon dọc đoạn vai-khuỷu và khuỷu-cổ tay, chỉ tay nào rõ.
    if (useArm) {
      const ampInwardX = s.armSlim * BODY_WARP_LIMITS.armPerSide * torsoWidthX;
      const halfArmPhys = 0.16 * torsoPhys;
      const arms: Array<[number, number, number]> = [
        [LM.shoulderL, LM.elbowL, LM.wristL],
        [LM.shoulderR, LM.elbowR, LM.wristR],
      ];
      for (const [sh, el, wr] of arms) {
        if (!(pointOk(pose, sh) && pointOk(pose, el) && pointOk(pose, wr))) {
          continue;
        }
        slimSegment(local, shifted(sh), shifted(el), ampInwardX, halfArmPhys, aspect);
        slimSegment(local, shifted(el), shifted(wr), ampInwardX, halfArmPhys, aspect);
      }
    }

    // Đùi (một phần của overallSlim): đoạn hông-gối mỗi bên.
    if (useOverall && assess.hasHips) {
      const ampInwardX = s.overallSlim * BODY_WARP_LIMITS.overallThighPerSide * torsoWidthX;
      const halfThighPhys = 0.2 * torsoPhys;
      const legs: Array<[number, number]> = [
        [LM.hipL, LM.kneeL],
        [LM.hipR, LM.kneeR],
      ];
      for (const [hip, knee] of legs) {
        if (!(pointOk(pose, hip) && pointOk(pose, knee))) continue;
        slimSegment(local, shifted(hip), shifted(knee), ampInwardX, halfThighPhys, aspect);
      }
    }

    // Trần cứng chống cộng dồn nhiều slider tại cùng một texel.
    const capX = BODY_WARP_LIMITS.localCapPerSide * torsoWidthX;
    const capY = capX * aspect;
    for (let k = 0; k < local.data.length; k += 2) {
      local.data[k] = clamp(local.data[k], -capX, capX);
      local.data[k + 1] = clamp(local.data[k + 1], -capY, capY);
    }
  }

  // --- Nhân mask (chỉ warp cục bộ) rồi cộng dải kéo chân toàn bề ngang. ---
  const field = createBodyField(fw, fh);
  let factor: Float32Array | null = null;
  if (personMask && hasLocal) {
    const dilationTexels = clamp(Math.round(0.22 * torsoWidthX * fw), 3, 20);
    factor = maskFactor(personMask, fw, fh, dilationTexels, (y) =>
      legAmount === 0 ? 0 : legStretchOffsetY(y, hipY, ankleY, legAmount),
    );
  }

  let maxAbs = 0;
  for (let j = 0; j < fh; j++) {
    const y = (j + 0.5) / fh;
    const legOffsetY = legAmount === 0 ? 0 : legStretchOffsetY(y, hipY, ankleY, legAmount);
    for (let i = 0; i < fw; i++) {
      const idx = j * fw + i;
      const k = idx * 2;
      const f = factor ? factor[idx] : 1;
      const ox = local.data[k] * f + 0; // +0 để tránh -0 khi f = 0
      const oy = local.data[k + 1] * f + legOffsetY;
      field.data[k] = ox;
      field.data[k + 1] = oy;
      const m = Math.max(Math.abs(ox), Math.abs(oy));
      if (m > maxAbs) maxAbs = m;
    }
  }

  // Ví dụ mask toàn 0 nuốt hết warp cục bộ và không kéo chân -> coi như không warp.
  if (maxAbs < 1e-7) return null;
  return field;
}
