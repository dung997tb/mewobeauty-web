import { Trash2 } from 'lucide-react';
import { useEditorStore } from '../store/editorStore';
import { Button } from '../components/common/Button';
import { Modal } from '../components/common/Modal';

/** Cài đặt + riêng tư: nói thật 100% tại máy, xoá bản nháp, giấy phép. */
export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const clearDraft = useEditorStore((s) => s.clearDraft);
  return (
    <Modal open={open} title="Cài đặt & riêng tư" onClose={onClose}>
      <div className="space-y-3 text-sm leading-relaxed">
        <p>
          <strong>Ảnh của bạn không rời khỏi máy này.</strong> MewoBeauty không có máy chủ AI, không
          tài khoản, không quảng cáo, không theo dõi. Nhận diện mặt/dáng chạy ngay trong trình duyệt
          bằng model tải từ chính trang này.
        </p>
        <p>
          Bản nháp ảnh đang chỉnh được lưu trong trình duyệt (IndexedDB) để bạn chỉnh tiếp lần sau.
          Xoá bất cứ lúc nào:
        </p>
        <Button
          size="sm"
          icon={<Trash2 size={14} />}
          onClick={() => {
            void clearDraft();
            onClose();
          }}
        >
          Xoá bản nháp đã lưu
        </Button>
        <p className="text-xs text-muted">
          MewoBeauty miễn phí vĩnh viễn, mã nguồn mở. Nền editor theo giấy phép MIT của
          photoditor-buddy, phần mới Apache-2.0. Chi tiết giấy phép ở docs/licenses.md trong mã
          nguồn.
        </p>
      </div>
    </Modal>
  );
}
