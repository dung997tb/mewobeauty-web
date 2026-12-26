import type { AdjustmentPreset } from '../adjustments/merge';

/** Category names shown as tabs in the Filters panel. Order here is the order in the UI. */
export type FilterCategory =
  | 'Film'
  | 'Cổ điển'
  | 'Đen trắng'
  | 'Nhật Bản'
  | 'Hàn Quốc'
  | 'Điện ảnh'
  | 'Hoàng hôn'
  | 'Ngọc trai'
  | 'Chân dung'
  | 'Ẩm thực'
  | 'Phong cảnh'
  | 'Đường phố'
  | 'Neon'
  | 'Pastel'
  | 'Tâm trạng'
  | 'Tráng chéo'
  | 'Duotone'
  | 'Bốn mùa'
  | 'Du lịch'
  | 'Máy ảnh cũ'
  | 'Tối giản';

/** Recipe for a generated 3D LUT that a preset can carry in addition to slider values. */
export type LutRecipe =
  | { kind: 'duotone'; shadow: string; highlight: string }
  | { kind: 'gradientMap'; stops: [string, string, string] }
  | { kind: 'crossProcess'; strength: number };

/** One filter (a named look). Applying it means blending `preset` onto the current adjustments. */
export interface FilterDefinition {
  id: string;
  name: string;
  category: FilterCategory;
  preset: AdjustmentPreset;
  lut?: LutRecipe;
}
