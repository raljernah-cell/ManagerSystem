import React, { useRef } from 'react';
import { X, Printer, Download, Users, Building, ShieldCheck } from 'lucide-react';
import { motion } from 'motion/react';
import { Employee } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import jsPDF from 'jspdf';
import * as htmlToImage from 'html-to-image';

interface EmployeesFullReportModalProps {
  employees: Employee[];
  facilityName: string;
  onClose: () => void;
}

export const EmployeesFullReportModal: React.FC<EmployeesFullReportModalProps> = ({ employees, facilityName, onClose }) => {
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

      pdf.save(`تقرير_كادر_الموظفين_${new Date().toLocaleDateString('ar-SA')}.pdf`);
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
        className="bg-white w-full max-w-5xl max-h-[95vh] overflow-hidden flex flex-col rounded-2xl shadow-2xl print:max-h-full print:shadow-none print:rounded-none"
      >
        {/* Modal Header - Hidden on print */}
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center bg-slate-50 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center text-white shadow-lg">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-slate-800">تقرير كادر الموظفين الشامل</h2>
              <p className="text-[10px] text-slate-400">عرض قائمة الموظفين بنسخة قابلة للطباعة</p>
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
              طباعة التقرير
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
              <div className="text-xs font-bold text-slate-600">عدد الموظفين: {employees.length}</div>
            </div>

            <div className="text-center mb-6">
              <h1 className="text-2xl font-black text-slate-900 inline-block border-b-2 border-slate-400 pb-1 px-12 mb-2">
                التقرير الشامل لهيكل الموظفين
              </h1>
              <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Comprehensive Employee Structure Report</p>
            </div>

            {/* Table Header */}
            <div className="overflow-hidden rounded-xl border border-slate-300 mb-8">
              <table className="w-full text-[10px] text-right border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                    <th className="p-2.5 border-l border-slate-200 text-center w-12">م</th>
                    <th className="p-2.5 border-l border-slate-200 w-24">الرقم</th>
                    <th className="p-2.5 border-l border-slate-200">الاسم الكامل</th>
                    <th className="p-2.5 border-l border-slate-200">المسمى الوظيفي</th>
                    <th className="p-2.5 border-l border-slate-200 text-center">الإدارة</th>
                    <th className="p-2.5 border-l border-slate-200 text-center">العنوان</th>
                    <th className="p-2.5 text-center">الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {(() => {
                    const groupedEmployees = employees.reduce((acc, emp) => {
                      if (!acc[emp.department]) {
                        acc[emp.department] = {};
                      }
                      if (!acc[emp.department][emp.role]) {
                        acc[emp.department][emp.role] = [];
                      }
                      acc[emp.department][emp.role].push(emp);
                      return acc;
                    }, {} as Record<string, Record<string, Employee[]>>);

                    let globalIndex = 0;

                    return Object.entries(groupedEmployees).map(([department, roles]) => (
                      <React.Fragment key={department}>
                        <tr className="bg-slate-50">
                          <td colSpan={7} className="p-2.5 font-black text-slate-800 text-[11px] border-b border-slate-200">
                            الإدارة: {department}
                          </td>
                        </tr>
                        {Object.entries(roles).map(([role, roleEmployees]) => (
                          <React.Fragment key={`${department}-${role}`}>
                            <tr className="bg-slate-50/50">
                              <td colSpan={7} className="p-2.5 px-6 font-bold text-slate-600 text-[10px] border-b border-slate-200">
                                الدور الوظيفي: {role}
                              </td>
                            </tr>
                            {roleEmployees.map((emp) => {
                              globalIndex++;
                              return (
                                <tr key={emp.id} className="border-b border-slate-200 hover:bg-slate-50 transition-colors bg-white">
                                  <td className="p-2.5 border-l border-slate-200 text-center font-bold text-slate-500">{globalIndex}</td>
                                  <td className="p-2.5 border-l border-slate-200 font-bold text-slate-600 text-center">{emp.id}</td>
                                  <td className="p-2.5 border-l border-slate-200 font-bold text-slate-900">{emp.name}</td>
                                  <td className="p-2.5 border-l border-slate-200 text-slate-700">{emp.jobTitle}</td>
                                  <td className="p-2.5 border-l border-slate-200 text-center text-slate-700">{emp.department}</td>
                                  <td className="p-2.5 border-l border-slate-200 text-center text-slate-700">{emp.address || '-'}</td>
                                  <td className="p-2.5 text-center font-bold">
                                    <span className={emp.status === 'active' ? 'text-green-600 bg-green-50/50 px-2 py-1 rounded' : 'text-amber-600 bg-amber-50/50 px-2 py-1 rounded'}>
                                      {emp.status === 'active' ? 'نشط' : 'إجازة / غير نشط'}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </React.Fragment>
                    ));
                  })()}
                </tbody>
              </table>
            </div>

            {/* Footer / Signatures Area */}
            <div className="mt-auto pt-16">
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
