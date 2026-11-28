import React, { useState, useEffect } from 'react';
import { Network, Users, ChevronDown, Edit2, ChevronRight, Briefcase, Plus } from 'lucide-react';
import { OrgEntity, OrgEntityType } from '../types';
import { useSettings } from '../context/SettingsContext';
import { initialOrgChart } from '../data';
import { useFirestoreCollection } from '../hooks/useFirestoreCollection';

const entityTypes: Record<OrgEntityType, { label: string, color: string }> = {
  president: { label: 'رئيس الهيئة', color: 'bg-purple-100 text-purple-700 border-purple-200' },
  vice_president: { label: 'نائب رئيس الهيئة للشؤون السريرية', color: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  general_admin: { label: 'إدارة عامة', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  admin: { label: 'إدارة', color: 'bg-sky-100 text-sky-700 border-sky-200' },
  center: { label: 'مركز', color: 'bg-teal-100 text-teal-700 border-teal-200' },
  section: { label: 'قسم', color: 'bg-green-100 text-green-700 border-green-200' },
  unit: { label: 'وحدة', color: 'bg-orange-100 text-orange-700 border-orange-200' },
};

interface OrgNodeProps {
  entity: OrgEntity;
  childrenEntities: OrgEntity[];
  allEntities: OrgEntity[];
  level: number;
  onEdit: (entity: OrgEntity) => void;
}

const OrgNode: React.FC<OrgNodeProps> = ({ entity, childrenEntities, allEntities, level, onEdit }) => {
  const [expanded, setExpanded] = useState(true);
  const { entityTypes: globalEntityTypes } = useSettings();
  
  const customType = globalEntityTypes.find(t => t.id === entity.type);
  const typeInfo = customType 
    ? { label: customType.name, color: 'bg-blue-100 text-blue-700 border-blue-200' }
    : entityTypes[entity.type] || { label: entity.type, color: 'bg-slate-100 text-slate-700 border-slate-200' };

  const isActive = entity.isActive !== false;
  
  return (
    <div className="flex flex-col mb-4">
      <div className="flex items-center gap-3">
        {childrenEntities.length > 0 && (
          <button onClick={() => setExpanded(!expanded)} className="text-slate-400 hover:text-slate-600 transition-colors p-1 bg-slate-50 rounded-md border border-slate-200">
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4 rtl:rotate-180" />}
          </button>
        )}
        {childrenEntities.length === 0 && <div className="w-6 h-6" />}
        
        <div className={`flex-1 flex items-center justify-between p-4 rounded-xl border shadow-sm ${isActive ? typeInfo.color.replace('text-', 'bg-white text-slate-800 border-l-4 border-l-') : 'bg-slate-50 text-slate-400 border-slate-200 border-l-4 border-l-slate-300 opacity-75'}`}>
          <div className="flex items-center gap-4">
            <div className={`p-2 rounded-lg bg-opacity-20 ${isActive ? typeInfo.color : 'bg-slate-200 text-slate-500'}`}>
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className={`font-bold ${isActive ? 'text-slate-800' : 'text-slate-500 line-through'}`}>{entity.name}</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${isActive ? typeInfo.color : 'bg-slate-100 text-slate-500 border-slate-200'}`}>{typeInfo.label}</span>
                {!isActive && <span className="text-[10px] px-2 py-0.5 rounded-full border bg-red-50 text-red-600 border-red-200 font-bold">معطل</span>}
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mt-1">
                {entity.manager && <span>المدير: <span className="font-bold">{entity.manager}</span></span>}
                {entity.managerPhone && <span>هاتف المدير: <span className="font-mono">{entity.managerPhone}</span></span>}
                {entity.extensionNumber && <span>التحويلة: <span className="font-mono">{entity.extensionNumber}</span></span>}
                {entity.count !== undefined && <span>الموظفين: {entity.count}</span>}
              </div>
            </div>
          </div>
          <button 
            onClick={() => onEdit(entity)}
            className="p-2 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
            title="تعديل الكيان"
          >
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
      </div>
      
      {expanded && childrenEntities.length > 0 && (
        <div className="mt-4 pr-10 rtl:pr-8 rtl:border-r-2 ltr:pl-8 ltr:border-l-2 border-slate-200 flex flex-col gap-2">
          {childrenEntities.map(child => (
            <OrgNode 
              key={child.id}
              entity={child}
              childrenEntities={allEntities.filter(e => e.parentId === child.id)}
              allEntities={allEntities}
              level={level + 1}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export const DepartmentsModule: React.FC = () => {
  const { entityTypes: globalEntityTypes } = useSettings();
  const { data: entities, updateData: setEntities, isLoading } = useFirestoreCollection<OrgEntity>('departments', initialOrgChart);
  const [editingEntity, setEditingEntity] = useState<OrgEntity | null>(null);
  const [editForm, setEditForm] = useState<Partial<OrgEntity>>({});
  const [isAdding, setIsAdding] = useState(false);
  const [newEntity, setNewEntity] = useState<Partial<OrgEntity>>({
    name: '',
    type: globalEntityTypes.length > 0 ? globalEntityTypes[0].id : 'section',
    manager: '',
    managerPhone: '',
    extensionNumber: '',
    parentId: ''
  });

  const [entityToDelete, setEntityToDelete] = useState<OrgEntity | null>(null);

  // Update default type when global types change or component mounts
  useEffect(() => {
    if (isAdding && !newEntity.type && globalEntityTypes.length > 0) {
      setNewEntity(prev => ({ ...prev, type: globalEntityTypes[0].id }));
    }
  }, [isAdding, globalEntityTypes]);

  const topLevelEntities = entities.filter(e => !e.parentId);

  const handleEditOpen = (entity: OrgEntity) => {
    setEditingEntity(entity);
    setEditForm(entity);
  };

  const handleSave = () => {
    if (editingEntity && editForm) {
      setEntities(entities.map(e => e.id === editingEntity.id ? { ...e, ...editForm } as OrgEntity : e));
      setEditingEntity(null);
    }
  };

  const handleDelete = () => {
    if (editingEntity) {
      setEntityToDelete(editingEntity);
    }
  };

  const confirmDelete = () => {
    if (entityToDelete) {
      setEntities(entities.filter(e => e.id !== entityToDelete.id).map(e => {
        if (e.parentId === entityToDelete.id) {
          return { ...e, parentId: entityToDelete.parentId || null };
        }
        return e;
      }));
      if (editingEntity?.id === entityToDelete.id) {
        setEditingEntity(null);
      }
      setEntityToDelete(null);
    }
  };

  const handleAddEntity = () => {
    if (!newEntity.name || !newEntity.type) return;
    
    const entityToAdd: OrgEntity = {
      id: `entity_${Date.now()}`,
      name: newEntity.name,
      type: newEntity.type as OrgEntityType,
      manager: newEntity.manager || undefined,
      managerPhone: newEntity.managerPhone || undefined,
      extensionNumber: newEntity.extensionNumber || undefined,
      parentId: newEntity.parentId || null,
      isActive: true,
      count: 0
    };
    
    setEntities([...entities, entityToAdd]);
    setIsAdding(false);
    setNewEntity({ 
      name: '', 
      type: globalEntityTypes.length > 0 ? globalEntityTypes[0].id : 'section', 
      manager: '', 
      managerPhone: '', 
      extensionNumber: '', 
      parentId: '' 
    });
  };

  return (
    <div className="p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 space-y-4 sm:space-y-0">
        <h2 className="text-xl font-bold text-slate-800 flex items-center">
          <Network className="w-6 h-6 ml-2 text-primary-600" />
          الهيكل التنظيمي
        </h2>
        <button 
          onClick={() => setIsAdding(true)}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center transition-colors"
        >
          <Plus className="w-4 h-4 ml-2" />
          إضافة كيان جديد
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        {topLevelEntities.map(entity => (
          <OrgNode 
            key={entity.id}
            entity={entity}
            childrenEntities={entities.filter(e => e.parentId === entity.id)}
            allEntities={entities}
            level={0}
            onEdit={handleEditOpen}
          />
        ))}
      </div>

      {editingEntity && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 flex-shrink-0">
              <h3 className="font-bold text-slate-800">تعديل كيان: {editingEntity.name}</h3>
              <button onClick={() => setEditingEntity(null)} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>
            
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">اسم الكيان <span className="text-red-500">*</span></label>
                <input 
                  type="text" 
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={editForm.name || ''}
                  onChange={(e) => setEditForm({...editForm, name: e.target.value})}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">نوع الكيان <span className="text-red-500">*</span></label>
                  <select 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={editForm.type}
                    onChange={(e) => setEditForm({...editForm, type: e.target.value as OrgEntityType})}
                  >
                    {globalEntityTypes.map(type => (
                      <option key={type.id} value={type.id}>{type.name}</option>
                    ))}
                    {/* Fallback for legacy types not in global list */}
                    {!globalEntityTypes.find(t => t.id === editForm.type) && (
                      <option value={editForm.type}>{entityTypes[editForm.type || '']?.label || editForm.type}</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">مدير الكيان</label>
                  <input 
                    type="text" 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={editForm.manager || ''}
                    onChange={(e) => setEditForm({...editForm, manager: e.target.value})}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم هاتف المدير المباشر</label>
                  <input 
                    type="text" 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={editForm.managerPhone || ''}
                    onChange={(e) => setEditForm({...editForm, managerPhone: e.target.value})}
                    placeholder="05XXXXXXXX"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم التحويلة</label>
                  <input 
                    type="text" 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={editForm.extensionNumber || ''}
                    onChange={(e) => setEditForm({...editForm, extensionNumber: e.target.value})}
                    placeholder="مثال: 1234"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">تتبع إلى (اختياري)</label>
                <select 
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={editForm.parentId || ''}
                  onChange={(e) => setEditForm({...editForm, parentId: e.target.value === '' ? null : e.target.value})}
                >
                  <option value="">لا يوجد (مستوى أعلى)</option>
                  {entities.filter(e => e.id !== editingEntity.id).map(e => {
                    const customType = globalEntityTypes.find(t => t.id === e.type);
                    const typeLabel = customType ? customType.name : (entityTypes[e.type]?.label || e.type);
                    return (
                      <option key={e.id} value={e.id}>{e.name} - ({typeLabel})</option>
                    );
                  })}
                </select>
                <p className="text-xs text-slate-500 mt-2">
                  يمكن لمدير النظام تحديد من يتبع له هذا الكيان بشكل اختياري لبناء الهيكل الهرمي.
                </p>
              </div>
              
              <div className="pt-4 border-t border-slate-100">
                <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                  <input 
                    type="checkbox" 
                    checked={editForm.isActive !== false}
                    onChange={(e) => setEditForm({...editForm, isActive: e.target.checked})}
                    className="w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
                  />
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-slate-800">حالة الكيان (مفعل / معطل)</span>
                    <span className="text-xs text-slate-500">في حالة تعطيل الكيان لن يظهر في القوائم المتاحة للمستخدمين.</span>
                  </div>
                </label>
              </div>
            </div>
            
            <div className="p-5 border-t border-slate-100 flex justify-between items-center bg-slate-50 flex-shrink-0">
              <button 
                onClick={handleDelete}
                className="px-4 py-2 text-sm font-bold text-red-600 bg-red-50 border border-red-100 rounded-lg hover:bg-red-100 transition-colors"
              >
                حذف الكيان
              </button>
              <div className="flex gap-3">
                <button 
                  onClick={() => setEditingEntity(null)}
                  className="px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button 
                  onClick={handleSave}
                  disabled={!editForm.name}
                  className="px-4 py-2 text-sm font-bold text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
                >
                  حفظ التعديلات
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isAdding && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 flex-shrink-0">
              <h3 className="font-bold text-slate-800">إضافة كيان تنظيمي جديد</h3>
              <button onClick={() => {
                setIsAdding(false);
                setNewEntity({ 
                  name: '', 
                  type: globalEntityTypes.length > 0 ? globalEntityTypes[0].id : 'section', 
                  manager: '', 
                  managerPhone: '', 
                  extensionNumber: '', 
                  parentId: '' 
                });
              }} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>
            
            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">اسم الكيان <span className="text-red-500">*</span></label>
                <input 
                  type="text" 
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={newEntity.name}
                  onChange={(e) => setNewEntity({...newEntity, name: e.target.value})}
                  placeholder="مثال: قسم الطوارئ"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">نوع الكيان <span className="text-red-500">*</span></label>
                  <select 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={newEntity.type}
                    onChange={(e) => setNewEntity({...newEntity, type: e.target.value as OrgEntityType})}
                  >
                    {globalEntityTypes.map(type => (
                      <option key={type.id} value={type.id}>{type.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">مدير الكيان</label>
                  <input 
                    type="text" 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={newEntity.manager}
                    onChange={(e) => setNewEntity({...newEntity, manager: e.target.value})}
                    placeholder="مثال: د. أحمد"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم هاتف المدير المباشر</label>
                  <input 
                    type="text" 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={newEntity.managerPhone || ''}
                    onChange={(e) => setNewEntity({...newEntity, managerPhone: e.target.value})}
                    placeholder="05XXXXXXXX"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم التحويلة</label>
                  <input 
                    type="text" 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={newEntity.extensionNumber || ''}
                    onChange={(e) => setNewEntity({...newEntity, extensionNumber: e.target.value})}
                    placeholder="مثال: 1234"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">يتبع لـ (اختياري)</label>
                <select 
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={newEntity.parentId || ''}
                  onChange={(e) => setNewEntity({...newEntity, parentId: e.target.value === '' ? null : e.target.value})}
                >
                  <option value="">لا يوجد (مستوى أعلى)</option>
                  {entities.map(e => {
                    const customType = globalEntityTypes.find(t => t.id === e.type);
                    const typeLabel = customType ? customType.name : (entityTypes[e.type]?.label || e.type);
                    return (
                      <option key={e.id} value={e.id}>{e.name} - ({typeLabel})</option>
                    );
                  })}
                </select>
              </div>
            </div>
            
            <div className="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50 flex-shrink-0">
              <button 
                onClick={() => {
                  setIsAdding(false);
                  setNewEntity({ 
                    name: '', 
                    type: globalEntityTypes.length > 0 ? globalEntityTypes[0].id : 'section', 
                    manager: '', 
                    managerPhone: '', 
                    extensionNumber: '', 
                    parentId: '' 
                  });
                }}
                className="px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button 
                onClick={handleAddEntity}
                disabled={!newEntity.name}
                className="px-4 py-2 text-sm font-bold text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                إضافة
              </button>
            </div>
          </div>
        </div>
      )}

      {entityToDelete && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-[60] p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-sm overflow-hidden">
            <div className="p-6 text-center space-y-4">
              <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <Network className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-slate-800">تأكيد الحذف</h3>
              <p className="text-sm text-slate-500 leading-relaxed">
                هل أنت متأكد من حذف الكيان <span className="font-bold text-slate-800">"{entityToDelete.name}"</span>؟ 
                <br/>
                سيتم نقل جميع الكيانات التابعة له إلى مستواه الحالي بشكل تلقائي.
              </p>
            </div>
            
            <div className="p-5 border-t border-slate-100 flex justify-between gap-3 bg-slate-50">
              <button 
                onClick={() => setEntityToDelete(null)}
                className="flex-1 px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                تراجع
              </button>
              <button 
                onClick={confirmDelete}
                className="flex-1 px-4 py-2 text-sm font-bold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors"
              >
                تأكيد الحذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
