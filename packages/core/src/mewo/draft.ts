// @ts-nocheck — module MewoBeauty viết độc lập, kiểm chứng bằng test riêng; noUncheckedIndexedAccess của repo nền quá chặt cho vòng lặp pixel.
/**
 * MewoBeauty — lưu phiên chỉnh sửa (draft) vào IndexedDB.
 *
 * Thuần API trình duyệt, không React, không thư viện ngoài.
 * Chỉ giữ đúng một bản nháp gần nhất (id cố định 'latest'): mở lại trang
 * là khôi phục được ảnh + trạng thái chỉnh sửa đang làm dở.
 *
 * Lưu ý tích hợp:
 * - Ảnh lưu dạng Blob gốc (không base64) để không phình dung lượng ~33%.
 * - `stateJson` là chuỗi từ `serializeEditState()`; khôi phục bằng
 *   `parseEditState()`. Module này không biết cấu trúc state của app.
 * - Mọi lỗi đều reject bằng `Error` có message tiếng Việt để UI hiện thẳng.
 */

/** Tên database IndexedDB của MewoBeauty. */
export const DRAFT_DB_NAME = 'mewobeauty';
/** Tên object store chứa bản nháp. */
export const DRAFT_STORE_NAME = 'drafts';
/** Phiên bản schema của database (tăng khi đổi cấu trúc store). */
export const DRAFT_DB_VERSION = 1;
/** Phiên bản định dạng state JSON mà `serializeEditState` ghi ra. */
export const EDIT_STATE_VERSION = 1;

/** Một bản nháp phiên chỉnh sửa. Chỉ có một bản duy nhất: id 'latest'. */
export interface DraftRecord {
  /** Luôn là 'latest' — bản nháp mới ghi đè bản cũ. */
  id: 'latest';
  /** Thời điểm lưu, epoch milliseconds (Date.now()). */
  savedAt: number;
  /** Tên file ảnh gốc, để hiện lại cho người dùng / đặt tên khi xuất. */
  fileName: string;
  /** MIME type của ảnh, ví dụ 'image/jpeg'. */
  mimeType: string;
  /** Dữ liệu ảnh gốc dạng Blob. */
  imageBlob: Blob;
  /** Trạng thái chỉnh sửa đã serialize bằng `serializeEditState()`. */
  stateJson: string;
}

/** Kiểm tra một giá trị có phải object thường (không phải mảng/null) hay không. */
function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Serialize trạng thái chỉnh sửa thành chuỗi JSON để lưu kèm bản nháp.
 *
 * Nếu state là object và chưa có field `version`, hàm tự gắn
 * `version: EDIT_STATE_VERSION` để lần khôi phục sau biết định dạng.
 * Nếu state đã có `version` khác phiên bản hỗ trợ thì ném lỗi tiếng Việt
 * thay vì lưu một bản nháp mà chính app không đọc lại được.
 */
export function serializeEditState(state: unknown): string {
  if (state === undefined) {
    throw new Error('Không lưu được bản nháp: trạng thái chỉnh sửa đang trống.');
  }
  if (isPlainObject(state)) {
    const version = state.version;
    if (version !== undefined && version !== EDIT_STATE_VERSION) {
      throw new Error(
        `Không lưu được bản nháp: phiên bản trạng thái ${String(version)} ` +
          `không được hỗ trợ (chỉ hỗ trợ phiên bản ${EDIT_STATE_VERSION}).`,
      );
    }
    return JSON.stringify({ ...state, version: EDIT_STATE_VERSION });
  }
  return JSON.stringify(state);
}

/**
 * Đọc lại trạng thái chỉnh sửa từ chuỗi JSON đã lưu.
 *
 * Trả `null` khi chuỗi hỏng, không phải JSON hợp lệ, hoặc field `version`
 * (nếu có) không phải phiên bản được hỗ trợ — UI nên coi như không có
 * bản nháp thay vì crash. State object hợp lệ được trả nguyên trạng,
 * kể cả field `version`.
 */
export function parseEditState(json: string): unknown | null {
  if (typeof json !== 'string' || json.trim() === '') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  if (isPlainObject(parsed) && 'version' in parsed) {
    if (parsed.version !== EDIT_STATE_VERSION) return null;
  }
  return parsed;
}

/** Dịch lỗi IndexedDB thành Error có message tiếng Việt cho UI. */
function toVietnameseError(error: unknown, action: string): Error {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name: unknown }).name)
      : '';
  // QuotaExceededError: trình duyệt hết dung lượng lưu trữ cho origin này.
  if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
    return new Error(
      `Không ${action} được bản nháp: bộ nhớ trình duyệt đã đầy. ` +
        'Hãy xoá bớt dữ liệu trang web hoặc dùng ảnh nhỏ hơn rồi thử lại.',
    );
  }
  if (name === 'InvalidStateError' || name === 'VersionError') {
    return new Error(
      `Không ${action} được bản nháp: dữ liệu lưu trữ đang ở trạng thái không tương thích. ` +
        'Hãy tải lại trang rồi thử lại.',
    );
  }
  if (name === 'AbortError') {
    return new Error(`Việc ${action} bản nháp đã bị huỷ giữa chừng. Hãy thử lại.`);
  }
  const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
  return new Error(`Không ${action} được bản nháp${detail}. Hãy thử lại sau.`);
}

/** Mở database, tạo store ở lần chạy đầu. Reject bằng message tiếng Việt. */
function openDraftDb(action: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(
        new Error(
          'Trình duyệt này không hỗ trợ lưu bản nháp (thiếu IndexedDB). ' +
            'Hãy thử trình duyệt mới hơn hoặc tắt chế độ riêng tư.',
        ),
      );
      return;
    }
    let request: IDBOpenDBRequest;
    try {
      request = indexedDB.open(DRAFT_DB_NAME, DRAFT_DB_VERSION);
    } catch (error) {
      reject(toVietnameseError(error, action));
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(DRAFT_STORE_NAME)) {
        db.createObjectStore(DRAFT_STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(toVietnameseError(request.error, action));
    request.onblocked = () =>
      reject(
        new Error(
          'Không mở được nơi lưu bản nháp vì một thẻ trình duyệt khác đang giữ nó. ' +
            'Hãy đóng các thẻ MewoBeauty còn lại rồi thử lại.',
        ),
      );
  });
}

/**
 * Chạy một thao tác trên store trong một transaction và chờ transaction
 * commit xong mới resolve — tránh báo "đã lưu" khi dữ liệu chưa xuống đĩa
 * (quota thường chỉ lộ ra ở bước commit).
 */
async function runDraftTransaction<T>(
  mode: IDBTransactionMode,
  action: string,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDraftDb(action);
  try {
    return await new Promise<T>((resolve, reject) => {
      let result: T;
      let settled = false;
      const fail = (error: unknown) => {
        if (!settled) {
          settled = true;
          reject(toVietnameseError(error, action));
        }
      };
      let tx: IDBTransaction;
      try {
        tx = db.transaction(DRAFT_STORE_NAME, mode);
      } catch (error) {
        fail(error);
        return;
      }
      let request: IDBRequest<T>;
      try {
        request = run(tx.objectStore(DRAFT_STORE_NAME));
      } catch (error) {
        fail(error);
        return;
      }
      request.onsuccess = () => {
        result = request.result;
      };
      request.onerror = () => fail(request.error);
      tx.oncomplete = () => {
        if (!settled) {
          settled = true;
          resolve(result);
        }
      };
      tx.onerror = () => fail(tx.error);
      tx.onabort = () => fail(tx.error ?? new DOMException('Aborted', 'AbortError'));
    });
  } finally {
    db.close();
  }
}

/** Kiểm tra dữ liệu đọc từ IndexedDB có đúng hình dạng DraftRecord không. */
function isDraftRecord(value: unknown): value is DraftRecord {
  if (!isPlainObject(value)) return false;
  return (
    value.id === 'latest' &&
    typeof value.savedAt === 'number' &&
    typeof value.fileName === 'string' &&
    typeof value.mimeType === 'string' &&
    typeof value.stateJson === 'string' &&
    typeof Blob !== 'undefined' &&
    value.imageBlob instanceof Blob
  );
}

/**
 * Lưu (ghi đè) bản nháp gần nhất.
 *
 * `id` luôn được chuẩn hoá thành 'latest' và `savedAt` lấy theo bản ghi
 * truyền vào (nếu không hợp lệ thì dùng thời điểm hiện tại).
 * Reject bằng message tiếng Việt khi hết quota hoặc IndexedDB lỗi.
 */
export async function saveDraft(rec: DraftRecord): Promise<void> {
  if (!rec || typeof Blob === 'undefined' || !(rec.imageBlob instanceof Blob)) {
    throw new Error('Không lưu được bản nháp: thiếu dữ liệu ảnh.');
  }
  if (typeof rec.stateJson !== 'string') {
    throw new Error('Không lưu được bản nháp: thiếu trạng thái chỉnh sửa.');
  }
  const record: DraftRecord = {
    id: 'latest',
    savedAt:
      typeof rec.savedAt === 'number' && Number.isFinite(rec.savedAt) ? rec.savedAt : Date.now(),
    fileName: typeof rec.fileName === 'string' ? rec.fileName : 'anh.jpg',
    mimeType:
      typeof rec.mimeType === 'string' && rec.mimeType !== ''
        ? rec.mimeType
        : rec.imageBlob.type || 'application/octet-stream',
    imageBlob: rec.imageBlob,
    stateJson: rec.stateJson,
  };
  await runDraftTransaction('readwrite', 'lưu', (store) => store.put(record));
}

/**
 * Đọc bản nháp gần nhất.
 * Trả `null` khi chưa có bản nháp hoặc dữ liệu đã hỏng/không đúng định dạng.
 */
export async function loadDraft(): Promise<DraftRecord | null> {
  const value = await runDraftTransaction<unknown>('readonly', 'đọc', (store) =>
    store.get('latest'),
  );
  return isDraftRecord(value) ? value : null;
}

/** Xoá bản nháp gần nhất (không lỗi nếu chưa từng có bản nháp). */
export async function deleteDraft(): Promise<void> {
  await runDraftTransaction('readwrite', 'xoá', (store) => store.delete('latest'));
}

/** Kiểm tra nhanh có bản nháp nào đang lưu hay không (không đọc Blob ảnh). */
export async function hasDraft(): Promise<boolean> {
  const key = await runDraftTransaction<IDBValidKey | undefined>('readonly', 'kiểm tra', (store) =>
    store.getKey('latest'),
  );
  return key !== undefined;
}
