const fs = require('fs');
let content = fs.readFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', 'utf8');

content = content.replace(/  folders:\n  canCreate = false \}\) => \{/, `  folders,
  canCreate = false }) => {`);

fs.writeFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', content);
