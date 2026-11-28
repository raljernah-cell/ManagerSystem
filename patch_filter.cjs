const fs = require('fs');
let code = fs.readFileSync('src/components/TasksModule.tsx', 'utf8');

code = code.replace(
  "const [searchQuery, setSearchQuery] = useState('');",
  "const [searchQuery, setSearchQuery] = useState('');\n  const [departmentFilter, setDepartmentFilter] = useState('');\n  const [statusFilter, setStatusFilter] = useState('');"
);

const filterLogicOld = `  const filteredTasks = tasks.filter(task => {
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
  });`;

const filterLogicNew = `  const filteredTasks = tasks.filter(task => {
    // text search
    if (searchQuery && !task.title.includes(searchQuery) && !task.assignee.includes(searchQuery)) {
      return false;
    }
    // dropdown filters
    if (departmentFilter && task.department !== departmentFilter) {
      return false;
    }
    if (statusFilter && task.status !== statusFilter) {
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
  });`;

code = code.replace(filterLogicOld, filterLogicNew);

const oldControls = `        <div className="relative w-full sm:w-64">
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

          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1">
            <button 
              className={\`p-1.5 rounded-md transition-colors \${viewMode === 'list' ? 'bg-slate-100 text-primary-600' : 'text-slate-400 hover:text-slate-600'}\`}
              onClick={() => setViewMode('list')}
            >
              <List className="w-4 h-4" />
            </button>
            <button 
              className={\`p-1.5 rounded-md transition-colors \${viewMode === 'board' ? 'bg-slate-100 text-primary-600' : 'text-slate-400 hover:text-slate-600'}\`}
              onClick={() => setViewMode('board')}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>
          <button className="flex-1 sm:flex-none px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50 flex items-center justify-center transition-colors">
            <Filter className="w-4 h-4 ml-2" />
            تصفية
          </button>`;

const newControls = `        <div className="relative w-full sm:w-64">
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
        
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all bg-white"
        >
          <option value="">كل الإدارات</option>
          <option value="إدارة الجودة واعتماد المستشفيات">إدارة الجودة واعتماد المستشفيات</option>
          <option value="الإدارة العامة للشؤون السريرية">الإدارة العامة للشؤون السريرية</option>
          <option value="إدارة تقنية المعلومات">إدارة تقنية المعلومات</option>
          <option value="إدارة الموارد البشرية">إدارة الموارد البشرية</option>
          <option value="مكافحة العدوى">مكافحة العدوى</option>
        </select>
        
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all bg-white"
        >
          <option value="">كل الحالات</option>
          <option value="new">جديدة</option>
          <option value="in_progress">قيد التنفيذ</option>
          <option value="completed">مكتملة</option>
          <option value="delayed">متعثرة</option>
          <option value="postponed">مؤجلة</option>
          <option value="cancelled">ملغاة</option>
        </select>

          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1">
            <button 
              className={\`p-1.5 rounded-md transition-colors \${viewMode === 'list' ? 'bg-slate-100 text-primary-600' : 'text-slate-400 hover:text-slate-600'}\`}
              onClick={() => setViewMode('list')}
            >
              <List className="w-4 h-4" />
            </button>
            <button 
              className={\`p-1.5 rounded-md transition-colors \${viewMode === 'board' ? 'bg-slate-100 text-primary-600' : 'text-slate-400 hover:text-slate-600'}\`}
              onClick={() => setViewMode('board')}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>`;

code = code.replace(oldControls, newControls);

fs.writeFileSync('src/components/TasksModule.tsx', code);
