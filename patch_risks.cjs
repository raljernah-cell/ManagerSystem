const fs = require('fs');
let content = fs.readFileSync('src/components/RisksModule.tsx', 'utf8');

// Insert useAuth import
content = content.replace(/import \{ useSettings \} from '\.\.\/context\/SettingsContext';/, `import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';`);

// Insert useAuth hook
content = content.replace(/  const \{ riskCategories, riskStatuses, riskTreatmentStrategies \} = useSettings\(\);/, `  const { riskCategories, riskStatuses, riskTreatmentStrategies } = useSettings();
  const { hasPermission, getDataScope, currentUser } = useAuth();`);

// Patch Add Button
content = content.replace(/            <button onClick=\{\(\) => setIsFormOpen\(true\)\} className="px-5 py-2\.5 bg-primary-600 text-white rounded-xl text-sm font-black hover:bg-primary-700 flex items-center gap-2 transition-all shadow-md shadow-primary-500\/20 active:scale-95">\n              <Plus className="w-4 h-4" \/>\n              تسجيل خطر جديد\n            <\/button>/, `            {hasPermission('risks', 'create') && (
              <button onClick={() => setIsFormOpen(true)} className="px-5 py-2.5 bg-primary-600 text-white rounded-xl text-sm font-black hover:bg-primary-700 flex items-center gap-2 transition-all shadow-md shadow-primary-500/20 active:scale-95">
                <Plus className="w-4 h-4" />
                تسجيل خطر جديد
              </button>
            )}`);

// Apply DataScope filtering for risks
content = content.replace(/  const filteredRisks = risks\?\.filter\(risk => \{/, `  const filteredRisks = risks?.filter(risk => {
    const scope = getDataScope('risks');
    // If scope is 'own', they can only see risks they own/are assigned to mitigate
    if (scope === 'own' && risk.actionOwner !== currentUser?.name) return false;
    
    // If scope is 'department', this isn't directly supported by Risk fields right now since risk.actionOwner is a name.
    // For now, let's say if it's not 'all', restrict to their own risks if it's strictly 'own'.
`);

fs.writeFileSync('src/components/RisksModule.tsx', content);
