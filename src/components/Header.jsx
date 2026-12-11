import React from 'react';
import { Menu } from 'lucide-react';

export const Header = ({ onToggleSidebar, sidebarCollapsed }) => {
  return (
    <header className="app-header">
      <div className="brand">
        <button
          className="mobile-menu"
          onClick={onToggleSidebar}
          title="Toggle Navigation"
          aria-label="Toggle Navigation"
          aria-controls="settings-sidebar"
          aria-expanded={!sidebarCollapsed}
        >
          <Menu size={18} />
        </button>
        <span className="brand-name">Point File Creator</span>
      </div>
    </header>
  );
};
