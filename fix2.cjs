const fs = require('fs');
let content = fs.readFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', 'utf8');

const newInterface = `interface CorrespondenceSidebarProps {
  canCreate?: boolean;
  activeFolder: string;
  onSelectFolder: (folderId: string) => void;
  onCompose: () => void;
  folders: { id: string; label: string; icon: React.ReactNode; count?: number }[];
}

export const CorrespondenceSidebar: React.FC<CorrespondenceSidebarProps> = ({ 
  activeFolder, 
  onSelectFolder, 
  onCompose,
  folders,
  canCreate = false
}) => {`;

content = content.replace(/interface CorrespondenceSidebarProps \{[\s\S]*?canCreate = false \}\) => \{/, newInterface);
fs.writeFileSync('src/components/correspondence/CorrespondenceSidebar.tsx', content);
