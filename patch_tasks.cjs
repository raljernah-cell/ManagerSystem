const fs = require('fs');
let content = fs.readFileSync('src/components/TasksModule.tsx', 'utf8');

// Replace tab filter logic
content = content.replace(/    \/\/ tab filter[\s\S]*?    return true;\n  \}\);/, `    // Data Scope Enforcer (RBAC)
    const scope = getDataScope('tasks');
    if (scope === 'own' && task.assignee !== currentUser?.name) {
      return false;
    }
    if (scope === 'department' && task.department !== currentUser?.department && task.assignee !== currentUser?.name) {
      return false;
    }

    // tab filter
    if (filter === 'my') {
      return task.assignee === currentUser?.name;
    }
    if (filter === 'dept') {
      return task.department === currentUser?.department;
    }
    if (filter === 'delayed') {
      return getDateStatus(task.dueDate, task.status) === 'overdue';
    }
    return true;
  });`);

content = content.replace(/currentUser\.name/g, 'currentUser?.name');
content = content.replace(/currentUser\.role/g, 'currentUser?.roleId');
content = content.replace(/currentUser\.department/g, 'currentUser?.department');

fs.writeFileSync('src/components/TasksModule.tsx', content);
