import { useEffect, useRef, type RefObject } from 'react';
import { Renderer, defaultAdjustments } from '@photoditor-buddy/core';
import { useEditorStore } from '../store/editorStore';
import { resolveRenderState } from './resolveRenderState';

/**
 * Owns the on-screen WebGL renderer. Re-renders (coalesced to one frame) whenever the snapshot,
 * detected faces or compare mode change. Returns the ref to attach to a `<canvas>`.
 */
export function useRenderer(): RefObject<HTMLCanvasElement | null> {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const sourceRef = useRef<HTMLCanvasElement | null>(null);
  const frameRef = useRef<number | null>(null);
  const snapshot = useEditorStore((s) => s.snapshot);
  const faces = useEditorStore((s) => s.faces);
  const pose = useEditorStore((s) => s.pose);
  const personMask = useEditorStore((s) => s.personMask);
  const compare = useEditorStore((s) => s.compare);
  const toast = useEditorStore((s) => s.toast);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onLost = (e: Event): void => {
      e.preventDefault();
      toast('Bộ xử lý ảnh tạm ngắt do thiếu bộ nhớ. MewoBeauty đang khôi phục…', 'error');
      const gl = canvas.getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.restoreContext();
    };
    canvas.addEventListener('webglcontextlost', onLost);
    try {
      rendererRef.current = new Renderer(canvas);
    } catch (error) {
      toast(
        error instanceof Error
          ? error.message
          : 'Trình duyệt không có WebGL2 — MewoBeauty chuyển sang chế độ nhẹ.',
        'error',
      );
    }
    return () => {
      canvas.removeEventListener('webglcontextlost', onLost);
      rendererRef.current?.dispose(false);
      rendererRef.current = null;
      sourceRef.current = null;
    };
  }, [toast]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || !snapshot) return;
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      try {
        if (sourceRef.current !== snapshot.source.preview) {
          renderer.setSource(snapshot.source.preview);
          sourceRef.current = snapshot.source.preview;
        }
        if (compare) {
          renderer.render({
            adjustments: defaultAdjustments(),
            lut: null,
            effect: null,
            portrait: null,
          });
        } else {
          renderer.render(resolveRenderState(snapshot, faces, pose, personMask));
        }
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Hiển thị ảnh thất bại.', 'error');
      }
    });
  }, [snapshot, faces, pose, personMask, compare, toast]);

  return canvasRef;
}
