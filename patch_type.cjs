const fs = require('fs');
let code = fs.readFileSync('src/types.ts', 'utf8');
code = code.replace(
  "export interface TaskComment {\n  id: string;\n  user: string;\n  text: string;\n  date: string;\n}",
  "export interface TaskComment {\n  id: string;\n  user: string;\n  text: string;\n  date: string;\n  attachments?: Attachment[];\n}"
);
fs.writeFileSync('src/types.ts', code);
