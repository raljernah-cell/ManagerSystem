const fs = require('fs');
let content = fs.readFileSync('src/components/tasks/CreateTaskModal.tsx', 'utf8');

// Insert useAuth import
content = content.replace(
  /import \{ useFirestoreCollection \} from '\.\.\/\.\.\/hooks\/useFirestoreCollection';/,
  `import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';\nimport { useAuth } from '../../context/AuthContext';`
);

// Insert useAuth hook
content = content.replace(
  /  const \{ taskTypes, taskPriorities \} = useSettings\(\);/,
  `  const { taskTypes, taskPriorities } = useSettings();\n  const { getFieldPermission } = useAuth();`
);

// Protect Title input
const titleTarget = `          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عنوان المهمة *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500 transition-colors"
              placeholder="اكتب عنوان المهمة بوضوح..."
            />
          </div>`;

const titleReplacement = `          {getFieldPermission('tasks', 'title') !== 'hidden' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">عنوان المهمة *</label>
              <input
                type="text"
                required
                disabled={getFieldPermission('tasks', 'title') === 'read_only'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500 transition-colors disabled:bg-slate-50 disabled:text-slate-500"
                placeholder="اكتب عنوان المهمة بوضوح..."
              />
            </div>
          )}`;

content = content.replace(titleTarget, titleReplacement);

// Protect Priority field
const priorityTarget = `            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">الأولوية</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-primary-500 bg-white"
              >
                {taskPriorities.map(p => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>`;

const priorityReplacement = `            {getFieldPermission('tasks', 'priority') !== 'hidden' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الأولوية</label>
                <select
                  disabled={getFieldPermission('tasks', 'priority') === 'read_only'}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-primary-500 bg-white disabled:bg-slate-50 disabled:text-slate-500"
                >
                  {taskPriorities.map(p => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </div>
            )}`;

content = content.replace(priorityTarget, priorityReplacement);

// Protect Assignee field
const assigneeTarget = `            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">إسناد إلى الموظف</label>
              <select
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-primary-500 bg-white"
              >
                <option value="">-- غير مسند --</option>
                {departmentEmployees.map(emp => (
                  <option key={emp.id} value={emp.name}>{emp.name} ({emp.jobTitle})</option>
                ))}
              </select>
            </div>`;

const assigneeReplacement = `            {getFieldPermission('tasks', 'assignee') !== 'hidden' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">إسناد إلى الموظف</label>
                <select
                  disabled={getFieldPermission('tasks', 'assignee') === 'read_only'}
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs font-bold text-slate-800 outline-none focus:border-primary-500 bg-white disabled:bg-slate-50 disabled:text-slate-500"
                >
                  <option value="">-- غير مسند --</option>
                  {departmentEmployees.map(emp => (
                    <option key={emp.id} value={emp.name}>{emp.name} ({emp.jobTitle})</option>
                  ))}
                </select>
              </div>
            )}`;

content = content.replace(assigneeTarget, assigneeReplacement);

fs.writeFileSync('src/components/tasks/CreateTaskModal.tsx', content);
