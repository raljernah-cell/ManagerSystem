const fs = require('fs');
let content = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

content = content.replace(/\{onDelete \{onDelete && canManageTask && \(\{onDelete && canManageTask && \( canDelete \{onDelete && canManageTask && \(\{onDelete && canManageTask && \( \(/, '{onDelete && canDelete && (');

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', content);
