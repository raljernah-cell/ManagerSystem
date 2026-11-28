const fs = require('fs');
let content = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

// replace import
content = content.replace(/import \{ initialOrgChart, currentUser \} from '\.\.\/\.\.\/data';/, `import { initialOrgChart } from '../../data';
import { useAuth } from '../../context/AuthContext';`);

// insert useAuth
content = content.replace(/const \{ taskStatuses, taskPriorities \} = useSettings\(\);/, `const { taskStatuses, taskPriorities } = useSettings();
  const { currentUser, currentRole, hasPermission } = useAuth();`);

// fix currentUser usages
content = content.replace(/currentUser\.role === 'admin'/g, "currentRole?.isSystemAdmin");
content = content.replace(/currentUser\.name/g, "currentUser?.name");

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', content);
