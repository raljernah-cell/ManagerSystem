import React, { useState, useEffect, useMemo } from 'react';
import { 
  Inbox, 
  Send, 
  Archive, 
  Trash2, 
  Star, 
  Clock, 
  Filter, 
  Search, 
  Plus,
  Mail,
  Calendar,
  ChevronDown,
  RotateCcw,
  TrendingUp
} from 'lucide-react';
import { CorrespondenceSidebar } from './correspondence/CorrespondenceSidebar';
import { CorrespondenceList } from './correspondence/CorrespondenceList';
import { CorrespondenceDetail } from './correspondence/CorrespondenceDetail';
import { CorrespondenceForm } from './correspondence/CorrespondenceForm';
import { CorrespondenceDashboard } from './correspondence/CorrespondenceDashboard';
import { initialCorrespondence } from '../data';
import { Correspondence, CorrespondenceFolder } from '../types';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { useFirestoreCollection } from '../hooks/useFirestoreCollection';

export const CorrespondenceModule: React.FC = () => {
  const { correspondenceTypes, correspondencePriorities, correspondenceStatuses } = useSettings();
  const [activeFolder, setActiveFolder] = useState('inbox');
  const [isDashboardView, setIsDashboardView] = useState(false);
  const { hasPermission, getDataScope, currentUser } = useAuth();
  const { data: correspondence, updateData: setCorrespondence, isLoading } = useFirestoreCollection<Correspondence>('correspondence', initialCorrespondence);
  const [selectedItem, setSelectedItem] = useState<Correspondence | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  
  // Advanced Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  const folders: CorrespondenceFolder[] = [
    { id: 'dashboard', label: 'لوحة القيادة', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'inbox', label: 'الوارد', icon: <Inbox className="w-4 h-4" />, count: correspondence.filter(c => c.statusId === 'new').length },
    { id: 'sent', label: 'الصادر', icon: <Send className="w-4 h-4" /> },
    { id: 'archived', label: 'الأرشيف', icon: <Archive className="w-4 h-4" />, count: correspondence.filter(c => c.statusId === 'archived').length },
    { id: 'trash', label: 'سلة المهملات', icon: <Trash2 className="w-4 h-4" /> },
  ];

  const filteredCorrespondence = useMemo(() => {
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

      // Folder filtering
      if (activeFolder === 'inbox' && item.statusId === 'archived') return false;
      if (activeFolder === 'archived' && item.statusId !== 'archived') return false;
      if (activeFolder === 'sent' && item.statusId === 'trash') return false; // Simple logic for demo
      
      // Search query filtering
      if (searchQuery && !item.title.toLowerCase().includes(searchQuery.toLowerCase()) && 
          !item.sender.toLowerCase().includes(searchQuery.toLowerCase()) &&
          !item.serialNumber.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      
      // Status filtering (especially for archive folder)
      if (statusFilter !== 'all' && item.statusId !== statusFilter) {
        return false;
      }
      
      // Date range filtering
      if (startDate && new Date(item.date) < new Date(startDate)) return false;
      if (endDate && new Date(item.date) > new Date(endDate)) return false;
      
      return true;
    });
  }, [correspondence, activeFolder, searchQuery, statusFilter, startDate, endDate]);

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const handleSelectItem = (item: Correspondence) => {
    setSelectedItem(item);
    if (item.statusId === 'new') {
      setCorrespondence(prev => prev.map(c => c.id === item.id ? { ...c, statusId: 'read' } : c));
    }
  };

  const handleSaveCorrespondence = (data: Correspondence) => {
    setCorrespondence([data, ...correspondence]);
    setIsComposeOpen(false);
  };

  const handleArchive = (id: string) => {
    setCorrespondence(prev => prev.map(c => c.id === id ? { ...c, statusId: 'archived' } : c));
    setSelectedItem(null);
  };

  const handleDelete = (id: string) => {
    setCorrespondence(prev => prev.filter(c => c.id !== id));
    setSelectedItem(null);
  };

  const handleUpdate = (updatedItem: Correspondence) => {
    setCorrespondence(prev => prev.map(c => c.id === updatedItem.id ? updatedItem : c));
    setSelectedItem(updatedItem);
  };

  const handleFolderChange = (folderId: string) => {
    setActiveFolder(folderId);
    if (folderId === 'dashboard') {
      setIsDashboardView(true);
    } else {
      setIsDashboardView(false);
    }
    setSelectedItem(null);
  };

  return (
    <div className="flex h-[calc(100vh-4rem)] bg-slate-100 overflow-hidden relative">
      <CorrespondenceSidebar 
        activeFolder={activeFolder}
        onSelectFolder={handleFolderChange}
        onCompose={() => setIsComposeOpen(true)}
        folders={folders}
        canCreate={hasPermission('correspondence', 'create')}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {isDashboardView ? (
          <CorrespondenceDashboard correspondence={correspondence} />
        ) : (
          <CorrespondenceList 
            correspondence={filteredCorrespondence} 
            onSelect={handleSelectItem}
            selectedId={selectedItem?.id}
            types={correspondenceTypes}
            priorities={correspondencePriorities}
            statuses={correspondenceStatuses}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            startDate={startDate}
            setStartDate={setStartDate}
            endDate={endDate}
            setEndDate={setEndDate}
            isFilterPanelOpen={isFilterPanelOpen}
            setIsFilterPanelOpen={setIsFilterPanelOpen}
            resetFilters={resetFilters}
          />
        )}
      </div>

      {selectedItem && (
        <CorrespondenceDetail 
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onArchive={handleArchive}
          onDelete={handleDelete}
          onUpdate={handleUpdate}
          types={correspondenceTypes}
          priorities={correspondencePriorities}
        />
      )}

      {isComposeOpen && (
        <CorrespondenceForm 
          onClose={() => setIsComposeOpen(false)}
          onSave={handleSaveCorrespondence}
          types={correspondenceTypes}
          priorities={correspondencePriorities}
        />
      )}
    </div>
  );
};
