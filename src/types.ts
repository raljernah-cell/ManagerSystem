export type ModuleId = 
  | 'command_center'
  | 'departments'
  | 'tasks'
  | 'correspondence'
  | 'meetings'
  | 'committees'
  | 'projects'
  | 'quality'
  | 'safety'
  | 'risks'
  | 'documents'
  | 'hr'
  | 'employees'
  | 'clinical'
  | 'reports'
  | 'ai'
  | 'archive'
  | 'system_settings'
  | 'setting_general'
  | 'setting_org'
  | 'setting_employees'
  | 'setting_tasks'
  | 'setting_quality'
  | 'setting_correspondence'
  | 'setting_meetings'
  | 'setting_risks'
  | 'setting_users'
  | 'setting_roles'
  | 'setting_audit'
  | 'setting_notifications'
  | 'setting_integrations'
  | 'setting_registry'
  | 'setting_security';

export interface ModuleInfo {
  id: ModuleId;
  label: string;
  icon: string;
}

export interface ArchiveItem {
  id: string;
  title: string;
  type: 'meeting' | 'report' | 'correspondence';
  date: string;
  archivedAt: string;
  snapshot: any;
  pdfBase64?: string;
  /** `FileObject` holding the archived PDF, when one was uploaded. */
  pdfFileId?: string | null;
}

export interface EntityType {
  id: string;
  name: string;
  level: number;
}

export interface Signature {
  id: string;
  name: string;
  role: string;
}

export interface TaskStatus {
  id: string;
  label: string;
  color: string;
  /** Meaning of the status (todo, in_progress, completed, closed…), from `lookup_items.metadata`. */
  phase?: string;
}

export interface TaskType {
  id: string;
  label: string;
  icon?: string;
}

export interface TaskPriority {
  id: string;
  label: string;
  color: string;
}

export interface EmployeeStatus {
  id: string;
  label: string;
  color: string;
}

export type OrgEntityType = string;

export interface OrgEntity {
  id: string;
  name: string;
  type: OrgEntityType;
  manager?: string;
  managerPhone?: string;
  extensionNumber?: string;
  count?: number;
  parentId?: string | null;
  isActive?: boolean;
  members?: string[];
}

export interface KPI {
  id: string;
  label: string;
  value: string | number;
  unit?: string;
  trend: 'up' | 'down' | 'neutral';
  trendValue: string;
  status: 'good' | 'warning' | 'danger';
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'user';
  department: string;
}

export interface TaskComment {
  id: string;
  user: string;
  text: string;
  date: string;
  attachments?: Attachment[];
  /** Uploaded files (`FileObject` ids) the server links to this comment. */
  attachmentFileIds?: string[];
}

export interface TaskHistory {
  id: string;
  user: string;
  action: string;
  date: string;
}

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
  assignee?: string;
  department?: string;
}

export interface Attachment {
  id: string;
  name: string;
  size: string;
  type?: string;
}

export interface EmployeeDocument {
  id: string;
  /** Server `FileObject` id; downloads go through the authenticated API. */
  fileId?: string;
  name: string;
  size: string;
  date: string;
  type: string;
  url?: string;
}

export interface EmployeeAssessment {
  id: string;
  date: string;
  score: number;
  grade: string;
  criteria: { label: string; score: number }[];
  comments: string;
}

export interface Employee {
  id: string;
  /** Server `employee_code`; the row id is a UUID. */
  employeeCode?: string;
  /** Foreign key to `org_entities`, needed when saving. */
  orgEntityId?: string;
  name: string;
  role: string;
  jobTitle: string;
  department: string;
  email: string;
  phone: string;
  address?: string;
  status: 'active' | 'on_leave' | 'inactive';
  documents?: EmployeeDocument[];
  assessments?: EmployeeAssessment[];
}

export interface Task {
  id: string;
  /** Human-readable code derived from the server id (e.g. TSK-3F9A21). */
  reference?: string;
  title: string;
  description?: string;
  type: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  assignee: string;
  department: string;
  dueDate: string;
  startDate?: string;
  actualCompletionDate?: string;
  delayDays?: number;
  progress: number;
  status: string;
  comments?: TaskComment[];
  history?: TaskHistory[];
  subTasks?: SubTask[];
  attachments?: Attachment[];
}

export interface Correspondence {
  id: string;
  serialNumber: string;
  title: string;
  content: string;
  sender: string;
  senderDepartment: string;
  receiver: string;
  receiverDepartment: string;
  date: string;
  typeId: string;
  priorityId: string;
  statusId: string;
  /** Lookup `code` values, used by folder/stat comparisons instead of UUIDs. */
  typeCode?: string;
  priorityCode?: string;
  statusCode?: string;
  confidentialityId?: string;
  attachments?: Attachment[];
  tags?: string[];
  isStarred?: boolean;
  templateId?: 'official' | 'circular' | 'memo' | 'decision';
  dueDate?: string;
  referenceNumber?: string;
  qrCode?: string;
  signatureImage?: string;
  /** `correspondence.signatureFileId`: the uploaded signature image. */
  signatureFileId?: string;
  distributionList?: string[];
  directives?: {
    user: string;
    text: string;
    date: string;
  }[];
  history?: {
    action: string;
    user: string;
    date: string;
    signature?: string;
  }[];
}

export interface CorrespondenceConfidentiality {
  id: string;
  label: string;
  color: string;
}

export interface CorrespondenceType {
  id: string;
  label: string;
  color: string;
  icon: string;
  code?: string;
}

export interface CorrespondencePriority {
  id: string;
  label: string;
  color: string;
  code?: string;
}

export interface CorrespondenceStatus {
  id: string;
  label: string;
  color: string;
  code?: string;
}

export interface CorrespondenceFolder {
  id: string;
  label: string;
  icon: string;
  count?: number;
}

export interface RiskCategory {
  id: string;
  label: string;
  color: string;
}

export interface RiskStatus {
  id: string;
  label: string;
  color: string;
}

export interface RiskTreatmentStrategy {
  id: string;
  label: string;
  description: string;
}

export interface RiskTreatmentPlan {
  id: string;
  strategyId: string;
  description: string;
  owner: string;
  startDate: string;
  endDate: string;
  resources: string;
  completionPercentage: number;
  status: 'pending' | 'in_progress' | 'completed' | 'delayed';
}

export interface RiskAuditLog {
  id: string;
  action: string;
  user: string;
  date: string;
  details?: string;
}

export interface Risk {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  statusId: string;
  /** Owning org entity uuid (required by the API). */
  orgEntityId?: string;
  rootCause?: string;
  linkedAsset?: string;
  creationDate: string;
  notes?: string;
  
  // Inherent Risk
  inherentProbability: 1 | 2 | 3 | 4 | 5;
  inherentImpact: 1 | 2 | 3 | 4 | 5;
  inherentLevel: 'low' | 'medium' | 'high' | 'critical';
  
  // Legacy Treatment (kept for compatibility or simple views)
  treatmentStrategyId?: string;
  mitigation?: string;
  actionOwner?: string;
  dueDate?: string;
  
  // Advanced Treatment & Auditing
  treatmentPlans?: RiskTreatmentPlan[];
  auditTrail?: RiskAuditLog[];

  // Residual Risk
  residualProbability: 1 | 2 | 3 | 4 | 5;
  residualImpact: 1 | 2 | 3 | 4 | 5;
  residualLevel: 'low' | 'medium' | 'high' | 'critical';
  
  // Monitoring
  kri?: string;
}

export interface MeetingRoom {
  id: string;
  name: string;
  capacity: number;
  location?: string;
}

export interface MeetingType {
  id: string;
  label: string;
  color: string;
  code?: string;
}

export interface MeetingStatus {
  /** Lookup `code`: the API stores the meeting status as that code string. */
  id: string;
  label: string;
  color: string;
  code?: string;
}

export interface MeetingAttendee {
  id: string;
  name: string;
  role: string;
  department: string;
  /** Org entity uuid the department label came from (persisted by the API). */
  departmentId?: string;
  isPresent: boolean;
  isRequired: boolean;
}

export interface MeetingAgendaItem {
  id: string;
  title: string;
  duration: number; 
  presenter: string;
}

export interface MeetingActionItem {
  id: string;
  task: string;
  assignee: string;
  assigneeId?: string;
  dueDate: string;
  status: string;
  executingEntity?: string;
  executingEntityId?: string;
  followUpPerson?: string;
  followUpId?: string;
  progress?: number;
  actualCompletionDate?: string;
  priority?: string;
  createdAt?: string;
}

export interface MeetingPriorityStatus {
  id: string;
  label: string;
  color: string;
}

export interface MeetingActionStatus {
  id: string;
  label: string;
  color: string;
}

export interface Meeting {
  id: string;
  title: string;
  typeId: string;
  statusId: MeetingStatus['id'];
  roomId: string;
  date: string;
  startTime: string;
  endTime: string;
  organizer: string;
  /** Derived from `room.name` + `room.location` for display. */
  location?: string;
  attendees: MeetingAttendee[];
  agenda: MeetingAgendaItem[];
  minutes?: string; 
  actionItems: MeetingActionItem[];
  attachments?: Attachment[];
  approvals?: Record<string, { approved: boolean; date: string }>;
  parentMeetingId?: string;
  changeLog?: string[];
  archivedVersions?: ArchivedMeeting[];
}

// ... existing types ...
export interface ArchivedMeeting {
  id: string;
  archivedAt: string;
  archivedBy: string;
  snapshot: Meeting;
}

export type FieldType = 'text' | 'number' | 'date' | 'datetime-local' | 'select';

export interface RegistryField {
  id: string;
  label: string;
  type: FieldType;
  options?: string; // Comma-separated options for select
  required: boolean;
}

export interface RegistrySchema {
  id: string;
  name: string;
  iconName: string;
  includePatientInfo: boolean;
  kpiName: string;
  target: string;
  category: string;
  owner: string;
  fields: RegistryField[];
  numerator?: string;
  denominator?: string;
  factor?: string;
  bestDirection: 'higher' | 'lower';
}
