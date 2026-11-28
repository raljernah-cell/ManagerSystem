import React, { useState } from 'react';
import { X, Calendar, Clock, MapPin } from 'lucide-react';
import { MeetingRoom } from '../../../types';

interface FollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (data: { date: string; startTime: string; endTime: string; roomId: string }) => void;
  rooms: MeetingRoom[];
}

export const FollowUpModal: React.FC<FollowUpModalProps> = ({ isOpen, onClose, onConfirm, rooms }) => {
  const [data, setData] = useState({
    date: new Date().toISOString().split('T')[0],
    startTime: '09:00',
    endTime: '10:00',
    roomId: rooms[0]?.id || ''
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg p-8" dir="rtl">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-xl font-black text-slate-900">جدولة اجتماع إلحاقي</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full"><X className="w-5 h-5"/></button>
        </div>
        
        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-black text-slate-400 uppercase">التاريخ</label>
            <input type="date" className="w-full bg-slate-50 border-none rounded-xl py-3 px-4" value={data.date} onChange={e => setData({...data, date: e.target.value})} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-400 uppercase">وقت البدء</label>
              <input type="time" className="w-full bg-slate-50 border-none rounded-xl py-3 px-4" value={data.startTime} onChange={e => setData({...data, startTime: e.target.value})} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-black text-slate-400 uppercase">وقت الانتهاء</label>
              <input type="time" className="w-full bg-slate-50 border-none rounded-xl py-3 px-4" value={data.endTime} onChange={e => setData({...data, endTime: e.target.value})} />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-black text-slate-400 uppercase">القاعة</label>
            <select className="w-full bg-slate-50 border-none rounded-xl py-3 px-4" value={data.roomId} onChange={e => setData({...data, roomId: e.target.value})}>
              {rooms.map(room => <option key={room.id} value={room.id}>{room.name}</option>)}
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-3 mt-8">
          <button onClick={onClose} className="px-6 py-3 rounded-xl font-black text-slate-600 hover:bg-slate-100">إلغاء</button>
          <button onClick={() => { onConfirm(data); onClose(); }} className="px-6 py-3 rounded-xl font-black bg-blue-600 text-white hover:bg-blue-700">إنشاء الاجتماع</button>
        </div>
      </div>
    </div>
  );
};
