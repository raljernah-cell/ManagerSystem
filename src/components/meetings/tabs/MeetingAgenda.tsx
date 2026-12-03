import React from 'react';
import { Plus, Trash2, Clock, Users } from 'lucide-react';
import { MeetingAgendaItem } from '../../../types';

interface MeetingAgendaProps {
  agenda: MeetingAgendaItem[];
  setAgenda: React.Dispatch<React.SetStateAction<MeetingAgendaItem[]>>;
  newAgenda: { title: string; duration: number; presenter: string };
  setNewAgenda: React.Dispatch<React.SetStateAction<{ title: string; duration: number; presenter: string }>>;
  addAgendaItem: () => void;
  removeAgendaItem: (id: string) => void;
}

export const MeetingAgenda: React.FC<MeetingAgendaProps> = ({
  agenda,
  newAgenda,
  setNewAgenda,
  addAgendaItem,
  removeAgendaItem
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-slate-900">محاور الاجتماع</h2>
      </div>

      {/* Add Item Form */}
      <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex items-end gap-4">
        <div className="flex-1 space-y-1">
          <label className="text-[10px] font-black text-slate-400 uppercase">عنوان البند</label>
          <input 
            type="text" 
            className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
            placeholder="مثلاً: مراجعة محضر الاجتماع السابق"
            value={newAgenda.title}
            onChange={(e) => setNewAgenda({...newAgenda, title: e.target.value})}
          />
        </div>
        <div className="w-32 space-y-1">
          <label className="text-[10px] font-black text-slate-400 uppercase">المدة (دقيقة)</label>
          <input 
            type="number" 
            className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
            value={newAgenda.duration}
            onChange={(e) => setNewAgenda({...newAgenda, duration: parseInt(e.target.value)})}
          />
        </div>
        <div className="w-48 space-y-1">
          <label className="text-[10px] font-black text-slate-400 uppercase">المقدم</label>
          <input 
            type="text" 
            className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
            placeholder="الاسم..."
            value={newAgenda.presenter}
            onChange={(e) => setNewAgenda({...newAgenda, presenter: e.target.value})}
          />
        </div>
        <button 
          onClick={addAgendaItem}
          className="bg-slate-900 text-white p-2.5 rounded-xl hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-3">
        {agenda.map((item, idx) => (
          <div key={item.id} className="flex items-center gap-4 p-4 bg-white border border-slate-200 rounded-2xl group hover:border-blue-200 transition-all shadow-sm">
            <div className="w-10 h-10 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-center font-black text-blue-600">
              {idx + 1}
            </div>
            <div className="flex-1">
              <h4 className="font-bold text-slate-900">{item.title}</h4>
              <div className="flex items-center gap-4 mt-1">
                <span className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {item.duration} دقيقة
                </span>
                <span className="text-[10px] font-black text-slate-400 uppercase flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  المقدم: {item.presenter}
                </span>
              </div>
            </div>
            <button 
              onClick={() => removeAgendaItem(item.id)}
              className="opacity-0 group-hover:opacity-100 p-2 text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
