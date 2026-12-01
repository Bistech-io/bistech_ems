import { RoleGuard } from '@/components/auth/role-guard';
import { DepartmentDetailPage } from '@/features/admin/leadership/components/department-detail-page';

export const instant = false;

export default async function DepartmentDetailRoutePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RoleGuard
      allowedRoles={['super_admin', 'hr_manager']}
      permission="role.manage"
      minScope="org"
    >
      <DepartmentDetailPage key={id} departmentId={id} />
    </RoleGuard>
  );
}
