import { RoleGuard } from '@/components/auth/role-guard';
import { EmployeeDetailPage } from '@/features/employees/components/employee-detail-page';

export const instant = false;

export default async function EmployeeProfileRoutePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string }>;
}) {
  const { id } = await params;
  const { from } = await searchParams;
  const fromLeadership = from === 'leadership';

  return (
    <RoleGuard
      allowedRoles={['super_admin', 'hr_manager', 'dept_head']}
      permission="employee.read"
      minScope="managed"
    >
      <EmployeeDetailPage
        key={id}
        employeeId={id}
        backHref={fromLeadership ? '/admin/leadership' : '/employees'}
        backLabel={fromLeadership ? 'Back to HR & Dept Heads' : 'Back to Employees'}
      />
    </RoleGuard>
  );
}
