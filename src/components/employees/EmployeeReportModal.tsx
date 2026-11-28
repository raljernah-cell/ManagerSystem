import React, { useRef } from 'react';
import { X, Printer, Download, User, Calendar, Award, CheckSquare, ShieldCheck, MapPin, Mail, Phone, FileText } from 'lucide-react';
import { motion } from 'motion/react';
import { Employee } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import jsPDF from 'jspdf';
import * as htmlToImage from 'html-to-image';

interface EmployeeReportModalProps {
  employee: Employee;
  facilityName: string;
  onClose: () => void;
}

export const EmployeeReportModal: React.FC<EmployeeReportModalProps> = ({ employee, facilityName, onClose }) => {
  const { 
    employeeSignatures,
    countryName, countryNameEn,
    affiliatedEntity, affiliatedEntityEn,
    departmentName, departmentNameEn,
    facilityNameEn,
    logo
  } = useSettings();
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
      
      const pdf = new jsPDF('p', 'mm', 'a4');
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

      pdf.save(`تقرير_موظف_${employee.name}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('حدث خطأ أثناء تصدير الملف');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm print:p-0 print:bg-white">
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
          }
        `}
      </style>
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col rounded-2xl shadow-2xl print:max-h-full print:shadow-none print:rounded-none"
      >
        {/* Modal Header - Hidden on print */}
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center text-white shadow-lg">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-800">إصدار تقرير رسمي</h2>
              <p className="text-[10px] text-slate-400">معاينة التقرير قبل الطباعة أو الحفظ</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={handleDownloadPDF}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 text-xs font-bold hover:bg-slate-50 transition-colors"
            >
              <Download className="w-4 h-4" />
              حفظ PDF
            </button>
            <button 
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-xl text-xs font-bold hover:bg-primary-700 transition-colors shadow-lg shadow-primary-100"
            >
              <Printer className="w-4 h-4" />
              طباعة
            </button>
            <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400">
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Report Content */}
        <div className="flex-1 overflow-y-auto p-8 bg-slate-100/30 print:p-0 print:bg-white print:overflow-visible">
          <div 
            ref={reportRef}
            className="bg-white mx-auto shadow-sm border border-slate-200 min-h-[297mm] w-[210mm] max-w-full p-12 relative flex flex-col print:border-none print:shadow-none print:w-[210mm] print:min-h-[297mm] print:p-8 print:m-0"
            dir="rtl"
          >
            {/* Report Header (Letterhead) */}
            <div className="flex items-start justify-between border-b-[3px] border-double border-slate-800 pb-6 mb-8">
              {/* Right Side (Arabic) */}
              <div className="text-right flex-1 space-y-1.5">
                <h2 className="text-sm font-black text-slate-900">{countryName}</h2>
                <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntity}</p>
                <p className="text-slate-700 font-bold text-[13px]">{facilityName}</p>
                <p className="text-slate-600 font-bold text-[12px]">{departmentName}</p>
              </div>

              {/* Center Logo */}
              <div className="flex-shrink-0 px-8 flex flex-col items-center justify-center pt-2">
                {logo ? (
                   <img src={logo} alt="Logo" className="h-24 w-auto object-contain" />
                ) : (
                   <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center text-[10px] text-slate-400 border border-dashed border-slate-300">
                     شعار المنشأة
                   </div>
                )}
              </div>

              {/* Left Side (English) */}
              <div className="text-left flex-1 space-y-1.5 font-sans" dir="ltr">
                <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">{countryNameEn}</h2>
                <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntityEn}</p>
                <p className="text-slate-700 font-bold text-[13px]">{facilityNameEn}</p>
                <p className="text-slate-600 font-bold text-[12px]">{departmentNameEn}</p>
              </div>
            </div>

            {/* Meta Info */}
            <div className="flex justify-between items-center mb-8 px-4">
              <div className="text-xs font-bold text-slate-600">التاريخ: {new Date().toLocaleDateString('ar-SA')}</div>
              <div className="text-xs font-bold text-slate-600">الرقم المرجعي: {employee.id}-{Date.now().toString().slice(-4)}</div>
            </div>

            <div className="text-center mb-10">
              <h1 className="text-2xl font-black text-slate-900 inline-block border-b-2 border-slate-400 pb-1 px-12 mb-2">
                السجل الوظيفي التفصيلي
              </h1>
              <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Detailed Employee Record Report</p>
            </div>

            {/* Employee Basic Info Section */}
            <div className="grid grid-cols-2 gap-8 mb-10">
              <div className="space-y-4">
                <h3 className="text-sm font-black text-primary-600 border-r-4 border-primary-600 pr-3">المعلومات الأساسية</h3>
                <div className="grid grid-cols-1 gap-3 pr-4">
                  <div className="flex justify-between items-center border-b border-slate-50 pb-1">
                    <span className="text-xs text-slate-400">اسم الموظف:</span>
                    <span className="text-xs font-bold text-slate-800">{employee.name}</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-slate-50 pb-1">
                    <span className="text-xs text-slate-400">الرقم الوظيفي:</span>
                    <span className="text-xs font-bold text-slate-800">{employee.id}</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-slate-50 pb-1">
                    <span className="text-xs text-slate-400">المسمى الوظيفي:</span>
                    <span className="text-xs font-bold text-slate-800">{employee.jobTitle}</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-slate-50 pb-1">
                    <span className="text-xs text-slate-400">الإدارة:</span>
                    <span className="text-xs font-bold text-slate-800">{employee.department}</span>
                  </div>
                  <div className="flex justify-between items-center border-b border-slate-50 pb-1">
                    <span className="text-xs text-slate-400">العنوان:</span>
                    <span className="text-xs font-bold text-slate-800">{employee.address || '-'}</span>
                  </div>
                </div>
              </div>
              <div className="flex justify-center items-center">
                <div className="w-32 h-32 rounded-2xl border-4 border-slate-50 shadow-md overflow-hidden bg-slate-100 flex items-center justify-center">
                  {employee.photo ? (
                    <img src={employee.photo} alt={employee.name} className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-16 h-16 text-slate-300" />
                  )}
                </div>
              </div>
            </div>

            {/* Latest Performance Section */}
            <div className="space-y-4 mb-10">
              <h3 className="text-sm font-black text-primary-600 border-r-4 border-primary-600 pr-3">ملخص تقييم الأداء الأخير</h3>
              {employee.assessments && employee.assessments.length > 0 ? (
                <div className="border border-slate-100 rounded-2xl p-6 bg-slate-50/30">
                  <div className="flex justify-between items-center mb-6">
                    <div>
                      <div className="text-xs font-bold text-slate-800 mb-1">التقييم العام: {employee.assessments[0].score.toFixed(1)} / 5.0</div>
                      <div className="text-[10px] text-slate-400">تاريخ التقييم: {employee.assessments[0].date}</div>
                    </div>
                    <div className="bg-primary-600 text-white px-4 py-1.5 rounded-lg text-sm font-bold">
                      {(employee.assessments[0].score * 20).toFixed(0)}%
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    {employee.assessments[0].criteria.map((c, idx) => (
                      <div key={idx}>
                        <div className="flex justify-between text-[10px] font-bold mb-1.5">
                          <span className="text-slate-600">{c.label}</span>
                          <span className="text-primary-700">{(c.score * 20).toFixed(0)}%</span>
                        </div>
                        <div className="h-1.5 bg-white border border-slate-100 rounded-full overflow-hidden">
                          <div className="h-full bg-primary-500" style={{ width: `${c.score * 20}%` }}></div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="text-center py-6 text-slate-400 border border-dashed border-slate-200 rounded-2xl">
                  لا توجد سجلات تقييم متاحة حالياً
                </div>
              )}
            </div>

            {/* Documents Section */}
            <div className="space-y-4 mb-10">
              <h3 className="text-sm font-black text-primary-600 border-r-4 border-primary-600 pr-3">الوثائق الثبوتية المسجلة</h3>
              <div className="grid grid-cols-2 gap-3 pr-4">
                {employee.documents && employee.documents.length > 0 ? employee.documents.map(doc => (
                  <div key={doc.id} className="flex items-center gap-3 p-3 bg-white border border-slate-100 rounded-xl">
                    <FileText className="w-4 h-4 text-slate-400" />
                    <div className="flex-1 min-w-0">
                      <div className="text-[11px] font-bold text-slate-800 truncate">{doc.name}</div>
                      <div className="text-[9px] text-slate-400">{doc.date}</div>
                    </div>
                  </div>
                )) : (
                  <div className="col-span-2 text-center py-4 text-[10px] text-slate-400">لا توجد وثائق مسجلة</div>
                )}
              </div>
            </div>

            {/* Footer / Signatures Area */}
            <div className="mt-auto pt-12">
              <div className="flex flex-wrap justify-between items-start gap-8 px-12 w-full" dir="ltr">
                {employeeSignatures.map(sig => (
                  <div key={sig.id} className="text-center w-36 shrink-0" dir="rtl">
                    <div className="font-black text-slate-900 text-[10px] mb-1 underline decoration-slate-300 underline-offset-4">{sig.role}</div>
                    <div className="text-slate-700 text-xs font-bold mb-8 min-h-[1.5rem] flex items-center justify-center">{sig.name}</div>
                    <div className="w-full border-b border-slate-400 mx-auto"></div>
                    <div className="text-[8px] text-slate-400 mt-1 uppercase tracking-tighter italic">Signature / التوقيع</div>
                  </div>
                ))}
              </div>
              
              <div className="mt-12 flex justify-between items-end border-t border-slate-300 pt-3">
                <div className="text-[10px] text-slate-500 font-medium">
                  تم استخراج هذا التقرير آلياً من نظام {facilityName}
                </div>
                <div className="text-[10px] text-slate-500 font-bold" dir="ltr">
                  {new Date().toLocaleString('ar-SA')}
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
