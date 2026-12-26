# MewoBeauty — hướng dẫn cho agent

Web chỉnh ảnh làm đẹp tiếng Việt, miễn phí vĩnh viễn, mã nguồn mở.
Fork MIT của alwaysnelson/photoditor-buddy (f14e67d); phần mới Apache-2.0.
Giữ nguyên LICENSE/NOTICE upstream. Không chép code/asset/tên của app thương mại nào.

## Lệnh

```bash
npm ci
npm run dev        # apps/web :5173
npm run build      # apps/web/dist
npm run typecheck && npm test
npm run test:e2e   # cần build + playwright chromium
```

## Ranh giới

- Không AI server/cloud upload/tài khoản/VIP/quảng cáo/analytics/camera trực tiếp.
- Mọi model/font/asset tự host cùng origin; CSP connect-src 'self' phải giữ.
- UI tiếng Việt; mặc định làm đẹp nhẹ (≤0,35), giữ texture, trần warp thấp.
- Không commit secret/.env/ảnh cá nhân/model nặng ngoài public/models đã pin hash.
- Slider -100..100 (0..100 một chiều); snapshot bất biến; overlay toạ độ 0..1.
- Icon lucide đăng ký trong packages/ui/src/icons.ts, không import toàn bộ.
