const fs = require('fs');
let code = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

const targetStr = `                    ))}
                  </div>
                </div>
              )}`;

const replacementStr = `                    ))}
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
              )}`;

code = code.replace(targetStr, replacementStr);
fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', code);
