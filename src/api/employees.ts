import { api } from './client';

/** A row of `GET /employees/:id/documents`. */
export interface ApiEmployeeDocument {
  id: string;
  fileId: string;
  name: string;
  documentType?: string | null;
  mimeType: string;
  sizeBytes: number;
  date: string;
}

export interface ApiEmployeeAssessment {
  id: string;
  date: string;
  score: number;
  grade: string;
  criteria: { label: string; score: number }[];
  comments: string;
  assessedBy: string | null;
}

interface Paged<T> {
  items: T[];
  total: number;
}

export async function listEmployeeDocuments(employeeId: string): Promise<ApiEmployeeDocument[]> {
  const response = await api.get<Paged<ApiEmployeeDocument>>(`/employees/${employeeId}/documents`);
  return response.items ?? [];
}

export function addEmployeeDocument(
  employeeId: string,
  input: { fileId: string; documentName?: string; documentType?: string; issuedDate?: string },
): Promise<ApiEmployeeDocument> {
  return api.post<ApiEmployeeDocument>(`/employees/${employeeId}/documents`, input);
}

export async function deleteEmployeeDocument(employeeId: string, documentId: string): Promise<void> {
  await api.delete(`/employees/${employeeId}/documents/${documentId}`);
}

export async function listEmployeeAssessments(employeeId: string): Promise<ApiEmployeeAssessment[]> {
  const response = await api.get<Paged<ApiEmployeeAssessment>>(`/employees/${employeeId}/assessments`);
  return response.items ?? [];
}

export function addEmployeeAssessment(
  employeeId: string,
  input: { criteria: { label: string; score: number }[]; comments?: string; assessmentDate?: string },
): Promise<ApiEmployeeAssessment> {
  return api.post<ApiEmployeeAssessment>(`/employees/${employeeId}/assessments`, input);
}

export function updateEmployeeAssessment(
  employeeId: string,
  assessmentId: string,
  input: { criteria?: { label: string; score: number }[]; comments?: string; assessmentDate?: string },
): Promise<ApiEmployeeAssessment> {
  return api.patch<ApiEmployeeAssessment>(`/employees/${employeeId}/assessments/${assessmentId}`, input);
}

export async function deleteEmployeeAssessment(employeeId: string, assessmentId: string): Promise<void> {
  await api.delete(`/employees/${employeeId}/assessments/${assessmentId}`);
}
