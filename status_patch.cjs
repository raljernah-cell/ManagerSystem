const fs = require('fs');
let code = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

const statusSelect = `
          <select 
            className={\`px-2.5 py-1 rounded-md font-bold border outline-none cursor-pointer appearance-none \${statusColors[task.status]}\`}
            value={task.status}
            onChange={(e) => {
              if (onUpdate) {
                const newStatus = e.target.value as Task['status'];
                const progress = newStatus === 'completed' ? 100 : (newStatus === 'new' ? 0 : task.progress);
                onUpdate({
                  ...task,
                  status: newStatus,
                  progress,
                  history: [
                    {
                      id: \`h\${Date.now()}\`,
                      user: 'المستخدم الحالي',
                      action: \`تم تغيير حالة المهمة إلى \${statusLabels[newStatus]}\`,
                      date: new Date().toISOString().split('T')[0]
                    },
                    ...(task.history || [])
                  ]
                });
              }
            }}
          >
            {Object.entries(statusLabels).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
`;

code = code.replace(
  '<span className={`px-2.5 py-1 rounded-md font-bold border ${statusColors[task.status]}`}>\n            {statusLabels[task.status]}\n          </span>', 
  statusSelect
);

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', code);
