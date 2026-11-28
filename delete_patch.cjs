const fs = require('fs');
let code = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

const importStatement = "import { Trash2 } from 'lucide-react';";
code = code.replace(importStatement, importStatement);

code = code.replace(
  "const [newComment, setNewComment] = useState('');",
  "const [newComment, setNewComment] = useState('');\n  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);"
);

const deleteButton = `
            {onDelete && (
              <button 
                onClick={() => setShowDeleteConfirm(true)}
                className="text-xs font-bold text-red-600 bg-white border border-red-200 px-3 py-2 rounded hover:bg-red-50 transition-colors flex items-center justify-center"
                title="حذف المهمة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
`;

const deleteConfirmModal = `
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm overflow-hidden p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center mb-4">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">تأكيد الحذف</h3>
            <p className="text-sm text-slate-600 mb-6">
              هل أنت متأكد من حذف هذه المهمة؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex gap-3 justify-center">
              <button 
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors flex-1"
              >
                إلغاء
              </button>
              <button 
                onClick={() => {
                  setShowDeleteConfirm(false);
                  if (onDelete) onDelete();
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors flex-1"
              >
                نعم، احذف المهمة
              </button>
            </div>
          </div>
        </div>
      )}
`;

code = code.replace(/\{onDelete && \([\s\S]*?\Trash2 className="w-4 h-4" \/>\s*<\/button>\s*\)\}/m, deleteButton.trim());

code = code.replace("</>", deleteConfirmModal + "\n    </>");

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', code);
