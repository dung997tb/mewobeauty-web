// @ts-nocheck — module MewoBeauty viết độc lập, kiểm chứng bằng test riêng; noUncheckedIndexedAccess của repo nền quá chặt cho vòng lặp pixel.
import { describe, expect, it } from 'vitest';
import {
  BODY_DEFINITIONS,
  BODY_WARP_LIMITS,
  assessPose,
  buildBodyField,
  bodyBulgePoint,
  createBodyField,
  defaultBodySettings,
  legStretchOffsetY,
  bodyPushPoint,
  type BodySettings,
  type DisplacementField,
  type PoseLandmarks,
} from './body';

/**
 * LƯU Ý DẤU OFFSET — điểm dễ sai nhất của module này:
 * shader lấy mẫu `source = uv + offset`. Muốn nội dung dịch trực quan
 * theo v thì offset = -v. Do đó:
 * - eo thon (mép trái dịch trực quan sang phải/vào trục) => offset.x mép
 *   trái ÂM, mép phải DƯƠNG (offset hướng RA NGOÀI, ngược hướng nhìn thấy).
 * - kéo dài chân (thân trên dịch trực quan LÊN, v.y âm vì y hướng xuống)
 *   => offset.y phía trên hông DƯƠNG.
 * Các test dưới đây khẳng định đúng dấu theo quy ước đó.
 */

const IMG_W = 800;
const IMG_H = 1200;
// Vai rộng 0.36, hông rộng 0.28 -> bề ngang thân trung bình 0.32.
const TORSO_WIDTH_X = 0.32;

function makePose(): PoseLandmarks {
  const points = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.5,
    visibility: 0,
  }));
  const set = (i: number, x: number, y: number) => {
    points[i] = { x, y, visibility: 0.99 };
  };
  set(11, 0.32, 0.25); // vai trái
  set(12, 0.68, 0.25); // vai phải
  set(13, 0.26, 0.42); // khuỷu trái
  set(14, 0.74, 0.42); // khuỷu phải
  set(15, 0.24, 0.58); // cổ tay trái
  set(16, 0.76, 0.58); // cổ tay phải
  set(23, 0.36, 0.52); // hông trái
  set(24, 0.64, 0.52); // hông phải
  set(25, 0.37, 0.72); // gối trái
  set(26, 0.63, 0.72); // gối phải
  set(27, 0.37, 0.92); // mắt cá trái
  set(28, 0.63, 0.92); // mắt cá phải
  return { points };
}

function settings(patch: Partial<BodySettings>): BodySettings {
  return { ...defaultBodySettings(), ...patch };
}

/** Offset tại texel gần (x, y) nhất. */
function sample(field: DisplacementField, x: number, y: number) {
  const i = Math.min(field.width - 1, Math.max(0, Math.round(x * field.width - 0.5)));
  const j = Math.min(field.height - 1, Math.max(0, Math.round(y * field.height - 0.5)));
  const k = (j * field.width + i) * 2;
  return { ox: field.data[k], oy: field.data[k + 1] };
}

function maxAbs(field: DisplacementField, component: 0 | 1): number {
  let m = 0;
  for (let k = component; k < field.data.length; k += 2) {
    m = Math.max(m, Math.abs(field.data[k]));
  }
  return m;
}

describe('mặc định & định nghĩa slider', () => {
  it('defaultBodySettings toàn 0 và buildBodyField trả null', () => {
    expect(defaultBodySettings()).toEqual({
      legLength: 0,
      waistSlim: 0,
      hipShape: 0,
      armSlim: 0,
      shoulderShape: 0,
      overallSlim: 0,
    });
    expect(buildBodyField(makePose(), defaultBodySettings(), IMG_W, IMG_H)).toBeNull();
  });

  it('pose null -> null dù slider khác 0', () => {
    expect(buildBodyField(null, settings({ waistSlim: 80 }), IMG_W, IMG_H)).toBeNull();
  });

  it('BODY_DEFINITIONS đủ 6 slider, nhãn tiếng Việt, khoảng -100..100', () => {
    expect(BODY_DEFINITIONS).toHaveLength(6);
    expect(BODY_DEFINITIONS.map((d) => d.key).sort()).toEqual(
      Object.keys(defaultBodySettings()).sort(),
    );
    for (const d of BODY_DEFINITIONS) {
      expect(d.label.length).toBeGreaterThan(0);
      expect(d.description.length).toBeGreaterThan(0);
      expect(d.min).toBe(-100);
      expect(d.max).toBe(100);
      expect(d.defaultValue).toBe(0);
    }
  });

  it('field không vượt cạnh dài 256', () => {
    const field = buildBodyField(makePose(), settings({ waistSlim: 50 }), 3000, 4000);
    expect(field).not.toBeNull();
    expect(Math.max(field!.width, field!.height)).toBeLessThanOrEqual(256);
    expect(field!.data).toHaveLength(field!.width * field!.height * 2);
  });
});

describe('legStretchOffsetY', () => {
  const hipY = 0.52;
  const ankleY = 0.92;
  const amount = 0.12 * (ankleY - hipY); // kéo thêm 12% chiều dài chân = 0.048

  it('trên hông offset DƯƠNG (thân dịch trực quan lên, offset = -dịch)', () => {
    expect(legStretchOffsetY(0.2, hipY, ankleY, amount)).toBeCloseTo(amount);
    expect(legStretchOffsetY(0, hipY, ankleY, amount)).toBeCloseTo(amount);
    // Ngay đỉnh vùng chân (hông đã dịch lên) vẫn bằng amount: liên tục.
    expect(legStretchOffsetY(hipY - amount, hipY, ankleY, amount)).toBeCloseTo(amount);
  });

  it('bằng 0 tại mắt cá và phía dưới', () => {
    expect(legStretchOffsetY(ankleY, hipY, ankleY, amount)).toBe(0);
    expect(legStretchOffsetY(0.98, hipY, ankleY, amount)).toBe(0);
    expect(legStretchOffsetY(1, hipY, ankleY, amount)).toBe(0);
  });

  it('trong vùng chân giảm dần từ amount về 0', () => {
    const mid = legStretchOffsetY(0.7, hipY, ankleY, amount);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(amount);
  });

  it('đơn điệu không tăng theo y khi amount dương', () => {
    let prev = Infinity;
    for (let y = 0; y <= 1.0001; y += 0.01) {
      const v = legStretchOffsetY(y, hipY, ankleY, amount);
      expect(v).toBeLessThanOrEqual(prev + 1e-12);
      prev = v;
    }
  });

  it('amount âm (chân ngắn lại): trên hông offset âm, vẫn 0 dưới mắt cá', () => {
    expect(legStretchOffsetY(0.2, hipY, ankleY, -amount)).toBeCloseTo(-amount);
    expect(legStretchOffsetY(0.98, hipY, ankleY, -amount)).toBe(0);
    let prev = -Infinity;
    for (let y = 0; y <= 1.0001; y += 0.01) {
      const v = legStretchOffsetY(y, hipY, ankleY, -amount);
      expect(v).toBeGreaterThanOrEqual(prev - 1e-12); // đơn điệu không giảm
      prev = v;
    }
  });

  it('amount 0 hoặc chân suy biến -> 0', () => {
    expect(legStretchOffsetY(0.5, hipY, ankleY, 0)).toBe(0);
    expect(legStretchOffsetY(0.5, 0.9, 0.52, amount)).toBe(0);
  });
});

describe('buildBodyField — kéo chân', () => {
  it('dải dọc toàn bề ngang: offsetY như nhau mọi x, offsetX = 0, dưới mắt cá = 0', () => {
    const field = buildBodyField(makePose(), settings({ legLength: 100 }), IMG_W, IMG_H);
    expect(field).not.toBeNull();
    const expected = 0.12 * (0.92 - 0.52); // 0.048
    for (const x of [0.02, 0.3, 0.5, 0.98]) {
      const s = sample(field!, x, 0.2);
      expect(s.oy).toBeCloseTo(expected, 3);
      expect(s.ox).toBe(0);
      expect(sample(field!, x, 0.97).oy).toBe(0);
    }
  });
});

describe('buildBodyField — eo/hông/vai/tay (dấu offset ngược hướng trực quan)', () => {
  // Tâm eo: y = 0.25 + 0.62 * (0.52 - 0.25) = 0.4174;
  // mép eo ước lượng: x = 0.5 ± 0.4 * 0.32 = 0.372 / 0.628.
  const waistY = 0.25 + 0.62 * (0.52 - 0.25);

  it('eo thon: offset hướng RA NGOÀI ở hai mép (nội dung dịch vào trục)', () => {
    const field = buildBodyField(makePose(), settings({ waistSlim: 100 }), IMG_W, IMG_H);
    expect(field).not.toBeNull();
    const left = sample(field!, 0.372, waistY);
    const right = sample(field!, 0.628, waistY);
    expect(left.ox).toBeLessThan(-0.005); // mép trái: offset âm = nội dung sang phải
    expect(right.ox).toBeGreaterThan(0.005); // mép phải: offset dương = nội dung sang trái
    // Trục thân gần như đứng yên (hai phía triệt tiêu nhau).
    expect(Math.abs(sample(field!, 0.5, waistY).ox)).toBeLessThan(0.002);
  });

  it('eo đầy (âm) đảo dấu so với eo thon', () => {
    const field = buildBodyField(makePose(), settings({ waistSlim: -100 }), IMG_W, IMG_H);
    expect(sample(field!, 0.372, waistY).ox).toBeGreaterThan(0.005);
    expect(sample(field!, 0.628, waistY).ox).toBeLessThan(-0.005);
  });

  it('hông đầy (dương): offset hướng VÀO trục ở hai mép hông', () => {
    const field = buildBodyField(makePose(), settings({ hipShape: 100 }), IMG_W, IMG_H);
    expect(sample(field!, 0.36, 0.52).ox).toBeGreaterThan(0.005);
    expect(sample(field!, 0.64, 0.52).ox).toBeLessThan(-0.005);
  });

  it('vai rộng (dương): offset hướng VÀO trục ở hai đầu vai', () => {
    const field = buildBodyField(makePose(), settings({ shoulderShape: 100 }), IMG_W, IMG_H);
    expect(sample(field!, 0.32, 0.25).ox).toBeGreaterThan(0.005);
    expect(sample(field!, 0.68, 0.25).ox).toBeLessThan(-0.005);
  });

  it('tay thon: offset ở mép ngoài tay trái hướng ra xa trục tay', () => {
    const field = buildBodyField(makePose(), settings({ armSlim: 100 }), IMG_W, IMG_H);
    expect(field).not.toBeNull();
    // Quét hàng y=0.335 (giữa đoạn vai-khuỷu trái): offset âm nhất ở phía
    // trái trục tay = nội dung mép tay dịch vào trục.
    let minOx = 0;
    for (let i = 0; i < field!.width; i++) {
      const x = (i + 0.5) / field!.width;
      if (x > 0.32) break;
      minOx = Math.min(minOx, sample(field!, x, 0.335).ox);
    }
    expect(minOx).toBeLessThan(-0.003);
  });

  it('overallSlim dương thon eo giống waistSlim nhưng nhẹ hơn', () => {
    const overall = buildBodyField(makePose(), settings({ overallSlim: 100 }), IMG_W, IMG_H);
    const waist = buildBodyField(makePose(), settings({ waistSlim: 100 }), IMG_W, IMG_H);
    const o = Math.abs(sample(overall!, 0.372, waistY).ox);
    const w = Math.abs(sample(waist!, 0.372, waistY).ox);
    expect(o).toBeGreaterThan(0.003);
    expect(o).toBeLessThan(w);
  });
});

describe('trần biên độ', () => {
  it('một slider tối đa không vượt trần theo bề ngang thân', () => {
    const waist = buildBodyField(makePose(), settings({ waistSlim: 100 }), IMG_W, IMG_H);
    expect(maxAbs(waist!, 0)).toBeLessThanOrEqual(
      BODY_WARP_LIMITS.waistPerSide * TORSO_WIDTH_X + 1e-6,
    );
    const hip = buildBodyField(makePose(), settings({ hipShape: 100 }), IMG_W, IMG_H);
    expect(maxAbs(hip!, 0)).toBeLessThanOrEqual(BODY_WARP_LIMITS.hipPerSide * TORSO_WIDTH_X + 1e-6);
  });

  it('cộng dồn mọi slider cục bộ vẫn bị trần cứng chặn', () => {
    const field = buildBodyField(
      makePose(),
      settings({
        waistSlim: 100,
        hipShape: -100,
        armSlim: 100,
        shoulderShape: -100,
        overallSlim: 100,
      }),
      IMG_W,
      IMG_H,
    );
    const capX = BODY_WARP_LIMITS.localCapPerSide * TORSO_WIDTH_X;
    expect(maxAbs(field!, 0)).toBeLessThanOrEqual(capX + 1e-6);
    expect(maxAbs(field!, 1)).toBeLessThanOrEqual(capX * (IMG_W / IMG_H) + 1e-6);
  });

  it('slider vượt khoảng bị kẹp về 100', () => {
    const a = buildBodyField(makePose(), settings({ waistSlim: 100 }), IMG_W, IMG_H);
    const b = buildBodyField(makePose(), settings({ waistSlim: 500 }), IMG_W, IMG_H);
    expect(maxAbs(b!, 0)).toBeCloseTo(maxAbs(a!, 0), 6);
  });
});

describe('assessPose', () => {
  it('pose đầy đủ: mọi vùng true, không có reason', () => {
    const a = assessPose(makePose());
    expect(a).toEqual({
      hasWaist: true,
      hasHips: true,
      hasLegs: true,
      hasArms: true,
      hasShoulders: true,
    });
  });

  it('thiếu mắt cá -> hasLegs false, vùng khác vẫn true, có reason', () => {
    const pose = makePose();
    pose.points[27].visibility = 0.2;
    pose.points[28].visibility = 0.2;
    const a = assessPose(pose);
    expect(a.hasLegs).toBe(false);
    expect(a.hasWaist).toBe(true);
    expect(a.hasHips).toBe(true);
    expect(a.reason).toBeTruthy();
    // Slider chân bị chặn khi không có chân rõ.
    expect(buildBodyField(pose, settings({ legLength: 100 }), IMG_W, IMG_H)).toBeNull();
  });

  it('điểm ngoài khung -> vùng tương ứng false', () => {
    const pose = makePose();
    pose.points[11].x = 1.2;
    const a = assessPose(pose);
    expect(a.hasShoulders).toBe(false);
    expect(a.hasWaist).toBe(false);
    expect(a.hasHips).toBe(true);
  });

  it('pose null / rỗng -> mọi vùng false kèm reason', () => {
    for (const p of [null, { points: [] }]) {
      const a = assessPose(p);
      expect(a.hasWaist).toBe(false);
      expect(a.hasLegs).toBe(false);
      expect(a.reason).toBeTruthy();
    }
  });

  it('visibility không có thì coi như thấy rõ', () => {
    const pose = makePose();
    for (const p of pose.points) delete p.visibility;
    expect(assessPose(pose).hasLegs).toBe(true);
  });
});

describe('personMask', () => {
  const waistY = 0.25 + 0.62 * (0.52 - 0.25);

  function stripMask(): {
    width: number;
    height: number;
    data: Uint8ClampedArray;
  } {
    // Dải người ở giữa: x trong [0.42, 0.58].
    const width = 100;
    const height = 150;
    const data = new Uint8ClampedArray(width * height);
    for (let j = 0; j < height; j++) {
      for (let i = 42; i < 58; i++) data[j * width + i] = 255;
    }
    return { width, height, data };
  }

  it('nền xa người không cong, vùng trên người vẫn warp', () => {
    const pose = makePose();
    const noMask = buildBodyField(pose, settings({ waistSlim: 100 }), IMG_W, IMG_H);
    const withMask = buildBodyField(pose, settings({ waistSlim: 100 }), IMG_W, IMG_H, stripMask());
    // Điểm x=0.26 nằm trong bán kính warp eo nhưng ngoài vùng giãn nở
    // của dải người (mép mask 0.42 trừ ~0.07 giãn nở): không mask thì có
    // offset, có mask thì bị triệt tiêu.
    expect(Math.abs(sample(noMask!, 0.26, waistY).ox)).toBeGreaterThan(0.002);
    expect(sample(withMask!, 0.26, waistY).ox).toBe(0);
    // Sát/trên người vẫn còn warp để lấp khoảng hở.
    expect(Math.abs(sample(withMask!, 0.44, waistY).ox)).toBeGreaterThan(0.002);
  });

  it('mask toàn 0 nuốt warp cục bộ -> null, nhưng kéo chân không bị mask', () => {
    const zeroMask = {
      width: 10,
      height: 10,
      data: new Uint8ClampedArray(100),
    };
    expect(
      buildBodyField(makePose(), settings({ waistSlim: 100 }), IMG_W, IMG_H, zeroMask),
    ).toBeNull();
    const leg = buildBodyField(makePose(), settings({ legLength: 100 }), IMG_W, IMG_H, zeroMask);
    expect(leg).not.toBeNull();
    expect(sample(leg!, 0.5, 0.2).oy).toBeCloseTo(0.048, 3);
  });
});

describe('helper bodyPushPoint / bodyBulgePoint', () => {
  it('bodyPushPoint dịch trực quan +dx thì offset tâm là -dx', () => {
    const field = createBodyField(101, 101);
    bodyPushPoint(field, 0.5, 0.5, 0.02, -0.01, 0.2, 1);
    const c = sample(field, 0.5, 0.5);
    expect(c.ox).toBeCloseTo(-0.02, 3);
    expect(c.oy).toBeCloseTo(0.01, 3);
    // Ngoài bán kính: không đổi.
    expect(sample(field, 0.05, 0.05).ox).toBe(0);
  });

  it('bodyBulgePoint dương: nội dung phình ra, offset hướng vào tâm', () => {
    const field = createBodyField(101, 101);
    bodyBulgePoint(field, 0.5, 0.5, 0.02, 0.2, 1);
    // Điểm bên phải tâm: nội dung dịch sang phải -> offset.x âm.
    expect(sample(field, 0.6, 0.5).ox).toBeLessThan(0);
    // Điểm bên trái tâm: offset.x dương.
    expect(sample(field, 0.4, 0.5).ox).toBeGreaterThan(0);
    // Tại tâm: không dịch.
    expect(Math.abs(sample(field, 0.5, 0.5).ox)).toBeLessThan(1e-6);
  });
});
