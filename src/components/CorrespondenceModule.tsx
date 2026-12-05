import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Inbox, Send, Archive, TrendingUp } from 'lucide-react';
import { CorrespondenceSidebar } from './correspondence/CorrespondenceSidebar';
import { CorrespondenceList } from './correspondence/CorrespondenceList';
import { CorrespondenceDetail } from './correspondence/CorrespondenceDetail';
import { CorrespondenceForm } from './correspondence/CorrespondenceForm';
import { CorrespondenceDashboard } from './correspondence/CorrespondenceDashboard';
import { Correspondence, CorrespondenceFolder } from '../types';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import {
  createCorrespondence,
  deleteCorrespondence,
  loadCorrespondence,
  setCorrespondenceStatus,
  useCorrespondenceLookups,
} from '../api/correspondence';

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'تعذر إكمال العملية';
}

export const CorrespondenceModule: React.FC = () => {
  const { hasPermission, currentUser } = useAuth();
  const lookups = useCorrespondenceLookups();
  const [correspondence, setCorrespondence] = useState<Correspondence[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeFolder, setActiveFolder] = useState('inbox');
  const [isDashboardView, setIsDashboardView] = useState(false);
  const [selectedItem, setSelectedItem] = useState<Correspondence | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState(false);

  // Advanced Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);

  const reload = useCallback(async () => {
    setIsLoading(true);
    try {
      setCorrespondence(await loadCorrespondence());
      setError(null);
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const folders: CorrespondenceFolder[] = [
    { id: 'dashboard', label: 'لوحة القيادة', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'inbox', label: 'الوارد', icon: <Inbox className="w-4 h-4" />, count: correspondence.filter(c => c.statusCode !== 'archived').length },
    { id: 'sent', label: 'الصادر', icon: <Send className="w-4 h-4" />, count: correspondence.filter(c => c.typeCode === 'outgoing').length },
    { id: 'archived', label: 'الأرشيف', icon: <Archive className="w-4 h-4" />, count: correspondence.filter(c => c.statusCode === 'archived').length },
  ];

  // The server already limits rows to the caller's data scope; folders,
  // status and date filters run on the loaded page.
  const filteredCorrespondence = useMemo(() => {
    return correspondence.filter(item => {
      if (activeFolder === 'inbox' && item.statusCode === 'archived') return false;
      if (activeFolder === 'archived' && item.statusCode !== 'archived') return false;
      if (activeFolder === 'sent' && item.typeCode !== 'outgoing') return false;

      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matches =
          item.title.toLowerCase().includes(query) ||
          item.sender.toLowerCase().includes(query) ||
          item.serialNumber.toLowerCase().includes(query);
        if (!matches) return false;
      }

      if (statusFilter !== 'all' && item.statusId !== statusFilter) return false;
      if (startDate && item.date && item.date < startDate) return false;
      if (endDate && item.date && item.date > endDate) return false;

      return true;
    });
  }, [correspondence, activeFolder, searchQuery, statusFilter, startDate, endDate]);

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('all');
    setStartDate('');
    setEndDate('');
  };

  const handleSaveCorrespondence = async (data: {
    title: string;
    content: string;
    typeId: string;
    priorityId: string;
    confidentialityId?: string;
    receiverOrgId: string;
    receiverEmployeeId?: string;
    templateId?: string;
    dueDate?: string;
  }) => {
    if (!currentUser?.orgId) {
      throw new Error('لا يوجد قسم مرتبط بحسابك؛ يلزم ربط المستخدم بقسم قبل إنشاء مراسلة.');
    }
    const registered = lookups.statuses.find(status => status.code === 'registered');
    if (!registered) {
      throw new Error('قائمة حالات المراسلات لم تُحمّل من الخادم بعد؛ أعد المحاولة.');
    }

    await createCorrespondence({
      title: data.title.trim(),
      content: data.content,
      typeId: data.typeId,
      priorityId: data.priorityId,
      statusId: registered.id,
      senderOrgId: currentUser.orgId,
      senderEmployeeId: currentUser.employeeId ?? null,
      receiverOrgId: data.receiverOrgId,
      receiverEmployeeId: data.receiverEmployeeId || null,
      confidentialityId: data.confidentialityId || null,
      templateId: data.templateId || null,
      correspondenceDate: new Date().toISOString().slice(0, 10),
      dueDate: data.dueDate || null,
    });

    setIsComposeOpen(false);
    await reload();
  };

  const handleArchive = async (id: string) => {
    const archived = lookups.statuses.find(status => status.code === 'archived');
    if (!archived) {
      setError('قائمة حالات المراسلات لم تُحمّل من الخادم بعد؛ أعد المحاولة.');
      return;
    }
    try {
      await setCorrespondenceStatus(id, archived.id);
      setSelectedItem(null);
      await reload();
    } catch (archiveError) {
      setError(errorText(archiveError));
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCorrespondence(id);
      setSelectedItem(null);
      await reload();
    } catch (deleteError) {
      setError(errorText(deleteError));
    }
  };

  /** The approval response is the saved row; reload the list around it. */
  const handleApproved = async (updated: Correspondence) => {
    setSelectedItem(updated);
    await reload();
  };

  const handleFolderChange = (folderId: string) => {
    setActiveFolder(folderId);
    setIsDashboardView(folderId === 'dashboard');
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
        {error && (
          <div className="flex items-center justify-between gap-3 border-b border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
            <span>{error}</span>
            <button onClick={() => void reload()} className="font-bold underline">إعادة المحاولة</button>
          </div>
        )}
        {isDashboardView ? (
          <CorrespondenceDashboard correspondence={correspondence} />
        ) : (
          <CorrespondenceList
            correspondence={filteredCorrespondence}
            isLoading={isLoading}
            onSelect={setSelectedItem}
            selectedId={selectedItem?.id}
            types={lookups.types}
            priorities={lookups.priorities}
            statuses={lookups.statuses}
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
          priorities={lookups.priorities}
          confidentialities={lookups.confidentialities}
          onApproved={handleApproved}
        />
      )}

      {isComposeOpen && (
        <CorrespondenceForm
          onClose={() => setIsComposeOpen(false)}
          onSave={handleSaveCorrespondence}
          types={lookups.types}
          priorities={lookups.priorities}
          confidentialities={lookups.confidentialities}
        />
      )}
    </div>
  );
};
