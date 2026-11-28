const fs = require('fs');
let code = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

code = code.replace("import { Trash2 }", "import { Trash2, Plus }");

code = code.replace(
  "const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);",
  "const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);\n  const [newSubTaskTitle, setNewSubTaskTitle] = useState('');"
);

const handleAddSubTaskStr = `
  const handleAddSubTask = () => {
    if (!newSubTaskTitle.trim()) return;
    const newSubTask = {
      id: \`ST-\${Date.now()}\`,
      title: newSubTaskTitle.trim(),
      completed: false
    };
    const updatedSubTasks = [...localSubTasks, newSubTask];
    setLocalSubTasks(updatedSubTasks);
    setNewSubTaskTitle('');

    if (onUpdate) {
      const completedCount = updatedSubTasks.filter(st => st.completed).length;
      const progress = Math.round((completedCount / updatedSubTasks.length) * 100);
      onUpdate({
        ...task,
        subTasks: updatedSubTasks,
        progress,
        history: [
          {
            id: \`h\${Date.now()}\`,
            user: 'المستخدم الحالي',
            action: \`تمت إضافة مهمة فرعية: \${newSubTaskTitle.trim()}\`,
            date: new Date().toISOString().split('T')[0]
          },
          ...(task.history || [])
        ]
      });
    }
  };
`;
code = code.replace("const handleAddComment = () => {", handleAddSubTaskStr + "\n  const handleAddComment = () => {");

code = code.replace("{localSubTasks.length > 0 && (", "{true && (");

const replaceTarget = `                    ))}
                  </div>
                </div>
              )}
              {task.attachments`;

const replaceWith = `                    ))}
                  </div>
                  <div className="flex gap-2 mt-3">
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
                  </div>
                </div>
              )}
              {task.attachments`;

code = code.replace(replaceTarget, replaceWith);

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', code);
