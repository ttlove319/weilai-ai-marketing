import { SidebarProvider } from '../context/SidebarContext';
import { BatchCreateProvider } from '../context/BatchCreateContext';
import AdminShellSwitch from '../components/AdminShellSwitch';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <BatchCreateProvider>
        <AdminShellSwitch>{children}</AdminShellSwitch>
      </BatchCreateProvider>
    </SidebarProvider>
  );
}
