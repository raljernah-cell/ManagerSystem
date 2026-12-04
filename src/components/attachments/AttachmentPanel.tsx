import React, { useEffect, useState } from 'react';
import { Download, FileText, Lock, Paperclip, Trash2 } from 'lucide-react';
import {
  deleteFile,
  downloadFile,
  formatBytes,
  linkFile,
  listAttachments,
  unlinkFile,
  uploadFile,
  type ApiAttachment,
  type ApiFile,
  type FileEntityType,
} from '../../api/storage';

interface AttachmentPanelProps {
  entityType: FileEntityType;
  entityId: string;
  /** Attaching and removing needs edit rights on the owning module. */
  canEdit: boolean;
  title?: string;
  /** Optional line shown under the title (e.g. what this record expects). */
  hint?: string;
  /** Limits the picker to PDFs (the archive's stored copy). */
  accept?: string;
  /** Extra work after a file is linked (e.g. writing `archive.pdfFileId`). */
  onLinked?: (file: ApiFile) => Promise<void> | void;
  /** Extra work after a file is detached (e.g. clearing a stale `pdfFileId`). */
  onUnlinked?: (file: ApiAttachment) => Promise<void> | void;
}

/**
 * Attachments are rows of `EntityAttachment` pointing at this record; the bytes
 * stay in the file store and are downloaded with the bearer token. The panel
 * reloads from the server after every change, so what is shown is what is
 * stored — never an optimistic local list.
 */
export const AttachmentPanel: React.FC<AttachmentPanelProps> = ({
  entityType,
  entityId,
  canEdit,
  title = 'المرفقات والوثائق',
  hint,
  accept = '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.webp,.txt,.csv,.zip',
  onLinked,
  onUnlinked,
}) => {
  const [items, setItems] = useState<ApiAttachment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = async () => {
    const loaded = await listAttachments(entityType, entityId);
    setItems(loaded);
  };

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    listAttachments(entityType, entityId)
      .then((loaded) => {
        if (active) setItems(loaded);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'تعذر تحميل المرفقات');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [entityType, entityId]);

  const handleUpload = async (files: FileList) => {
    setIsBusy(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadFile(file);
        await linkFile(uploaded.id, entityType, entityId);
        if (onLinked) await onLinked(uploaded);
      }
      await reload();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'تعذر رفع المرفق');
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownload = async (file: ApiAttachment) => {
    setError(null);
    try {
      await downloadFile(file);
    } catch (downloadError) {
      setError(downloadError instanceof Error ? downloadError.message : 'تعذر تنزيل الملف');
    }
  };

  const handleRemove = async (file: ApiAttachment) => {
    if (!confirm(`فصل الملف «${file.originalName}» وحذفه من المخزن؟`)) return;
    setIsBusy(true);
    setError(null);
    try {
      await unlinkFile(file.id, entityType, entityId);
      // The unlink frees the file; deleting the bytes keeps the store clean. A
      // refusal (another record still uses it, or no permission) is not fatal.
      await deleteFile(file.id).catch(() => undefined);
      if (onUnlinked) await onUnlinked(file);
      await reload();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'تعذر حذف المرفق');
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-black text-slate-800 flex items-center gap-2">
            <Paperclip className="w-4 h-4 text-primary-600" /> {title}
          </h3>
          {hint && <p className="text-[11px] font-medium text-slate-500 mt-1">{hint}</p>}
        </div>
        {canEdit && (
          <div className="relative overflow-hidden inline-block">
            <button
              type="button"
              disabled={isBusy}
              className="px-4 py-2 text-xs font-black text-white bg-primary-600 rounded-xl hover:bg-primary-700 disabled:opacity-50"
            >
              {isBusy ? 'جارٍ الرفع…' : 'إرفاق ملف'}
            </button>
            <input
              type="file"
              multiple
              accept={accept}
              disabled={isBusy}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed"
              onChange={(event) => {
                if (event.target.files?.length) void handleUpload(event.target.files);
                event.target.value = '';
              }}
            />
          </div>
        )}
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="text-xs text-slate-400">جارٍ تحميل المرفقات…</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-slate-400">لا توجد مرفقات بعد.</p>
      ) : (
        <ul className="space-y-2">
          {items.map((file) => (
            <li
              key={file.attachmentId}
              className="flex items-center justify-between gap-3 p-3 bg-slate-50 border border-slate-100 rounded-xl"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-primary-600 shrink-0">
                  <FileText className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-700 truncate flex items-center gap-1.5">
                    {file.originalName}
                    {file.isConfidential && <Lock className="w-3 h-3 text-amber-500" />}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {formatBytes(file.sizeBytes)} · {new Date(file.createdAt).toLocaleDateString('ar')}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handleDownload(file)}
                  className="p-2 text-slate-500 hover:text-primary-600 hover:bg-white rounded-lg"
                  title="تنزيل"
                >
                  <Download className="w-4 h-4" />
                </button>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleRemove(file)}
                    disabled={isBusy}
                    className="p-2 text-rose-500 hover:bg-white rounded-lg disabled:opacity-50"
                    title="فصل وحذف"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
