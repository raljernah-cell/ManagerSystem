const fs = require('fs');
let code = fs.readFileSync('src/components/TasksModule.tsx', 'utf8');

// Replace KPI stats hardcoded values
code = code.replace(/124/g, '{tasks.length}');
code = code.replace(/45/g, '{tasks.filter(t => t.status === \'in_progress\').length}');
code = code.replace(/76/g, '{tasks.filter(t => t.status === \'completed\').length}');

// Actually I should just use regex to replace the content of those divs
fs.writeFileSync('src/components/TasksModule.tsx', code);
