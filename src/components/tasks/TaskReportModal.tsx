import React, { useRef } from 'react';
import { X, Printer, Download, User, Calendar, AlertTriangle, CheckCircle2, FileText, CheckSquare, MessageSquare } from 'lucide-react';
import { motion } from 'motion/react';
import { Task } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import { useTaskLookups } from '../../api/taskLookups';
import jsPDF from 'jspdf';
import * as htmlToImage from 'html-to-image';

interface TaskReportModalProps {
  task: Task;
  onClose: () => void;
}

export const TaskReportModal: React.FC<TaskReportModalProps> = ({ task, onClose }) => {
  const { 
    taskSignatures,
    countryName, countryNameEn,
    affiliatedEntity, affiliatedEntityEn,
    facilityName, facilityNameEn,
    departmentName, departmentNameEn,
    logo
  } = useSettings();
  const { taskPriorities, taskStatuses } = useTaskLookups();
  
  const reportRef = useRef<HTMLDivElement>(null);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    if (!reportRef.current) return;
    
    try {
      const element = reportRef.current;
      let dataUrl: string;
      try {
        dataUrl = await htmlToImage.toPng(element, {
          quality: 1.0,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
        });
      } catch {
        dataUrl = await htmlToImage.toPng(element, {
          quality: 0.95,
          pixelRatio: 1.5,
          backgroundColor: '#ffffff',
          skipFonts: true,
        });
      }
      
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgProps = pdf.getImageProperties(dataUrl);
      const imgRatio = imgProps.height / imgProps.width;
      const renderedHeight = pdfWidth * imgRatio;
      
      if (renderedHeight <= pdfHeight) {
        pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, renderedHeight);
      } else {
        let heightLeft = renderedHeight;
        let position = 0;
        pdf.addImage(dataUrl, 'PNG', 0, position, pdfWidth, renderedHeight);
        heightLeft -= pdfHeight;
        while (heightLeft > 0) {
          position -= pdfHeight;
          pdf.addPage();
          pdf.addImage(dataUrl, 'PNG', 0, position, pdfWidth, renderedHeight);
          heightLeft -= pdfHeight;
        }
      }

      pdf.save(`task_report_${task.reference ?? task.id}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('حدث خطأ أثناء تصدير الملف');
    }
  };

  const priorityLabels: Record<string, string> = {
    high: 'عالية',
    medium: 'متوسطة',
    low: 'منخفضة'
  };

  const statusLabels: Record<string, string> = {
    pending: 'قيد الانتظار',
    in_progress: 'قيد التنفيذ',
    completed: 'مكتملة',
    delayed: 'متأخرة',
    cancelled: 'ملغاة',
    postponed: 'مؤجلة'
  };

  const priorityLabel = taskPriorities?.find(p => p.id === task.priority)?.label || priorityLabels[task.priority] || task.priority;
  const statusLabel = taskStatuses?.find(s => s.id === task.status)?.label || statusLabels[task.status] || task.status;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex flex-col print:bg-white print:block overflow-hidden"
    >
      <style>
        {`
          @media print {
            @page {
              size: A4 portrait !important;
              margin: 0 !important;
            }
            body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
            }
            .hide-on-print {
              display: none !important;
            }
          }
        `}
      </style>
      <div className="flex flex-col h-full w-full max-w-5xl mx-auto bg-slate-50 shadow-2xl relative print:w-full print:max-w-none print:shadow-none print:bg-white">
        
        {/* Actions Header - Hidden on Print */}
        <div className="flex items-center justify-between p-4 bg-white border-b border-slate-200 hide-on-print sticky top-0 z-10 shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={handlePrint} className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors text-sm font-bold shadow-sm shadow-primary-200">
              <Printer className="w-4 h-4" />
              طباعة التقرير
            </button>
            <button onClick={handleDownloadPDF} className="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors text-sm font-bold">
              <Download className="w-4 h-4" />
              PDF
            </button>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-sm font-bold text-slate-800">تقرير المهمة: {task.reference ?? task.id}</div>
            <div className="h-6 w-px bg-slate-200"></div>
            <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Report Content */}
        <div className="flex-1 overflow-y-auto p-8 bg-slate-100/30 print:p-0 print:bg-white print:overflow-visible custom-scrollbar">
          <div 
            ref={reportRef}
            className="bg-white mx-auto shadow-sm border border-slate-200 min-h-[297mm] w-[210mm] max-w-full p-12 relative flex flex-col print:border-none print:shadow-none print:w-[210mm] print:min-h-[297mm] print:p-8 print:m-0"
            dir="rtl"
          >
            {/* Report Header (Letterhead) */}
            <div className="flex items-start justify-between border-b-[3px] border-double border-slate-800 pb-6 mb-8">
              <div className="text-right flex-1 space-y-1.5">
                <h2 className="text-sm font-black text-slate-900">{countryName}</h2>
                <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntity}</p>
                <p className="text-slate-700 font-bold text-[13px]">{facilityName}</p>
                <p className="text-slate-600 font-bold text-[12px]">{departmentName}</p>
              </div>

              <div className="flex-shrink-0 px-8 flex flex-col items-center justify-center pt-2">
                {logo ? (
                   <img src={logo} alt="Logo" className="h-24 w-auto object-contain" />
                ) : (
                   <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-[10px] text-slate-400 border border-dashed border-slate-300">
                     شعار المنشأة
                   </div>
                )}
              </div>

              <div className="text-left flex-1 space-y-1.5 font-sans" dir="ltr">
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">{countryNameEn}</h2>
                <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntityEn}</p>
                <p className="text-slate-700 font-bold text-[13px]">{facilityNameEn}</p>
                <p className="text-slate-600 font-bold text-[12px]">{departmentNameEn}</p>
              </div>
            </div>

            <div className="flex justify-between items-center mb-8 px-4">
              <div className="text-xs font-bold text-slate-600">التاريخ: {new Date().toLocaleDateString('ar-SA')}</div>
              <div className="text-xs font-bold text-slate-600">الرقم المرجعي: {task.reference ?? task.id}-{Date.now().toString().slice(-4)}</div>
            </div>

            <div className="text-center mb-10">
              <h1 className="text-2xl font-black text-slate-900 inline-block border-b-2 border-slate-400 pb-1 px-12 mb-2">
                تقرير تفاصيل المهمة
              </h1>
              <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Detailed Task Report</p>
            </div>

            <div className="space-y-8">
              
              {/* Task Details Info Block */}
              <div>
                <h3 className="text-sm font-black text-primary-600 border-r-4 border-primary-600 pr-3 mb-4">المعلومات الأساسية للمهمة</h3>
                <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
                  <div className="grid grid-cols-2 gap-y-4 gap-x-8">
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">اسم المهمة:</span>
                      <span className="text-sm font-bold text-slate-800">{task.title}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">رقم المهمة:</span>
                      <span className="text-sm font-bold text-slate-800 font-mono">{task.reference ?? task.id}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">تاريخ البدء:</span>
                      <span className="text-sm font-bold text-slate-800 font-mono">{task.startDate || '-'}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">تاريخ التسليم:</span>
                      <span className="text-sm font-bold text-slate-800 font-mono">{task.dueDate || '-'}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">المسؤول عن التنفيذ:</span>
                      <span className="text-sm font-bold text-slate-800">{task.assignee}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">الإدارة الموجهة لها:</span>
                      <span className="text-sm font-bold text-slate-800">{task.department || '-'}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">الحالة:</span>
                      <span className="text-sm font-bold text-slate-800">{statusLabel}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">الأولوية:</span>
                      <span className="text-sm font-bold text-slate-800">{priorityLabel}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">تصنيف المهمة:</span>
                      <span className="text-sm font-bold text-slate-800">{task.type || '-'}</span>
                    </div>
                    <div className="flex justify-between items-center border-b border-slate-200 pb-2">
                      <span className="text-xs text-slate-500">نسبة الإنجاز:</span>
                      <span className="text-sm font-bold text-slate-800">{task.progress}%</span>
                    </div>
                  </div>
                  
                  {task.description && (
                    <div className="mt-4 pt-4 border-t border-slate-200">
                      <h4 className="text-xs text-slate-500 mb-2">وصف المهمة التفصيلي:</h4>
                      <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap">{task.description}</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Sub-Tasks */}
              {task.subTasks && task.subTasks.length > 0 && (
                <div>
                   <h3 className="text-sm font-black text-primary-600 border-r-4 border-primary-600 pr-3 mb-4">المهام الفرعية</h3>
                   <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                     <table className="w-full text-right text-xs">
                       <thead className="bg-slate-50 border-b border-slate-200">
                         <tr>
                           <th className="p-3 font-bold text-slate-600 w-12 text-center">م</th>
                           <th className="p-3 font-bold text-slate-600">وصف المهمة الفرعية</th>
                           <th className="p-3 font-bold text-slate-600 w-24 text-center">الحالة</th>
                         </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-100">
                         {task.subTasks.map((st, i) => (
                           <tr key={st.id}>
                             <td className="p-3 text-center text-slate-500 font-bold">{i + 1}</td>
                             <td className="p-3 text-slate-800">{st.title}</td>
                             <td className="p-3 text-center">
                               {st.completed ? (
                                 <span className="text-green-600 bg-green-50 px-2 py-1 rounded font-bold">مكتملة</span>
                               ) : (
                                 <span className="text-slate-500 bg-slate-100 px-2 py-1 rounded">قيد العمل</span>
                               )}
                             </td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                   </div>
                </div>
              )}

              {/* Comments/Logs */}
              {task.comments && task.comments.length > 0 && (
                 <div>
                   <h3 className="text-sm font-black text-primary-600 border-r-4 border-primary-600 pr-3 mb-4">سجل الملاحظات والتحديثات</h3>
                   <div className="space-y-3">
                     {task.comments.map((comment, i) => (
                       <div key={comment.id || i} className="bg-slate-50 p-4 rounded-xl border border-slate-100 flex gap-4">
                         <div className="w-8 h-8 rounded-full bg-slate-200 shrink-0 flex items-center justify-center">
                           <User className="w-4 h-4 text-slate-500" />
                         </div>
                         <div>
                           <div className="flex items-center gap-2 mb-1">
                             <span className="font-bold text-xs text-slate-800">{comment.user}</span>
                             <span className="text-[10px] text-slate-400 font-mono">{comment.date}</span>
                           </div>
                           <p className="text-sm text-slate-700">{comment.text}</p>
                         </div>
                       </div>
                     ))}
                   </div>
                 </div>
              )}

            </div>

            {/* Footer / Signatures Area */}
            <div className="mt-auto pt-16">
              <div className="flex flex-wrap justify-between items-start gap-8 px-12 w-full" dir="ltr">
                {taskSignatures.map(sig => (
                  <div key={sig.id} className="text-center w-36 shrink-0" dir="rtl">
                    <div className="h-px bg-slate-400 w-full mb-3"></div>
                    <div className="text-[11px] font-bold text-slate-800 mb-1">{sig.role}</div>
                    <div className="text-[10px] text-slate-500">{sig.name || '................................'}</div>
                  </div>
                ))}
              </div>
            </div>
            
            <div className="mt-16 text-center text-[10px] text-slate-400 border-t border-slate-100 pt-6">
              <p>هذا التقرير معتمد ومستخرج آلياً من نظام إدارة المهام والمشاريع.</p>
              <p className="mt-1 font-mono">Report ID: {task.id}-REF{Date.now().toString().slice(-6)} - {new Date().toLocaleString('en-US')}</p>
            </div>

          </div>
        </div>
      </div>
    </motion.div>
  );
};
