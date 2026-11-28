const fs = require('fs');
let content = fs.readFileSync('src/context/AuthContext.tsx', 'utf8');

// Update DataScope
content = content.replace(
  /export type DataScope = 'all' \| 'department' \| 'own';/,
  "export type DataScope = 'all' | 'branch' | 'department' | 'section' | 'own';"
);

// Update ModulePermission
content = content.replace(
  /  dataScope\?: DataScope;      \/\/ نطاق رؤية البيانات \(كل المنشأة \/ القسم \/ البيانات الشخصية\)\n\}/,
  `  dataScope?: DataScope;      // نطاق رؤية البيانات (كل المنشأة / الفرع / القسم / الشعبة / البيانات الشخصية)
  scopeTargetIds?: string[];  // لتحديد فروع أو أقسام معينة بالاسم أو المعرف
  fields?: Record<string, 'hidden' | 'read_only' | 'write'>; // أمن مستوى الحقول
}`
);

// Add getFieldPermission and getScopeTargetIds to AuthContextType
content = content.replace(
  /  getDataScope: \(moduleId: ModuleId\) => DataScope;/,
  `  getDataScope: (moduleId: ModuleId) => DataScope;
  getScopeTargetIds: (moduleId: ModuleId) => string[] | undefined;
  getFieldPermission: (moduleId: ModuleId, fieldName: string) => 'hidden' | 'read_only' | 'write';`
);

// Add implementation
content = content.replace(
  /  const getDataScope = \(moduleId: ModuleId\): DataScope => \{/,
  `  const getScopeTargetIds = (moduleId: ModuleId): string[] | undefined => {
    if (!currentUser) return undefined;
    if (currentRole?.isSystemAdmin) return undefined;
    if (!currentRole?.permissions) return undefined;
    const modPerm = currentRole.permissions[moduleId];
    return modPerm?.scopeTargetIds;
  };

  const getFieldPermission = (moduleId: ModuleId, fieldName: string): 'hidden' | 'read_only' | 'write' => {
    if (!currentUser) return 'hidden';
    if (currentRole?.isSystemAdmin) return 'write';
    if (!currentRole?.permissions) return 'write'; // Fallback
    const modPerm = currentRole.permissions[moduleId];
    if (!modPerm || !modPerm.fields) return 'write'; // Default to write if not specified
    return modPerm.fields[fieldName] || 'write';
  };

  const getDataScope = (moduleId: ModuleId): DataScope => {`
);

// Export context wrapper
content = content.replace(
  /      getDataScope,/,
  `      getDataScope,
      getScopeTargetIds,
      getFieldPermission,`
);

fs.writeFileSync('src/context/AuthContext.tsx', content);
