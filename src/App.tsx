import React, { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { CommandCenter } from './components/CommandCenter';
import { TasksModule } from './components/TasksModule';
import { QualityModule } from './components/QualityModule';
import { RisksModule } from './components/RisksModule';
import { DepartmentsModule } from './components/DepartmentsModule';
import { SystemSettingsModule } from './components/SystemSettingsModule';
import { EmployeesModule } from './components/EmployeesModule';
import { CorrespondenceModule } from './components/CorrespondenceModule';
import { MeetingModule } from './components/meetings/MeetingModule';
import { ArchiveModule } from './components/archive/ArchiveModule';
import { MODULES } from './data';
import { ModuleId } from './types';
import { SettingsProvider, useSettings } from './context/SettingsContext';
import { TaskProvider } from './context/TaskContext';
import { ArchiveProvider } from './context/ArchiveContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AuditLogProvider } from './context/AuditLogContext';
import { LoginPage } from './components/auth/LoginPage';
import { ShieldAlert } from 'lucide-react';

const AppContent = () => {
  const { isAuthenticated, hasPermission, isRestoring } = useAuth();
  const [currentModule, setCurrentModule] = useState<ModuleId>('command_center');
  const currentModuleInfo = MODULES.find(m => m.id === currentModule);
  const { isAnnouncementEnabled, announcementText } = useSettings();

  if (isRestoring) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-slate-300 text-sm font-bold">
        جاري التحقق من الجلسة...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const isAllowedToView = hasPermission(currentModule, 'view');

  const renderModule = () => {
    if (!isAllowedToView) {
      return (
        <div className="flex flex-col items-center justify-center h-[calc(100vh-6rem)] text-slate-500 p-6 text-center">
          <div className="w-16 h-16 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-center mb-4 text-rose-600">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-800 mb-2">عفواً، لا تملك صلاحية الوصول لهذه الشاشة</h2>
          <p className="text-sm text-slate-500 max-w-md">
            تم تقييد الوصول لـ ({currentModuleInfo?.label}) وفق إعدادات الدور والصلاحيات الخاصة بحسابك. يرجى التواصل مع مدير النظام للحصول على الصلاحية المطلوب.
          </p>
        </div>
      );
    }

    switch (currentModule) {
      case 'command_center':
        return <CommandCenter />;
      case 'departments':
        return <DepartmentsModule />;
      case 'tasks':
        return <TasksModule />;
      case 'quality':
        return <QualityModule />;
      case 'risks':
        return <RisksModule />;
      case 'employees':
        return <EmployeesModule />;
      case 'correspondence':
        return <CorrespondenceModule />;
      case 'meetings':
        return <MeetingModule />;
      case 'archive':
        return <ArchiveModule />;
      case 'system_settings':
        return <SystemSettingsModule />;
      default:
        return (
          <div className="flex flex-col items-center justify-center h-[calc(100vh-4rem)] text-slate-500">
            <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-slate-700 mb-2">الوحدة قيد التطوير</h2>
            <p className="text-sm">هذه الوحدة ({currentModuleInfo?.label}) سيتم تفعيلها في الإصدار القادم.</p>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-100 text-slate-900 font-sans print:bg-white print:block">
      {/* Sidebar - fixed on right in RTL */}
      <div className="no-print no-print-preview print:hidden">
        <Sidebar currentModule={currentModule} onSelectModule={setCurrentModule} />
      </div>
      
      {/* Main Content Area - margin start to account for fixed sidebar */}
      <div className="flex-1 ltr:ml-20 rtl:mr-20 flex flex-col min-h-screen min-w-0 transition-all duration-300 print:m-0 print:w-full print:block">
        {isAnnouncementEnabled && announcementText && (
          <div className="no-print no-print-preview print:hidden bg-primary-600 text-white text-center py-2 px-4 text-sm font-bold flex items-center justify-center gap-2">
            <span className="w-2 h-2 rounded-full bg-white animate-pulse"></span>
            {announcementText}
          </div>
        )}
        <div className="no-print no-print-preview print:hidden">
          <Header moduleName={currentModuleInfo?.label || 'النظام'} onNavigate={setCurrentModule} />
        </div>
        
        <main className="flex-1 overflow-x-hidden print:overflow-visible">
          {renderModule()}
        </main>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <TaskProvider>
          <ArchiveProvider>
            <AuditLogProvider>
              <AppContent />
            </AuditLogProvider>
          </ArchiveProvider>
        </TaskProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}
