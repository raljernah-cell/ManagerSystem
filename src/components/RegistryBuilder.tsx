import React, { useState } from 'react';
import { Save, Trash2, Plus, Edit2, LayoutList, ActivitySquare, UserMinus, FileWarning, Activity } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { RegistrySchema, RegistryField, FieldType } from '../types';

const iconMap: Record<string, React.FC<any>> = {
  UserMinus, FileWarning, ActivitySquare, ShieldCheck: Activity, Activity, LayoutList
};

export const RegistryBuilder: React.FC = () => {
  const { schemas, saveSchema, deleteSchema, kpiCategories } = useSettings();
  const [editingSchema, setEditingSchema] = useState<RegistrySchema | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [newField, setNewField] = useState<Partial<RegistryField>>({ type: 'text', required: true });

  const handleCreateNewSchema = () => {
    setEditingSchema({
      id: `schema-${Date.now()}`,
      name: 'سجل جديد',
      iconName: 'LayoutList',
      includePatientInfo: true,
      kpiName: 'مؤشر السجل الجديد',
      target: '100',
      category: 'عام',
      owner: 'الإدارة',
      bestDirection: 'higher',
      fields: []
    });
  };

  const handleEditSchema = (schema: RegistrySchema) => {
    setEditingSchema(JSON.parse(JSON.stringify(schema)));
  };

  const handleDeleteSchema = async (id: string) => {
    if (!confirm('هل أنت متأكد من حذف هذا السجل والمؤشر المرتبط به؟')) return;
    setError(null);
    try {
      await deleteSchema(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر حذف السجل');
    }
  };

  const handleSaveSchema = async () => {
    if (!editingSchema || isSaving) return;
    setError(null);
    setIsSaving(true);
    try {
      await saveSchema(editingSchema);
      setEditingSchema(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر حفظ السجل وحقوله');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddField = () => {
    if (!editingSchema || !newField.label) return;
    const fieldToAdd: RegistryField = {
      id: `f-${Date.now()}`,
      label: newField.label,
      type: newField.type as FieldType,
      options: newField.options || '',
      required: newField.required || false
    };
    
    setEditingSchema({
      ...editingSchema,
      fields: [...editingSchema.fields, fieldToAdd]
    });
    
    setNewField({ type: 'text', required: true, label: '', options: '' });
  };

  const handleRemoveField = (fieldId: string) => {
    if (!editingSchema) return;
    setEditingSchema({
      ...editingSchema,
      fields: editingSchema.fields.filter(f => f.id !== fieldId)
    });
  };

  if (editingSchema) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-full overflow-hidden">
        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <div>
            <h2 className="text-lg font-black text-slate-800">أداة بناء السجلات السريرية</h2>
            <p className="text-xs text-slate-500">تكوين خصائص السجل، إعداد المؤشر المرتبط، وتحديد الحقول المطلوبة</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setEditingSchema(null)} className="px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50">إلغاء</button>
            <button onClick={handleSaveSchema} disabled={isSaving} className="px-5 py-2 text-sm font-black text-white bg-slate-800 rounded-xl hover:bg-slate-900 disabled:opacity-60 flex items-center gap-2">
              <Save className="w-4 h-4" /> {isSaving ? 'جارٍ الحفظ…' : 'حفظ السجل والتكوين'}
            </button>
          </div>
        </div>
        <div className="p-6 overflow-y-auto flex-1 space-y-8">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
          )}
          <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
            <h3 className="text-sm font-black text-slate-800 mb-4">1. الإعدادات الأساسية والمؤشر المرتبط</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase">اسم السجل</label>
                <input type="text" value={editingSchema.name} onChange={e => setEditingSchema({...editingSchema, name: e.target.value})} className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase">أيقونة السجل</label>
                <select value={editingSchema.iconName} onChange={e => setEditingSchema({...editingSchema, iconName: e.target.value})} className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none">
                  {Object.keys(iconMap).map(key => <option key={key} value={key}>{key}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase">اسم المؤشر (KPI) الناتج عن السجل</label>
                <input type="text" value={editingSchema.kpiName} onChange={e => setEditingSchema({...editingSchema, kpiName: e.target.value})} className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none" />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase">الرقم المستهدف للمؤشر</label>
                <input type="text" value={editingSchema.target} onChange={e => setEditingSchema({...editingSchema, target: e.target.value})} className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none dir-ltr" />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase">اتجاه الأفضل</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input type="radio" checked={editingSchema.bestDirection === 'higher'} onChange={() => setEditingSchema({...editingSchema, bestDirection: 'higher'})} className="text-primary-600 focus:ring-primary-500" />
                    أعلى (Higher)
                  </label>
                  <label className="flex items-center gap-2 text-sm font-bold">
                    <input type="radio" checked={editingSchema.bestDirection === 'lower'} onChange={() => setEditingSchema({...editingSchema, bestDirection: 'lower'})} className="text-primary-600 focus:ring-primary-500" />
                    أسفل (Lower)
                  </label>
                </div>
              </div>
              <div className="space-y-2 col-span-2">
                <label className="text-sm font-black text-slate-800">معادلة قياس المؤشر</label>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-500 uppercase">البسط (Numerator)</label>
                    <input type="text" value={editingSchema.numerator || ''} onChange={e => setEditingSchema({...editingSchema, numerator: e.target.value})} placeholder="مثال: عدد الحالات" className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-500 uppercase">المقام (Denominator)</label>
                    <input type="text" value={editingSchema.denominator || ''} onChange={e => setEditingSchema({...editingSchema, denominator: e.target.value})} placeholder="مثال: إجمالي الحالات" className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-500 uppercase">المعامل (Factor)</label>
                    <input type="text" value={editingSchema.factor || ''} onChange={e => setEditingSchema({...editingSchema, factor: e.target.value})} placeholder="مثال: 100" className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none dir-ltr" />
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase">فئة المؤشر</label>
                <select value={editingSchema.category} onChange={e => setEditingSchema({...editingSchema, category: e.target.value})} className="w-full px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold focus:border-primary-500 outline-none">
                  <option value="">-- اختر الفئة --</option>
                  {kpiCategories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                </select>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
              <input type="checkbox" id="includePatient" checked={editingSchema.includePatientInfo} onChange={e => setEditingSchema({...editingSchema, includePatientInfo: e.target.checked})} className="w-5 h-5 rounded text-primary-600 focus:ring-primary-500" />
              <label htmlFor="includePatient" className="text-sm font-bold text-slate-700 cursor-pointer">
                تضمين بيانات المريض الأساسية تلقائياً
              </label>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 bg-slate-50">
              <h3 className="text-sm font-black text-slate-800">2. أداة تكوين الأعمدة (الحقول المخصصة للسجل)</h3>
            </div>
            <table className="w-full text-right text-sm">
              <thead className="bg-white text-[10px] text-slate-500 uppercase font-black border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3">عنوان الحقل</th>
                  <th className="px-4 py-3">نوع الحقل</th>
                  <th className="px-4 py-3">الخيارات</th>
                  <th className="px-4 py-3 text-center">إلزامي؟</th>
                  <th className="px-4 py-3 w-16"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {editingSchema.fields.map(field => (
                  <tr key={field.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-700">{field.label}</td>
                    <td className="px-4 py-3 font-mono text-slate-500">{field.type}</td>
                    <td className="px-4 py-3 text-slate-500">{field.options || '-'}</td>
                    <td className="px-4 py-3 text-center">{field.required ? 'نعم' : 'لا'}</td>
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => handleRemoveField(field.id)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
                
                <tr className="bg-primary-50/30">
                  <td className="px-4 py-3">
                    <input type="text" placeholder="اسم الحقل الجديد" value={newField.label || ''} onChange={e => setNewField({...newField, label: e.target.value})} className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-bold outline-none focus:border-primary-500" />
                  </td>
                  <td className="px-4 py-3">
                    <select value={newField.type} onChange={e => setNewField({...newField, type: e.target.value as FieldType})} className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm font-bold outline-none focus:border-primary-500">
                      <option value="text">نص (Text)</option>
                      <option value="number">رقم (Number)</option>
                      <option value="date">تاريخ (Date)</option>
                      <option value="datetime-local">تاريخ ووقت</option>
                      <option value="select">قائمة منسدلة (Select)</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <input type="text" disabled={newField.type !== 'select'} placeholder="خيار1, خيار2..." value={newField.options || ''} onChange={e => setNewField({...newField, options: e.target.value})} className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-sm outline-none focus:border-primary-500 disabled:bg-slate-100 disabled:cursor-not-allowed" />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <input type="checkbox" checked={newField.required} onChange={e => setNewField({...newField, required: e.target.checked})} className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500" />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button onClick={handleAddField} disabled={!newField.label} className="p-1.5 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"><Plus className="w-4 h-4" /></button>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col flex-1 min-h-[400px]">
      <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
        <div>
          <h2 className="text-lg font-black text-slate-800">إدارة السجلات وتكوين المؤشرات</h2>
          <p className="text-xs text-slate-500">من هنا يمكنك برمجة سجلاتك ومؤشراتك بالكامل</p>
        </div>
        <button onClick={handleCreateNewSchema} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-900 text-white font-black text-sm rounded-xl flex items-center gap-2 shadow-sm transition-colors">
          <Plus className="w-4 h-4" /> بناء سجل ومؤشر جديد
        </button>
      </div>
      <div className="p-6 overflow-y-auto flex-1">
        {error && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {schemas.map(schema => {
            const Icon = iconMap[schema.iconName] || iconMap.ActivitySquare;
            return (
              <div key={schema.id} className="border border-slate-200 rounded-2xl p-5 hover:border-primary-300 transition-colors group relative overflow-hidden bg-white">
                <div className="absolute top-0 right-0 w-20 h-20 bg-slate-50 rounded-bl-full -z-10 transition-transform group-hover:scale-110"></div>
                <div className="flex justify-between items-start mb-4">
                  <div className="p-3 bg-slate-100 text-slate-600 rounded-xl"><Icon className="w-6 h-6" /></div>
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => handleEditSchema(schema)} className="p-1.5 text-primary-600 hover:bg-primary-50 rounded-lg"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => handleDeleteSchema(schema.id)} className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
                <h3 className="text-lg font-black text-slate-800 mb-1">{schema.name}</h3>
                <p className="text-xs text-slate-500 font-medium mb-4 line-clamp-1">مؤشر: {schema.kpiName}</p>
                <div className="flex items-center justify-between text-xs font-bold text-slate-600 bg-slate-50 p-3 rounded-xl">
                  <span>الأعمدة (الحقول):</span>
                  <span className="text-primary-700">{schema.fields.length} حقل مخصص</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  );
};
