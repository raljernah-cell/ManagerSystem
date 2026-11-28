const fs = require('fs');
let content = fs.readFileSync('src/components/meetings/MeetingModule.tsx', 'utf8');

// Insert useAuth import
content = content.replace(/import \{ jsPDF \} from 'jspdf';/, `import { jsPDF } from 'jspdf';
import { useAuth } from '../../context/AuthContext';`);

// Insert useAuth hook
content = content.replace(/  const \{ data: meetings = \[\], updateData: setMeetings \} = useFirestoreCollection/, `  const { hasPermission, getDataScope, currentUser } = useAuth();
  const { data: meetings = [], updateData: setMeetings } = useFirestoreCollection`);

// Patch Button
content = content.replace(/            <button \n              onClick=\{\(\) => setIsAddModalOpen\(true\)\}\n              className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl font-black text-sm shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all active:scale-95"\n            >\n              <Plus className="w-4 h-4" \/>\n              جدولة اجتماع\n            <\/button>/, `            {hasPermission('meetings', 'create') && (
              <button 
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl font-black text-sm shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all active:scale-95"
              >
                <Plus className="w-4 h-4" />
                جدولة اجتماع
              </button>
            )}`);

// Apply DataScope filtering for meetings
content = content.replace(/  const filteredMeetings = useMemo\(\(\) => \{\n    return meetings\.filter\(\(meeting\) => \{/, `  const filteredMeetings = useMemo(() => {
    return meetings.filter((meeting) => {
      const scope = getDataScope('meetings');
      if (scope === 'own' && meeting.organizer !== currentUser?.name && !meeting.attendees?.some(a => a.name === currentUser?.name)) {
        return false;
      }
      if (scope === 'department' && meeting.organizer !== currentUser?.name && !meeting.attendees?.some(a => a.department === currentUser?.department || a.name === currentUser?.name)) {
        // Approximate logic: they can see if it's their department or they are an attendee.
        // If we strictly follow department, maybe we need meeting.department which isn't there, so we check attendees' departments.
        // Actually, if we just check if any attendee is from their department, that works.
        const isFromDept = meeting.attendees?.some(a => a.department === currentUser?.department);
        if (!isFromDept && meeting.organizer !== currentUser?.name) return false;
      }
`);

fs.writeFileSync('src/components/meetings/MeetingModule.tsx', content);
