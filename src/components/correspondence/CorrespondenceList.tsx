import React from 'react';
import { 
  Paperclip, 
  Clock, 
  MoreVertical, 
  Star,
  Search,
  Filter,
  ShieldCheck,
  Calendar,
  RotateCcw
} from 'lucide-react';
import { Correspondence, CorrespondenceType, CorrespondencePriority, CorrespondenceStatus } from '../../types';

interface CorrespondenceListProps {
  correspondence: Correspondence[];
  isLoading?: boolean;
  onSelect: (item: Correspondence) => void;
  selectedId?: string;
  types: CorrespondenceType[];
  priorities: CorrespondencePriority[];
  statuses: CorrespondenceStatus[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  statusFilter: string;
  setStatusFilter: (status: string) => void;
  startDate: string;
  setStartDate: (date: string) => void;
  endDate: string;
  setEndDate: (date: string) => void;
  isFilterPanelOpen: boolean;
  setIsFilterPanelOpen: (open: boolean) => void;
  resetFilters: () => void;
}

export const CorrespondenceList: React.FC<CorrespondenceListProps> = ({ 
  correspondence, 
  isLoading = false,
  onSelect, 
  selectedId,
  types,
  priorities,
  statuses,
  searchQuery,
  setSearchQuery,
  statusFilter,
  setStatusFilter,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  isFilterPanelOpen,
  setIsFilterPanelOpen,
  resetFilters
}) => {
  return (
    <div className="flex-1 flex flex-col bg-white overflow-hidden">
      <div className="p-4 border-b border-slate-200 flex flex-col gap-4 shadow-sm relative z-10">
        <div className="flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute ltr:left-3 rtl:right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input 
              type="text" 
              placeholder="بحث في الأرشيف والمراسلات..."
              className="w-full ltr:pl-10 rtl:pr-10 py-2 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:ring-2 focus:ring-primary-500/20 focus:bg-white transition-all outline-none"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setIsFilterPanelOpen(!isFilterPanelOpen)}
              className={`p-2 rounded-xl transition-all flex items-center gap-2 border ${
                isFilterPanelOpen || statusFilter !== 'all' || startDate || endDate
                  ? 'bg-primary-50 border-primary-200 text-primary-600' 
                  : 'text-slate-500 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-5 h-5" />
              <span className="text-xs font-black hidden sm:inline">خيارات الأرشفة</span>
            </button>
            {(statusFilter !== 'all' || startDate || endDate || searchQuery) && (
              <button 
                onClick={resetFilters}
                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors border border-transparent"
                title="إعادة ضبط"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Advanced Archive Filter Panel */}
        {isFilterPanelOpen && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-200 animate-in slide-in-from-top-2 duration-200">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase flex items-center gap-1.5">
                <Clock className="w-3 h-3" /> حالة المراسلة
              </label>
              <select 
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:border-primary-500"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">كل الحالات</option>
                {statuses.map(s => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase flex items-center gap-1.5">
                <Calendar className="w-3 h-3" /> من تاريخ
              </label>
              <input 
                type="date" 
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:border-primary-500"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-slate-500 uppercase flex items-center gap-1.5">
                <Calendar className="w-3 h-3" /> إلى تاريخ
              </label>
              <input 
                type="date" 
                className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:border-primary-500"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {correspondence.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 p-8">
            <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
              <Search className="w-8 h-8 text-slate-200" />
            </div>
            <p>{isLoading ? 'جارٍ تحميل المراسلات من الخادم…' : 'لا توجد مراسلات في هذا المجلد'}</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {correspondence.map((item) => {
              const type = types.find(t => t.id === item.typeId);
              const priority = priorities.find(p => p.id === item.priorityId);
              const isSelected = selectedId === item.id;
              const isUnread = item.statusCode === 'registered';

              return (
                <div 
                  key={item.id}
                  onClick={() => onSelect(item)}
                  className={`flex items-start gap-4 p-4 cursor-pointer transition-all hover:bg-slate-50 relative group ${
                    isSelected ? 'bg-primary-50/50 ltr:border-l-4 rtl:border-r-4 border-primary-500' : ''
                  }`}
                >
                  <button className="mt-1 text-slate-300 hover:text-yellow-400 transition-colors">
                    <Star className="w-4 h-4" />
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${isUnread ? 'text-slate-900' : 'text-slate-600'}`}>
                          {item.sender}
                        </span>
                        {item.attachments && item.attachments.length > 0 && (
                          <Paperclip className="w-3 h-3 text-slate-400" />
                        )}
                        {item.signatureImage && (
                          <ShieldCheck className="w-3 h-3 text-green-500" title="معتمد رقمياً" />
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {item.date}
                      </span>
                    </div>

                    <h3 className={`text-sm mb-1 truncate ${isUnread ? 'font-bold text-primary-900' : 'text-slate-700'}`}>
                      {item.title}
                    </h3>

                    <p className="text-xs text-slate-500 line-clamp-1 mb-2">
                      {item.content}
                    </p>

                    <div className="flex items-center gap-3">
                      <span 
                        className="text-[9px] px-1.5 py-0.5 rounded font-bold"
                        style={{ backgroundColor: `${type?.color}15`, color: type?.color }}
                      >
                        {type?.label}
                      </span>
                      {priority && priority.code !== 'normal' && (
                        <span 
                          className="text-[9px] px-1.5 py-0.5 rounded font-bold"
                          style={{ backgroundColor: `${priority?.color}15`, color: priority?.color }}
                        >
                          {priority?.label}
                        </span>
                      )}
                      <span className="text-[9px] text-slate-400 font-mono">
                        {item.serialNumber}
                      </span>
                    </div>
                  </div>

                  <button className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-slate-600 hover:bg-white rounded transition-all">
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
