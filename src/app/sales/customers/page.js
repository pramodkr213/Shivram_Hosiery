import ClientManager from "../ClientManager";
import AuthGuard from '@/components/AuthGuard';

export default function CustomersPage() {
  return (
    <AuthGuard requiredPermission="sales_clients">
      <ClientManager mode="customers" />
    </AuthGuard>
  );
}