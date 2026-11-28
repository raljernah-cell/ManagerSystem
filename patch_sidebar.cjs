const fs = require('fs');
let content = fs.readFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', 'utf8');

// add canCreate prop
content = content.replace(/interface CorrespondenceSidebarProps \{/, `interface CorrespondenceSidebarProps {
  canCreate?: boolean;`);

content = content.replace(/  onCompose,\n  folders \}\) => \{/, `  onCompose,
  folders,
  canCreate = false
}) => {`);

// modify button
content = content.replace(/      <div className="p-4">\n        <button\n          onClick=\{onCompose\}\n          className="w-full flex items-center justify-center gap-2 py-3 bg-primary-600 text-white rounded-xl font-bold shadow-lg shadow-primary-200 hover:bg-primary-700 transition-all active:scale-95"\n        >\n          <Plus className="w-5 h-5" \/>\n          <span>إنشاء مراسلة<\/span>\n        <\/button>\n      <\/div>/, `      {canCreate && (
        <div className="p-4">
          <button
            onClick={onCompose}
            className="w-full flex items-center justify-center gap-2 py-3 bg-primary-600 text-white rounded-xl font-bold shadow-lg shadow-primary-200 hover:bg-primary-700 transition-all active:scale-95"
          >
            <Plus className="w-5 h-5" />
            <span>إنشاء مراسلة</span>
          </button>
        </div>
      )}`);

fs.writeFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', content);
