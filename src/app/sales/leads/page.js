import ClientManager from "../ClientManager";
import AuthGuard from '@/components/AuthGuard';

export default function LeadsPage() {
  return (
    <AuthGuard requiredPermission="sales_clients">
      <ClientManager mode="leads" />
    </AuthGuard>
  );
}