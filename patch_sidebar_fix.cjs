const fs = require('fs');
let content = fs.readFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', 'utf8');

content = content.replace(/  folders,\n  canCreate = false: \{ id: string; label: string; icon: React\.ReactNode; count\?: number \} \[\];/, `  folders: { id: string; label: string; icon: React.ReactNode; count?: number }[];`);

fs.writeFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', content);
