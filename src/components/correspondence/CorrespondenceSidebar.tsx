import React from 'react';
import { 
  Inbox, 
  Send, 
  Archive, 
  FileText, 
  Trash2, 
  Star,
  Plus
} from 'lucide-react';

interface CorrespondenceSidebarProps {
  canCreate?: boolean;
  activeFolder: string;
  onSelectFolder: (folderId: string) => void;
  onCompose: () => void;
  folders: { id: string; label: string; icon: React.ReactNode; count?: number }[];
}

export const CorrespondenceSidebar: React.FC<CorrespondenceSidebarProps> = ({ 
  activeFolder, 
  onSelectFolder, 
  onCompose,
  folders,
  canCreate = false
}) => {
  return (
    <div className="w-64 bg-white border-l border-slate-200 flex flex-col h-full">
      {canCreate && (
        <div className="p-4">
          <button
            onClick={onCompose}
            className="w-full flex items-center justify-center gap-2 py-3 bg-primary-600 text-white rounded-xl font-bold shadow-lg shadow-primary-200 hover:bg-primary-700 transition-all active:scale-95"
          >
            <Plus className="w-5 h-5" />
            <span>إنشاء مراسلة</span>
          </button>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto p-2 space-y-1">
        {folders.map((folder) => (
          <button
            key={folder.id}
            onClick={() => onSelectFolder(folder.id)}
            className={`w-full flex items-center justify-between px-4 py-2.5 rounded-lg transition-colors ${
              activeFolder === folder.id 
                ? 'bg-primary-50 text-primary-600 font-bold' 
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <div className="flex items-center gap-3">
              {folder.icon}
              <span className="text-sm">{folder.label}</span>
            </div>
            {folder.count !== undefined && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                activeFolder === folder.id ? 'bg-primary-100 text-primary-700' : 'bg-slate-100 text-slate-500'
              }`}>
                {folder.count}
              </span>
            )}
          </button>
        ))}

        <div className="pt-4 pb-2 px-4">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">التصنيفات</span>
        </div>
        
        <button className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 rounded-lg transition-colors">
          <div className="w-2 h-2 rounded-full bg-red-500"></div>
          <span>عاجل جداً</span>
        </button>
        <button className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 rounded-lg transition-colors">
          <div className="w-2 h-2 rounded-full bg-blue-500"></div>
          <span>مشاريع</span>
        </button>
        <button className="w-full flex items-center gap-3 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50 rounded-lg transition-colors">
          <div className="w-2 h-2 rounded-full bg-purple-500"></div>
          <span>تعاميم</span>
        </button>
      </nav>
    </div>
  );
};
