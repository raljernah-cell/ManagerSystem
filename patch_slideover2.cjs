const fs = require('fs');
let content = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

content = content.replace(/  \/\/ Permission Logic[\s\S]*?const canManageTask = isManager \|\| isAdmin;/m, `  // Permission Logic
  const departmentInfo = initialOrgChart.find(d => d.name === task.department);
  const isAdmin = currentRole?.isSystemAdmin;
  const isAssignee = task.assignee === currentUser?.name;
  const isManager = departmentInfo?.manager === currentUser?.name;
  
  // Apply Matrix permissions and Data Scope
  const hasEditPerm = hasPermission('tasks', 'edit');
  const hasDeletePerm = hasPermission('tasks', 'delete');
  const canEdit = hasEditPerm && (
    isAdmin || 
    isManager || 
    isAssignee || 
    (currentUser?.department === task.department) // If they have edit perm in their department scope
  );
  const canManageTask = canEdit;
  const canDelete = hasDeletePerm && (isAdmin || isManager || isAssignee);`);

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', content);
