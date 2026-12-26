# Giấy phép — MewoBeauty

MewoBeauty dùng **giấy phép hỗn hợp**: code nền fork từ upstream theo MIT, phần viết mới theo Apache-2.0, thư viện và model đi kèm theo giấy phép của từng thành phần dưới đây. Bảng này lập từ kiểm toán `package-lock.json` của upstream `alwaysnelson/photoditor-buddy` tại commit `f14e67d` (trước khi cắt); các thành phần đã cắt được liệt kê riêng ở cuối để rõ vì sao chúng không còn trong bản phát hành.

## Code của dự án

| Thành phần                                                                 | Giấy phép  | Ghi chú                                                                                                                                                                                                   |
| -------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| photoditor-buddy (upstream, nền fork)                                      | MIT        | Copyright (c) 2026 photoditor-buddy contributors. Toàn văn ở [`LICENSE`](../LICENSE); giữ nguyên copyright + permission notice khi phát hành lại. Nguồn: https://github.com/alwaysnelson/photoditor-buddy |
| Phần mới của MewoBeauty (Việt hoá, cắt cloud, tự host model, tài liệu, CI) | Apache-2.0 | Toàn văn ở [`LICENSE-APACHE`](../LICENSE-APACHE); ghi công ở [`NOTICE`](../NOTICE).                                                                                                                       |

## Thư viện chạy trong trình duyệt (runtime)

| Thành phần                                            | Phiên bản (lock upstream) | Giấy phép    |
| ----------------------------------------------------- | ------------------------- | ------------ |
| React + React DOM (`react`, `react-dom`, `scheduler`) | 19.3.0                    | MIT          |
| MediaPipe Tasks Vision (`@mediapipe/tasks-vision`)    | 1.0.1                     | Apache-2.0   |
| — phụ thuộc kéo theo: `flatbuffers`                   | 25.9.23                   | Apache-2.0   |
| — phụ thuộc kéo theo: `protobufjs` + `@protobufjs/*`  | 7.6.6                     | BSD-3-Clause |
| Lucide icons (`lucide-react`)                         | 1.47.0                    | ISC          |
| Zustand (`zustand`)                                   | 5.0.15                    | MIT          |

## Model AI tự host (chạy trên máy người dùng)

Model nhỏ được commit trong `apps/web/public/models/` và phục vụ từ cùng domain với trang web — không tải từ CDN/Hugging Face/Google khi chạy, không gửi ảnh đi đâu.

| Model                                                    | Giấy phép  |
| -------------------------------------------------------- | ---------- |
| MediaPipe Face Landmarker (nhận diện 478 điểm khuôn mặt) | Apache-2.0 |
| MediaPipe Pose Landmarker                                | Apache-2.0 |
| MediaPipe Image Segmenter                                | Apache-2.0 |

## Công cụ build (dev-only, không đóng gói vào bản phát hành)

| Thành phần                                                            | Giấy phép                                           |
| --------------------------------------------------------------------- | --------------------------------------------------- |
| Vite (`vite`, `@vitejs/plugin-react`)                                 | MIT                                                 |
| Tailwind CSS (`tailwindcss`, `@tailwindcss/vite`)                     | MIT                                                 |
| TypeScript, ESLint, Prettier, Vitest, Playwright và các plugin đi kèm | MIT / Apache-2.0 (theo từng package trong lockfile) |

Lưu ý: cây dev của upstream có chứa thành phần build-time giấy phép khác (vd `lightningcss` MPL-2.0 qua Tailwind/Vite, `caniuse-lite` CC-BY-4.0). Chúng chỉ chạy lúc build, không được vendor hay đóng gói vào `apps/web/dist`.

## Font và asset

- **Font hệ thống** (`system-ui` và font sẵn trên máy người dùng): MewoBeauty không phân phối lại file font nào, không tải Google Fonts. Sticker emoji vẽ bằng font emoji của hệ điều hành người dùng; không redistribute file glyph.
- Ảnh mẫu/screenshot của upstream không rõ nguồn đã bị loại khỏi bản public (xem mục dưới).

## Đã cắt bỏ (không còn trong MewoBeauty)

Các thành phần sau có trong upstream nhưng đã bị loại để đạt cam kết miễn phí 100% tại máy, không upload:

| Đã cắt                                                                                                                                           | Lý do                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| AI đám mây BYOK: Gemini (`generativelanguage.googleapis.com`), OpenAI (`api.openai.com`), fal.ai, Replicate + kho lưu API key trong localStorage | Upload ảnh người dùng lên bên thứ ba, cần key trả phí — trái cam kết không upload/miễn phí.                         |
| Máy chủ proxy `server/proxy` (Hono)                                                                                                              | Không còn cloud thì không cần relay; bỏ luôn bề mặt tấn công.                                                       |
| Model nặng tải ngoài: MODNet (~25 MB), BiRefNet-lite, Swin2SR (~150 MB), LaMa (~208 MB) + `@huggingface/transformers`, `onnxruntime-web`         | Tải model từ Hugging Face/jsDelivr khi chạy, dung lượng lớn, không pin hash. Chỉ giữ model MediaPipe nhỏ tự host.   |
| `sharp` + `@img/sharp-libvips-*` (**LGPL-3.0-or-later**) và `onnxruntime-node`                                                                   | Dependency phía Node của Transformers.js; cắt cùng model nặng để cây cài đặt sạch LGPL và không lọt vào bundle web. |
| Google Fonts (12 family tải từ `fonts.googleapis.com`/`fonts.gstatic.com`)                                                                       | Lộ IP/UA cho Google mỗi lần mở trang, license từng font không ghi trong repo. Thay bằng font hệ thống.              |
| `sample.jpg`, favicon và `docs/images/*.png` của upstream                                                                                        | Không ghi nguồn/credit/license trong repo; MIT của code không chứng minh quyền với ảnh chụp người thật.             |

## Nghĩa vụ khi phát hành lại

- Giữ nguyên [`LICENSE`](../LICENSE) (MIT upstream), [`LICENSE-APACHE`](../LICENSE-APACHE) và [`NOTICE`](../NOTICE).
- Giữ attribution của các thành phần Apache-2.0 / ISC / BSD-3-Clause trong bảng trên (file này đóng vai trò third-party notices).
- Kiểm tra output build không chứa chuỗi host cloud/CDN cũ (`googleapis`, `jsdelivr`, `huggingface`, `openai`, `fal.run`, `replicate`) và không có `sharp`/`libvips`/`onnxruntime-node`.

## Model/wasm tự host (pin hash, tải 2026-12-26)

| File                                                    | Nguồn                                                                                    | SHA-256                                                            |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `public/models/face_landmarker.task` (3.758.596 B)      | storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/       | `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff` |
| `public/models/pose_landmarker_lite.task` (5.777.746 B) | storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/  | `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a` |
| `public/models/selfie_segmenter.tflite` (249.537 B)     | storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/ | `191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b` |
| `public/wasm/vision_wasm_internal.wasm`                 | npm `@mediapipe/tasks-vision@1.5.0`                                                      | `19a52123f13011bc106556d5c40f5deda922e01220ebb9acca9b2c7292bd0122` |
| `public/wasm/vision_wasm_module_internal.wasm`          | npm `@mediapipe/tasks-vision@1.5.0`                                                      | `9551169cf8ba633aef26ce709ec4fc9084540b119706440f66ce8f967418cf1a` |

Toàn bộ model/wasm trên thuộc MediaPipe (Apache-2.0). Trình duyệt chỉ tải một biến thể wasm (~14 MB) khi mở công cụ nhận diện lần đầu.
