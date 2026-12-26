import type { FaceLandmarks } from './regions';
import type { PersonMask, PoseLandmarks } from './body';

/**
 * MewoBeauty tự host toàn bộ model + wasm MediaPipe (Apache-2.0) cùng origin,
 * để CSP `connect-src 'self'` chạy được và ảnh không rời khỏi máy.
 * File nằm trong `apps/web/public/models/` + `apps/web/public/wasm/`,
 * hash pin ghi ở docs/licenses.md.
 */
const assetUrl = (path: string): string => new URL(path, document.baseURI).toString();

export const MEDIAPIPE_WASM_URL = assetUrl('wasm/');
export const FACE_LANDMARKER_MODEL_URL = assetUrl('models/face_landmarker.task');
export const POSE_LANDMARKER_MODEL_URL = assetUrl('models/pose_landmarker_lite.task');
export const SELFIE_SEGMENTER_MODEL_URL = assetUrl('models/selfie_segmenter.tflite');

/** Dung lượng tải lần đầu (hiển thị cho người dùng trước khi tải). */
export const MODEL_SIZES_MB = { face: 3.8, pose: 5.8, segmenter: 0.3, wasm: 9 } as const;

/** Timeout cứng cho mỗi bước nhận diện — không bao giờ treo "Đang nhận diện…". */
export const DETECT_TIMEOUT_MS = 8000;

type DetectImage = ImageBitmap | HTMLCanvasElement | HTMLImageElement | ImageData;

/** Bọc promise với timeout cứng; quá hạn thì reject bằng thông báo tiếng Việt. */
export function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () =>
        reject(
          new Error(
            `${label} quá lâu (hơn ${Math.round(ms / 1000)} giây). Bạn vẫn chỉnh màu/filter được, hoặc thử ảnh rõ mặt/dáng hơn.`,
          ),
        ),
      ms,
    );
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e: unknown) => {
        clearTimeout(timer);
        reject(e instanceof Error ? e : new Error(String(e)));
      },
    );
  });
}

async function loadVision() {
  return import('@mediapipe/tasks-vision');
}

type FaceLandmarkerInstance = {
  detect: (image: DetectImage) => { faceLandmarks: { x: number; y: number; z: number }[][] };
  close: () => void;
};

let facePromise: Promise<FaceLandmarkerInstance> | null = null;

/** Tải lười MediaPipe Face Landmarker từ chính domain MewoBeauty. */
export async function loadFaceLandmarker(): Promise<FaceLandmarkerInstance> {
  if (!facePromise) {
    facePromise = (async () => {
      const vision = await loadVision();
      const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const landmarker = await vision.FaceLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: FACE_LANDMARKER_MODEL_URL, delegate: 'GPU' },
        runningMode: 'IMAGE',
        numFaces: 5,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
      });
      return landmarker as unknown as FaceLandmarkerInstance;
    })().catch((error: unknown) => {
      facePromise = null;
      throw new Error(
        `Không tải được bộ nhận diện mặt (${error instanceof Error ? error.message : String(error)}). Kiểm tra mạng rồi thử lại.`,
      );
    });
  }
  return facePromise;
}

/** Nhận diện tối đa 5 khuôn mặt; không thấy mặt trả mảng rỗng, không treo. */
export async function detectFaces(image: DetectImage): Promise<FaceLandmarks[]> {
  const landmarker = await withTimeout(
    loadFaceLandmarker(),
    DETECT_TIMEOUT_MS,
    'Tải bộ nhận diện mặt',
  );
  const result = await withTimeout(
    Promise.resolve().then(() => landmarker.detect(image)),
    DETECT_TIMEOUT_MS,
    'Nhận diện mặt',
  );
  return result.faceLandmarks.map((points) => ({ points }));
}

type PoseLandmarkerInstance = {
  detect: (image: DetectImage) => {
    landmarks: { x: number; y: number; z: number; visibility?: number }[][];
  };
  close: () => void;
};

let posePromise: Promise<PoseLandmarkerInstance> | null = null;

/** Tải lười MediaPipe Pose Landmarker lite (dáng người) từ chính domain. */
export async function loadPoseLandmarker(): Promise<PoseLandmarkerInstance> {
  if (!posePromise) {
    posePromise = (async () => {
      const vision = await loadVision();
      const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: POSE_LANDMARKER_MODEL_URL, delegate: 'GPU' },
        runningMode: 'IMAGE',
        numPoses: 1,
        outputSegmentationMasks: false,
      });
      return landmarker as unknown as PoseLandmarkerInstance;
    })().catch((error: unknown) => {
      posePromise = null;
      throw new Error(
        `Không tải được bộ nhận diện dáng người (${error instanceof Error ? error.message : String(error)}). Kiểm tra mạng rồi thử lại.`,
      );
    });
  }
  return posePromise;
}

/** Nhận diện dáng 1 người; không thấy dáng trả null. */
export async function detectPose(image: DetectImage): Promise<PoseLandmarks | null> {
  const landmarker = await withTimeout(
    loadPoseLandmarker(),
    DETECT_TIMEOUT_MS,
    'Tải bộ nhận diện dáng',
  );
  const result = await withTimeout(
    Promise.resolve().then(() => landmarker.detect(image)),
    DETECT_TIMEOUT_MS,
    'Nhận diện dáng người',
  );
  const points = result.landmarks[0];
  if (!points || points.length < 29) return null;
  return { points: points.map((p) => ({ x: p.x, y: p.y, visibility: p.visibility ?? 1 })) };
}

type ImageSegmenterInstance = {
  segment: (image: DetectImage) => {
    confidenceMasks?: {
      width: number;
      height: number;
      getAsFloat32Array: () => Float32Array;
      close: () => void;
    }[];
  };
  close: () => void;
};

let segmenterPromise: Promise<ImageSegmenterInstance> | null = null;

/** Tải lười MediaPipe Selfie Segmenter (tách người khỏi nền, ~0,3 MB). */
export async function loadSelfieSegmenter(): Promise<ImageSegmenterInstance> {
  if (!segmenterPromise) {
    segmenterPromise = (async () => {
      const vision = await loadVision();
      const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const segmenter = await vision.ImageSegmenter.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: SELFIE_SEGMENTER_MODEL_URL, delegate: 'GPU' },
        runningMode: 'IMAGE',
        outputCategoryMask: false,
        outputConfidenceMasks: true,
      });
      return segmenter as unknown as ImageSegmenterInstance;
    })().catch((error: unknown) => {
      segmenterPromise = null;
      throw new Error(
        `Không tải được bộ tách nền (${error instanceof Error ? error.message : String(error)}). Kiểm tra mạng rồi thử lại.`,
      );
    });
  }
  return segmenterPromise;
}

/**
 * Mask người (0..1) cho bảo vệ nền khi nắn dáng + xoá phông.
 * Trả null nếu không tách được — caller vẫn warp không mask / báo rõ.
 */
export async function detectPersonMask(image: DetectImage): Promise<PersonMask | null> {
  const segmenter = await withTimeout(loadSelfieSegmenter(), DETECT_TIMEOUT_MS, 'Tải bộ tách nền');
  const result = await withTimeout(
    Promise.resolve().then(() => segmenter.segment(image)),
    DETECT_TIMEOUT_MS,
    'Tách người khỏi nền',
  );
  const mask = result.confidenceMasks?.[0];
  if (!mask) return null;
  try {
    const data = new Float32Array(mask.getAsFloat32Array());
    return { width: mask.width, height: mask.height, data };
  } finally {
    mask.close();
  }
}
