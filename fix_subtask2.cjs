const fs = require('fs');
let code = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

code = code.replace(
  "const [newSubTaskTitle, setNewSubTaskTitle] = useState('');",
  "const [newSubTaskTitle, setNewSubTaskTitle] = useState('');\n  const [newSubTaskAssignee, setNewSubTaskAssignee] = useState('');\n  const [newSubTaskDepartment, setNewSubTaskDepartment] = useState('');"
);

const oldSubTaskCreation = `    const newSubTask = {
      id: \`ST-\${Date.now()}\`,
      title: newSubTaskTitle.trim(),
      completed: false
    };
    const updatedSubTasks = [...localSubTasks, newSubTask];
    setLocalSubTasks(updatedSubTasks);
    setNewSubTaskTitle('');`;

const newSubTaskCreation = `    const newSubTask = {
      id: \`ST-\${Date.now()}\`,
      title: newSubTaskTitle.trim(),
      completed: false,
      assignee: newSubTaskAssignee.trim(),
      department: newSubTaskDepartment
    };
    const updatedSubTasks = [...localSubTasks, newSubTask];
    setLocalSubTasks(updatedSubTasks);
    setNewSubTaskTitle('');
    setNewSubTaskAssignee('');
    setNewSubTaskDepartment('');`;

code = code.replace(oldSubTaskCreation, newSubTaskCreation);

const oldSubTaskRender = `                        <span className={\`text-xs \${subTask.completed ? 'text-slate-400 line-through' : 'text-slate-700 font-medium'}\`}>
                          {subTask.title}
                        </span>
                      </label>`;

const newSubTaskRender = `                        <div className="flex-1">
                          <span className={\`text-xs \${subTask.completed ? 'text-slate-400 line-through' : 'text-slate-700 font-medium'}\`}>
                            {subTask.title}
                          </span>
                          {(subTask.assignee || subTask.department) && (
                            <div className="flex items-center gap-3 mt-2 text-[10px]">
                              {subTask.department && (
                                <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded flex items-center gap-1.5 border border-slate-200">
                                  <FileText className="w-3 h-3" />
                                  {subTask.department}
                                </span>
                              )}
                              {subTask.assignee && (
                                <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded flex items-center gap-1.5 border border-slate-200">
                                  <User className="w-3 h-3" />
                                  {subTask.assignee}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </label>`;

code = code.replace(oldSubTaskRender, newSubTaskRender);

const oldSubTaskInput = `                  <div className="flex gap-2 mt-3">
                    <input
                      type="text"
                      value={newSubTaskTitle}
                      onChange={(e) => setNewSubTaskTitle(e.target.value)}
                      placeholder="إضافة مهمة فرعية جديدة..."
                      className="flex-1 text-xs border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddSubTask();
                        }
                      }}
                    />
                    <button
                      onClick={handleAddSubTask}
                      disabled={!newSubTaskTitle.trim()}
                      className="bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-primary-600 px-3 py-2 rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>`;

const newSubTaskInput = `                  <div className="flex flex-col gap-2 mt-3 p-3 bg-slate-50/50 rounded-lg border border-slate-200 border-dashed">
                    <input
                      type="text"
                      value={newSubTaskTitle}
                      onChange={(e) => setNewSubTaskTitle(e.target.value)}
                      placeholder="عنوان المهمة الفرعية..."
                      className="w-full text-xs border border-slate-200 rounded-md px-3 py-2 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 bg-white"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newSubTaskTitle.trim()) {
                          e.preventDefault();
                          handleAddSubTask();
                        }
                      }}
                    />
                    <div className="flex gap-2">
                      <select
                        value={newSubTaskDepartment}
                        onChange={(e) => setNewSubTaskDepartment(e.target.value)}
                        className="flex-1 text-xs border border-slate-200 rounded-md px-2 py-2 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 bg-white"
                      >
                        <option value="">تحديد الإدارة (اختياري)</option>
                        <option value="إدارة الجودة واعتماد المستشفيات">إدارة الجودة واعتماد المستشفيات</option>
                        <option value="الإدارة العامة للشؤون السريرية">الإدارة العامة للشؤون السريرية</option>
                        <option value="إدارة تقنية المعلومات">إدارة تقنية المعلومات</option>
                        <option value="إدارة الموارد البشرية">إدارة الموارد البشرية</option>
                      </select>
                      <input
                        type="text"
                        value={newSubTaskAssignee}
                        onChange={(e) => setNewSubTaskAssignee(e.target.value)}
                        placeholder="المسؤول (اختياري)"
                        className="flex-1 text-xs border border-slate-200 rounded-md px-3 py-2 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 bg-white"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newSubTaskTitle.trim()) {
                            e.preventDefault();
                            handleAddSubTask();
                          }
                        }}
                      />
                    </div>
                    <button
                      onClick={handleAddSubTask}
                      disabled={!newSubTaskTitle.trim()}
                      className="w-full mt-1 bg-primary-600 text-white hover:bg-primary-700 px-3 py-2 rounded-md transition-colors disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      إضافة المهمة الفرعية
                    </button>
                  </div>`;

code = code.replace(oldSubTaskInput, newSubTaskInput);

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', code);
