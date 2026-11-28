const fs = require('fs');
let code = fs.readFileSync('src/components/TasksModule.tsx', 'utf8');

const filterLogic = `
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTasks = tasks.filter(task => {
    // text search
    if (searchQuery && !task.title.includes(searchQuery) && !task.assignee.includes(searchQuery)) {
      return false;
    }
    // tab filter
    if (filter === 'my') {
      return task.assignee.includes('سارة') || task.assignee.includes('المستخدم'); // mock my tasks
    }
    if (filter === 'delayed') {
      return getDateStatus(task.dueDate, task.status) === 'overdue';
    }
    return true;
  });

  const stats = {
    total: tasks.length,
    inProgress: tasks.filter(t => t.status === 'in_progress').length,
    delayed: tasks.filter(t => getDateStatus(t.dueDate, t.status) === 'overdue').length,
    completed: tasks.filter(t => t.status === 'completed').length,
    myTasks: tasks.filter(t => t.assignee.includes('سارة') || t.assignee.includes('المستخدم')).length
  };
`;

code = code.replace("  const handleCreateTask", filterLogic + "\n  const handleCreateTask");

// Update KPI Stats rendering
code = code.replace('<div className="text-2xl font-bold text-slate-800">124</div>', '<div className="text-2xl font-bold text-slate-800">{stats.total}</div>');
code = code.replace('<div className="text-2xl font-bold text-blue-600">45</div>', '<div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>');
code = code.replace('<div className="text-2xl font-bold text-green-600">76</div>', '<div className="text-2xl font-bold text-green-600">{stats.completed}</div>');
code = code.replace(/مهامي \(12\)/, 'مهامي ({stats.myTasks})');
code = code.replace(/المتعثرة \(3\)/, 'المتعثرة ({stats.delayed})');

// Search Input
const searchBar = `
        <div className="relative w-full sm:w-64">
          <input 
            type="text" 
            placeholder="ابحث عن مهمة..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-3 pr-10 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          </div>
        </div>
`;

code = code.replace('<div className="flex items-center space-x-reverse space-x-3 w-full sm:w-auto">', '<div className="flex items-center space-x-reverse space-x-3 w-full sm:w-auto">' + searchBar);

code = code.replace('{tasks.map(task => {', '{filteredTasks.map(task => {');
code = code.replace('<TaskBoard tasks={tasks}', '<TaskBoard tasks={filteredTasks}');

fs.writeFileSync('src/components/TasksModule.tsx', code);
