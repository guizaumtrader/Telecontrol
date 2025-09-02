import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useSessionContext } from '../contexts/SessionContext';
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
  CreditCard,
  Database,
  Check,
  AlertCircle,
  RefreshCw,
  Package,
  Link2,
  BarChart3,
  User,
  Menu,
  X
} from 'lucide-react';

function Sidebar() {
  const location = useLocation();
  const { logout, user } = useAuth();
  const { 
    selectedSession, 
    availableSessions, 
    loading: sessionsLoading,
    selectSession,
    loadSessions 
  } = useSessionContext();
  
  // Estado para controlar qual menu está expandido
  const [expandedMenu, setExpandedMenu] = useState(null);
  
  // Estado para dropdown de sessões
  const [showSessionDropdown, setShowSessionDropdown] = useState(false);
  
  // Expandir menu Bot automaticamente se estivermos em uma rota /bot
  useEffect(() => {
    if (location.pathname.startsWith('/bot')) {
      setExpandedMenu('bot');
    }
  }, [location.pathname]);

  // Fechar dropdown quando clicar fora
  useEffect(() => {
    const handleClickOutside = () => setShowSessionDropdown(false);
    if (showSessionDropdown) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [showSessionDropdown]);
  
  const links = [
    { to: '/', icon: <LayoutDashboard size={20} />, label: 'Dashboard' },
    { 
      to: '/bot/connect', 
      icon: <Bot size={20} />, 
      label: 'Bot',
      hasSubItems: true,
      menuKey: 'bot',
      subItems: [
        { to: '/bot/connect', icon: <Bot size={16} />, label: 'Bots' },
        { to: '/bot/leads', icon: <Users size={16} />, label: 'Leads' },
        { to: '/bot/unique-links', icon: <Zap size={16} />, label: 'Link Únicos' },
        { to: '/bot/products', icon: <Package size={16} />, label: 'Produtos' },
        { to: '/bot/welcome', icon: <MessageSquare size={16} />, label: 'Bem-vindo' },
        { to: '/bot/welcome-config', icon: <Settings size={16} />, label: 'Config. Boas-vindas' },
        { to: '/bot/buttons', icon: <MousePointer size={16} />, label: 'Botões' },
        { to: '/bot/mass', icon: <Send size={16} />, label: 'Envio em Massa' },
        { to: '/bot/chatbot', icon: <Zap size={16} />, label: 'Chat Bot' },
        { to: '/bot/groups', icon: <Users size={16} />, label: 'Grupos/Canais' },
        { to: '/bot/subscriptions', icon: <CreditCard size={16} />, label: 'Sistema de Assinaturas' },
        { to: '/bot/channel-links', icon: <Link2 size={16} />, label: 'Links dos Canais' },
        { to: '/bot/assins', icon: <Users size={16} />, label: 'Assinantes' }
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

  const getStatusColor = (session) => {
    if (!session) return 'text-gray-500';
    
    if (session.isConnected && session.isActiveStatus !== false) {
      return 'text-green-500';
    } else if (session.isConnected) {
      return 'text-yellow-500';
    } else {
      return 'text-red-500';
    }
  };

  const getStatusText = (session) => {
    if (!session) return 'Sem dados';
    
    if (session.isConnected && session.isActiveStatus !== false) {
      return 'Conectado';
    } else if (session.isConnected) {
      return 'Inativo';
    } else {
      return 'Desconectado';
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

      {/* Seleção de Instância */}
      <div className="p-4 border-b border-white/10 flex-shrink-0">
        <div className="relative">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setShowSessionDropdown(!showSessionDropdown);
            }}
            className="w-full bg-white/10 backdrop-blur-sm rounded-xl p-3 border border-white/20 hover:bg-white/15 transition-all duration-200 text-left"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3 min-w-0 flex-1">
                <div className="w-8 h-8 bg-white/20 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Database size={16} className="text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  {sessionsLoading ? (
                    <div className="animate-pulse">
                      <div className="h-3 bg-white/20 rounded mb-1"></div>
                      <div className="h-2 bg-white/10 rounded w-2/3"></div>
                    </div>
                  ) : selectedSession ? (
                    <>
                      <p className="text-sm font-medium text-white truncate">
                        {selectedSession.sessionName}
                      </p>
                      <div className="flex items-center space-x-1">
                        <div className={`w-2 h-2 rounded-full ${getStatusColor(selectedSession).replace('text-', 'bg-')}`}></div>
                        <p className="text-xs text-white/70">
                          {selectedSession.phoneNumber} • {getStatusText(selectedSession)}
                        </p>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-white">Nenhuma instância</p>
                      <p className="text-xs text-white/70">Selecione uma instância</p>
                    </>
                  )}
                </div>
              </div>
              <ChevronDown 
                size={16} 
                className={`text-white/70 transition-transform ${showSessionDropdown ? 'rotate-180' : ''}`} 
              />
            </div>
          </button>

          {/* Dropdown */}
          {showSessionDropdown && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-xl shadow-xl border border-gray-200 z-50 overflow-hidden">
              <div className="p-2">
                <div className="flex items-center justify-between px-3 py-2 text-sm text-gray-700 border-b border-gray-100">
                  <span className="font-medium">Selecionar Instância</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      loadSessions();
                    }}
                    className="p-1 hover:bg-gray-100 rounded transition-colors"
                    title="Atualizar lista"
                  >
                    <RefreshCw size={14} className="text-gray-500" />
                  </button>
                </div>
                
                <div className="max-h-60 overflow-y-auto">
                  {availableSessions.length > 0 ? (
                    availableSessions.map((session) => (
                      <button
                        key={session.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectSession(session);
                          setShowSessionDropdown(false);
                        }}
                        className={`w-full px-3 py-3 text-left hover:bg-gray-50 transition-colors flex items-center justify-between group ${
                          selectedSession?.id === session.id ? 'bg-blue-50' : ''
                        }`}
                      >
                        <div className="flex items-center space-x-3 min-w-0 flex-1">
                          <div className="w-8 h-8 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Database size={14} className="text-gray-600" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-gray-900 truncate">
                              {session.sessionName}
                            </p>
                            <div className="flex items-center space-x-1">
                              <div className={`w-2 h-2 rounded-full ${getStatusColor(session).replace('text-', 'bg-')}`}></div>
                              <p className="text-xs text-gray-500">
                                {session.phoneNumber} • {getStatusText(session)}
                              </p>
                            </div>
                          </div>
                        </div>
                        {selectedSession?.id === session.id && (
                          <Check size={16} className="text-blue-600 flex-shrink-0" />
                        )}
                      </button>
                    ))
                  ) : (
                    <div className="px-3 py-6 text-center">
                      <AlertCircle size={32} className="text-gray-300 mx-auto mb-2" />
                      <p className="text-sm text-gray-500 mb-1">Nenhuma sessão encontrada</p>
                      <p className="text-xs text-gray-400">Configure uma sessão primeiro</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Menu Principal - Área com scroll */}
      <div className="flex-1 overflow-y-auto sidebar-scroll">
        <div className="mt-6 px-3">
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