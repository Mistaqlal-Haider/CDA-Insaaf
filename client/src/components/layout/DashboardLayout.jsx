import { useState } from 'react';
import Sidebar from './Sidebar';
import TopNav from './TopNav';
import { useTheme } from '../../context/ThemeContext';

export default function DashboardLayout({ children, pendingCount = 0 }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { isDark } = useTheme();

  return (
    <div className={`flex h-screen overflow-hidden theme-surface ${isDark ? 'dark bg-slate-900 text-white' : 'light-mode bg-slate-50 text-slate-900'}`}
      style={{ background: 'var(--theme-bg)' }}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-20 lg:hidden"
          style={{ background: 'var(--theme-overlay)' }}
          onClick={() => setSidebarOpen(false)} />
      )}

      <Sidebar isOpen={sidebarOpen} pendingCount={pendingCount} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <TopNav onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1 overflow-y-auto p-6 lg:p-8 theme-surface"
          style={{ background: 'var(--theme-bg)' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
