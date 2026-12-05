import React, { useEffect, useState, useRef } from 'react';
import { 
  X, 
  Printer, 
  Reply, 
  Forward, 
  Archive, 
  Trash2, 
  MoreHorizontal,
  Share2,
  ShieldCheck,
  QrCode,
  Stamp,
  History,
  MessageSquare,
  Clock,
  PenTool,
  Check
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { Correspondence, CorrespondencePriority, CorrespondenceConfidentiality } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import { useAuth } from '../../context/AuthContext';
import { AttachmentPanel } from '../attachments/AttachmentPanel';
import { SignatureModal } from './SignatureModal';
import { approveCorrespondence } from '../../api/correspondence';
import { useOrgEntities } from '../../api/reference';
import { fileObjectUrl, uploadFile } from '../../api/storage';

interface CorrespondenceDetailProps {
  item: Correspondence;
  onClose: () => void;
  onArchive: (id: string) => void;
  onDelete: (id: string) => void;
  priorities: CorrespondencePriority[];
  confidentialities: CorrespondenceConfidentiality[];
  /** The saved row after an approval, so the module keeps what the server has. */
  onApproved?: (item: Correspondence) => void;
}

export const CorrespondenceDetail: React.FC<CorrespondenceDetailProps> = ({ 
  item, 
  onClose, 
  onArchive, 
  onDelete,
  priorities,
  confidentialities,
  onApproved,
}) => {
  const { facilityName, countryName, logo } = useSettings();
  const { hasPermission } = useAuth();
  const canEdit = hasPermission('correspondence', 'edit');
  const { departments } = useOrgEntities();
  const [isExporting, setIsExporting] = useState(false);
  const [isSignOpen, setIsSignOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | undefined>(item.signatureImage);
  const letterRef = useRef<HTMLDivElement>(null);

  // Files are behind the bearer token, so the signature image is read once and
  // shown from a blob URL — after a full reload too.
  useEffect(() => {
    if (!item.signatureFileId) {
      setSignatureUrl(undefined);
      return;
    }
    let active = true;
    fileObjectUrl(item.signatureFileId)
      .then((url) => {
        if (active) setSignatureUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [item.signatureFileId]);

  const handleApprove = async (data: {
    signature: string;
    directive?: string;
    distributionOrgIds?: string[];
  }) => {
    setIsSaving(true);
    setSignError(null);
    try {
      const blob = await (await fetch(data.signature)).blob();
      const signatureFile = new File([blob], `signature-${item.id}.png`, { type: 'image/png' });
      const uploaded = await uploadFile(signatureFile);
      const updated = await approveCorrespondence(item.id, {
        signatureFileId: uploaded.id,
        directiveText: data.directive,
        distributionOrgIds: data.distributionOrgIds,
      });
      setSignatureUrl(await fileObjectUrl(uploaded.id).catch(() => undefined));
      setIsSignOpen(false);
      onApproved?.(updated);
    } catch (error) {
      setSignError(error instanceof Error ? error.message : 'تعذر حفظ التوقيع والاعتماد');
    } finally {
      setIsSaving(false);
    }
  };
  
  const priority = priorities.find(p => p.id === item.priorityId);
  const confidentiality = confidentialities.find(c => c.id === item.confidentialityId);

  const exportPDF = async () => {
    if (!letterRef.current) return;
    
    setIsExporting(true);
    try {
      const element = letterRef.current;
      
      // Ensure fonts are loaded before capture
      await document.fonts.ready;

      // Use html-to-image which has better support for modern CSS colors (oklch/oklab)
      const dataUrl = await toPng(element, {
        quality: 1,
        pixelRatio: 4, // Higher resolution for professional look
        backgroundColor: '#fcfcf9',
        cacheBust: true,
        style: {
          transform: 'none',
          boxShadow: 'none',
          borderRadius: '0',
          margin: '0',
          padding: '25mm' // Match original design padding
        }
      });
      
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      pdf.save(`DOC_${item.serialNumber}_${new Date().getTime()}.pdf`);
    } catch (error) {
      console.error('PDF Export Error:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full lg:w-[700px] xl:w-[850px] bg-[#f1f5f9] border-r border-[#e2e8f0] flex flex-col h-full overflow-hidden shadow-2xl z-20">
      {/* Header Actions */}
      <div className="p-4 bg-white border-b border-[#cbd5e1] flex items-center justify-between shrink-0 shadow-sm no-print">
        <div className="flex items-center gap-2">
          <button onClick={onClose} className="p-2 text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9] rounded-lg transition-colors">
            <X className="w-5 h-5" />
          </button>
          <div className="h-6 w-px bg-[#e2e8f0] mx-2"></div>
          <button className="p-2 text-[#64748b] hover:text-[#2563eb] hover:bg-[#eff6ff] rounded-lg transition-colors" title="رد">
            <Reply className="w-5 h-5" />
          </button>
          <button className="p-2 text-[#64748b] hover:text-[#2563eb] hover:bg-[#eff6ff] rounded-lg transition-colors" title="تحويل">
            <Forward className="w-5 h-5" />
          </button>
          <button onClick={() => onArchive(item.id)} className="p-2 text-[#64748b] hover:text-[#d97706] hover:bg-[#fffbeb] rounded-lg transition-colors" title="أرشفة">
            <Archive className="w-5 h-5" />
          </button>
          <button onClick={() => onDelete(item.id)} className="p-2 text-[#64748b] hover:text-[#dc2626] hover:bg-[#fef2f2] rounded-lg transition-colors" title="حذف">
            <Trash2 className="w-5 h-5" />
          </button>
          {canEdit && (
            <button
              onClick={() => setIsSignOpen(true)}
              disabled={isSaving}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-black text-[#0f172a] bg-white border border-[#cbd5e1] rounded-lg hover:bg-[#f8fafc] transition-colors disabled:opacity-50"
              title="التوقيع والاعتماد والتوزيع"
            >
              <PenTool className="w-4 h-4" />
              {isSaving ? 'جارٍ الحفظ…' : 'التوقيع والاعتماد'}
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={exportPDF}
            disabled={isExporting}
            className="flex items-center gap-2 px-5 py-2 bg-[#0f172a] text-white rounded-xl font-black shadow-lg shadow-[#e2e8f0] hover:bg-black transition-all active:scale-95 disabled:opacity-50"
          >
            {isExporting ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <Printer className="w-4 h-4" />
            )}
            <span>{isExporting ? 'جاري التصدير...' : 'تصدير PDF / طباعة'}</span>
          </button>
          <button className="p-2 text-[#94a3b8] hover:text-[#475569] hover:bg-[#f1f5f9] rounded-lg transition-colors">
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-6 lg:p-12 custom-scrollbar bg-[#e2e8f0]/50 print:bg-white print:p-0">
        <div className="no-print max-w-[210mm] mx-auto mb-4">
          <AttachmentPanel
            entityType="correspondence"
            entityId={item.id}
            canEdit={canEdit}
            title="مرفقات المراسلة"
            hint="الملفات المرفقة تظهر لكل من يملك صلاحية عرض هذه المراسلة."
          />
        </div>
        {/* Letter Preview Style - A4 Ratio */}
        <div ref={letterRef} className="print-container bg-[#fcfcf9] shadow-[0_20px_50px_rgba(0,0,0,0.1)] border border-[#e2e8f0] rounded-none w-full max-w-[210mm] min-h-[297mm] mx-auto p-[25mm] flex flex-col relative overflow-hidden print:p-[15mm] print:shadow-none print:border-none print:bg-white">
          
          {/* Watermark for Priorities */}
          {priority && priority.code !== 'normal' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04] rotate-[-45deg] select-none">
              <span className="text-[140px] font-black uppercase whitespace-nowrap border-[20px] px-20" style={{ color: priority.color, borderColor: priority.color }}>
                {priority.label}
              </span>
            </div>
          )}

          {/* Letterhead - Re-engineered */}
          <div className="grid grid-cols-3 gap-4 border-b-[3px] border-[#0f172a] pb-10 mb-12">
            <div className="space-y-1.5 text-right">
              <h2 className="text-base font-black text-[#0f172a] tracking-tight leading-tight">{countryName}</h2>
              <p className="text-sm font-bold text-[#1e293b]">{facilityName}</p>
              <p className="text-[11px] font-bold text-[#475569] bg-[#f1f5f9] inline-block px-2 py-0.5 rounded print:bg-[#f8fafc]">{item.senderDepartment}</p>
              {item.templateId && (
                <div className="mt-2">
                  <span className="text-[10px] font-black px-2 py-0.5 bg-[#0f172a] text-white rounded uppercase">
                    {item.templateId === 'circular' ? 'تعميم' : 
                     item.templateId === 'decision' ? 'قرار' : 
                     item.templateId === 'memo' ? 'مذكرة' : 'خطاب رسمي'}
                  </span>
                </div>
              )}
            </div>
            
            <div className="flex flex-col items-center justify-center">
              {logo && <img src={logo} alt="logo" className="h-24 w-auto object-contain" />}
              {!logo && (
                <div className="w-24 h-24 bg-[#f8fafc] border-2 border-dashed border-[#cbd5e1] rounded-2xl flex items-center justify-center">
                  <Stamp className="w-10 h-10 text-[#e2e8f0]" />
                </div>
              )}
            </div>

            <div className="space-y-2 text-left rtl:text-right font-mono text-[11px] font-black text-[#1e293b]">
              <div className="flex justify-between gap-4 border-b border-[#e2e8f0] pb-1.5">
                <span className="text-[#94a3b8]">الرقم:</span>
                <span>{item.serialNumber}</span>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#e2e8f0] pb-1.5">
                <span className="text-[#94a3b8]">التاريخ:</span>
                <span>{item.date}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#94a3b8]">المرفقات:</span>
                <span>{item.attachments?.length || 0}</span>
              </div>
            </div>
          </div>

          {/* Confidentiality Flag */}
          {confidentiality && (
            <div className="flex justify-end mb-8">
              <div 
                className="flex items-center gap-2 px-4 py-1.5 border-2 font-black text-xs rounded-full shadow-sm"
                style={{ borderColor: confidentiality.color, color: confidentiality.color, backgroundColor: 'white' }}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{confidentiality.label}</span>
              </div>
            </div>
          )}

          {/* Recipient Block */}
          <div className="mb-12 text-right flex justify-between items-start">
            <div>
              <p className="text-lg font-black text-[#0f172a] mb-2">سعادة / {item.receiver || item.receiverDepartment || '—'}</p>
              <p className="text-base font-bold text-[#475569]">{item.receiverDepartment}</p>
              <p className="text-base font-black text-[#0f172a] mt-6 border-b-2 border-[#0f172a] inline-block">المحترم ،،</p>
            </div>
            {item.dueDate && (
              <div className="bg-[#fffbeb] border border-[#fef3c7] rounded-xl p-3 text-right no-print">
                <div className="flex items-center gap-2 text-[#b45309] mb-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span className="text-[10px] font-black">موعد الرد المطلوب</span>
                </div>
                <p className="text-xs font-black text-[#78350f]">{item.dueDate}</p>
              </div>
            )}
          </div>

          {/* Subject Bar - Sophisticated */}
          <div className="mb-14 text-center">
            <div className="bg-[#0f172a] py-4 px-6 relative overflow-hidden print:bg-[#0f172a]">
              <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:10px_10px]"></div>
              <h1 className="text-xl font-black text-white relative z-10">
                الموضوع: {item.title}
              </h1>
            </div>
          </div>

          {/* Content - Serif Font */}
          <div className="flex-1 text-[#0f172a] leading-[2.2] text-justify mb-20 text-xl font-official">
            <p className="whitespace-pre-wrap px-4">{item.content}</p>
          </div>

          {/* Official Closing */}
          <div className="mb-20 text-center font-black text-[#0f172a] text-lg italic">
            <p>وتقبلوا سعادتكم وافر التحية والتقدير ،،</p>
          </div>

          {/* Signatures & Verification Area */}
          <div className="mt-auto grid grid-cols-2 gap-20 pt-12 border-t-2 border-[#e2e8f0]">
            <div className="flex flex-col items-center justify-center">
              <div className="relative group">
                <div className="absolute inset-0 bg-[#2563eb]/5 rounded-full scale-110 blur-xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                <div className="w-32 h-32 border-[3px] border-double border-[#cbd5e1] rounded-full flex flex-col items-center justify-center text-[#cbd5e1] relative bg-white shadow-inner">
                  <Stamp className="w-12 h-12 mb-1 opacity-20" />
                  <span className="text-[9px] font-black uppercase tracking-tighter opacity-30">OFFICIAL SEAL</span>
                </div>
              </div>
            </div>

            <div className="text-center space-y-4">
              <div>
                <p className="text-lg font-black text-[#0f172a] mb-1">{item.sender || '—'}</p>
                <p className="text-sm font-bold text-[#64748b]">{item.senderDepartment}</p>
              </div>
              
              <div className="h-28 w-full border-2 border-[#f8fafc] bg-white rounded-2xl flex items-center justify-center relative group overflow-hidden shadow-sm">
                <div className="absolute inset-0 flex items-center justify-center opacity-[0.02] font-mono text-[7px] rotate-[-15deg] select-none">
                  {Array(20).fill(`VERIFIED_DOC_${item.id}`).join(' ')}
                </div>
                {signatureUrl ? (
                  <div className="relative h-full flex flex-col items-center">
                    <img src={signatureUrl} alt="signature" className="h-full w-auto object-contain relative z-10 mix-blend-multiply py-2" />
                    <div className="absolute -bottom-1 -right-1 bg-[#10b981] text-white p-1 rounded-full shadow-lg no-print">
                      <ShieldCheck className="w-3 h-3" />
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2 text-[#cbd5e1] no-print">
                    <PenTool className="w-7 h-7" />
                    <span className="text-[10px] font-black uppercase tracking-widest">لا يوجد توقيع رقمي محفوظ</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer - Forensic Info */}
          <div className="mt-16 flex items-end justify-between pt-8 border-t-4 border-[#0f172a] border-double">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[10px] font-black text-[#94a3b8]">
                <History className="w-3.5 h-3.5" />
                <span>نظام المراسلات الإدارية الموحد | الإصدار 4.0</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-[9px] font-mono text-[#cbd5e1] bg-[#f8fafc] px-2 py-0.5 rounded border border-[#f1f5f9]">HASH: {item.id.replace(/-/g, '').substring(0, 16)}</div>
                <div className="text-[9px] font-black text-[#94a3b8] uppercase">Secure Document</div>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="flex flex-col items-end gap-1">
                <span className="text-[8px] font-black text-[#94a3b8] uppercase tracking-widest">Document Integrity</span>
                <span className="text-[10px] font-black text-[#0f172a]">VERIFIED OFFICIAL</span>
              </div>
              <div className="w-20 h-20 bg-white border-2 border-[#e2e8f0] p-1.5 shadow-sm">
                <QrCode className="w-full h-full text-[#0f172a]" />
              </div>
            </div>
          </div>
        </div>

        {/* Administrative Log Sidebars */}
        <div className="mt-16 grid grid-cols-1 xl:grid-cols-2 gap-8 max-w-[210mm] mx-auto pb-10 no-print">
          {/* Audit Trail - Refined Table */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl overflow-hidden shadow-xl xl:col-span-2">
            <div className="px-6 py-4 bg-[#0f172a] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <History className="w-5 h-5 text-[#60a5fa]" />
                <h3 className="text-sm font-black">سجل تتبع الوثيقة (Audit Trail)</h3>
              </div>
              <span className="text-[10px] font-mono text-[#94a3b8]">System Log v4.2</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#f8fafc] text-[11px] font-black text-[#64748b] border-b border-[#e2e8f0]">
                    <th className="px-6 py-3">الإجراء الإداري</th>
                    <th className="px-6 py-3">المسؤول</th>
                    <th className="px-6 py-3">التاريخ والوقت</th>
                    <th className="px-6 py-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  {item.history ? (
                    item.history.map((h, idx) => (
                      <tr key={idx} className="text-xs text-[#334155] hover:bg-[#f8fafc] transition-colors">
                        <td className="px-6 py-4 font-bold">{h.action}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-[#e2e8f0] flex items-center justify-center text-[10px] font-black">{h.user.charAt(0)}</div>
                            <span>{h.user}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-mono text-[#94a3b8]">{h.date}</td>
                        <td className="px-6 py-4 text-center">
                          <Check className="w-4 h-4 text-[#22c55e] mx-auto" />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr><td colSpan={4} className="px-6 py-10 text-center text-[#94a3b8] italic">No audit records found</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Directives Section */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <MessageSquare className="w-5 h-5 text-[#2563eb]" />
                <h3 className="text-sm font-black text-[#1e293b]">التوجيهات العليا</h3>
              </div>
            </div>
            <div className="p-6 space-y-6">
              {item.directives && item.directives.length > 0 ? (
                item.directives.map((dir, idx) => (
                  <div key={idx} className="relative ltr:pl-4 rtl:pr-4 border-ltr:left rtl:right-2 border-[#3b82f6]">
                    <div className="absolute ltr:left-0 rtl:right-0 top-0 bottom-0 w-1 bg-[#dbeafe] rounded-full"></div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-black text-[#0f172a]">{dir.user}</span>
                      <span className="text-[10px] font-mono text-[#94a3b8]">{dir.date}</span>
                    </div>
                    <p className="text-sm text-[#475569] leading-relaxed bg-[#f8fafc] p-4 rounded-xl border border-[#f1f5f9]">{dir.text}</p>
                  </div>
                ))
              ) : (
                <div className="text-center py-10 opacity-20">
                  <MessageSquare className="w-12 h-12 mx-auto mb-2" />
                  <p className="text-xs font-bold">لا توجد توجيهات مسجلة</p>
                </div>
              )}
            </div>
          </div>

          {/* Distribution List */}
          <div className="bg-white border border-[#e2e8f0] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Share2 className="w-5 h-5 text-[#2563eb]" />
                <h3 className="text-sm font-black text-[#1e293b]">قائمة التوزيع الرسمي</h3>
              </div>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {item.distributionList && item.distributionList.length > 0 ? (
                  item.distributionList.map((dept, idx) => (
                    <div key={idx} className="flex items-center gap-3 p-3 bg-[#f8fafc] rounded-xl border border-[#e2e8f0] group">
                      <div className="w-2 h-2 rounded-full bg-[#3b82f6]"></div>
                      <span className="text-xs font-bold text-[#334155]">{dept}</span>
                    </div>
                  ))
                ) : (
                  <div className="col-span-2 text-center py-10 opacity-20 italic text-xs">قائمة التوزيع فارغة</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {signError && (
        <div className="no-print mx-auto mb-4 max-w-[210mm] rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700">
          {signError}
        </div>
      )}

      {isSignOpen && (
        <SignatureModal
          organizations={departments.map((org) => ({ id: org.id, name: org.name }))}
          onClose={() => setIsSignOpen(false)}
          onSave={handleApprove}
        />
      )}
    </div>
  );
};
