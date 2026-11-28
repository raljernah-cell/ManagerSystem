import React, { useState } from 'react';
import { MODULES, getIcon } from '../data';
import { ModuleId } from '../types';
import { Hospital, LogOut } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  currentModule: ModuleId;
  onSelectModule: (id: ModuleId) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentModule, onSelectModule }) => {
  const { facilityName } = useSettings();
  const { currentUser, currentRole, logout, hasPermission } = useAuth();
  const [isHovered, setIsHovered] = useState(false);

  const displayUser = currentUser || {
    name: 'زائر',
    email: '',
    roleName: 'غير محدد'
  };

  const allowedModules = MODULES.filter(m => hasPermission(m.id, 'view'));

  return (
    <aside 
      className={`bg-slate-900 text-slate-300 h-screen flex flex-col shrink-0 fixed ltr:left-0 rtl:right-0 top-0 z-40 ltr:border-r rtl:border-l border-slate-800/80 transition-all duration-300 ${isHovered ? 'w-64 shadow-2xl' : 'w-20 shadow-md'}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={`border-b border-slate-800 flex items-center h-20 shrink-0 transition-all duration-300 ${isHovered ? 'px-6 gap-3' : 'justify-center'}`}>
        <div className="w-10 h-10 bg-primary-600 rounded-md flex items-center justify-center shrink-0">
          <Hospital className="w-6 h-6 text-white" />
        </div>
        <span className={`font-bold text-white text-lg tracking-tight whitespace-nowrap overflow-hidden transition-all duration-300 ${isHovered ? 'max-w-[200px] opacity-100' : 'max-w-0 opacity-0'}`}>
          {facilityName || 'SHIFA ERP'}
        </span>
      </div>
      
      <nav className="flex-1 py-4 space-y-1 overflow-y-auto custom-scrollbar overflow-x-hidden">
        <div className={`text-[10px] uppercase tracking-widest text-slate-500 font-bold mb-2 whitespace-nowrap overflow-hidden transition-all duration-300 ${isHovered ? 'px-6 opacity-100 h-auto' : 'px-0 opacity-0 h-0'}`}>
          الوحدات المتاحة
        </div>
        {allowedModules.map((module) => {
          const isActive = currentModule === module.id;
          return (
            <div key={module.id} className="px-3">
              <button
                onClick={() => onSelectModule(module.id)}
                className={`w-full flex items-center transition-all duration-300 font-medium cursor-pointer ${isHovered ? 'gap-3 px-3 py-2 text-sm' : 'justify-center py-3 text-xs'} ${
                  isActive 
                    ? `bg-primary-600/10 text-primary-400 border-primary-600 rounded-lg ${isHovered ? 'ltr:border-l-4 rtl:border-r-4' : 'border-b-2'}` 
                    : 'hover:bg-slate-800 rounded-lg text-slate-300'
                }`}
                title={!isHovered ? module.label : undefined}
              >
                {getIcon(module.icon, `w-5 h-5 shrink-0 ${isActive ? 'text-primary-400' : 'text-slate-400'}`)}
                <span className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${isHovered ? 'max-w-[200px] opacity-100' : 'max-w-0 opacity-0'}`}>
                  {module.label}
                </span>
              </button>
            </div>
          );
        })}
      </nav>
      
      {/* User Profile Footer */}
      <div className={`bg-slate-950/50 border-t border-slate-800 flex items-center transition-all duration-300 h-20 shrink-0 ${isHovered ? 'px-4 justify-between' : 'justify-center'}`}>
        <div className={`whitespace-nowrap overflow-hidden transition-all duration-300 ${isHovered ? 'max-w-[170px] opacity-100' : 'max-w-0 opacity-0'}`}>
          <div className="flex items-center gap-1.5">
            <div className="font-bold text-white text-[11px] truncate max-w-[100px]">{displayUser.name}</div>
            <span className="px-1.5 py-0.5 bg-primary-500/20 text-primary-400 rounded text-[8px] font-bold truncate max-w-[70px]">
              {displayUser.roleName || currentRole?.name}
            </span>
          </div>
          <div className="text-slate-500 text-[10px] truncate max-w-[150px]">{displayUser.email}</div>
        </div>

        <div className="flex items-center gap-1">
          <div className="w-9 h-9 rounded-full bg-primary-600 flex items-center justify-center text-white font-bold shrink-0 text-sm">
            {displayUser.name.charAt(0)}
          </div>

          {isHovered && (
            <button
              onClick={logout}
              className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
              title="تسجيل الخروج"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

