import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PhotoEditor, useEditorStore } from '@photoditor-buddy/ui';
import * as core from '@photoditor-buddy/core';

/** Móc kiểm thử: URL chứa `?e2e` thì lộ store + core cho test tự động. */
if (window.location.search.includes('e2e')) {
  (window as unknown as { __mb: unknown }).__mb = { store: useEditorStore, core };
}

/** Service worker: dùng offline sau lần tải đầu, model cache riêng. */
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register(new URL('sw.js', document.baseURI))
      .catch(() => undefined);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PhotoEditor />
  </StrictMode>,
);
