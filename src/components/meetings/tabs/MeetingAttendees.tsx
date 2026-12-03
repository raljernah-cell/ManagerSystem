import React from 'react';
import { Plus, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import { MeetingAttendee } from '../../../types';
import { useOrgEntities } from '../../../api/reference';

interface NewAttendeeDraft {
  name: string;
  role: string;
  departmentId: string;
  isRequired: boolean;
}

interface MeetingAttendeesProps {
  attendees: MeetingAttendee[];
  setAttendees: React.Dispatch<React.SetStateAction<MeetingAttendee[]>>;
  newAttendee: NewAttendeeDraft;
  setNewAttendee: React.Dispatch<React.SetStateAction<NewAttendeeDraft>>;
  addAttendee: () => void;
  toggleAttendance: (attendee: MeetingAttendee) => void;
  removeAttendee: (id: string) => void;
}

export const MeetingAttendees: React.FC<MeetingAttendeesProps> = ({
  attendees,
  newAttendee,
  setNewAttendee,
  addAttendee,
  toggleAttendance,
  removeAttendee
}) => {
  const { departments } = useOrgEntities();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-slate-900">سجل الحضور والمشاركة</h2>
      </div>

      {/* Add Attendee Form */}
      <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex items-end gap-4">
        <div className="flex-1 space-y-1">
          <label className="text-[10px] font-black text-slate-400 uppercase">اسم المشارك</label>
          <input 
            type="text" 
            className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
            placeholder="الاسم الكامل..."
            value={newAttendee.name}
            onChange={(e) => setNewAttendee({...newAttendee, name: e.target.value})}
          />
        </div>
        <div className="flex-1 space-y-1">
          <label className="text-[10px] font-black text-slate-400 uppercase">الدور / المنصب</label>
          <input 
            type="text" 
            className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
            placeholder="مدير قسم، رئيس لجنة..."
            value={newAttendee.role}
            onChange={(e) => setNewAttendee({...newAttendee, role: e.target.value})}
          />
        </div>
        <div className="w-48 space-y-1">
          <label className="text-[10px] font-black text-slate-400 uppercase">القسم</label>
          <select
            className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
            value={newAttendee.departmentId}
            onChange={(e) => setNewAttendee({...newAttendee, departmentId: e.target.value})}
          >
            <option value="">بدون قسم...</option>
            {departments.map(org => (
              <option key={org.id} value={org.id}>{org.name}</option>
            ))}
          </select>
        </div>
        <button 
          onClick={addAttendee}
          className="bg-slate-900 text-white p-2.5 rounded-xl hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      <div className="overflow-hidden border border-slate-200 rounded-2xl shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right min-w-[800px]">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest">الاسم</th>
              <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest">القسم</th>
              <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest">الدور</th>
              <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest">الحالة</th>
              <th className="px-6 py-4 text-xs font-black text-slate-500 uppercase tracking-widest text-left">الإجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 bg-white">
            {attendees.map((attendee) => (
              <tr key={attendee.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center font-black text-xs">
                      {attendee.name.charAt(0)}
                    </div>
                    <span className="font-bold text-slate-900">{attendee.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-slate-600">{attendee.department || '—'}</td>
                <td className="px-6 py-4 text-sm text-slate-600">{attendee.role}</td>
                <td className="px-6 py-4">
                  <button 
                    onClick={() => toggleAttendance(attendee)}
                    className={`flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black transition-all ${
                      attendee.isPresent ? 'bg-green-50 text-green-600 hover:bg-green-100' : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                    }`}
                  >
                    {attendee.isPresent ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {attendee.isPresent ? 'حاضر' : 'غائب'}
                  </button>
                </td>
                <td className="px-6 py-4 text-left">
                  <button 
                    onClick={() => removeAttendee(attendee.id)}
                    className="text-slate-400 hover:text-rose-500 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {attendees.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-400 text-sm">لا يوجد مشاركون مسجلون بعد.</td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};
