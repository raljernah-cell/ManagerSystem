export const priorityColors: Record<string, string> = {
  low: 'bg-slate-50 text-slate-600',
  medium: 'bg-orange-50 text-orange-600',
  high: 'bg-red-50 text-red-600',
  critical: 'bg-red-100 text-red-700'
};

export const statusColors: Record<string, string> = {
  new: 'text-purple-600',
  approved: 'text-blue-600',
  in_progress: 'text-blue-600',
  delayed: 'text-orange-600',
  postponed: 'text-slate-600',
  completed: 'text-green-600',
  cancelled: 'text-gray-500',
  closed_non_final: 'text-slate-700 font-bold',
};

export const statusLabels: Record<string, string> = {
  new: 'جديدة',
  approved: 'معتمدة',
  in_progress: 'قيد التنفيذ',
  delayed: 'متعثرة',
  postponed: 'مؤجلة',
  completed: 'مكتملة',
  cancelled: 'ملغاة',
  closed_non_final: 'مغلق غير نهائي',
};

export const statusColorsHex: Record<string, string> = {
  new: '#9333ea',
  approved: '#2563eb',
  in_progress: '#2563eb',
  delayed: '#ea580c',
  postponed: '#475569',
  completed: '#16a34a',
  cancelled: '#64748b',
  closed_non_final: '#475569',
};

export const priorityLabels: Record<string, string> = {
  low: 'منخفضة',
  medium: 'متوسطة',
  high: 'عالية',
  critical: 'حرجة',
};

/**
 * `closedStatusIds` is the set of statuses that must never be "overdue"
 * (completed/closed), derived from the reference lists by the caller.
 */
export const getDateStatus = (
  dueDate: string,
  status: string,
  closedStatusIds: readonly string[] = [],
): 'overdue' | 'due_soon' | 'normal' => {
  if (closedStatusIds.includes(status)) return 'normal';
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const due = new Date(dueDate);
  due.setHours(0, 0, 0, 0);
  
  const diffTime = due.getTime() - today.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 1) return 'due_soon';
  
  return 'normal';
};
