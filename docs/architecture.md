# Kiến trúc MewoBeauty

Fork hợp pháp của alwaysnelson/photoditor-buddy (MIT, f14e67d); phần mới Apache-2.0.
Không phải bản sao của ứng dụng thương mại nào.

- `packages/core`: engine WebGL2 viết tay (màu/LUT/hiệu ứng/warp/mask), MediaPipe Tasks Vision
  tự host (face/pose/segmenter + wasm cùng origin), module dáng người, preset, draft, photobooth.
- `packages/ui`: React 19 + Zustand, giao diện tiếng Việt, guided flow, panel công cụ.
- `apps/web`: Vite, build tĩnh, GitHub Pages, service worker cache pages/models tách riêng.
- Không backend, không AI server, không analytics. CSP `connect-src 'self'` chặn mọi kết nối ngoài.
- Pipeline: nhận diện/mask → warp mặt+dáng → da/trang điểm → màu/LUT → hiệu ứng → lớp phủ → khung → xuất.
  Preview ≤1600px, xuất đầy đủ; timeout nhận diện 8 giây; context-lost khôi phục, không WebGL2 thì lite mode.
