import { z } from 'zod';
import { successEnvelopeSchema } from '@ems/contracts';
import {
  employeeProfileSchema,
  type EmployeeProfileData,
  type UpdateMyProfilePayload,
} from '@/features/account/api';
import { apiRequest } from '@/lib/api/client';
import { LIST_STALE_MS, REFERENCE_STALE_MS } from '@/lib/api/stale-times';
import type {
  CreateEmployeePayload,
  DepartmentOption,
  DesignationOption,
  EmployeeItem,
  EmploymentStatus,
  EmploymentType,
} from './types';

export const departmentOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  activeEmployeeCount: z.number().optional(),
});

export const designationOptionSchema = z.object({
  id: z.string(),
  title: z.string(),
  activeEmployeeCount: z.number().optional(),
});

export const employeeItemSchema = z
  .object({
    id: z.string(),
    employeeCode: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    fullName: z.string().optional(),
    workEmail: z.string(),
    phone: z.string().nullable(),
    department: z.object({
      id: z.string(),
      name: z.string(),
    }),
    designation: z.object({
      id: z.string(),
      title: z.string(),
    }),
    employmentType: z.enum(['full_time', 'part_time', 'contract', 'intern']),
    employmentStatus: z.enum(['active', 'inactive', 'suspended']),
    joiningDate: z.string(),
    user: z.object({
      id: z.string(),
      username: z.string(),
      displayName: z.string(),
      email: z.string(),
      accountStatus: z.string(),
      roles: z.array(z.string()),
    }),
  })
  .transform((val) => ({
    ...val,
    fullName: val.fullName ?? `${val.firstName} ${val.lastName}`.trim(),
  }));

export const orgAttendanceItemSchema = z
  .object({
    employeeId: z.string().optional(),
    employee: z
      .object({
        id: z.string(),
      })
      .optional(),
    workDate: z.string(),
    status: z.enum(['present', 'late', 'first_day', 'absent']),
    checkInAt: z.string().nullable().optional(),
    checkOutAt: z.string().nullable().optional(),
  })
  .transform((val) => ({
    employeeId: val.employeeId ?? val.employee?.id ?? '',
    workDate: val.workDate,
    status: val.status,
    checkInAt: val.checkInAt,
    checkOutAt: val.checkOutAt ?? null,
  }));

export type OrgAttendanceItem = z.infer<typeof orgAttendanceItemSchema>;

const employeesListResponseSchema = successEnvelopeSchema(z.array(employeeItemSchema));
const employeeSingleResponseSchema = successEnvelopeSchema(employeeItemSchema);
const employeeProfileResponseSchema = successEnvelopeSchema(employeeProfileSchema);
const departmentsResponseSchema = successEnvelopeSchema(z.array(departmentOptionSchema));
const designationsResponseSchema = successEnvelopeSchema(z.array(designationOptionSchema));
const designationSingleResponseSchema = successEnvelopeSchema(designationOptionSchema);
const orgAttendanceListResponseSchema = successEnvelopeSchema(z.array(orgAttendanceItemSchema));

export async function fetchEmployees(params?: {
  departmentId?: string;
  status?: EmploymentStatus | '';
  search?: string;
}): Promise<EmployeeItem[]> {
  const searchParams = new URLSearchParams();
  if (params?.departmentId) searchParams.set('departmentId', params.departmentId);
  if (params?.status) searchParams.set('status', params.status);
  if (params?.search) searchParams.set('search', params.search);
  searchParams.set('limit', '100');

  const qs = searchParams.toString();
  const res = await apiRequest(`/employees${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    staleTimeMs: LIST_STALE_MS,
    schema: employeesListResponseSchema,
  });
  return res.data;
}

export async function fetchDepartments(): Promise<DepartmentOption[]> {
  const res = await apiRequest('/departments', {
    method: 'GET',
    staleTimeMs: REFERENCE_STALE_MS,
    schema: departmentsResponseSchema,
  });
  return res.data;
}

export async function fetchDesignations(): Promise<DesignationOption[]> {
  const res = await apiRequest('/designations', {
    method: 'GET',
    staleTimeMs: REFERENCE_STALE_MS,
    schema: designationsResponseSchema,
  });
  return res.data;
}

export async function createDesignation(title: string): Promise<DesignationOption> {
  const res = await apiRequest('/designations', {
    method: 'POST',
    body: { title },
    schema: designationSingleResponseSchema,
  });
  return res.data;
}

export async function fetchTodayOrgAttendance(workDate: string): Promise<OrgAttendanceItem[]> {
  const res = await apiRequest(`/attendance?from=${workDate}&to=${workDate}&limit=100`, {
    method: 'GET',
    schema: orgAttendanceListResponseSchema,
  });
  return res.data;
}

export async function createEmployee(
  payload: CreateEmployeePayload,
  idempotencyKey: string,
): Promise<EmployeeItem> {
  const res = await apiRequest('/employees', {
    method: 'POST',
    body: payload,
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
    schema: employeeSingleResponseSchema,
  });
  return res.data;
}

export async function fetchEmployeeById(employeeId: string): Promise<EmployeeItem> {
  const res = await apiRequest(`/employees/${employeeId}`, {
    method: 'GET',
    schema: employeeSingleResponseSchema,
  });
  return res.data;
}

export async function fetchEmployeeProfileById(
  employeeId: string,
): Promise<EmployeeProfileData> {
  const res = await apiRequest(`/employees/${employeeId}/profile`, {
    method: 'GET',
    schema: employeeProfileResponseSchema,
  });
  return res.data;
}

export async function updateEmployeeProfileById(
  employeeId: string,
  payload: UpdateMyProfilePayload,
): Promise<EmployeeProfileData> {
  const res = await apiRequest(`/employees/${employeeId}/profile`, {
    method: 'PATCH',
    body: payload,
    schema: employeeProfileResponseSchema,
  });
  return res.data;
}

export interface UpdateEmployeePayload {
  firstName?: string;
  lastName?: string;
  workEmail?: string;
  phone?: string | null;
  employmentType?: EmploymentType;
  employmentStatus?: EmploymentStatus;
  joiningDate?: string;
  designationId?: string;
  designationTitle?: string;
  departmentId?: string;
  reason?: string;
}

export async function updateEmployeeDesignation(
  employeeId: string,
  payload: UpdateEmployeePayload,
): Promise<EmployeeItem> {
  const res = await apiRequest(`/employees/${employeeId}`, {
    method: 'PATCH',
    body: payload,
    schema: employeeSingleResponseSchema,
  });
  return res.data;
}

export async function updateEmployeeAccountStatus(
  employeeId: string,
  payload: {
    frozen: boolean;
    reason?: string;
  },
): Promise<EmployeeItem> {
  const res = await apiRequest(`/employees/${employeeId}/account-status`, {
    method: 'PATCH',
    body: payload,
    schema: employeeSingleResponseSchema,
  });
  return res.data;
}
