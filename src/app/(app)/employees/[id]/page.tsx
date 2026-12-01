import { RoleGuard } from '@/components/auth/role-guard';
import { EmployeeDetailPage } from '@/features/employees/components/employee-detail-page';

export const instant = false;

export default async function EmployeeProfileRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RoleGuard
      allowedRoles={['super_admin', 'hr_manager', 'dept_head']}
      permission="employee.read"
      minScope="managed"
    >
      <EmployeeDetailPage key={id} employeeId={id} />
    </RoleGuard>
  );
}
