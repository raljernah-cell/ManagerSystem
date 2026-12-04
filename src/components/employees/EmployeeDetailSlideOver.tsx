import React, { useState } from 'react';
import { X, Mail, Phone, MapPin, Briefcase, Network, FileText, History, Pencil, Award, CheckCircle2, Clock, AlertCircle, Download, Trash2, Plus, Star, Image as ImageIcon, Printer, ChevronDown, ChevronUp, Eye } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useSettings } from '../../context/SettingsContext';
import { useTasks } from '../../context/TaskContext';
import { Employee, EmployeeDocument, EmployeeAssessment, EmployeeStatus } from '../../types';
import { EmployeeReportModal } from './EmployeeReportModal';
import { ApiError } from '../../api/client';
import {
  ApiEmployeeAssessment,
  ApiEmployeeDocument,
  addEmployeeAssessment,
  addEmployeeDocument,
  deleteEmployeeAssessment,
  deleteEmployeeDocument,
  listEmployeeAssessments,
  listEmployeeDocuments,
  updateEmployeeAssessment,
} from '../../api/employees';
import { deleteFile, fileObjectUrl, formatBytes, uploadFile } from '../../api/storage';

const toDocument = (row: ApiEmployeeDocument): EmployeeDocument => ({
  id: row.id,
  fileId: row.fileId,
  name: row.name,
  size: formatBytes(row.sizeBytes),
  date: row.date,
  type: row.mimeType.startsWith('image/') ? 'image' : 'pdf',
});

const toAssessment = (row: ApiEmployeeAssessment): EmployeeAssessment => ({
  id: row.id,
  date: row.date,
  score: row.score,
  grade: row.grade,
  criteria: row.criteria,
  comments: row.comments,
});

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'تعذر إكمال العملية';
}

interface EmployeeDetailSlideOverProps {
  employee: Employee;
  statuses: EmployeeStatus[];
  onClose: () => void;
  onEdit: () => void;
  onUpdateEmployee: (updatedEmployee: Employee) => void;
}

export const EmployeeDetailSlideOver: React.FC<EmployeeDetailSlideOverProps> = ({ employee, statuses, onClose, onEdit, onUpdateEmployee }) => {
  const { roleCriteria, facilityName } = useSettings();
  const [activeTab, setActiveTab] = useState<'tasks' | 'docs' | 'performance'>('tasks');
  const [documents, setDocuments] = useState<EmployeeDocument[]>(employee.documents || []);
  const [assessments, setAssessments] = useState<EmployeeAssessment[]>(employee.assessments || []);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isSavingDoc, setIsSavingDoc] = useState(false);
  const [detailsError, setDetailsError] = useState<string | null>(null);
  const [isAddingDoc, setIsAddingDoc] = useState(false);
  const [isAddingAssessment, setIsAddingAssessment] = useState(false);
  const [editingAssessmentId, setEditingAssessmentId] = useState<string | null>(null);
  const [expandedAssessmentId, setExpandedAssessmentId] = useState<string | null>(null);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  // Initialize assessment state based on employee role criteria
  const getInitialCriteria = () => {
    const criteria = roleCriteria[employee.role] || ['الأداء العام', 'الالتزام', 'الجودة'];
    return criteria.map(label => ({ label, score: 0 }));
  };

  const [newAssessment, setNewAssessment] = useState({ 
    score: 0, 
    comments: '', 
    criteria: getInitialCriteria()
  });
  
  const statusObj = statuses.find(s => s.id === employee.status);

  // Documents and assessments live on the server; reload them whenever the
  // slide-over opens for another employee (or the same one is reopened).
  React.useEffect(() => {
    let cancelled = false;
    setIsLoadingDetails(true);
    setDetailsError(null);
    setIsAddingDoc(false);
    setIsAddingAssessment(false);
    setEditingAssessmentId(null);

    Promise.allSettled([
      listEmployeeDocuments(employee.id),
      listEmployeeAssessments(employee.id),
    ]).then(([documentsResult, assessmentsResult]) => {
      if (cancelled) return;
      const loadedDocuments = documentsResult.status === 'fulfilled'
        ? documentsResult.value.map(toDocument)
        : employee.documents || [];
      const loadedAssessments = assessmentsResult.status === 'fulfilled'
        ? assessmentsResult.value.map(toAssessment)
        : employee.assessments || [];
      setDocuments(loadedDocuments);
      setAssessments(loadedAssessments);
      onUpdateEmployee({ ...employee, documents: loadedDocuments, assessments: loadedAssessments });
      if (documentsResult.status === 'rejected') setDetailsError(errorText(documentsResult.reason));
      else if (assessmentsResult.status === 'rejected') setDetailsError(errorText(assessmentsResult.reason));
    }).finally(() => {
      if (!cancelled) setIsLoadingDetails(false);
    });

    return () => { cancelled = true; };
  }, [employee.id]);

  // Update criteria if role changes or when opening assessment
  const handleOpenAddAssessment = () => {
    setNewAssessment({
      score: 0,
      comments: '',
      criteria: getInitialCriteria()
    });
    setIsAddingAssessment(true);
  };

  const { tasks } = useTasks();
  // Filter tasks assigned to this employee
  const employeeTasks = tasks.filter(t => t.assignee === employee.name);

  const handleUpdateDocs = (updatedDocs: EmployeeDocument[]) => {
    setDocuments(updatedDocs);
    onUpdateEmployee({ ...employee, documents: updatedDocs });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handleAddDoc = async () => {
    if (!selectedFile || isSavingDoc) return;
    setIsSavingDoc(true);
    setDetailsError(null);
    let uploadedId: string | null = null;
    try {
      const uploaded = await uploadFile(selectedFile);
      uploadedId = uploaded.id;
      const created = await addEmployeeDocument(employee.id, {
        fileId: uploaded.id,
        documentName: selectedFile.name,
      });
      handleUpdateDocs([toDocument(created), ...documents]);
      setSelectedFile(null);
      setIsAddingDoc(false);
    } catch (error) {
      // Do not leave bytes behind when the document row was not created.
      if (uploadedId) await deleteFile(uploadedId).catch(() => undefined);
      setDetailsError(errorText(error));
    } finally {
      setIsSavingDoc(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    setDetailsError(null);
    try {
      await deleteEmployeeDocument(employee.id, id);
      handleUpdateDocs(documents.filter(d => d.id !== id));
    } catch (error) {
      setDetailsError(errorText(error));
    }
  };

  const handleOpenDoc = async (doc: EmployeeDocument) => {
    if (!doc.fileId) {
      setDetailsError('محتوى الوثيقة غير متوفر');
      return;
    }
    try {
      window.open(await fileObjectUrl(doc.fileId), '_blank');
    } catch (error) {
      setDetailsError(errorText(error));
    }
  };

  const handleDownloadDoc = async (doc: EmployeeDocument) => {
    if (!doc.fileId) {
      setDetailsError('محتوى الوثيقة غير متوفر');
      return;
    }
    try {
      const a = document.createElement('a');
      a.href = await fileObjectUrl(doc.fileId);
      a.download = doc.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (error) {
      setDetailsError(errorText(error));
    }
  };

  const handleDeleteAssessment = async (id: string) => {
    setDetailsError(null);
    try {
      await deleteEmployeeAssessment(employee.id, id);
      const updatedAssessments = assessments.filter(a => a.id !== id);
      setAssessments(updatedAssessments);
      onUpdateEmployee({ ...employee, assessments: updatedAssessments });
    } catch (error) {
      setDetailsError(errorText(error));
    }
  };

  const handleEditAssessment = (assessment: EmployeeAssessment) => {
    setNewAssessment({
      score: assessment.score,
      comments: assessment.comments,
      criteria: assessment.criteria
    });
    setEditingAssessmentId(assessment.id);
    setIsAddingAssessment(true);
  };

  const handleAddAssessment = async () => {
    setDetailsError(null);
    try {
      let saved: ApiEmployeeAssessment;
      let updatedAssessments: EmployeeAssessment[];

      if (editingAssessmentId) {
        saved = await updateEmployeeAssessment(employee.id, editingAssessmentId, {
          criteria: newAssessment.criteria,
          comments: newAssessment.comments,
        });
        updatedAssessments = assessments.map(a => a.id === saved.id ? toAssessment(saved) : a);
      } else {
        saved = await addEmployeeAssessment(employee.id, {
          criteria: newAssessment.criteria,
          comments: newAssessment.comments,
        });
        updatedAssessments = [toAssessment(saved), ...assessments];
      }

      setAssessments(updatedAssessments);
      onUpdateEmployee({ ...employee, assessments: updatedAssessments });
      setIsAddingAssessment(false);
      setEditingAssessmentId(null);
      setNewAssessment({
        score: 0,
        comments: '',
        criteria: getInitialCriteria()
      });
    } catch (error) {
      setDetailsError(errorText(error));
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(employee, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    const exportFileDefaultName = `employee_${employee.id}.json`;
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };
  
  return (
    <div className="fixed inset-0 z-[70] overflow-hidden">
      <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm" onClick={onClose} />
      
      <div className="absolute inset-y-0 left-0 max-w-full flex">
        <motion.div
          initial={{ x: '-100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="w-screen max-w-2xl bg-slate-50 shadow-2xl flex flex-col"
        >
          {/* Header */}
          <div className="bg-white border-b border-slate-200 px-6 py-6 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-primary-600 flex items-center justify-center text-white text-2xl font-bold shadow-lg shadow-primary-200 overflow-hidden">
                {employee.name.charAt(0)}
              </div>
              <div>
                <h2 className="text-2xl font-black text-slate-800">{employee.name}</h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs font-mono text-slate-400 uppercase tracking-widest">{employee.id}</span>
                  <span 
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                    style={{ backgroundColor: `${statusObj?.color}15`, color: statusObj?.color }}
                  >
                    {statusObj?.label || employee.status}
                  </span>
                </div>
              </div>
            </div>
            <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
              <X className="w-6 h-6 text-slate-400" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {detailsError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                {detailsError}
              </div>
            )}

            {/* Quick Actions / Highlights */}
            <div className="grid grid-cols-3 gap-4">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
                <Award className="w-5 h-5 text-primary-600 mx-auto mb-2" />
                <div className="text-[10px] text-slate-400 mb-1">المسمى الوظيفي</div>
                <div className="text-xs font-bold text-slate-800">{employee.jobTitle || 'غير محدد'}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
                <Briefcase className="w-5 h-5 text-primary-600 mx-auto mb-2" />
                <div className="text-[10px] text-slate-400 mb-1">الدور الوظيفي</div>
                <div className="text-xs font-bold text-slate-800">{employee.role}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 text-center">
                <Network className="w-5 h-5 text-primary-600 mx-auto mb-2" />
                <div className="text-[10px] text-slate-400 mb-1">الإدارة</div>
                <div className="text-xs font-bold text-slate-800">{employee.department}</div>
              </div>
            </div>

            {/* Contact Info */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <h3 className="font-bold text-slate-800 flex items-center gap-2">
                  <Phone className="w-4 h-4 text-primary-600" />
                  معلومات التواصل
                </h3>
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
                      <Mail className="w-4 h-4 text-slate-500" />
                    </div>
                    <span className="text-sm text-slate-600">البريد الإلكتروني</span>
                  </div>
                  <span className="text-sm font-bold text-slate-800">{employee.email}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
                      <Phone className="w-4 h-4 text-slate-500" />
                    </div>
                    <span className="text-sm text-slate-600">رقم الجوال</span>
                  </div>
                  <span className="text-sm font-bold text-slate-800">{employee.phone}</span>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center">
                      <MapPin className="w-4 h-4 text-slate-500" />
                    </div>
                    <span className="text-sm text-slate-600">العنوان</span>
                  </div>
                  <span className="text-sm font-bold text-slate-800">{employee.address || 'غير محدد'}</span>
                </div>
              </div>
            </div>

            {/* Tabs for extra info */}
            <div className="space-y-4">
              <div className="flex gap-2 p-1 bg-slate-200/50 rounded-xl">
                <button 
                  onClick={() => setActiveTab('tasks')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'tasks' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >المهام</button>
                <button 
                  onClick={() => setActiveTab('docs')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'docs' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >الوثائق</button>
                <button 
                  onClick={() => setActiveTab('performance')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${activeTab === 'performance' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >الأداء</button>
              </div>

              <div className="min-h-[200px]">
                {activeTab === 'tasks' && (
                  <div className="space-y-3">
                    {employeeTasks.length > 0 ? employeeTasks.map(task => (
                      <div key={task.id} className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          {task.status === 'completed' ? (
                            <CheckCircle2 className="w-5 h-5 text-green-500" />
                          ) : task.status === 'delayed' ? (
                            <AlertCircle className="w-5 h-5 text-red-500" />
                          ) : (
                            <Clock className="w-5 h-5 text-amber-500" />
                          )}
                          <div>
                            <div className="text-sm font-bold text-slate-800">{task.title}</div>
                            <div className="text-[10px] text-slate-400">تاريخ الاستحقاق: {task.dueDate}</div>
                          </div>
                        </div>
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full ${
                          task.status === 'completed' ? 'bg-green-100 text-green-700' : 
                          task.status === 'delayed' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {task.status === 'completed' ? 'مكتمل' : task.status === 'delayed' ? 'متعثر' : 'قيد التنفيذ'}
                        </span>
                      </div>
                    )) : (
                      <div className="text-center py-8 text-slate-400">
                        <History className="w-10 h-10 mx-auto mb-2 opacity-20" />
                        <p className="text-xs">لا توجد مهام مرتبطة بهذا الموظف</p>
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'docs' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-sm font-bold text-slate-700">وثائق الموظف</h4>
                      <button 
                        onClick={() => setIsAddingDoc(true)}
                        className="p-1.5 bg-primary-50 text-primary-600 rounded-lg hover:bg-primary-100 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {isAddingDoc && (
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                        <div className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl p-6 transition-colors hover:border-primary-300 relative group">
                          {selectedFile ? (
                            <div className="flex flex-col items-center">
                              <FileText className="w-8 h-8 text-primary-500 mb-2" />
                              <span className="text-xs font-bold text-slate-700 text-center truncate max-w-[200px]">{selectedFile.name}</span>
                              <span className="text-[10px] text-slate-400 mt-1">{formatFileSize(selectedFile.size)}</span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-center">
                              <Plus className="w-8 h-8 text-slate-300 mb-2 group-hover:text-primary-400 transition-colors" />
                              <span className="text-xs text-slate-400">اختر ملف (PDF، صورة، إلخ)</span>
                            </div>
                          )}
                          <input 
                            type="file" 
                            className="absolute inset-0 opacity-0 cursor-pointer" 
                            onChange={handleFileChange}
                          />
                        </div>
                        <div className="flex gap-2">
                          <button 
                            onClick={handleAddDoc} 
                            disabled={!selectedFile || isSavingDoc}
                            className={`flex-1 text-white text-xs font-bold py-2 rounded-lg transition-all ${selectedFile && !isSavingDoc ? 'bg-primary-600 shadow-lg shadow-primary-100 hover:bg-primary-700' : 'bg-slate-300 cursor-not-allowed'}`}
                          >{isSavingDoc ? 'جارٍ الرفع…' : 'حفظ الوثيقة'}</button>
                          <button onClick={() => {
                            setIsAddingDoc(false);
                            setSelectedFile(null);
                          }} className="flex-1 bg-white border border-slate-200 text-slate-500 text-xs font-bold py-2 rounded-lg">إلغاء</button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3">
                      {isLoadingDetails && documents.length === 0 && (
                        <div className="text-center py-6 text-xs text-slate-400">جارٍ تحميل الوثائق من الخادم…</div>
                      )}
                      {documents.map(doc => (
                        <div key={doc.id} className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-3 group hover:border-primary-300 transition-colors">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${doc.type === 'pdf' ? 'bg-red-50 text-red-500' : 'bg-blue-50 text-blue-500'}`}>
                            {doc.type === 'image' ? <ImageIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-bold text-slate-800 truncate">{doc.name}</div>
                            <div className="text-[10px] text-slate-400">{doc.size} • {doc.date}</div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button 
                              onClick={() => handleOpenDoc(doc)}
                              className="p-1.5 text-slate-300 hover:text-primary-500 transition-colors"
                              title="عرض"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDownloadDoc(doc)}
                              className="p-1.5 text-slate-300 hover:text-primary-500 transition-colors"
                              title="تنزيل"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => handleDeleteDoc(doc.id)}
                              className="p-1.5 text-slate-300 hover:text-red-500 transition-colors"
                              title="حذف"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeTab === 'performance' && (
                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <h4 className="text-sm font-bold text-slate-700">تقييم الأداء</h4>
                      <button 
                        onClick={handleOpenAddAssessment}
                        className="flex items-center gap-2 px-3 py-1.5 bg-primary-50 text-primary-600 rounded-lg hover:bg-primary-100 transition-colors text-xs font-bold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        تقييم جديد
                      </button>
                    </div>

                    {isAddingAssessment && (
                      <div className="bg-slate-50 p-6 rounded-2xl border border-slate-200 space-y-4">
                        <div className="flex items-center justify-between mb-6">
                          <div className="flex-1">
                            <div className="flex items-center gap-4 mb-2">
                              <div className="bg-primary-50 px-3 py-1 rounded-full text-primary-700 text-xs font-bold border border-primary-100">
                                {editingAssessmentId ? 'تعديل التقييم' : 'التقييم الإجمالي'}
                              </div>
                              <div className="text-xl font-black text-slate-800">
                                {(() => {
                                  const avg = newAssessment.criteria.reduce((a, b) => a + b.score, 0) / (newAssessment.criteria.length || 1);
                                  return (avg * 20).toFixed(0);
                                })()}%
                              </div>
                            </div>
                            <div className="h-2 bg-slate-200 rounded-full overflow-hidden w-full max-w-[200px]">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: `${(newAssessment.criteria.reduce((a, b) => a + b.score, 0) / (newAssessment.criteria.length || 1) * 20)}%` }}
                                className="h-full bg-primary-500"
                              />
                            </div>
                          </div>
                        </div>

                        <div className="space-y-4">
                          {newAssessment.criteria.map((c, i) => (
                            <div key={i}>
                              <div className="flex justify-between text-[10px] font-bold mb-2">
                                <span className="text-slate-600">{c.label}</span>
                                <span className="text-primary-600">{(c.score * 20).toFixed(0)}%</span>
                              </div>
                              <input 
                                type="range" 
                                min="0" max="5" step="0.1"
                                className="w-full h-1.5 bg-slate-200 rounded-full appearance-none cursor-pointer accent-primary-600"
                                value={c.score}
                                onChange={(e) => {
                                  const newCriteria = [...newAssessment.criteria];
                                  newCriteria[i].score = parseFloat(e.target.value);
                                  setNewAssessment({ ...newAssessment, criteria: newCriteria });
                                }}
                              />
                            </div>
                          ))}
                        </div>
                        <textarea 
                          placeholder="ملاحظات التقييم..." 
                          className="w-full text-xs p-3 border border-slate-200 rounded-xl min-h-[80px]"
                          value={newAssessment.comments}
                          onChange={(e) => setNewAssessment({ ...newAssessment, comments: e.target.value })}
                        />
                        <div className="flex gap-2">
                          <button onClick={handleAddAssessment} className="flex-1 bg-primary-600 text-white text-xs font-bold py-2.5 rounded-xl shadow-lg shadow-primary-100">
                            {editingAssessmentId ? 'تحديث التقييم' : 'حفظ التقييم'}
                          </button>
                          <button onClick={() => {
                            setIsAddingAssessment(false);
                            setEditingAssessmentId(null);
                          }} className="flex-1 bg-white border border-slate-200 text-slate-500 text-xs font-bold py-2.5 rounded-xl">إلغاء</button>
                        </div>
                      </div>
                    )}

                    {isLoadingDetails && assessments.length === 0 && (
                      <div className="text-center py-6 text-xs text-slate-400">جارٍ تحميل التقييمات من الخادم…</div>
                    )}
                    {assessments.length > 0 ? assessments.map(assessment => (
                      <div key={assessment.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
                        <div 
                          className="p-6 cursor-pointer hover:bg-slate-50 transition-colors flex items-center justify-between"
                          onClick={() => setExpandedAssessmentId(expandedAssessmentId === assessment.id ? null : assessment.id)}
                        >
                          <div className="flex items-center gap-4">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg shadow-sm ${
                              assessment.grade.includes('A') ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'
                            }`}>
                              {assessment.grade}
                            </div>
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-bold text-slate-800 text-lg">{assessment.score.toFixed(1)} / 5.0</span>
                                <span className="text-xs font-bold text-primary-600 bg-primary-50 px-2 py-0.5 rounded-lg border border-primary-100">
                                  {(assessment.score * 20).toFixed(0)}%
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500">تاريخ التقييم: {assessment.date}</div>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-4">
                            <div className="flex gap-1">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEditAssessment(assessment);
                                }}
                                className="p-2 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-all"
                                title="تعديل التقييم"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteAssessment(assessment.id);
                                }}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                                title="حذف التقييم"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="text-slate-400 bg-slate-100 p-1.5 rounded-full">
                              {expandedAssessmentId === assessment.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </div>
                          </div>
                        </div>

                        {expandedAssessmentId === assessment.id && (
                          <div className="p-6 border-t border-slate-100 bg-slate-50/50">
                            <div className="space-y-4 mb-4">
                              {assessment.criteria.map((c, i) => (
                                <div key={i}>
                                  <div className="flex justify-between text-[10px] font-bold mb-1">
                                    <span className="text-slate-600">{c.label}</span>
                                    <span className="text-primary-600">{(c.score * 20).toFixed(0)}%</span>
                                  </div>
                                  <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-primary-500 rounded-full transition-all duration-500" 
                                      style={{ width: `${(c.score * 20)}%` }}
                                    ></div>
                                  </div>
                                </div>
                              ))}
                            </div>
                            {assessment.comments && (
                              <div className="mt-4 p-4 bg-white rounded-xl border border-slate-200 text-xs text-slate-600 leading-relaxed shadow-sm">
                                <span className="font-bold text-slate-800 block mb-1">ملاحظات التقييم:</span>
                                {assessment.comments}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )) : (
                      <div className="text-center py-8 text-slate-400">
                        <Star className="w-10 h-10 mx-auto mb-2 opacity-20" />
                        <p className="text-xs">لا توجد تقييمات سابقة</p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="bg-white border-t border-slate-200 p-6 flex flex-wrap gap-3 shrink-0">
            <button 
              onClick={() => setIsReportModalOpen(true)}
              className="flex-1 bg-primary-50 text-primary-600 font-bold py-3 rounded-xl hover:bg-primary-100 transition-colors flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              تقرير رسمي
            </button>
            <button 
              onClick={onEdit}
              className="flex-1 bg-primary-600 text-white font-bold py-3 rounded-xl hover:bg-primary-700 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-primary-100"
            >
              <Pencil className="w-4 h-4" />
              تعديل البيانات
            </button>
            <button 
              onClick={handleExport}
              className="flex-1 bg-white border border-slate-200 text-slate-600 font-bold py-3 rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4" />
              تصدير السجل
            </button>
          </div>
        </motion.div>
      </div>

      <AnimatePresence>
        {isReportModalOpen && (
          <EmployeeReportModal 
            employee={employee}
            facilityName={facilityName}
            onClose={() => setIsReportModalOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

