import type { User } from 'firebase/auth';
import { LogIn, LogOut, Menu, X } from 'lucide-react';
import { useState } from 'react';

export type AppView =
  | 'landing'
  | 'create'
  | 'join'
  | 'players'
  | 'history'
  | 'room';

interface TopBarProps {
  currentView: AppView;
  activeRoomCode: string | null;
  user: User | null;
  authLoading: boolean;
  onNavigate: (view: AppView) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function TopBar({
  currentView,
  activeRoomCode,
  user,
  authLoading,
  onNavigate,
  onSignIn,
  onSignOut,
}: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'landing', label: 'Home' },
    { id: 'create', label: 'Create Room' },
    { id: 'join', label: 'Join Room' },
    { id: 'players', label: 'Players' },
    { id: 'history', label: activeRoomCode ? `Room ${activeRoomCode}` : 'History' },
  ];

  const handleLinkClick = (id: AppView) => {
    setMobileOpen(false);
    if (id === 'history' && activeRoomCode) {
      onNavigate('room');
      return;
    }
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#070B14]/95 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="font-display text-2xl font-bold tracking-wide text-white hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          IPL Auction Simulator
        </button>

        {/* Zone 2: 5 Single-line Text Navigation Links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {navItems.map((item) => {
            const isActive =
              (item.id === 'history' && activeRoomCode && currentView === 'room') ||
              currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.id)}
                className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                  isActive
                    ? 'text-amber-400 border-amber-400'
                    : 'text-slate-300 border-transparent hover:text-white hover:border-slate-600'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {activeRoomCode && (
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                currentView === 'history'
                  ? 'text-amber-400 border-amber-400'
                  : 'text-slate-300 border-transparent hover:text-white hover:border-slate-600'
              }`}
            >
              History
            </button>
          )}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={`Signed in as ${user.displayName || user.email}. Click to sign out.`}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-200 bg-[#0E1626] hover:bg-[#152036] border border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="max-w-[120px] truncate">{user.displayName || 'Account'}</span>
              <LogOut className="w-3.5 h-3.5 text-slate-400" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-950 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg border border-slate-800"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#0B1120] px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleLinkClick(item.id)}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/70 rounded-lg"
            >
              {item.label}
            </button>
          ))}
          {activeRoomCode && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onNavigate('history');
              }}
              className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/70 rounded-lg"
            >
              History
            </button>
          )}
        </div>
      )}
    </header>
  );
}
