import React, { useState, useMemo, useRef } from 'react';
import { 
  Archive, 
  ArrowRight, 
  Download, 
  FileText, 
  Trash2, 
  Search, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  Users, 
  ListChecks, 
  Eye, 
  FileCheck,
  Building2,
  ExternalLink,
  Printer,
  HardDrive,
  Share2,
  Check
} from 'lucide-react';
import { ArchiveItem } from '../../types';
import { useArchive } from '../../context/ArchiveContext';
import { useAuth } from '../../context/AuthContext';
import { setArchivePdfFile } from '../../api/archive';
import { AttachmentPanel } from '../attachments/AttachmentPanel';
import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';

export const ArchiveModule: React.FC = () => {
  const [selectedItem, setSelectedItem] = useState<ArchiveItem | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | 'meeting' | 'report' | 'correspondence'>('all');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const { archiveItems, deleteArchiveItem } = useArchive();
  const { hasPermission } = useAuth();
  const canEditArchive = hasPermission('archive', 'edit');
  const documentPreviewRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const filteredItems = useMemo(() => {
    return archiveItems.filter(item => {
      const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.date.includes(searchQuery);
      const matchesType = selectedType === 'all' || item.type === selectedType;
      return matchesSearch && matchesType;
    });
  }, [archiveItems, searchQuery, selectedType]);

  const stats = useMemo(() => {
    return {
      total: archiveItems.length,
      meetings: archiveItems.filter(i => i.type === 'meeting').length,
      reports: archiveItems.filter(i => i.type === 'report').length,
      correspondence: archiveItems.filter(i => i.type === 'correspondence').length,
    };
  }, [archiveItems]);

  // Download directly to user storage / file system
  const handleDownloadToStorage = async (item: ArchiveItem) => {
    setIsGeneratingPdf(true);
    try {
      if (item.pdfBase64) {
        // Direct Base64 to Blob PDF
        const arr = item.pdfBase64.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'application/pdf';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        const url = URL.createObjectURL(blob);
        
        const link = document.createElement('a');
        link.href = url;
        link.download = `${item.title.replace(/\s+/g, '_')}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        showToast(`تم تنزيل ملف "${item.title}" إلى وحدة التخزين بنجاح`);
      } else {
        // Generate PDF on-the-fly from structured snapshot
        const doc = new jsPDF('p', 'mm', 'a4');
        const snap = item.snapshot || {};
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(16);
        doc.text('Official Archived Document', 105, 20, { align: 'center' });
        doc.setFontSize(12);
        doc.text(`Title: ${item.title}`, 20, 35);
        doc.text(`Date: ${item.date}`, 20, 45);
        doc.text(`Archived At: ${new Date(item.archivedAt).toLocaleString()}`, 20, 55);
        doc.text(`Type: ${item.type}`, 20, 65);
        
        if (snap.minutes) {
          doc.text('Summary & Minutes:', 20, 80);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(10);
          const splitMinutes = doc.splitTextToSize(String(snap.minutes), 170);
          doc.text(splitMinutes, 20, 90);
        }
        
        doc.save(`${item.title.replace(/\s+/g, '_')}.pdf`);
        showToast(`تم تصدير وحفظ "${item.title}" في وحدة التخزين بنجاح`);
      }
    } catch (err) {
      console.error('Error downloading file:', err);
      showToast('حدث خطأ أثناء تنزيل الملف، يرجى إعادة المحاولة.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleOpenInNewTab = (item: ArchiveItem) => {
    if (item.pdfBase64) {
      try {
        const arr = item.pdfBase64.split(',');
        const mime = arr[0].match(/:(.*?);/)?.[1] || 'application/pdf';
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
          u8arr[n] = bstr.charCodeAt(n);
        }
        const blob = new Blob([u8arr], { type: mime });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      } catch (e) {
        window.open(item.pdfBase64, '_blank');
      }
    } else {
      showToast('يمكنك استعراض الوثيقة مباشرة من شاشة العرض الحالية');
    }
  };

  const handlePrintDocument = () => {
    window.print();
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'meeting':
        return 'محضر اجتماع';
      case 'report':
        return 'تقرير إداري';
      case 'correspondence':
        return 'معاملة رسمية';
      default:
        return 'وثيقة';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'meeting':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'report':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'correspondence':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200';
    }
  };

  if (selectedItem) {
    const snap = selectedItem.snapshot || {};

    return (
      <div className="p-8 max-w-7xl mx-auto space-y-6" dir="rtl">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-3 text-sm font-bold animate-fade-in">
            <Check className="w-5 h-5 text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Top bar navigation & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
          <button 
            onClick={() => setSelectedItem(null)} 
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 transition-all font-bold text-sm"
          >
            <ArrowRight className="w-4 h-4 text-slate-500" />
            <span>العودة لقائمة الأرشيف</span>
          </button>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => handleDownloadToStorage(selectedItem)}
              disabled={isGeneratingPdf}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-md shadow-blue-200 transition-all disabled:opacity-50"
            >
              <HardDrive className="w-4 h-4" />
              <span>تحميل إلى وحدة التخزين (PDF)</span>
            </button>

            {selectedItem.pdfBase64 && (
              <button
                onClick={() => handleOpenInNewTab(selectedItem)}
                className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-all"
                title="فتح في نافذة مستقلة"
              >
                <ExternalLink className="w-4 h-4 text-slate-500" />
                <span>فتح في نافذة جديدة</span>
              </button>
            )}

            <button
              onClick={handlePrintDocument}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition-all"
              title="طباعة"
            >
              <Printer className="w-4 h-4 text-slate-500" />
              <span>طباعة</span>
            </button>

            <button
              onClick={() => {
                if (confirm('هل أنت متأكد من حذف هذه الوثيقة نهائياً من الأرشيف؟')) {
                  deleteArchiveItem(selectedItem.id);
                  setSelectedItem(null);
                }
              }}
              className="p-2.5 text-rose-500 hover:bg-rose-50 rounded-xl border border-rose-200 transition-all"
              title="حذف من الأرشيف"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* The stored PDF the archive row points at (`pdfFileId`). */}
        <div className="no-print">
          <AttachmentPanel
            entityType="archive"
            entityId={selectedItem.id}
            canEdit={canEditArchive}
            title="ملف PDF المؤرشف"
            hint="ارفع نسخة PDF لتُربط بالسجل وتُنزّل بصلاحية عرض الأرشيف."
            accept=".pdf,application/pdf"
            onLinked={async (file) => {
              await setArchivePdfFile(selectedItem.id, file.id);
              setSelectedItem((prev) => (prev ? { ...prev, pdfFileId: file.id } : prev));
            }}
            onUnlinked={async (file) => {
              if (file.id === selectedItem.pdfFileId) {
                await setArchivePdfFile(selectedItem.id, null);
                setSelectedItem((prev) => (prev ? { ...prev, pdfFileId: null } : prev));
              }
            }}
          />
        </div>

        {/* Main Document Container for View & Print */}
        <div ref={documentPreviewRef} className="bg-white p-8 md:p-12 rounded-3xl border border-slate-200 shadow-sm space-y-8">
          {/* Header of the Official Document */}
          <div className="flex flex-wrap items-center justify-between gap-6 border-b-2 border-slate-100 pb-8">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <span className={`px-3.5 py-1 text-xs font-black rounded-full border ${getTypeColor(selectedItem.type)}`}>
                  {getTypeLabel(selectedItem.type)}
                </span>
                <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold rounded-full flex items-center gap-1.5">
                  <FileCheck className="w-3.5 h-3.5" />
                  نسخة مؤرشفة معتمدة
                </span>
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-slate-900 leading-tight">{selectedItem.title}</h1>
            </div>

            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2 text-xs font-bold text-slate-600 min-w-[240px]">
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> تاريخ الوثيقة:
                </span>
                <span className="text-slate-900">{selectedItem.date}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" /> تاريخ الأرشفة:
                </span>
                <span className="text-slate-900">{new Date(selectedItem.archivedAt).toLocaleString('ar-SA')}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-slate-400 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5" /> رمز المستند:
                </span>
                <span className="font-mono text-slate-700">ARCH-{selectedItem.id.slice(-6)}</span>
              </div>
            </div>
          </div>

          {/* If PDF Base64 exists */}
          {selectedItem.pdfBase64 && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 rounded-2xl flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="p-2.5 bg-white/10 rounded-xl">
                    <FileCheck className="w-6 h-6 text-emerald-400" />
                  </div>
                  <div>
                    <div className="text-sm font-black">مستند رسمي مؤرشف بصيغة PDF</div>
                    <div className="text-xs text-slate-300 mt-0.5">جاهز للعرض والتحميل الفوري إلى وحدة التخزين المحلية الخاصة بك</div>
                  </div>
                </div>

                <button
                  onClick={() => handleDownloadToStorage(selectedItem)}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-lg shadow-blue-900/40 transition-all"
                >
                  <Download className="w-4 h-4" />
                  <span>تنزيل ملف PDF</span>
                </button>
              </div>

              {/* Embedded Document Frame */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-100 shadow-inner">
                <iframe 
                  src={selectedItem.pdfBase64} 
                  title={selectedItem.title}
                  className="w-full h-[750px] border-0"
                />
              </div>
            </div>
          )}

          {/* Structured Document Presentation (Fallback or Complement) */}
          <div className="space-y-6">
            {snap.summary && (
              <div className="bg-blue-50/60 p-6 rounded-2xl border border-blue-100 space-y-2">
                <h3 className="text-sm font-black text-blue-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  الملخص التنفيذي للوثيقة
                </h3>
                <p className="text-sm text-slate-800 leading-relaxed font-medium">{snap.summary}</p>
              </div>
            )}

            {snap.minutes && (
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 space-y-2">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-blue-600" />
                  نص المحضر والمداولات
                </h3>
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap font-medium">{snap.minutes}</p>
              </div>
            )}

            {snap.agenda && snap.agenda.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <ListChecks className="w-4 h-4 text-indigo-600" />
                  جدول الأعمال المعتمد
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {snap.agenda.map((ag: any, idx: number) => (
                    <div key={idx} className="flex justify-between items-center p-3.5 bg-slate-50 rounded-xl text-sm border border-slate-100">
                      <span className="font-bold text-slate-800">{idx + 1}. {ag.title}</span>
                      <span className="text-xs text-slate-500 font-bold bg-white px-2.5 py-1 rounded-lg border border-slate-200">{ag.duration || 15} دقيقة</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {snap.actionItems && snap.actionItems.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  القرارات والتكليفات الصادرة
                </h3>
                <div className="space-y-3">
                  {snap.actionItems.map((act: any, idx: number) => (
                    <div key={idx} className="p-4 bg-slate-50 rounded-2xl flex flex-wrap justify-between items-center gap-3 text-sm border border-slate-100">
                      <div>
                        <div className="font-bold text-slate-900 text-base">{act.task}</div>
                        <div className="text-xs text-slate-500 font-bold mt-1">
                          المسؤول: {act.assignee || 'غير محدد'} &bull; تاريخ الاستحقاق: {act.dueDate || 'غير محدد'}
                        </div>
                      </div>
                      <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-black rounded-xl">
                        {act.status || 'معتمد'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {snap.attendees && snap.attendees.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
                <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                  <Users className="w-4 h-4 text-purple-600" />
                  سجل الحضور والاعتماد
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {snap.attendees.map((att: any, idx: number) => (
                    <div key={idx} className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-sm">
                      <div>
                        <div className="font-bold text-slate-900">{att.name}</div>
                        <div className="text-xs text-slate-400 font-bold">{att.role}</div>
                      </div>
                      <span className={`px-2.5 py-1 text-[10px] font-black rounded-full ${att.isPresent ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                        {att.isPresent ? 'حاضر' : 'غائب'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8" dir="rtl">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-3 text-sm font-bold animate-fade-in">
          <Check className="w-5 h-5 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header section */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-black text-slate-900 flex items-center gap-3">
            <Archive className="w-8 h-8 text-blue-600" />
            الأرشيف العام للمستندات والمحاضر
          </h1>
          <p className="text-sm text-slate-500 font-bold mt-1">
            مركز الحفظ الرقمي وإدارة الملفات المؤرشفة — عرض مباشر وتحميل إلى وحدة التخزين
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-400 mb-1">إجمالي الوثائق المؤرشفة</div>
            <div className="text-2xl font-black text-slate-900">{stats.total}</div>
          </div>
          <div className="p-3 bg-slate-100 text-slate-700 rounded-xl">
            <Archive className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-400 mb-1">محاضر الاجتماعات</div>
            <div className="text-2xl font-black text-blue-600">{stats.meetings}</div>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-400 mb-1">التقارير الإدارية</div>
            <div className="text-2xl font-black text-emerald-600">{stats.reports}</div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <FileCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-slate-400 mb-1">المراسلات والقرارات</div>
            <div className="text-2xl font-black text-amber-600">{stats.correspondence}</div>
          </div>
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl">
            <Building2 className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
        {/* Type Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setSelectedType('all')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedType === 'all'
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            الكل ({stats.total})
          </button>
          <button
            onClick={() => setSelectedType('meeting')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedType === 'meeting'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            محاضر الاجتماعات ({stats.meetings})
          </button>
          <button
            onClick={() => setSelectedType('report')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedType === 'report'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            التقارير ({stats.reports})
          </button>
          <button
            onClick={() => setSelectedType('correspondence')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              selectedType === 'correspondence'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            المراسلات ({stats.correspondence})
          </button>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="بحث في الأرشيف بالعنوان أو التاريخ..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-4 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
      </div>

      {/* Grid of Archive Items */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredItems.map(item => (
          <div 
            key={item.id} 
            className="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-300 transition-all p-6 flex flex-col justify-between space-y-4 group"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between">
                <div className={`p-3 rounded-2xl border ${getTypeColor(item.type)}`}>
                  <Archive className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${getTypeColor(item.type)}`}>
                    {getTypeLabel(item.type)}
                  </span>
                  <span className="px-2.5 py-0.5 bg-rose-50 text-rose-600 border border-rose-200 rounded-md text-[10px] font-black flex items-center gap-1">
                    <FileCheck className="w-3 h-3" />
                    PDF
                  </span>
                </div>
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-600 transition-colors line-clamp-2">
                  {item.title}
                </h3>
                <div className="flex items-center gap-2 mt-2 text-xs font-bold text-slate-400">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>تاريخ الوثيقة: {item.date}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="text-[11px] font-bold text-slate-400">
                أرشف: {new Date(item.archivedAt).toLocaleDateString('ar-SA')}
              </div>
              <div className="flex items-center gap-2">
                {/* Direct Download to Storage Button */}
                <button
                  onClick={() => handleDownloadToStorage(item)}
                  className="p-2.5 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white rounded-xl transition-all flex items-center gap-1 text-xs font-bold shadow-sm"
                  title="تحميل إلى وحدة التخزين"
                >
                  <HardDrive className="w-4 h-4" />
                  <span className="hidden sm:inline">تحميل</span>
                </button>

                {/* View Document Button */}
                <button
                  onClick={() => setSelectedItem(item)}
                  className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>عرض</span>
                </button>
              </div>
            </div>
          </div>
        ))}

        {filteredItems.length === 0 && (
          <div className="col-span-full py-16 text-center bg-white border-2 border-dashed border-slate-200 rounded-3xl space-y-3">
            <Archive className="w-12 h-12 text-slate-300 mx-auto" />
            <div className="text-base font-bold text-slate-700">لا توجد وثائق مطابقة في الأرشيف العام</div>
            <p className="text-xs text-slate-400 font-bold max-w-sm mx-auto">
              يمكنك تصدير وأرشفة محاضر الاجتماعات والتقارير من النظام لتظهر هنا بصيغة PDF قابلة للعرض والتنزيل إلى وحدة التخزين.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
