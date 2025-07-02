import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { 
  MessageSquare, 
  Copy, 
  Users, 
  Send,
  Clock,
  ArrowUp,
  BadgeCheck,
  AlertOctagon
} from 'lucide-react';

// Componente de card de estatística
function StatCard({ icon, title, value, change, className }) {
  const isPositive = change > 0;
  
  return (
    <div className="stat-card">
      <div className="flex justify-between items-start mb-4">
        <div className={`p-4 rounded-2xl ${className}`}>
          {icon}
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-gray-900">{value}</div>
          <div className={`text-sm flex items-center justify-end mt-1 ${isPositive ? 'text-green-600' : 'text-gray-500'}`}>
            {isPositive && <ArrowUp size={16} className="mr-1" />}
            {isPositive ? `+${change}%` : change === 0 ? '0%' : `-${Math.abs(change)}%`}
          </div>
        </div>
      </div>
      <div className="text-gray-700 font-semibold text-lg">{title}</div>
    </div>
  );
}

// Componente de cartão de sessão
function SessionCard({ session }) {
  return (
    <div className="flex items-center p-4 rounded-2xl border border-gray-100 bg-white hover:shadow-md transition-all duration-200">
      <div className="p-3 rounded-2xl bg-blue-50 mr-4">
        <MessageSquare size={20} className="text-blue-600" />
      </div>
      <div className="flex-1">
        <div className="flex items-center">
          <h3 className="font-semibold text-gray-900">{session.sessionName}</h3>
          {session.isConnected && (
            <span className="ml-3 px-3 py-1 bg-green-100 text-green-800 text-xs rounded-full font-medium">
              Conectado
            </span>
          )}
        </div>
        <p className="text-sm text-gray-600 mt-1">{session.phoneNumber}</p>
      </div>
      <div className="text-xs text-gray-500 text-right">
        {session.lastActivity ? new Date(session.lastActivity).toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit'
        }) : 'Sem atividade'}
      </div>
    </div>
  );
}

// Componente de atividade recente
function ActivityItem({ activity }) {
  const getIcon = (type) => {
    switch (type) {
      case 'SESSION_CONNECTED':
        return <MessageSquare size={16} className="text-blue-500" />;
      case 'CAMPAIGN_SENT':
        return <Send size={16} className="text-purple-500" />;
      case 'LEAD_CAPTURED':
        return <Users size={16} className="text-green-500" />;
      case 'MESSAGE_SENT':
        return <Send size={16} className="text-orange-500" />;
      default:
        return <Clock size={16} className="text-gray-500" />;
    }
  };

  return (
    <div className="flex items-center space-x-3 p-3 hover:bg-gray-50 rounded-xl transition-all duration-200">
      <div className="p-2 rounded-xl bg-gray-100">
        {getIcon(activity.type)}
      </div>
      <div className="flex-1">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium text-gray-900">{activity.description}</p>
          <span className="text-xs text-gray-500 ml-4">
            {new Date(activity.createdAt).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit'
            })}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState({
    activeSessions: 0,
    activeClones: 0,
    messagesThisMonth: 0
  });
  const [activities, setActivities] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        // Buscar estatísticas
        const statsResponse = await axios.get('/api/stats/dashboard');
        console.log('Stats response:', statsResponse.data);
        
        const { 
          activeSessions = 0, 
          activeClones = 0, 
          messagesThisMonth = 0,
          recentActivities = []
        } = statsResponse.data;
        
        setStats({
          activeSessions,
          activeClones,
          messagesThisMonth
        });
        setActivities(recentActivities);

        // Buscar sessões
        try {
          const sessionsResponse = await axios.get('/api/sessions');
          console.log('Sessions response:', sessionsResponse.data);
          setSessions(sessionsResponse.data.sessions || []);
        } catch (sessionsError) {
          console.error('Failed to fetch sessions:', sessionsError);
          setSessions([]);
        }

      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
        setError(error.message);
        // Manter valores padrão em caso de erro
        setStats({
          activeSessions: 0,
          activeClones: 0,
          messagesThisMonth: 0
        });
        setActivities([]);
        setSessions([]);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="page-header text-center">
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Visão geral do seu sistema de controle Telegram</p>
        </div>

        {error && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
            <div className="flex">
              <AlertOctagon className="h-5 w-5 text-yellow-400 mr-2" />
              <p className="text-yellow-800">Sistema rodando em modo simplificado. Algumas funcionalidades podem estar limitadas.</p>
            </div>
          </div>
        )}

        {/* Cards de estatísticas */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <StatCard
            icon={<MessageSquare size={24} className="text-white" />}
            title="Sessões Ativas"
            value={stats.activeSessions}
            change={0}
            className="bg-gradient-to-br from-blue-500 to-blue-600"
          />
          <StatCard
            icon={<Copy size={24} className="text-white" />}
            title="Clones Ativos"
            value={stats.activeClones}
            change={0}
            className="bg-gradient-to-br from-purple-500 to-purple-600"
          />
          <StatCard
            icon={<Users size={24} className="text-white" />}
            title="Leads Este Mês"
            value={0}
            change={0}
            className="bg-gradient-to-br from-green-500 to-green-600"
          />
          <StatCard
            icon={<Send size={24} className="text-white" />}
            title="Mensagens Este Mês"
            value={stats.messagesThisMonth}
            change={0}
            className="bg-gradient-to-br from-orange-500 to-orange-600"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Sessões Telegram */}
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold flex items-center text-gray-900">
                <MessageSquare size={20} className="text-blue-600 mr-3" />
                Sessões Telegram
              </h2>
              <span className="bg-blue-50 text-blue-700 text-sm px-3 py-1 rounded-full font-medium">
                {sessions.length} total
              </span>
            </div>
            <div className="space-y-4">
              {sessions.length > 0 ? (
                sessions.map((session) => (
                  <SessionCard key={session.id} session={session} />
                ))
              ) : (
                <div className="text-center py-8">
                  <MessageSquare size={48} className="text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 font-medium">Nenhuma sessão configurada</p>
                  <Link 
                    to="/sessions" 
                    className="btn btn-primary mt-4 inline-flex"
                  >
                    Configurar Primeira Sessão
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Atividades Recentes */}
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold flex items-center text-gray-900">
                <Clock size={20} className="text-gray-600 mr-3" />
                Atividades Recentes
              </h2>
            </div>
            <div className="space-y-2">
              {activities.length > 0 ? (
                activities.map((activity, index) => (
                  <ActivityItem key={index} activity={activity} />
                ))
              ) : (
                <div className="text-center py-8">
                  <Clock size={48} className="text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 font-medium">Nenhuma atividade recente</p>
                  <p className="text-sm text-gray-400 mt-2">As atividades aparecerão aqui conforme você usar o sistema</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
} 