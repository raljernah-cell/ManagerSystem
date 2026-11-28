const fs = require('fs');
let content = fs.readFileSync('src/components/TasksModule.tsx', 'utf8');

// Replace button code
content = content.replace(/            <button \n              onClick=\{\(\) => setIsCreateModalOpen\(true\)\}\n              className="px-4 py-2 bg-primary-600 text-white rounded-lg text-xs font-bold hover:bg-primary-700 flex items-center justify-center transition-colors shadow-sm whitespace-nowrap"\n            >\n              <Plus className="w-4 h-4 ml-2" \/>\n              مهمة جديدة\n            <\/button>/, `            {hasPermission('tasks', 'create') && (
              <button 
                onClick={() => setIsCreateModalOpen(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg text-xs font-bold hover:bg-primary-700 flex items-center justify-center transition-colors shadow-sm whitespace-nowrap"
              >
                <Plus className="w-4 h-4 ml-2" />
                مهمة جديدة
              </button>
            )}`);

fs.writeFileSync('src/components/TasksModule.tsx', content);
