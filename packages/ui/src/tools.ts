import type { ToolId } from './store/types';

/** Mục thanh công cụ theo thứ tự hiển thị. */
export interface ToolDefinition {
  id: ToolId;
  label: string;
  icon: string;
}

export const TOOLS: readonly ToolDefinition[] = [
  { id: 'presets', label: 'Preset', icon: 'Sparkles' },
  { id: 'beauty', label: 'Làm đẹp', icon: 'Smile' },
  { id: 'body', label: 'Dáng người', icon: 'PersonStanding' },
  { id: 'filters', label: 'Bộ lọc', icon: 'Aperture' },
  { id: 'adjust', label: 'Chỉnh màu', icon: 'SlidersHorizontal' },
  { id: 'crop', label: 'Cắt', icon: 'Crop' },
  { id: 'effects', label: 'Hiệu ứng', icon: 'Wand2' },
  { id: 'text', label: 'Chữ', icon: 'Type' },
  { id: 'stickers', label: 'Sticker', icon: 'Sticker' },
  { id: 'frames', label: 'Khung', icon: 'Frame' },
  { id: 'doodle', label: 'Vẽ', icon: 'Brush' },
  { id: 'mosaic', label: 'Che mờ', icon: 'Grid3x3' },
  { id: 'watermark', label: 'Chữ ký', icon: 'Stamp' },
  { id: 'layers', label: 'Lớp', icon: 'Layers' },
];
