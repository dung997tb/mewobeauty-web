# MewoBeauty

**Trình chỉnh sửa ảnh làm đẹp chạy ngay trong trình duyệt — miễn phí vĩnh viễn, xử lý 100% trên máy của bạn, không upload ảnh đi đâu.**

MewoBeauty là bản fork công khai của [photoditor-buddy](https://github.com/alwaysnelson/photoditor-buddy) (giấy phép MIT), được cắt gọn và Việt hoá theo một nguyên tắc duy nhất: **mọi tính năng đều miễn phí, mọi xử lý đều nằm trên thiết bị của người dùng**. Không tài khoản, không gói VIP, không khoá tính năng, không camera, không máy chủ AI.

## Cam kết

- **Miễn phí vĩnh viễn** — toàn bộ tính năng mở cho mọi người, không bản Pro, không quảng cáo, không giới hạn xuất ảnh.
- **Riêng tư thật, không upload** — ảnh của bạn không bao giờ rời khỏi máy. MewoBeauty không có máy chủ nhận ảnh, không gọi API AI đám mây, không analytics/telemetry, không cần API key. Model nhận diện khuôn mặt nhỏ được tự host cùng trang web và chạy ngay trong trình duyệt của bạn. (Như mọi trang web, máy chủ lưu trữ trang vẫn thấy địa chỉ IP khi bạn tải trang — nhưng không thấy ảnh của bạn.)
- **Không camera** — bạn tự chọn ảnh từ máy; ứng dụng không xin quyền camera/micro.
- **Mã nguồn mở** — xem mục Giấy phép bên dưới.

## Tính năng

- **Chỉnh sửa cơ bản**: 22 thanh trượt (phơi sáng, tương phản, vùng sáng/tối, nhiệt màu, độ bão hoà, nét, khử nhiễu, hạt film, vignette…), đường cong RGB từng kênh, HSL 8 dải màu, split toning, cân bằng màu, nạp LUT `.cube`, chỉnh tự động một chạm, giữ để so sánh ảnh gốc.
- **Bộ lọc**: hơn 200 look trong 21 nhóm (film, vintage, đen trắng, Nhật, Hàn, điện ảnh, hoàng hôn, chân dung, ẩm thực, phong cảnh, neon, pastel, duotone, retro digital…), xem trước trực tiếp trên chính ảnh của bạn, chỉnh được độ mạnh.
- **Cắt & hình học**: cắt tự do, 17 tỉ lệ khung (1:1, 4:5, 9:16 Story, bìa Facebook, A4, ảnh thẻ…), xoay/lật, làm thẳng, sửa phối cảnh.
- **Hiệu ứng sáng tạo**: mờ/bokeh, bloom, glow, pixelate, RGB split, glitch, VHS, halftone, phác thảo, tranh sơn dầu, posterize, kaleidoscope, xoáy, mắt cá…
- **Làm đẹp chân dung (trên máy)**: nhận diện khuôn mặt bằng MediaPipe chạy trong trình duyệt — làm mịn da giữ vân thật, sáng da, trắng răng, sáng mắt; thu gọn mặt/hàm/cằm, chỉnh mũi, mắt, miệng; trang điểm (son, má hồng, mày, phấn mắt, lens màu, kẻ mắt); liquify và xoá mụn bằng chạm.
- **Chữ, sticker, khung, vẽ**: lớp chữ không giới hạn với font hệ thống, sticker emoji, khung ảnh, bút vẽ, mosaic che mặt/biển số (nướng vào pixel khi xuất), watermark, quản lý lớp.
- **Ghép ảnh & xử lý hàng loạt**: lưới collage 1–9 ảnh, poster, nối ảnh dài, freestyle; áp một look cho nhiều ảnh và tải về dạng ZIP.
- **Xuất ảnh**: PNG / JPG / WebP, chỉnh chất lượng và kích thước (gốc, 4K, 2K, 1080p, 720p), hoàn tác/làm lại 40 bước, phím tắt, giao diện desktop và điện thoại.

## Đã cắt bỏ so với bản gốc

Để giữ đúng cam kết "100% tại máy", MewoBeauty loại bỏ khỏi upstream:

- Toàn bộ AI đám mây kiểu "tự mang API key" (Gemini, OpenAI, fal.ai, Replicate) và máy chủ proxy đi kèm — không còn đường nào để ảnh rời khỏi máy.
- Các model AI nặng tải từ bên ngoài (xoá nền MODNet/BiRefNet, upscale Swin2SR, xoá vật LaMa) cùng runtime Transformers.js/ONNX.
- Font tải từ Google Fonts và mọi CDN ngoài — chỉ dùng font hệ thống, model nhỏ tự host cùng trang.

Chi tiết kiểm toán giấy phép và những gì đã cắt: [docs/licenses.md](docs/licenses.md).

## Chạy thử / build / deploy

Yêu cầu: **Node.js 24** (tối thiểu 22.12) và npm. Repo dùng npm workspaces với `package-lock.json` đã commit — không dùng pnpm/yarn.

```bash
git clone https://github.com/dung997tb/mewobeauty-web.git
cd mewobeauty-web
npm ci            # cài đúng phiên bản trong lockfile
npm run dev       # chạy dev tại http://localhost:5173
```

Build bản tĩnh để deploy:

```bash
npm run build --workspace=apps/web   # kết quả ở apps/web/dist
npm run preview                      # xem thử bản build tại http://localhost:4173
```

`apps/web/dist` là thư mục tĩnh thuần (đường dẫn tương đối `base: './'`), đặt được lên bất kỳ host tĩnh nào: GitHub Pages, Netlify, Vercel, S3, máy chủ riêng…

**GitHub Pages**: repo đã có sẵn workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) — mỗi lần push lên `main` sẽ tự `npm ci`, build `apps/web` và deploy lên Pages. Chỉ cần bật một lần trong **Settings → Pages → Source: GitHub Actions**.

Kiểm tra chất lượng:

```bash
npm run typecheck   # kiểm tra TypeScript mọi package
npm run lint        # ESLint
npm test            # unit test (Vitest)
npm run test:e2e    # test trình duyệt (Playwright, cần build trước)
```

## Cấu trúc repo

```
packages/core   engine render WebGL2 tự viết: bộ lọc, LUT, hình học, overlay, collage, toán chân dung
packages/ui     giao diện editor React (màn hình, panel, store)
apps/web        trang web: index.html + thư mục public/ (gồm model nhỏ tự host ở public/models)
docs/           tài liệu, gồm docs/licenses.md (bảng giấy phép)
```

## Nguồn gốc & giấy phép

MewoBeauty **không phải** bản viết lại clean-room của bất kỳ ứng dụng thương mại nào. Đây là fork hợp pháp của mã nguồn mở [alwaysnelson/photoditor-buddy](https://github.com/alwaysnelson/photoditor-buddy) tại commit `f14e67d`, phát hành theo giấy phép MIT của bản gốc; phần viết mới của MewoBeauty (Việt hoá, cắt cloud, tự host model, tài liệu, CI) phát hành theo Apache-2.0. Giấy phép hỗn hợp:

- **MIT** — code nền upstream photoditor-buddy: xem [LICENSE](LICENSE) (giữ nguyên copyright của tác giả gốc).
- **Apache-2.0** — phần mới của MewoBeauty: xem [LICENSE-APACHE](LICENSE-APACHE).
- Ghi công và danh sách giấy phép của thư viện/model đi kèm: [NOTICE](NOTICE) và [docs/licenses.md](docs/licenses.md).

Bạn được tự do dùng, sửa và phát hành lại theo điều khoản của từng giấy phép tương ứng.
