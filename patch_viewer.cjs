const fs = require('fs');
let code = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

if (!code.includes('const [viewingFile')) {
  code = code.replace(
    "const [newSubTaskDepartment, setNewSubTaskDepartment] = useState('');",
    "const [newSubTaskDepartment, setNewSubTaskDepartment] = useState('');\n  const [viewingFile, setViewingFile] = useState<{name: string, type?: string} | null>(null);"
  );
}

const fileViewerModal = `
      {viewingFile && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden relative">
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded bg-primary-50 flex items-center justify-center text-primary-600">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800" dir="ltr">{viewingFile.name}</h3>
                  <p className="text-xs text-slate-500">معاينة الملف</p>
                </div>
              </div>
              <button 
                onClick={() => setViewingFile(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100 flex items-center justify-center p-8">
               <div className="bg-white p-12 rounded-lg shadow-sm border border-slate-200 flex flex-col items-center justify-center text-center max-w-sm w-full">
                  <FileText className="w-16 h-16 text-slate-300 mb-4" />
                  <p className="text-sm font-bold text-slate-700 mb-2">لا يمكن عرض محتوى الملف فعلياً في هذه النسخة التجريبية</p>
                  <p className="text-xs text-slate-500" dir="ltr">{viewingFile.name}</p>
               </div>
            </div>
          </div>
        </div>
      )}
`;

if (!code.includes('viewingFile && (')) {
  code = code.replace("</>", fileViewerModal + "\n    </>");
}

// Replace buttons in details attachments
code = code.replace(
  /<button className="text-slate-400 hover:text-primary-600 p-1.5 rounded-md hover:bg-primary-50 transition-colors">\s*<Download className="w-4 h-4" \/>\s*<\/button>/g,
  `<button onClick={() => setViewingFile({name: doc.name, type: doc.type})} className="text-slate-400 hover:text-primary-600 p-1.5 rounded-md hover:bg-primary-50 transition-colors" title="فتح الملف">
                          <Download className="w-4 h-4" />
                        </button>`
);

// Replace buttons in comments attachments
code = code.replace(
  /<button className="text-slate-400 hover:text-primary-600 p-1 rounded hover:bg-primary-50 transition-colors">\s*<Download className="w-3 h-3" \/>\s*<\/button>/g,
  `<button onClick={() => setViewingFile({name: doc.name, type: doc.type})} className="text-slate-400 hover:text-primary-600 p-1 rounded hover:bg-primary-50 transition-colors" title="فتح الملف">
                                  <Download className="w-3 h-3" />
                                </button>`
);

// Make clicking on the row also open it (in details)
code = code.replace(
  /<div key=\{doc.id\} className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-lg group hover:border-slate-300 transition-colors">/g,
  `<div key={doc.id} onClick={() => setViewingFile({name: doc.name, type: doc.type})} className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-lg group hover:border-slate-300 transition-colors cursor-pointer">`
);

// Make clicking on the row also open it (in comments)
code = code.replace(
  /<div key=\{doc.id\} className="flex items-center justify-between p-2 bg-white border border-slate-100 rounded-md group hover:border-slate-300 transition-colors">/g,
  `<div key={doc.id} onClick={() => setViewingFile({name: doc.name, type: doc.type})} className="flex items-center justify-between p-2 bg-white border border-slate-100 rounded-md group hover:border-slate-300 transition-colors cursor-pointer">`
);

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', code);
