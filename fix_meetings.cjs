const fs = require('fs');
let content = fs.readFileSync('src/components/meetings/MeetingModule.tsx', 'utf8');

const target = `  const filteredMeetings = useMemo(() => {
    return meetings.filter(m => {
      const matchesSearch`;

const repl = `  const filteredMeetings = useMemo(() => {
    return meetings.filter(m => {
      const scope = getDataScope('meetings');
      if (scope === 'own' && m.organizer !== currentUser?.name && !m.attendees?.some(a => a.name === currentUser?.name)) {
        return false;
      }
      if (scope === 'department' && m.organizer !== currentUser?.name && !m.attendees?.some(a => a.department === currentUser?.department || a.name === currentUser?.name)) {
        const isFromDept = m.attendees?.some(a => a.department === currentUser?.department);
        if (!isFromDept && m.organizer !== currentUser?.name) return false;
      }

      const matchesSearch`;

content = content.replace(target, repl);
fs.writeFileSync('src/components/meetings/MeetingModule.tsx', content);
