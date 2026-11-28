import React, { useRef, useState } from 'react';
import { X, Trash2, Check, PenTool, MessageSquare, Share2 } from 'lucide-react';
import SignatureCanvas from 'react-signature-canvas';

interface SignatureModalProps {
  onClose: () => void;
  onSave: (data: { signature: string; directive?: string; referrals?: string[] }) => void;
}

export const SignatureModal: React.FC<SignatureModalProps> = ({ onClose, onSave }) => {
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [isEmpty, setIsEmpty] = useState(true);
  const [directive, setDirective] = useState('');
  const [referrals, setReferrals] = useState<string[]>([]);
  const [newReferral, setNewReferral] = useState('');

  const availableDepartments = [
    'الموارد البشرية',
    'الشؤون المالية',
    'تقنية المعلومات',
    'العلاقات العامة',
    'الشؤون القانونية',
    'إدارة المشاريع',
    'الأرشفة المركزية'
  ];

  const clear = () => {
    sigCanvas.current?.clear();
    setIsEmpty(true);
  };

  const toggleReferral = (dept: string) => {
    if (referrals.includes(dept)) {
      setReferrals(referrals.filter(r => r !== dept));
    } else {
      setReferrals([...referrals, dept]);
    }
  };

  const save = () => {
    if (sigCanvas.current?.isEmpty()) return;
    const dataUrl = sigCanvas.current?.getCanvas().toDataURL('image/png');
    if (dataUrl) {
      onSave({
        signature: dataUrl,
        directive: directive.trim() || undefined,
        referrals: referrals.length > 0 ? referrals : undefined
      });
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4">
      <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PenTool className="w-5 h-5" />
            <h3 className="font-black text-sm">اعتماد المراسلة وإحالتها</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-lg">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <label className="text-xs font-black text-slate-500 flex items-center gap-2">
              <PenTool className="w-3.5 h-3.5" />
              التوقيع الإلكتروني
            </label>
            <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl overflow-hidden h-48 relative">
              <SignatureCanvas 
                ref={sigCanvas}
                penColor="#0f172a"
                canvasProps={{
                  className: 'signature-canvas w-full h-full cursor-crosshair',
                  style: { width: '100%', height: '100%' }
                }}
                onBegin={() => setIsEmpty(false)}
              />
              {isEmpty && (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-300 text-xs font-bold">
                  وقع هنا يدوياً...
                </div>
              )}
            </div>
            <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold">
              <p>● التوقيع يحل محل الختم اليدوي</p>
              <button 
                onClick={clear}
                className="flex items-center gap-1 text-red-500 hover:text-red-600 transition-colors"
              >
                <Trash2 className="w-3 h-3" />
                مسح التوقيع
              </button>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-500 flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-primary-600" />
                التوجيه الإداري (اختياري)
              </label>
              <textarea 
                className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs font-bold outline-none focus:border-primary-500 h-24 resize-none"
                placeholder="اكتب التوجيه هنا..."
                value={directive}
                onChange={(e) => setDirective(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-black text-slate-500 flex items-center gap-2">
                <Share2 className="w-3.5 h-3.5 text-primary-600" />
                الإحالة إلى الإدارات المعنية
              </label>
              <div className="flex flex-wrap gap-2">
                {availableDepartments.map(dept => (
                  <button
                    key={dept}
                    onClick={() => toggleReferral(dept)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all border ${
                      referrals.includes(dept)
                        ? 'bg-primary-600 border-primary-600 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-primary-400'
                    }`}
                  >
                    {dept}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p-6 bg-slate-50 border-t border-slate-100 grid grid-cols-2 gap-4">
          <button 
            onClick={onClose}
            className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-black text-slate-500 hover:bg-slate-100 transition-all"
          >
            إلغاء العملية
          </button>
          <button 
            onClick={save}
            disabled={isEmpty}
            className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 hover:bg-black transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
          >
            <Check className="w-4 h-4" />
            اعتماد التوقيع والإحالة
          </button>
        </div>
      </div>
    </div>
  );
};
