const fs = require('fs');
let code = fs.readFileSync('src/components/tasks/TaskSlideOver.tsx', 'utf8');

code = code.replace(
  "const [newComment, setNewComment] = useState('');",
  "const [newComment, setNewComment] = useState('');\n  const [newCommentAttachments, setNewCommentAttachments] = useState<Attachment[]>([]);"
);

const handleAddComment = `  const handleAddComment = () => {
    if ((!newComment.trim() && newCommentAttachments.length === 0) || !onUpdate) return;
    
    const updatedTask = {
      ...task,
      comments: [
        {
          id: \`c\${Date.now()}\`,
          user: 'المستخدم الحالي',
          text: newComment,
          date: new Date().toISOString().split('T')[0],
          attachments: newCommentAttachments.length > 0 ? newCommentAttachments : undefined
        },
        ...(task.comments || [])
      ]
    };
    onUpdate(updatedTask);
    setNewComment('');
    setNewCommentAttachments([]);
  };`;
code = code.replace(/const handleAddComment = \(\) => \{[\s\S]*?setNewComment\(''\);\n  \};/, handleAddComment);

const commentTabCode = `          {activeTab === 'comments' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2">
                <textarea 
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-3 text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all resize-none h-24"
                  placeholder="أضف تعليقاً أو تحديثاً للحالة..."
                ></textarea>
                
                {newCommentAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {newCommentAttachments.map(att => (
                      <div key={att.id} className="flex items-center gap-2 bg-slate-100 px-2 py-1.5 rounded-md text-[10px] border border-slate-200">
                        <FileText className="w-3 h-3 text-slate-500" />
                        <span className="text-slate-700 font-medium truncate max-w-[120px]">{att.name}</span>
                        <button 
                          onClick={() => setNewCommentAttachments(prev => prev.filter(a => a.id !== att.id))}
                          className="text-slate-400 hover:text-red-500 mr-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                
                <div className="flex justify-between items-center">
                  <button 
                    onClick={() => {
                      // Simulate adding a random attachment
                      const randomId = Math.floor(Math.random() * 1000);
                      setNewCommentAttachments(prev => [...prev, {
                        id: \`att-\${randomId}\`,
                        name: \`مرفق_\${randomId}.pdf\`,
                        size: \`\${(Math.random() * 5 + 0.1).toFixed(1)} MB\`,
                        type: 'pdf'
                      }]);
                    }}
                    className="text-slate-500 hover:text-primary-600 transition-colors px-2.5 py-1.5 rounded-md hover:bg-primary-50 flex items-center gap-1.5 text-xs font-medium border border-transparent hover:border-primary-100"
                  >
                    <Paperclip className="w-4 h-4" />
                    <span>إرفاق ملف</span>
                  </button>
                  <button 
                    onClick={handleAddComment}
                    disabled={!newComment.trim() && newCommentAttachments.length === 0}
                    className="bg-primary-600 text-white text-xs font-bold px-4 py-2 rounded hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    إرسال التعليق
                  </button>
                </div>
              </div>

              <div className="space-y-4 mt-6">
                {task.comments?.map(comment => (
                  <div key={comment.id} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-200 flex-shrink-0 flex items-center justify-center text-slate-500 mt-1">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-xs font-bold text-slate-800">{comment.user}</span>
                          <span className="text-[9px] text-slate-400">{comment.date}</span>
                        </div>
                        {comment.text && <p className="text-xs text-slate-600 mb-2 leading-relaxed whitespace-pre-wrap">{comment.text}</p>}
                        
                        {comment.attachments && comment.attachments.length > 0 && (
                          <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-slate-200/60">
                            {comment.attachments.map(doc => (
                              <div key={doc.id} className="flex items-center justify-between p-2 bg-white border border-slate-100 rounded-md group hover:border-slate-300 transition-colors">
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 rounded bg-primary-50 flex items-center justify-center text-primary-600">
                                    <FileText className="w-3 h-3" />
                                  </div>
                                  <div>
                                    <div className="text-[10px] font-bold text-slate-700 group-hover:text-primary-600 transition-colors line-clamp-1">{doc.name}</div>
                                    <div className="text-[8px] text-slate-400">{doc.size}</div>
                                  </div>
                                </div>
                                <button className="text-slate-400 hover:text-primary-600 p-1 rounded hover:bg-primary-50 transition-colors">
                                  <Download className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}`;

code = code.replace(/\{activeTab === 'comments' && \([\s\S]*?\}\)/, commentTabCode);

fs.writeFileSync('src/components/tasks/TaskSlideOver.tsx', code);
