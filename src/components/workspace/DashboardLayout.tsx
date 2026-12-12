import React, { useState } from 'react';
import {
  LayoutDashboard,
  Package,
  Bell,
  Boxes,
  ClipboardList,
  Building2,
  Truck,
  BarChart3,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { AppView, UserSession } from '../../types';
import { RePlateLogo } from '../RePlateLogo';

interface DashboardLayoutProps {
  user: UserSession;
  activeView: AppView;
  unreadNotifications: number;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

interface NavItem {
  id: AppView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: Array<'ADMIN' | 'DONOR' | 'NGO'>;
  badge?: number;
}

export function DashboardLayout({
  user,
  activeView,
  unreadNotifications,
  onNavigate,
  onLogout,
  children,
}: DashboardLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'DONOR', 'NGO'] },
    { id: 'inventory', label: 'Food Inventory', icon: Package, roles: ['ADMIN', 'DONOR'] },
    {
      id: 'expiry-alerts',
      label: 'Expiry Alerts',
      icon: Bell,
      roles: ['ADMIN', 'DONOR', 'NGO'],
      badge: unreadNotifications > 0 ? unreadNotifications : undefined,
    },
    { id: 'surplus', label: 'Surplus Listings', icon: Boxes, roles: ['ADMIN', 'DONOR', 'NGO'] },
    { id: 'requests', label: 'Donation Requests', icon: ClipboardList, roles: ['ADMIN', 'DONOR', 'NGO'] },
    { id: 'centres', label: 'Donation Centres', icon: Building2, roles: ['ADMIN', 'DONOR', 'NGO'] },
    { id: 'redistributions', label: 'Redistribution Tracking', icon: Truck, roles: ['ADMIN', 'DONOR', 'NGO'] },
    { id: 'reports', label: 'Reports & Analytics', icon: BarChart3, roles: ['ADMIN', 'DONOR', 'NGO'] },
    { id: 'users', label: 'User Management', icon: Users, roles: ['ADMIN'] },
    { id: 'profile', label: 'Profile & Settings', icon: Settings, roles: ['ADMIN', 'DONOR', 'NGO'] },
  ];

  const visibleItems = navItems.filter((item) => item.roles.includes(user.role));
  const currentTitle = visibleItems.find((i) => i.id === activeView)?.label || 'Dashboard';

  function handleSelectView(view: AppView) {
    onNavigate(view);
    setMobileMenuOpen(false);
  }

  return (
    <div className="min-h-screen bg-[#F7F8F3] flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <div className="lg:hidden bg-[#123D2B] text-white px-4 h-14 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <RePlateLogo variant="icon" theme="dark" />
          <span className="font-display font-semibold text-sm truncate">
            RePlate · {currentTitle}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          className="p-2 rounded-md hover:bg-white/10"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Sidebar */}
      <aside
        className={`${
          mobileMenuOpen ? 'fixed inset-0 z-40 flex' : 'hidden'
        } lg:flex lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen flex-col bg-[#123D2B] text-white`}
      >
        <div className="p-5 border-b border-white/10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleSelectView('dashboard')}
            className="flex items-center gap-3 text-left min-w-0"
          >
            <RePlateLogo variant="icon" theme="dark" />
            <div className="min-w-0">
              <p className="font-display font-bold text-base leading-tight truncate text-white">
                RePlate
              </p>
              <p className="text-[11px] text-[#DDF3E5]/85 truncate">
                {user.role} Workspace
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded hover:bg-white/10"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectView(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#168653] text-white'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0 text-white" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-[11px] bg-[#E7A83E] text-[#123D2B] font-bold px-1.5 py-0.5 rounded tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{user.full_name}</p>
            <p className="text-white/70 truncate">{user.email}</p>
            <p className="text-[#DDF3E5] mt-1 font-mono text-[11px]">
              Role: {user.role} · {user.verification_status}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-white/10 hover:bg-white/20 text-white rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Viewport */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="hidden lg:flex h-16 bg-white border-b border-neutral-200 px-8 items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-[#25352D]/60">RePlate · {user.role} Portal</span>
            <span className="text-[#25352D]/40">/</span>
            <span className="font-display font-semibold text-[#123D2B]">{currentTitle}</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('expiry-alerts')}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-[#123D2B] bg-[#F7F8F3] border border-neutral-200 rounded-lg hover:bg-[#DDF3E5]/50 transition-colors"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Notifications</span>
              {unreadNotifications > 0 && (
                <span className="font-mono font-bold text-amber-800 tabular-nums">
                  ({unreadNotifications})
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
