import { RoleGuard } from '@/components/auth/role-guard';
import { RemoteWorkspaceLoader } from '@/features/remote-workspace/components/remote-workspace-loader';

export default function RemoteWorkspacePage() {
  return (
    <RoleGuard
      allowedRoles={['super_admin', 'hr_manager', 'dept_head', 'employee']}
      permission="dashboard.read"
      minScope="own"
    >
      <RemoteWorkspaceLoader />
    </RoleGuard>
  );
}
