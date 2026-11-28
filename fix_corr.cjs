const fs = require('fs');
let content = fs.readFileSync('src/components/CorrespondenceModule.tsx', 'utf8');

const target = `  const filteredCorrespondence = useMemo(() => {
    return correspondence.filter(item => {
      // Folder filtering`;

const repl = `  const filteredCorrespondence = useMemo(() => {
    return correspondence.filter(item => {
      const scope = getDataScope('correspondence');
      // For 'own' scope, they must be the sender, receiver, or directly in distribution/directives
      const isParticipant = 
        item.sender === currentUser?.name || 
        item.receiver === currentUser?.name || 
        item.distributionList?.includes(currentUser?.name || '') ||
        item.directives?.some(d => d.user === currentUser?.name);

      if (scope === 'own' && !isParticipant) return false;

      // For 'department' scope, they must be in the department of the sender/receiver
      const isDeptParticipant = 
        item.senderDepartment === currentUser?.department || 
        item.receiverDepartment === currentUser?.department ||
        isParticipant;

      if (scope === 'department' && !isDeptParticipant) return false;

      // Folder filtering`;

content = content.replace(target, repl);
fs.writeFileSync('src/components/CorrespondenceModule.tsx', content);
