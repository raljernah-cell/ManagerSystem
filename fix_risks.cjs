const fs = require('fs');
let content = fs.readFileSync('src/components/RisksModule.tsx', 'utf8');

const target = `  const filteredRisks = risks.filter(risk => {
    const matchesSearch = risk.title.toLowerCase().includes(searchQuery.toLowerCase()) ||`;

const repl = `  const filteredRisks = risks.filter(risk => {
    const scope = getDataScope('risks');
    // Simplified logic: for 'own' or 'department', only show risks assigned to them or their department
    if (scope === 'own' && risk.owner !== currentUser?.name) return false;
    if (scope === 'department' && risk.owner !== currentUser?.name && risk.department !== currentUser?.department) return false;

    const matchesSearch = risk.title.toLowerCase().includes(searchQuery.toLowerCase()) ||`;

content = content.replace(target, repl);
fs.writeFileSync('src/components/RisksModule.tsx', content);
