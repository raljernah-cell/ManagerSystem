const fs = require('fs');
let content = fs.readFileSync('src/components/CorrespondenceModule.tsx', 'utf8');

content = content.replace(/import \{ useSettings \} from '\.\.\/context\/SettingsContext';/, `import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';`);

content = content.replace(/  const \{ data: correspondence, updateData: setCorrespondence, isLoading \} = useFirestoreCollection/, `  const { hasPermission, getDataScope, currentUser } = useAuth();
  const { data: correspondence, updateData: setCorrespondence, isLoading } = useFirestoreCollection`);

// Pass canCreate
content = content.replace(/        onSelectFolder=\{handleFolderChange\}\n        onCompose=\{\(\) => setIsComposeOpen\(true\)\}\n        folders=\{folders\}\n      \/>/, `        onSelectFolder={handleFolderChange}
        onCompose={() => setIsComposeOpen(true)}
        folders={folders}
        canCreate={hasPermission('correspondence', 'create')}
      />`);

// Apply Scope Filter
content = content.replace(/  const filteredCorrespondence = useMemo\(\(\) => \{\n    if \(!correspondence\) return \[\];\n\n    return correspondence\.filter\(c => \{/, `  const filteredCorrespondence = useMemo(() => {
    if (!correspondence) return [];

    return correspondence.filter(c => {
      const scope = getDataScope('correspondence');
      // For 'own' scope, they must be the sender, receiver, or directly in distribution/directives
      const isParticipant = 
        c.sender === currentUser?.name || 
        c.receiver === currentUser?.name || 
        c.distributionList?.includes(currentUser?.name || '') ||
        c.directives?.some(d => d.user === currentUser?.name);

      if (scope === 'own' && !isParticipant) return false;

      // For 'department' scope, they must be in the department of the sender/receiver
      const isDeptParticipant = 
        c.senderDepartment === currentUser?.department || 
        c.receiverDepartment === currentUser?.department ||
        isParticipant;

      if (scope === 'department' && !isDeptParticipant) return false;
`);

fs.writeFileSync('src/components/CorrespondenceModule.tsx', content);
