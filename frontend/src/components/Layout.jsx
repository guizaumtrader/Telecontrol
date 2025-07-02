import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  LayoutDashboard, 
  MessageCircle, 
  Copy, 
  Users, 
  Send, 
  LogOut,
  Zap,
  Bot,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  MousePointer,
  CreditCard
} from 'lucide-react';

function Sidebar() {
  const location = useLocation();
  const { logout, user } = useAuth();
  
  // Estado para controlar qual menu está expandido
  const [expandedMenu, setExpandedMenu] = useState(null);
  
  // Expandir menu Bot automaticamente se estivermos em uma rota /bot
  useEffect(() => {
    if (location.pathname.startsWith('/bot')) {
      setExpandedMenu('bot');
    }
  }, [location.pathname]);
  
  const links = [
    { to: '/', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
    { 
      to: '/bot/connect', 
      icon: <Bot size={20} />, 
      label: 'Bot',
      hasSubItems: true,
      menuKey: 'bot',
      subItems: [
        { to: '/bot/connect', icon: <Bot size={16} />, label: 'Conectar' },
        { to: '/bot/leads', icon: <Users size={16} />, label: 'Leads' },
        { to: '/bot/welcome', icon: <MessageSquare size={16} />, label: 'Bem-vindo' },
        { to: '/bot/buttons', icon: <MousePointer size={16} />, label: 'Botões' },
        { to: '/bot/mass', icon: <Send size={16} />, label: 'Envio em Massa' },
        { to: '/bot/chatbot', icon: <Zap size={16} />, label: 'Chat Bot' },
        { to: '/bot/groups', icon: <Users size={16} />, label: 'Grupos/Canais' },
        { to: '/bot/subscriptions', icon: <CreditCard size={16} />, label: 'Sistema de Assinaturas' }
      ]
    },
    { to: '/sessions', icon: <MessageCircle size={20} />, label: 'Sessões Telegram' },
    { to: '/clone', icon: <Copy size={20} />, label: 'Clonagem' },
    { to: '/leads', icon: <Users size={20} />, label: 'Leads Capturados' },
    { to: '/campaigns', icon: <Send size={20} />, label: 'Envio em Massa' },
    { to: '/bot/integrations', icon: <Zap size={20} />, label: 'Integrações' },
  ];

  const handleMenuClick = (menuKey) => {
    if (menuKey) {
      setExpandedMenu(expandedMenu === menuKey ? null : menuKey);
    }
  };

  return (
    <div className="w-64 h-screen bg-telegram-gradient text-white flex flex-col shadow-2xl">
      {/* Logo */}
      <div className="p-6 flex items-center space-x-3 border-b border-white/10 flex-shrink-0">
        <div className="w-11 h-11 bg-white/90 backdrop-blur-sm rounded-xl flex items-center justify-center shadow-lg">
          <Zap className="text-telegram-dark" size={26} />
        </div>
        <div>
          <h1 className="font-bold text-xl text-white">TeleControl</h1>
          <p className="text-xs text-white/70 font-medium">Telegram SaaS Platform</p>
        </div>
      </div>

      {/* Menu Principal - Área com scroll */}
      <div className="flex-1 overflow-y-auto sidebar-scroll">
        <div className="mt-8 px-3">
          <h2 className="px-3 text-xs font-bold text-white/60 uppercase tracking-wider mb-4">
            Controle Principal
          </h2>
          <nav className="space-y-1">
            {links.map((link) => (
              <div key={link.to}>
                {/* Link Principal */}
                {link.hasSubItems ? (
                  <button
                    onClick={() => handleMenuClick(link.menuKey)}
                    className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 ${
                      location.pathname.startsWith('/bot')
                        ? 'bg-white/15 backdrop-blur-sm text-white shadow-lg border border-white/20'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="mr-3 opacity-90">{link.icon}</span>
                    <span className="flex-1 text-left">{link.label}</span>
                    <span className="ml-2">
                      {expandedMenu === link.menuKey ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                    </span>
                  </button>
                ) : (
                  <NavLink
                    to={link.to}
                    className={({ isActive }) =>
                      `flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 ${
                        isActive
                          ? 'bg-white/15 backdrop-blur-sm text-white shadow-lg border border-white/20'
                          : 'text-white/80 hover:bg-white/10 hover:text-white'
                      }`
                    }
                  >
                    <span className="mr-3 opacity-90">{link.icon}</span>
                    <span className="flex-1">{link.label}</span>
                  </NavLink>
                )}

                {/* Sub-itens */}
                {link.hasSubItems && expandedMenu === link.menuKey && (
                  <div className="mt-2 ml-4 space-y-1">
                    {link.subItems.map((subItem) => (
                      <NavLink
                        key={subItem.to}
                        to={subItem.to}
                        className={({ isActive }) =>
                          `flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                            isActive
                              ? 'bg-white/20 text-white border-l-2 border-white/40'
                              : 'text-white/70 hover:bg-white/10 hover:text-white/90'
                          }`
                        }
                      >
                        <span className="mr-3 opacity-80">{subItem.icon}</span>
                        {subItem.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>
      </div>

      {/* User Section - Área fixa no bottom */}
      <div className="flex-shrink-0 border-t border-white/10 p-4">
        <div className="bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/20">
          <div className="flex items-center">
            <div className="h-10 w-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center text-white font-bold shadow-lg border border-white/30">
              {user?.email?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="ml-3 flex-1">
              <p className="text-sm font-semibold text-white">Usuário</p>
              <p className="text-xs text-white/70">Plano Profissional</p>
            </div>
            <button 
              onClick={logout}
              className="text-white/70 hover:text-white hover:bg-white/10 p-2 rounded-lg transition-all duration-200"
              title="Sair"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Layout() {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-auto bg-gradient-to-br from-gray-50 to-gray-100">
        <div>
          <Outlet />
        </div>
      </main>
    </div>
  );
} 