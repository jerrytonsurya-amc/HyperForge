import { Sidebar } from '@/components/layout/sidebar';
import { AppHeader } from '@/components/layout/app-header';

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-background">
      <Sidebar />
      <div className="flex flex-col md:ml-64">
        <AppHeader />
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          <div className="mx-auto max-w-[1200px] w-full">
             {children}
          </div>
        </main>
      </div>
    </div>
  );
}
