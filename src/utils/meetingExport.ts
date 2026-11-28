import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
import { Meeting, MeetingActionItem, MeetingAttendee, MeetingAgendaItem } from '../types';

export interface MeetingExportSettings {
  facilityName?: string;
  affiliatedEntity?: string;
  departmentName?: string;
  logo?: string | null;
  meetingStatuses?: any[];
  meetingPriorityStatuses?: any[];
  meetingActionStatuses?: any[];
  meetingSignatures?: any[];
  meetingRooms?: any[];
}

export interface ExportMeetingOptions {
  meeting: Meeting;
  minutes?: string;
  agenda?: MeetingAgendaItem[];
  attendees?: MeetingAttendee[];
  actionItems?: MeetingActionItem[];
  approvals?: Record<string, { approved: boolean; date: string }>;
  settings?: MeetingExportSettings;
  elementToCapture?: HTMLElement | null;
}

/**
 * Downloads a binary blob to the user's filesystem immediately.
 */
export const triggerFileDownload = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
};

/**
 * Creates an official offscreen DOM report element for high-quality PNG/PDF rendering.
 */
export const createMeetingReportElement = (options: ExportMeetingOptions): HTMLDivElement => {
  const { 
    meeting, 
    minutes = meeting.minutes || '', 
    agenda = meeting.agenda || [], 
    attendees = meeting.attendees || [], 
    actionItems = meeting.actionItems || [], 
    approvals = {}, 
    settings = {} 
  } = options;

  const {
    facilityName = 'المستشفى التخصصي للرعاية الصحية',
    affiliatedEntity = 'وزارة الصحة / تجمع الرياض الصحي',
    departmentName = 'إدارة الحوكمة والمجالس الإدارية',
    logo = null,
    meetingPriorityStatuses = [],
    meetingActionStatuses = [],
    meetingSignatures = [
      { id: 'sig-1', role: 'مقرر الاجتماع', name: 'أ. سارة المنصور' },
      { id: 'sig-2', role: 'مدير الإدارة', name: 'د. خالد العمري' },
      { id: 'sig-3', role: 'رئيس المجلس / اللجنة', name: 'د. عبدالله القحطاني' },
    ],
    meetingRooms = []
  } = settings;

  const room = meetingRooms.find((r: any) => r.id === meeting.roomId);
  const roomName = room?.name || (meeting as any).location || 'قاعة الاجتماعات الرئيسية';

  const container = document.createElement('div');
  container.setAttribute('dir', 'rtl');
  container.style.width = '210mm';
  container.style.minHeight = '297mm';
  container.style.padding = '40px 48px';
  container.style.backgroundColor = '#ffffff';
  container.style.color = '#0f172a';
  container.style.fontFamily = "'Cairo', system-ui, -apple-system, sans-serif";
  container.style.boxSizing = 'border-box';
  container.style.lineHeight = '1.5';

  const calculateDelay = (dueDate: string, actualDate?: string) => {
    if (!dueDate) return null;
    const due = new Date(dueDate);
    const actual = actualDate ? new Date(actualDate) : new Date();
    due.setHours(0, 0, 0, 0);
    actual.setHours(0, 0, 0, 0);
    const diffTime = actual.getTime() - due.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Build HTML representation
  container.innerHTML = `
    <!-- Header -->
    <div style="display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #1e293b; padding-bottom: 24px; margin-bottom: 28px;">
      <div style="text-align: right; width: 33%;">
        <div style="font-size: 15px; font-weight: 800; color: #0f172a;">${affiliatedEntity}</div>
        <div style="font-size: 13px; font-weight: 700; color: #334155; margin-top: 4px;">${facilityName}</div>
        <div style="font-size: 12px; font-weight: 600; color: #64748b; margin-top: 2px;">${departmentName}</div>
      </div>
      
      <div style="text-align: center; width: 33%; display: flex; flex-direction: column; align-items: center;">
        ${logo ? `<img src="${logo}" style="height: 60px; width: 60px; object-fit: contain; margin-bottom: 8px;" />` : `<div style="height: 56px; width: 56px; border-radius: 50%; background: #f8fafc; border: 1px solid #cbd5e1; display: flex; align-items: center; justify-content: center; font-size: 10px; color: #64748b; font-weight: bold; margin-bottom: 8px;">شعار الجهة</div>`}
        <div style="font-size: 20px; font-weight: 900; color: #0f172a; letter-spacing: -0.5px;">محضر اجتماع رسمي</div>
        <div style="display: inline-block; padding: 2px 12px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; border-radius: 999px; font-size: 10px; font-weight: 800; margin-top: 4px;">معتمد وموثق</div>
      </div>

      <div style="text-align: left; width: 33%; font-size: 12px;">
        <div style="font-weight: 600; color: #64748b;">رقم المحضر: <span style="color: #0f172a; font-weight: 800; font-family: monospace;">${meeting.id}</span></div>
        <div style="font-weight: 600; color: #64748b; margin-top: 4px;">تاريخ الانعقاد: <span style="color: #0f172a; font-weight: 800;">${meeting.date}</span></div>
        <div style="font-weight: 600; color: #64748b; margin-top: 4px;">توقيت الانعقاد: <span style="color: #0f172a; font-weight: 800;">${meeting.startTime || ''} - ${meeting.endTime || ''}</span></div>
      </div>
    </div>

    <!-- Basic Meeting Info Box -->
    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 24px; display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 12px;">
      <div>
        <div style="margin-bottom: 8px;"><strong style="color: #64748b;">موضوع الاجتماع:</strong> <span style="font-weight: 800; color: #0f172a; font-size: 13px;">${meeting.title}</span></div>
        <div><strong style="color: #64748b;">مكان الانعقاد:</strong> <span style="font-weight: 700; color: #1e293b;">${roomName}</span></div>
      </div>
      <div>
        <div style="margin-bottom: 8px;"><strong style="color: #64748b;">المنسق / الرئيس:</strong> <span style="font-weight: 800; color: #0f172a;">${meeting.organizer || 'غير محدد'}</span></div>
        <div><strong style="color: #64748b;">حالة الاجتماع:</strong> <span style="font-weight: 700; color: #2563eb;">${meeting.statusId || 'منعقد'}</span></div>
      </div>
    </div>

    <!-- Agenda -->
    <div style="margin-bottom: 24px;">
      <div style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; border-right: 4px solid #2563eb; padding-right: 8px;">
        محاور وجدول الأعمال
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 11px; text-align: right;">
        <thead>
          <tr style="background: #f1f5f9; color: #334155; font-weight: 800; border-bottom: 2px solid #cbd5e1;">
            <th style="padding: 8px; border: 1px solid #e2e8f0; text-align: center; width: 36px;">#</th>
            <th style="padding: 8px; border: 1px solid #e2e8f0;">الموضوع / المحور</th>
            <th style="padding: 8px; border: 1px solid #e2e8f0; width: 140px;">المقدم</th>
            <th style="padding: 8px; border: 1px solid #e2e8f0; text-align: center; width: 70px;">المدة</th>
          </tr>
        </thead>
        <tbody>
          ${agenda.length > 0 ? agenda.map((item, idx) => `
            <tr style="background: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
              <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: center; font-weight: bold; color: #64748b;">${idx + 1}</td>
              <td style="padding: 8px; border: 1px solid #e2e8f0; font-weight: 700; color: #1e293b;">${item.title}</td>
              <td style="padding: 8px; border: 1px solid #e2e8f0; color: #475569;">${item.presenter || '-'}</td>
              <td style="padding: 8px; border: 1px solid #e2e8f0; text-align: center; font-weight: bold; color: #475569;">${item.duration || 15} دقيقة</td>
            </tr>
          `).join('') : `
            <tr>
              <td colspan="4" style="padding: 12px; border: 1px solid #e2e8f0; text-align: center; color: #94a3b8;">تمت مناقشة بنود العمل المعتمدة وفق جدول الأعمال العام.</td>
            </tr>
          `}
        </tbody>
      </table>
    </div>

    <!-- Minutes / Discussions -->
    <div style="margin-bottom: 24px;">
      <div style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; border-right: 4px solid #10b981; padding-right: 8px;">
        وقائع الاجتماع والمناقشات
      </div>
      <div style="border: 1px solid #e2e8f0; background: #fafafa; border-radius: 8px; padding: 14px; font-size: 12px; color: #334155; line-height: 1.8; white-space: pre-wrap; font-weight: 500;">
        ${minutes || 'تم استعراض كافة البنود المدرجة على جدول الأعمال ومناقشة تفاصيلها الفنية والإدارية وإقرار التوصيات اللازمة بشأنها.'}
      </div>
    </div>

    <!-- Action Items / Decisions -->
    <div style="margin-bottom: 24px;">
      <div style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; border-right: 4px solid #f59e0b; padding-right: 8px;">
        القرارات والتوصيات والتكليفات الصادرة
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 10px; text-align: right;">
        <thead>
          <tr style="background: #f1f5f9; color: #334155; font-weight: 800; border-bottom: 2px solid #cbd5e1;">
            <th style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; width: 28px;">#</th>
            <th style="padding: 6px; border: 1px solid #e2e8f0;">القرار / التوصية</th>
            <th style="padding: 6px; border: 1px solid #e2e8f0; width: 130px;">المسؤول / الجهة المنفذة</th>
            <th style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; width: 75px;">الاستحقاق</th>
            <th style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; width: 60px;">الإنجاز</th>
            <th style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; width: 55px;">التأخير</th>
            <th style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; width: 65px;">الحالة</th>
          </tr>
        </thead>
        <tbody>
          ${actionItems.length > 0 ? actionItems.map((act, idx) => {
            const delay = calculateDelay(act.dueDate, act.actualCompletionDate);
            const priorityObj = meetingPriorityStatuses.find((p: any) => p.id === act.priority);
            const statusObj = meetingActionStatuses.find((s: any) => s.id === act.status);
            return `
              <tr style="background: ${idx % 2 === 0 ? '#ffffff' : '#f8fafc'};">
                <td style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; font-weight: bold; color: #64748b;">${idx + 1}</td>
                <td style="padding: 6px; border: 1px solid #e2e8f0; font-weight: 700; color: #0f172a;">${act.task}</td>
                <td style="padding: 6px; border: 1px solid #e2e8f0; color: #334155;">${act.assignee || '-'} ${act.executingEntity ? `<span style="color: #64748b; font-size: 9px;">(${act.executingEntity})</span>` : ''}</td>
                <td style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; color: #475569; font-weight: 600;">${act.dueDate || '-'}</td>
                <td style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; font-weight: 800; color: #16a34a;">${act.progress || 0}%</td>
                <td style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; color: ${delay && delay > 0 ? '#e11d48' : '#64748b'}; font-weight: bold;">${delay && delay > 0 ? `${delay} يوم` : '-'}</td>
                <td style="padding: 6px; border: 1px solid #e2e8f0; text-align: center; font-weight: 800; color: #2563eb;">${statusObj?.label || act.status || 'معتمد'}</td>
              </tr>
            `;
          }).join('') : `
            <tr>
              <td colspan="7" style="padding: 12px; border: 1px solid #e2e8f0; text-align: center; color: #94a3b8;">لا توجد توصيات أو قرارات إضافية مسجلة.</td>
            </tr>
          `}
        </tbody>
      </table>
    </div>

    <!-- Attendees Box -->
    <div style="margin-bottom: 28px;">
      <div style="font-size: 14px; font-weight: 800; color: #1e293b; margin-bottom: 10px; display: flex; align-items: center; gap: 8px; border-right: 4px solid #8b5cf6; padding-right: 8px;">
        سجل الحضور والمشاركين
      </div>
      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; font-size: 11px;">
        ${attendees.map(att => `
          <div style="border: 1px solid #e2e8f0; padding: 8px 12px; border-radius: 8px; background: #fafafa; display: flex; justify-content: space-between; align-items: center;">
            <div>
              <div style="font-weight: 800; color: #0f172a;">${att.name}</div>
              <div style="font-size: 9px; color: #64748b; margin-top: 1px;">${att.role || ''} ${att.department ? `- ${att.department}` : ''}</div>
            </div>
            <div>
              ${att.isPresent ? `
                <span style="display: inline-block; padding: 2px 8px; background: #dcfce7; color: #15803d; border-radius: 999px; font-weight: 800; font-size: 9px;">حاضر</span>
              ` : `
                <span style="display: inline-block; padding: 2px 8px; background: #fee2e2; color: #b91c1c; border-radius: 999px; font-weight: 800; font-size: 9px;">غائب</span>
              `}
            </div>
          </div>
        `).join('')}
      </div>
    </div>

    <!-- Official Signatures -->
    <div style="border-top: 2px solid #cbd5e1; padding-top: 20px; margin-top: 30px;">
      <div style="display: flex; justify-content: space-around; text-align: center;">
        ${meetingSignatures.map(sig => {
          const isApproved = approvals[sig.id]?.approved;
          const approvalDate = approvals[sig.id]?.date || meeting.date;
          return `
            <div style="flex: 1; padding: 0 10px; position: relative;">
              <div style="font-size: 12px; font-weight: 800; color: #0f172a; margin-bottom: 24px;">${sig.role}</div>
              ${isApproved ? `
                <div style="display: inline-block; border: 1.5px solid #10b981; color: #059669; padding: 2px 8px; border-radius: 6px; font-size: 9px; font-weight: 900; background: #f0fdf4; margin-bottom: 8px;">
                  ✓ معتمد إلكترونياً
                  <div style="font-size: 8px; color: #059669; font-weight: normal; margin-top: 1px;">${approvalDate}</div>
                </div>
              ` : `
                <div style="height: 32px;"></div>
              `}
              <div style="border-top: 1px dashed #94a3b8; font-size: 11px; font-weight: 700; color: #475569; padding-top: 6px; margin: 0 16px;">
                ${sig.name}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  return container;
};

/**
 * Instantly generates and downloads a high-fidelity PDF meeting minutes or report.
 */
export const exportMeetingToPDF = async (options: ExportMeetingOptions): Promise<string> => {
  const { meeting, elementToCapture } = options;
  const fileName = `محضر_اجتماع_${meeting.title.replace(/[\/\s]+/g, '_')}_${meeting.date}.pdf`;

  let element: HTMLElement;
  let shouldRemoveElement = false;

  if (elementToCapture) {
    element = elementToCapture;
  } else {
    // Render dynamic offscreen report
    const rendered = createMeetingReportElement(options);
    rendered.style.position = 'fixed';
    rendered.style.left = '-9999px';
    rendered.style.top = '0';
    rendered.style.zIndex = '-1000';
    document.body.appendChild(rendered);
    element = rendered;
    shouldRemoveElement = true;
  }

  try {
    // Render to High-Resolution Canvas Image
    const dataUrl = await toPng(element, {
      quality: 1,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
    });

    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (element.offsetHeight * pdfWidth) / element.offsetWidth;

    pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight);
    
    // Save to user filesystem immediately
    pdf.save(fileName);

    // Return base64 for archiving if needed
    const base64Data = pdf.output('datauristring');
    return base64Data;
  } catch (error) {
    console.error('Error generating PDF:', error);
    // Fallback: Generate structured text-based jsPDF
    const doc = new jsPDF('p', 'mm', 'a4');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`Official Minutes: ${meeting.title}`, 105, 20, { align: 'center' });
    doc.setFontSize(11);
    doc.text(`Date: ${meeting.date} | Reference: ${meeting.id}`, 20, 32);
    doc.text(`Organizer: ${meeting.organizer}`, 20, 40);
    
    const minutesText = options.minutes || meeting.minutes || '';
    if (minutesText) {
      doc.text('Summary of Discussions:', 20, 52);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      const splitText = doc.splitTextToSize(minutesText, 170);
      doc.text(splitText, 20, 60);
    }
    
    doc.save(fileName);
    return doc.output('datauristring');
  } finally {
    if (shouldRemoveElement && element.parentNode) {
      element.parentNode.removeChild(element);
    }
  }
};
