# Kiểm thử

```bash
npm ci
npm run typecheck
npm test          # vitest: logic thuần + module dáng/draft/preset/photobooth
npm run build
npx playwright install chromium
npm run test:e2e  # desktop/tablet/phone, cần build trước
```

URL chứa `?e2e` lộ `window.__mb` (store + core) cho test tự động.
