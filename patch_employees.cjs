const fs = require('fs');
let content = fs.readFileSync('src/components/EmployeesModule.tsx', 'utf8');

// Insert useAuth import
content = content.replace(/import \{ useFirestoreCollection \} from '\.\.\/hooks\/useFirestoreCollection';/, `import { useFirestoreCollection } from '../hooks/useFirestoreCollection';
import { useAuth } from '../context/AuthContext';`);

// Insert useAuth hook
content = content.replace(/  const \{ data: employees = \[\], updateData: setEmployees \} = useFirestoreCollection/, `  const { hasPermission, getDataScope, currentUser } = useAuth();
  const { data: employees = [], updateData: setEmployees } = useFirestoreCollection`);

// Patch Button
content = content.replace(/          <button \n            onClick=\{\(\) => setIsModalOpen\(true\)\}\n            className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold shadow-sm"\n          >\n            <UserPlus className="w-4 h-4" \/>\n            إضافة موظف جديد\n          <\/button>/, `          {hasPermission('employees', 'create') && (
            <button 
              onClick={() => setIsModalOpen(true)}
              className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              إضافة موظف جديد
            </button>
          )}`);

// Apply DataScope filtering for employees
content = content.replace(/  const filteredEmployees = employees\.filter\(emp => \{/, `  const filteredEmployees = employees.filter(emp => {
    const scope = getDataScope('employees');
    if (scope === 'own' && emp.id !== currentUser?.id && emp.name !== currentUser?.name) return false;
    if (scope === 'department' && emp.department !== currentUser?.department && emp.name !== currentUser?.name) return false;
`);

fs.writeFileSync('src/components/EmployeesModule.tsx', content);
