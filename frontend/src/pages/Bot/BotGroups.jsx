import React, { useState, useEffect } from 'react';
import { useSessionContext } from '../../contexts/SessionContext';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { 
  Users, 
  RefreshCw, 
  Settings,
  MessageCircle,
  Shield,
  AlertCircle,
  CheckCircle,
  XCircle,
  Database,
  Loader,
  Plus,
  Download,
  UserPlus,
  Bot,
  Crown,
  Eye,
  Edit3,
  Trash2,
  ExternalLink,
  UserMinus
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function BotGroups() {
  const { 
    selectedSession, 
    isSessionSelected, 
    isSelectedSessionConnected,
    isSelectedSessionActive,
    loadSessions: refreshSessions
  } = useSessionContext();
  
  const { user } = useAuth();
  
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [showAddBotModal, setShowAddBotModal] = useState(false);
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [showGroupDetailsModal, setShowGroupDetailsModal] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [botUsername, setBotUsername] = useState('');
  const [memberUsernameOrPhone, setMemberUsernameOrPhone] = useState('');
  const [addingBot, setAddingBot] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [removingAdmin, setRemovingAdmin] = useState(null);
  const [availableBots, setAvailableBots] = useState([]);
  const [loadingBots, setLoadingBots] = useState(false);
  const [groupAdmins, setGroupAdmins] = useState([]);
  const [loadingAdmins, setLoadingAdmins] = useState(false);
  const [removingFromGroup, setRemovingFromGroup] = useState(false);
  const [fetchingToken, setFetchingToken] = useState(false);

  // Carregar grupos da sessão selecionada
  const loadGroups = async () => {
    if (!selectedSession?.id) {
      setGroups([]);
      return;
    }

    setLoading(true);
    try {
      const response = await axios.get('/api/groups');
      const allGroups = response.data || [];
      
      // Filtro exclusivo: só exibe grupos/canais criados por esta sessão
      const sessionGroups = allGroups.filter(group => group.sessionId === selectedSession.id);
      
      setGroups(sessionGroups);
      if (sessionGroups.length > 0) {
        toast.success(`${sessionGroups.length} grupos carregados`);
      }
    } catch (error) {
      console.error('Erro ao carregar grupos:', error);
      toast.error('Erro ao carregar grupos');
      setGroups([]);
    } finally {
      setLoading(false);
    }
  };

  // Carregar bots disponíveis para a sessão
  const loadAvailableBots = async () => {
    if (!selectedSession?.id) {
      setAvailableBots([]);
      return;
    }

    setLoadingBots(true);
    try {
      const response = await axios.get(`/api/groups/available-bots?sessionId=${selectedSession.id}`);
      
      if (response.data.success) {
        setAvailableBots(response.data.data.bots || []);
      } else {
        setAvailableBots([]);
      }
    } catch (error) {
      console.error('Erro ao carregar bots disponíveis:', error);
      setAvailableBots([]);
    } finally {
      setLoadingBots(false);
    }
  };

  // Sincronizar grupos do Telegram
  const handleSyncGroups = async () => {
    if (!selectedSession?.id) {
      toast.error('Selecione uma instância primeiro');
      return;
    }

    if (!isSelectedSessionConnected) {
      toast.error('A instância selecionada não está conectada');
      return;
    }

    setSyncing(true);
    try {
      const response = await axios.get(`/api/groups/sync-from-telegram/${selectedSession.id}`);
      
      if (!response.data.success) {
        toast.error(response.data.error || 'Erro na sincronização');
        setSyncing(false);
        return;
      }

      const stats = response.data.stats;
      
      if (stats.found === 0) {
        toast.error('Seu bot não é admin em nenhum grupo/canal. Adicione o bot como admin em algum grupo/canal e tente novamente.');
        setSyncing(false);
        return;
      }

      // Recarregar grupos
      await loadGroups();
      
      // Mostrar estatísticas da sincronização
      const message = `✅ Sincronização concluída: ${stats.found} encontrados, ${stats.created} criados, ${stats.updated} atualizados`;
      toast.success(message);
    } catch (error) {
      console.error('Erro ao sincronizar grupos:', error);
      const errorMessage = error.response?.data?.error || 'Erro ao sincronizar grupos';
      toast.error(errorMessage);
    } finally {
      setSyncing(false);
    }
  };

  // Adicionar bot como administrador
  const handleAddBot = async () => {
    if (!selectedGroup || !botUsername.trim()) {
      toast.error('Preencha o username do bot');
      return;
    }

    // Verificar se o bot selecionado tem token (se foi escolhido da lista)
    const selectedBot = availableBots.find(bot => bot.username === botUsername.replace('@', ''));
    if (selectedBot && !selectedBot.canBeUsed) {
      toast.error('Este bot não possui token válido. Configure o token na aba "Conectar" primeiro.');
      return;
    }

    setAddingBot(true);
    try {
      const response = await axios.post(`/api/groups/${selectedGroup.id}/bots/add`, {
        botUsername: botUsername.trim(),
        sessionId: selectedSession.id,
        adminPermissions: null // Permissões totais (padrão)
      });

      if (response.data.success) {
        toast.success(`Bot @${botUsername} adicionado como admin com sucesso!`);
        setBotUsername('');
        setShowAddBotModal(false);
        setSelectedGroup(null);
        // Atualizar lista de grupos
        await loadGroups();
      }
    } catch (error) {
      console.error('Erro ao adicionar bot:', error);
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Erro ao adicionar bot';
      toast.error(errorMessage);
    } finally {
      setAddingBot(false);
    }
  };

  // Adicionar membro ao grupo/canal
  const handleAddMember = async () => {
    if (!selectedGroup || !memberUsernameOrPhone.trim()) {
      toast.error('Preencha o username ou telefone do membro');
      return;
    }

    setAddingMember(true);
    try {
      const response = await axios.post(`/api/groups/${selectedGroup.id}/members/add`, {
        usernameOrPhone: memberUsernameOrPhone.trim(),
        sessionId: selectedSession.id
      });

      if (response.data.success) {
        toast.success(`Membro adicionado ao ${selectedGroup.type === 'CHANNEL' ? 'canal' : 'grupo'} com sucesso!`);
        setMemberUsernameOrPhone('');
        setShowAddMemberModal(false);
        setSelectedGroup(null);
        // Atualizar lista de grupos
        await loadGroups();
      }
    } catch (error) {
      console.error('Erro ao adicionar membro:', error);
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Erro ao adicionar membro';
      toast.error(errorMessage);
    } finally {
      setAddingMember(false);
    }
  };

  // Carregar administradores do grupo
  const loadGroupAdmins = async (group) => {
    setLoadingAdmins(true);
    try {
      const response = await axios.get(`/api/groups/${group.id}/admins?sessionId=${selectedSession.id}`);
      
      if (response.data.success) {
        setGroupAdmins(response.data.data.admins || []);
      }
    } catch (error) {
      console.error('Erro ao carregar admins:', error);
      toast.error('Erro ao carregar administradores');
      setGroupAdmins([]);
    } finally {
      setLoadingAdmins(false);
    }
  };

  // Buscar token de um bot específico
  const fetchBotToken = async (botName) => {
    setFetchingToken(true);
    try {
      const response = await axios.get(`/api/bots/token/${botName}`);
      
      if (response.data.success && response.data.data.token) {
        toast.success(`Token obtido para ${botName}! Agora você pode usar este bot.`);
        // Recarregar lista de bots disponíveis
        await loadAvailableBots();
        return true;
      } else {
        toast.error(response.data.data.message || 'Não foi possível obter o token');
        return false;
      }
    } catch (error) {
      console.error('Erro ao buscar token:', error);
      const errorMessage = error.response?.data?.message || error.response?.data?.error || 'Erro ao buscar token';
      toast.error(errorMessage);
      return false;
    } finally {
      setFetchingToken(false);
    }
  };

  // Abrir modal de detalhes do grupo
  const openGroupDetails = async (group) => {
    setSelectedGroup(group);
    setShowGroupDetailsModal(true);
    await loadGroupAdmins(group);
  };

  // Carregar dados quando a sessão selecionada mudar
  useEffect(() => {
    if (selectedSession?.id && isSelectedSessionConnected) {
      loadGroups();
      loadAvailableBots();
    } else {
      setGroups([]);
      setAvailableBots([]);
    }
  }, [selectedSession?.id, isSelectedSessionConnected]);

  const removeAdmin = async (group, adminId, adminName, removeFromGroup = false) => {
    if (!selectedSession?.id) {
      toast.error('Selecione uma instância primeiro');
      return;
    }

    // Confirmação
    const action = removeFromGroup ? 'remover do grupo/canal' : 'despromover';
    const confirmMessage = `Tem certeza que deseja ${action} o administrador "${adminName}"?`;
    
    if (!confirm(confirmMessage)) {
      return;
    }

    setRemovingAdmin(adminId);
    
    try {
      const response = await axios.delete(`/api/groups/${group.id}/admins/${adminId}`, {
        data: {
          sessionId: selectedSession.id,
          removeFromGroup: removeFromGroup
        }
      });

      if (response.data.success) {
        toast.success(response.data.message);
        // Recarregar lista de administradores
        await loadGroupAdmins(group);
      } else {
        throw new Error(response.data.error || response.data.message);
      }
    } catch (error) {
      console.error('Erro ao remover administrador:', error);
      const errorMessage = error.response?.data?.error || error.response?.data?.message || error.message;
      toast.error(`Erro ao remover administrador: ${errorMessage}`);
    } finally {
      setRemovingAdmin(null);
    }
  };

  // Renderizar validações
  if (!isSessionSelected) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <Database size={48} className="text-gray-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhuma Instância Selecionada</h3>
        <p className="text-gray-500 mb-4">
          Por favor, selecione uma instância do Telegram na sidebar para gerenciar grupos e canais.
        </p>
        <button 
          onClick={refreshSessions}
          className="btn btn-primary inline-flex items-center gap-2"
        >
          <RefreshCw size={16} />
          Atualizar Instâncias
        </button>
      </div>
    );
  }

  if (!isSelectedSessionConnected) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <XCircle size={48} className="text-red-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Instância Desconectada</h3>
        <p className="text-gray-500 mb-2">
          A instância "{selectedSession?.sessionName}" não está conectada ao Telegram.
        </p>
        <p className="text-sm text-gray-400 mb-4">
          Vá para a página de Sessões para reconectar esta instância.
        </p>
        <button 
          onClick={() => window.location.href = '/sessions'}
          className="btn btn-primary"
        >
          Ir para Sessões
        </button>
      </div>
    );
  }

  if (!isSelectedSessionActive) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <AlertCircle size={48} className="text-yellow-400 mb-4" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Instância Pausada</h3>
        <p className="text-gray-500 mb-2">
          A instância "{selectedSession?.sessionName}" está pausada.
        </p>
        <p className="text-sm text-gray-400 mb-4">
          Ative a instância na página de Sessões para gerenciar grupos.
        </p>
        <button 
          onClick={() => window.location.href = '/sessions'}
          className="btn btn-primary"
        >
          Ativar Instância
        </button>
      </div>
    );
  }

    return (
    <div className="max-w-7xl mx-auto p-6">
      {/* Header */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl flex items-center justify-center">
              <Users className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Gerenciar Grupos e Canais</h1>
              <p className="text-gray-500">
                Instância: <span className="font-medium text-gray-700">{selectedSession.sessionName}</span>
                <span className="mx-2">•</span>
                <span className="text-green-600 font-medium">Conectado e Ativo</span>
              </p>
          </div>
        </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={() => setSyncing(true)}
              disabled={loading}
              className="btn btn-secondary inline-flex items-center gap-2"
            >
              <Download size={16} />
              Sincronizar
            </button>
            <button 
              onClick={loadGroups}
              disabled={loading}
              className="btn btn-secondary inline-flex items-center gap-2"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Atualizar
            </button>
      </div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total de Grupos</p>
              <p className="text-2xl font-bold text-gray-900">{groups.length}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users size={24} className="text-blue-600" />
            </div>
          </div>
        </div>
        
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Canais</p>
              <p className="text-2xl font-bold text-gray-900">
                {groups.filter(g => g.type === 'CHANNEL').length}
              </p>
            </div>
            <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
              <MessageCircle size={24} className="text-purple-600" />
            </div>
          </div>
          </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Supergrupos</p>
              <p className="text-2xl font-bold text-gray-900">
                {groups.filter(g => g.type === 'GROUP').length}
              </p>
              </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Users size={24} className="text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
              <div>
              <p className="text-sm font-medium text-gray-600">Com Bots</p>
              <p className="text-2xl font-bold text-gray-900">
                {groups.filter(g => g.hasBot).length}
              </p>
            </div>
            <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
              <Bot size={24} className="text-orange-600" />
            </div>
              </div>
            </div>
          </div>

      {/* Loading state */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <div className="flex items-center gap-3 text-gray-500">
            <Loader size={20} className="animate-spin" />
            <span>Carregando grupos...</span>
              </div>
              </div>
      )}

      {/* Groups Grid */}
      {!loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {groups.length > 0 ? (
            groups.map((group) => (
              <div key={group.id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="font-semibold text-gray-900 truncate text-lg">{group.name || group.title}</h3>
                    <p className="text-sm text-gray-500 mt-1">ID: {group.groupId}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {group.type === 'CHANNEL' ? (
                      <div className="flex items-center gap-1 px-2 py-1 bg-blue-100 text-blue-700 rounded-full text-xs font-medium">
                        <MessageCircle size={12} />
                        Canal
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs font-medium">
                        <Users size={12} />
                        Grupo
                      </div>
                    )}
              </div>
            </div>
            
                <div className="space-y-3 mb-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Membros:</span>
                    <span className="font-medium">{group.participantCount || 0}</span>
                  </div>

                  {group.hasBot && (
                    <div className="flex items-center gap-2 p-2 bg-green-50 rounded-lg">
                      <CheckCircle size={16} className="text-green-600" />
                      <span className="text-sm text-green-700">Bot ativo</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
              <button
                    onClick={() => openGroupDetails(group)}
                    className="btn btn-secondary text-sm inline-flex items-center gap-2 justify-center"
                  >
                    <Eye size={14} />
                    Detalhes
                  </button>
                  <button 
                    onClick={() => {
                      setSelectedGroup(group);
                      setShowAddBotModal(true);
                    }}
                    className="btn btn-primary text-sm inline-flex items-center gap-2 justify-center"
                  >
                    <Bot size={14} />
                    Add Bot
              </button>
              <button
                    onClick={() => {
                      setSelectedGroup(group);
                      setShowAddMemberModal(true);
                    }}
                    className="btn btn-secondary text-sm inline-flex items-center gap-2 justify-center"
                  >
                    <UserPlus size={14} />
                    Add Membro
                  </button>
                  <button className="btn btn-secondary text-sm inline-flex items-center gap-2 justify-center">
                    <Settings size={14} />
                    Config
              </button>
            </div>
          </div>
            ))
          ) : (
            <div className="col-span-full flex flex-col items-center justify-center py-12">
              <Users size={48} className="text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum grupo encontrado</h3>
              <p className="text-gray-500 text-center mb-4">
                Esta instância ainda não está participando de grupos ou canais como administrador.
              </p>
              <button
                onClick={() => setSyncing(true)}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                <Download size={16} />
                Sincronizar do Telegram
              </button>
            </div>
                            )}
                          </div>
      )}

      {/* Modal de Sincronização */}
      {syncing && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Sincronizar Grupos</h3>
            <p className="text-gray-600 mb-6">
              Isso irá buscar todos os grupos e canais onde a instância "{selectedSession.sessionName}" é administrador no Telegram.
            </p>
            
            <div className="flex justify-end gap-3">
                            <button
                onClick={() => setSyncing(false)}
                className="btn btn-secondary"
              >
                Cancelar
                            </button>
                            <button
                onClick={handleSyncGroups}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                <Loader size={16} className="animate-spin" />
                Sincronizando...
                            </button>
                          </div>
              </div>
            </div>
          )}

      {/* Modal Adicionar Bot */}
      {showAddBotModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Bot size={20} className="text-blue-600" />
              Adicionar Bot como Admin
            </h3>
            <p className="text-gray-600 mb-4">
              Grupo/Canal: <span className="font-medium">{selectedGroup?.name}</span>
            </p>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Username do Bot
                </label>
                <input
                  type="text"
                value={botUsername}
                onChange={(e) => setBotUsername(e.target.value)}
                placeholder="@meubot ou meubot"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                O bot será adicionado com permissões totais de administrador
              </p>
              </div>

            {/* Lista de bots disponíveis */}
            {availableBots.length > 0 && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Ou escolha um dos seus bots:
                </label>
                <div className="border border-gray-200 rounded-lg max-h-32 overflow-y-auto">
                  {availableBots.map((bot) => (
                    <button
                      key={bot.id}
                      onClick={() => {
                        if (bot.canBeUsed) {
                          setBotUsername(bot.username);
                        }
                      }}
                      disabled={!bot.canBeUsed}
                      className={`w-full text-left px-3 py-2 border-b border-gray-100 last:border-b-0 flex items-center gap-2 transition-colors ${
                        bot.canBeUsed 
                          ? 'hover:bg-gray-50 cursor-pointer' 
                          : 'opacity-60 cursor-not-allowed bg-gray-25'
                      }`}
                    >
                      <Bot size={14} className={bot.canBeUsed ? 'text-blue-500' : 'text-gray-400'} />
                      <div className="flex-1">
                        <p className={`text-sm font-medium ${bot.canBeUsed ? 'text-gray-900' : 'text-gray-500'}`}>
                          @{bot.username}
                        </p>
                        <p className="text-xs text-gray-500 truncate">{bot.name}</p>
              </div>
                      <div className="flex items-center gap-2">
                        {bot.canBeUsed ? (
                          <div className="flex items-center gap-1 px-2 py-1 bg-green-100 text-green-700 rounded-full text-xs">
                            <CheckCircle size={10} />
                            Pronto
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs">
                              <AlertCircle size={10} />
                              Sem token
                            </div>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                fetchBotToken(bot.name);
                              }}
                              disabled={fetchingToken}
                              className="px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs hover:bg-blue-200 transition-colors disabled:opacity-50"
                            >
                              {fetchingToken ? 'Buscando...' : 'Obter Token'}
                            </button>
              </div>
                        )}
                        {bot.isActive && (
                          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
                {availableBots.some(bot => !bot.canBeUsed) && (
                  <p className="text-xs text-yellow-600 mt-2 flex items-center gap-1">
                    <AlertCircle size={12} />
                    Bots sem token precisam ser configurados na aba "Conectar" antes de serem usados
                  </p>
                )}
              </div>
            )}
            
            <div className="flex justify-end gap-3">
                <button
                onClick={() => {
                  setShowAddBotModal(false);
                  setBotUsername('');
                  setSelectedGroup(null);
                }}
                className="btn btn-secondary"
                disabled={addingBot}
                >
                  Cancelar
                </button>
                <button
                onClick={handleAddBot}
                disabled={addingBot || !botUsername.trim()}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                {addingBot ? (
                  <>
                    <Loader size={16} className="animate-spin" />
                    Adicionando...
                  </>
                ) : (
                  <>
                    <Crown size={16} />
                    Adicionar como Admin
                  </>
                )}
                </button>
              </div>
          </div>
        </div>
      )}

      {/* Modal Adicionar Membro */}
      {showAddMemberModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <UserPlus size={20} className="text-green-600" />
              Adicionar Membro
            </h3>
            <p className="text-gray-600 mb-4">
              {selectedGroup?.type === 'CHANNEL' ? 'Canal' : 'Grupo'}: <span className="font-medium">{selectedGroup?.name}</span>
            </p>
            
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Username ou Telefone
              </label>
              <input
                type="text"
                value={memberUsernameOrPhone}
                onChange={(e) => setMemberUsernameOrPhone(e.target.value)}
                placeholder="@usuario, usuario ou +5511999999999"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <p className="text-xs text-gray-500 mt-1">
                Digite o username (com ou sem @) ou número de telefone com código do país
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setShowAddMemberModal(false);
                  setMemberUsernameOrPhone('');
                  setSelectedGroup(null);
                }}
                className="btn btn-secondary"
                disabled={addingMember}
              >
                Cancelar
              </button>
              <button
                onClick={handleAddMember}
                disabled={addingMember || !memberUsernameOrPhone.trim()}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                {addingMember ? (
                  <>
                    <Loader size={16} className="animate-spin" />
                    Adicionando...
                  </>
                ) : (
                  <>
                    <UserPlus size={16} />
                    Adicionar Membro
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Detalhes do Grupo */}
      {showGroupDetailsModal && selectedGroup && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              {selectedGroup.type === 'CHANNEL' ? (
                <MessageCircle size={20} className="text-blue-600" />
              ) : (
                <Users size={20} className="text-green-600" />
              )}
              Detalhes - {selectedGroup.name}
            </h3>
            
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-xs text-gray-500 mb-1">Tipo</p>
                <p className="font-medium">{selectedGroup.type === 'CHANNEL' ? 'Canal' : 'Supergrupo'}</p>
    </div>
              <div className="bg-gray-50 p-3 rounded-lg">
                <p className="text-xs text-gray-500 mb-1">Membros</p>
                <p className="font-medium">{selectedGroup.participantCount || 0}</p>
              </div>
              <div className="bg-gray-50 p-3 rounded-lg col-span-2">
                <p className="text-xs text-gray-500 mb-1">ID do Grupo</p>
                <p className="font-medium font-mono text-sm">{selectedGroup.groupId}</p>
              </div>
            </div>

            <div className="mb-6">
              <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                <Crown size={16} className="text-yellow-600" />
                Administradores
              </h4>
              
              {loadingAdmins ? (
                <div className="flex items-center gap-2 text-gray-500 py-4">
                  <Loader size={16} className="animate-spin" />
                  Carregando administradores...
                </div>
              ) : groupAdmins.length > 0 ? (
                <div className="space-y-2">
                  {groupAdmins.map((admin, index) => (
                    <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gray-300 rounded-full flex items-center justify-center">
                          {admin.isBot ? <Bot size={14} /> : <Users size={14} />}
                        </div>
                        <div>
                          <p className="font-medium text-sm">
                            {admin.firstName} {admin.lastName}
                            {admin.username && ` (@${admin.username})`}
                          </p>
                          <p className="text-xs text-gray-500">
                            {admin.isCreator ? 'Criador' : 'Administrador'}
                            {admin.isBot && ' • Bot'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {admin.isCreator && (
                          <div className="flex items-center gap-1 px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full text-xs">
                            <Crown size={10} />
                            Criador
                          </div>
                        )}
                        {/* Botões de ação apenas para admins que não são criadores */}
                        {!admin.isCreator && (
                          <div className="flex items-center gap-1">
                            {/* Botão despromover */}
                            <button
                              onClick={() => removeAdmin(
                                selectedGroup, 
                                admin.id, 
                                `${admin.firstName} ${admin.lastName}`.trim() || admin.username || admin.id,
                                false
                              )}
                              disabled={removingAdmin === admin.id}
                              className="p-1 text-orange-600 hover:bg-orange-100 rounded transition-colors"
                              title="Despromover administrador"
                            >
                              {removingAdmin === admin.id ? (
                                <Loader size={14} className="animate-spin" />
                              ) : (
                                <UserMinus size={14} />
                              )}
                            </button>
                            
                            {/* Botão remover do grupo */}
                            <button
                              onClick={() => removeAdmin(
                                selectedGroup, 
                                admin.id, 
                                `${admin.firstName} ${admin.lastName}`.trim() || admin.username || admin.id,
                                true
                              )}
                              disabled={removingAdmin === admin.id}
                              className="p-1 text-red-600 hover:bg-red-100 rounded transition-colors"
                              title="Remover do grupo/canal"
                            >
                              {removingAdmin === admin.id ? (
                                <Loader size={14} className="animate-spin" />
                              ) : (
                                <Trash2 size={14} />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-sm py-4">Nenhum administrador encontrado</p>
              )}
            </div>
            
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setShowGroupDetailsModal(false);
                  setSelectedGroup(null);
                  setGroupAdmins([]);
                }}
                className="btn btn-secondary"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}