import React, { useCallback, useEffect, useState } from 'react';
import { Network, ChevronDown, Edit2, ChevronRight, Briefcase, Plus } from 'lucide-react';
import { OrgEntity } from '../types';
import { api, ApiError } from '../api/client';
import { useEmployees } from '../api/reference';

/** Arabic labels come from `lookup_items` (domain `entity_type`), never hard-coded. */
interface EntityTypeOption {
  id: string;
  label: string;
  code: string;
}

/** Shape of `GET /org-entities/tree`. */
interface OrgTreeItem {
  id: string;
  name: string;
  entityTypeId: string | null;
  entityType?: { id: string; code: string; label: string } | null;
  parentId: string | null;
  managerEmployeeId: string | null;
  manager?: { id: string; fullName: string } | null;
  managerPhone: string | null;
  extensionNumber: string | null;
  isActive: boolean;
  _count?: { employees: number };
}

interface OrgNodeRow extends OrgEntity {
  typeLabel?: string;
  typeCode?: string;
  managerEmployeeId?: string | null;
}

interface OrgForm {
  name: string;
  type: string;
  managerEmployeeId: string;
  managerPhone: string;
  extensionNumber: string;
  parentId: string;
  isActive: boolean;
}

const TYPE_COLORS: Record<string, string> = {
  facility: 'bg-purple-100 text-purple-700 border-purple-200',
  branch: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  department: 'bg-blue-100 text-blue-700 border-blue-200',
  section: 'bg-green-100 text-green-700 border-green-200',
  unit: 'bg-orange-100 text-orange-700 border-orange-200',
};

const typeColor = (code?: string) => (code && TYPE_COLORS[code]) || 'bg-slate-100 text-slate-700 border-slate-200';

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'تعذر إكمال العملية';
}

function toRow(item: OrgTreeItem): OrgNodeRow {
  return {
    id: item.id,
    name: item.name,
    type: item.entityTypeId ?? '',
    typeLabel: item.entityType?.label,
    typeCode: item.entityType?.code,
    manager: item.manager?.fullName ?? undefined,
    managerEmployeeId: item.managerEmployeeId,
    managerPhone: item.managerPhone ?? '',
    extensionNumber: item.extensionNumber ?? '',
    parentId: item.parentId,
    isActive: item.isActive,
    count: item._count?.employees,
  };
}

const emptyForm = (defaultType: string): OrgForm => ({
  name: '',
  type: defaultType,
  managerEmployeeId: '',
  managerPhone: '',
  extensionNumber: '',
  parentId: '',
  isActive: true,
});

const toForm = (entity: OrgNodeRow): OrgForm => ({
  name: entity.name,
  type: entity.type,
  managerEmployeeId: entity.managerEmployeeId ?? '',
  managerPhone: entity.managerPhone ?? '',
  extensionNumber: entity.extensionNumber ?? '',
  parentId: entity.parentId ?? '',
  isActive: entity.isActive !== false,
});

interface OrgNodeProps {
  entity: OrgNodeRow;
  childrenEntities: OrgNodeRow[];
  allEntities: OrgNodeRow[];
  level: number;
  onEdit: (entity: OrgNodeRow) => void;
}

const OrgNode: React.FC<OrgNodeProps> = ({ entity, childrenEntities, allEntities, level, onEdit }) => {
  const [expanded, setExpanded] = useState(true);
  const isActive = entity.isActive !== false;
  const color = typeColor(entity.typeCode);
  const label = entity.typeLabel || entity.typeCode || 'غير محدد';

  return (
    <div className="flex flex-col mb-4">
      <div className="flex items-center gap-3">
        {childrenEntities.length > 0 && (
          <button onClick={() => setExpanded(!expanded)} className="text-slate-400 hover:text-slate-600 transition-colors p-1 bg-slate-50 rounded-md border border-slate-200">
            {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4 rtl:rotate-180" />}
          </button>
        )}
        {childrenEntities.length === 0 && <div className="w-6 h-6" />}

        <div className={`flex-1 flex items-center justify-between p-4 rounded-xl border shadow-sm ${isActive ? color.replace('text-', 'bg-white text-slate-800 border-l-4 border-l-') : 'bg-slate-50 text-slate-400 border-slate-200 border-l-4 border-l-slate-300 opacity-75'}`}>
          <div className="flex items-center gap-4">
            <div className={`p-2 rounded-lg bg-opacity-20 ${isActive ? color : 'bg-slate-200 text-slate-500'}`}>
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h3 className={`font-bold ${isActive ? 'text-slate-800' : 'text-slate-500 line-through'}`}>{entity.name}</h3>
                <span className={`text-[10px] px-2 py-0.5 rounded-full border ${isActive ? color : 'bg-slate-100 text-slate-500 border-slate-200'}`}>{label}</span>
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
};

export const DepartmentsModule: React.FC = () => {
  const { employees } = useEmployees();
  const [entities, setEntities] = useState<OrgNodeRow[]>([]);
  const [entityTypes, setEntityTypes] = useState<EntityTypeOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [editingEntity, setEditingEntity] = useState<OrgNodeRow | null>(null);
  const [editForm, setEditForm] = useState<OrgForm>(emptyForm(''));
  const [isAdding, setIsAdding] = useState(false);
  const [newEntity, setNewEntity] = useState<OrgForm>(emptyForm(''));
  const [entityToDelete, setEntityToDelete] = useState<OrgNodeRow | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    try {
      const [tree, types] = await Promise.all([
        api.get<{ items: OrgTreeItem[] }>('/org-entities/tree'),
        api.get<{ items: EntityTypeOption[] }>('/reference/lookups?domain=entity_type'),
      ]);
      setEntities((tree.items ?? []).map(toRow));
      setEntityTypes(types.items ?? []);
      setError(null);
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Keep the "new entity" form pointed at a real lookup id once types arrive.
  useEffect(() => {
    const fallback = entityTypes[0]?.id ?? '';
    if (!fallback) return;
    setNewEntity(prev => (prev.type ? prev : { ...prev, type: fallback }));
  }, [entityTypes]);

  const topLevelEntities = entities.filter(e => !e.parentId);

  const handleEditOpen = (entity: OrgNodeRow) => {
    setFormError(null);
    setEditingEntity(entity);
    setEditForm(toForm(entity));
  };

  const payload = (form: OrgForm) => ({
    name: form.name.trim(),
    entityTypeId: form.type || null,
    parentId: form.parentId || null,
    managerEmployeeId: form.managerEmployeeId || null,
    managerPhone: form.managerPhone.trim() || null,
    extensionNumber: form.extensionNumber.trim() || null,
  });

  const handleSave = async () => {
    if (!editingEntity || !editForm.name.trim()) return;
    setSaving(true);
    setFormError(null);
    try {
      await api.patch(`/org-entities/${editingEntity.id}`, { ...payload(editForm), isActive: editForm.isActive });
      setEditingEntity(null);
      await reload();
    } catch (saveError) {
      setFormError(errorText(saveError));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (editingEntity) setEntityToDelete(editingEntity);
  };

  const confirmDelete = async () => {
    if (!entityToDelete) return;
    setSaving(true);
    try {
      // DB keeps `parentId` on delete-restrict, so re-parent children first — that
      // is what the confirmation dialog promises the user.
      const children = entities.filter(e => e.parentId === entityToDelete.id);
      for (const child of children) {
        await api.patch(`/org-entities/${child.id}`, { parentId: entityToDelete.parentId ?? null });
      }
      await api.delete(`/org-entities/${entityToDelete.id}`);
      setEntityToDelete(null);
      if (editingEntity?.id === entityToDelete.id) setEditingEntity(null);
      await reload();
    } catch (deleteError) {
      setEntityToDelete(null);
      setError(errorText(deleteError));
    } finally {
      setSaving(false);
    }
  };

  const handleAddEntity = async () => {
    if (!newEntity.name.trim() || !newEntity.type) return;
    setSaving(true);
    setFormError(null);
    try {
      await api.post('/org-entities', { ...payload(newEntity), isActive: true });
      setIsAdding(false);
      setNewEntity(emptyForm(entityTypes[0]?.id ?? ''));
      await reload();
    } catch (addError) {
      setFormError(errorText(addError));
    } finally {
      setSaving(false);
    }
  };

  const closeAdd = () => {
    setIsAdding(false);
    setFormError(null);
    setNewEntity(emptyForm(entityTypes[0]?.id ?? ''));
  };

  const formTypeOptions = (current?: string) => {
    const options = entityTypes.map(type => (
      <option key={type.id} value={type.id}>{type.label}</option>
    ));
    if (current && !entityTypes.some(type => type.id === current)) {
      const currentLabel = editingEntity?.typeLabel || current;
      options.unshift(<option key="legacy" value={current}>{currentLabel}</option>);
    }
    return options;
  };

  return (
    <div className="p-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 space-y-4 sm:space-y-0">
        <h2 className="text-xl font-bold text-slate-800 flex items-center">
          <Network className="w-6 h-6 ml-2 text-primary-600" />
          الهيكل التنظيمي
        </h2>
        <button
          onClick={() => { setFormError(null); setIsAdding(true); }}
          className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center transition-colors"
        >
          <Plus className="w-4 h-4 ml-2" />
          إضافة كيان جديد
        </button>
      </div>

      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => void reload()} className="font-bold underline">إعادة المحاولة</button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6">
        {isLoading ? (
          <p className="text-sm text-slate-400 text-center py-10">جارٍ تحميل الهيكل التنظيمي…</p>
        ) : topLevelEntities.length === 0 ? (
          <p className="text-sm text-slate-400 text-center py-10">
            {error ? 'تعذر عرض الهيكل.' : 'لا توجد كيانات تنظيمية مسجلة بعد.'}
          </p>
        ) : (
          topLevelEntities.map(entity => (
            <OrgNode
              key={entity.id}
              entity={entity}
              childrenEntities={entities.filter(e => e.parentId === entity.id)}
              allEntities={entities}
              level={0}
              onEdit={handleEditOpen}
            />
          ))
        )}
      </div>

      {editingEntity && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 flex-shrink-0">
              <h3 className="font-bold text-slate-800">تعديل كيان: {editingEntity.name}</h3>
              <button onClick={() => { setEditingEntity(null); setFormError(null); }} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {formError && <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{formError}</p>}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">اسم الكيان <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">نوع الكيان <span className="text-red-500">*</span></label>
                  <select
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={editForm.type}
                    onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                  >
                    {formTypeOptions(editingEntity.type)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">مدير الكيان</label>
                  <select
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={editForm.managerEmployeeId}
                    onChange={(e) => setEditForm({ ...editForm, managerEmployeeId: e.target.value })}
                  >
                    <option value="">بدون مدير</option>
                    {editForm.managerEmployeeId && !employees.some(employee => employee.id === editForm.managerEmployeeId) && (
                      <option value={editForm.managerEmployeeId}>{editingEntity.manager || 'موظف غير مدرج'}</option>
                    )}
                    {employees.map(employee => (
                      <option key={employee.id} value={employee.id}>{employee.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم هاتف المدير المباشر</label>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={editForm.managerPhone}
                    onChange={(e) => setEditForm({ ...editForm, managerPhone: e.target.value })}
                    placeholder="05XXXXXXXX"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم التحويلة</label>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={editForm.extensionNumber}
                    onChange={(e) => setEditForm({ ...editForm, extensionNumber: e.target.value })}
                    placeholder="مثال: 1234"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">تتبع إلى (اختياري)</label>
                <select
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={editForm.parentId}
                  onChange={(e) => setEditForm({ ...editForm, parentId: e.target.value })}
                >
                  <option value="">لا يوجد (مستوى أعلى)</option>
                  {entities.filter(e => e.id !== editingEntity.id).map(e => (
                    <option key={e.id} value={e.id}>{e.name} - ({e.typeLabel || e.typeCode || 'غير محدد'})</option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-2">
                  يمكن لمدير النظام تحديد من يتبع له هذا الكيان بشكل اختياري لبناء الهيكل الهرمي.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                  <input
                    type="checkbox"
                    checked={editForm.isActive}
                    onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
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
                disabled={saving}
                className="px-4 py-2 text-sm font-bold text-red-600 bg-red-50 border border-red-100 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50"
              >
                حذف الكيان
              </button>
              <div className="flex gap-3">
                <button
                  onClick={() => { setEditingEntity(null); setFormError(null); }}
                  className="px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  إلغاء
                </button>
                <button
                  onClick={() => void handleSave()}
                  disabled={!editForm.name.trim() || saving}
                  className="px-4 py-2 text-sm font-bold text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50"
                >
                  {saving ? 'جارٍ الحفظ…' : 'حفظ التعديلات'}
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
              <button onClick={closeAdd} className="text-slate-400 hover:text-slate-600">
                &times;
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              {formError && <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">{formError}</p>}
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">اسم الكيان <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={newEntity.name}
                  onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
                  placeholder="مثال: قسم الطوارئ"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">نوع الكيان <span className="text-red-500">*</span></label>
                  <select
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={newEntity.type}
                    onChange={(e) => setNewEntity({ ...newEntity, type: e.target.value })}
                    disabled={entityTypes.length === 0}
                  >
                    {entityTypes.length === 0 && <option value="">لا توجد أنواع متاحة</option>}
                    {formTypeOptions()}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">مدير الكيان</label>
                  <select
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={newEntity.managerEmployeeId}
                    onChange={(e) => setNewEntity({ ...newEntity, managerEmployeeId: e.target.value })}
                  >
                    <option value="">بدون مدير</option>
                    {employees.map(employee => (
                      <option key={employee.id} value={employee.id}>{employee.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم هاتف المدير المباشر</label>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={newEntity.managerPhone}
                    onChange={(e) => setNewEntity({ ...newEntity, managerPhone: e.target.value })}
                    placeholder="05XXXXXXXX"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">رقم التحويلة</label>
                  <input
                    type="text"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 font-mono text-right"
                    value={newEntity.extensionNumber}
                    onChange={(e) => setNewEntity({ ...newEntity, extensionNumber: e.target.value })}
                    placeholder="مثال: 1234"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-slate-700 mb-2">يتبع لـ (اختياري)</label>
                <select
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  value={newEntity.parentId}
                  onChange={(e) => setNewEntity({ ...newEntity, parentId: e.target.value })}
                >
                  <option value="">لا يوجد (مستوى أعلى)</option>
                  {entities.map(e => (
                    <option key={e.id} value={e.id}>{e.name} - ({e.typeLabel || e.typeCode || 'غير محدد'})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="p-5 border-t border-slate-100 flex justify-end gap-3 bg-slate-50 flex-shrink-0">
              <button
                onClick={closeAdd}
                className="px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                onClick={() => void handleAddEntity()}
                disabled={!newEntity.name.trim() || !newEntity.type || saving}
                className="px-4 py-2 text-sm font-bold text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'جارٍ الإضافة…' : 'إضافة'}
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
                <br />
                سيتم نقل جميع الكيانات التابعة له إلى مستواه الحالي بشكل تلقائي.
              </p>
            </div>

            <div className="p-5 border-t border-slate-100 flex justify-between gap-3 bg-slate-50">
              <button
                onClick={() => setEntityToDelete(null)}
                disabled={saving}
                className="flex-1 px-4 py-2 text-sm font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors disabled:opacity-50"
              >
                تراجع
              </button>
              <button
                onClick={() => void confirmDelete()}
                disabled={saving}
                className="flex-1 px-4 py-2 text-sm font-bold text-white bg-red-600 rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
              >
                {saving ? 'جارٍ الحذف…' : 'تأكيد الحذف'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
