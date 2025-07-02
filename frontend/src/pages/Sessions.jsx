import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  MessageSquare, 
  Plus, 
  RefreshCw,
  MessageCircle,
  Settings,
  Trash2,
  Play,
  Pause,
  Copy
} from 'lucide-react';

// Modal de conexão
function ConnectSessionModal({ isOpen, onClose, onConnect }) {
  const [sessionName, setSessionName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('+55');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState(1);
  const [code, setCode] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [error, setError] = useState('');

  const handleConnect = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const response = await axios.post('/api/sessions/connect', {
        sessionName,
        phoneNumber
      });
      
      if (response.data.needsCode) {
        setSessionId(response.data.sessionId);
        setStep(2);
      }
    } catch (error) {
      setError(error.response?.data?.error || 'Erro ao conectar');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      // Obter o valor da senha 2FA
      const password = document.getElementById('password').value;
      
      await axios.post('/api/sessions/verify-code', {
        sessionId,
        code,
        password: password || undefined  // Enviar a senha apenas se preenchida
      });
      
      onConnect();
      resetAndClose();
    } catch (error) {
      if (error.response?.data?.needsPassword) {
        setError('Senha 2FA necessária. Por favor, insira sua senha de dois fatores.');
      } else {
        setError(error.response?.data?.error || 'Código inválido');
      }
    } finally {
      setLoading(false);
    }
  };

  const resetAndClose = () => {
    setSessionName('');
    setPhoneNumber('+55');
    setCode('');
    setSessionId('');
    setStep(1);
    setError('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <div className="flex items-center gap-3 mb-6">
          <MessageCircle className="text-blue-500" size={24} />
          <h3 className="text-lg font-semibold">Conectar Nova Conta Telegram</h3>
        </div>

        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 mb-4">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleConnect}>
            <div className="mb-4">
              <label htmlFor="sessionName" className="block text-sm font-medium text-gray-700 mb-1">
                Nome da Conta *
              </label>
              <input
                type="text"
                id="sessionName"
                className="input"
                placeholder="Ex: Conta Principal"
                value={sessionName}
                onChange={(e) => setSessionName(e.target.value)}
                required
              />
            </div>
            
            <div className="mb-6">
              <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700 mb-1">
                Número de Telefone *
              </label>
              <input
                type="text"
                id="phoneNumber"
                className="input"
                placeholder="+5511999999999"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                required
              />
              <p className="text-xs text-gray-500 mt-1">Inclua o código do país (Ex: +55 para Brasil)</p>
            </div>
            
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={resetAndClose}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading}
              >
                {loading ? 'Enviando...' : 'Enviar Código'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyCode}>
            <div className="mb-4 text-center">
              <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <MessageCircle className="text-primary-600" size={36} />
              </div>
              <h3 className="text-lg font-medium">Código de Verificação Enviado</h3>
              <p className="text-sm text-gray-600 mt-1">
                Verifique seu Telegram e digite o código recebido em {phoneNumber}
              </p>
            </div>
            
            <div className="mb-6">
              <input
                type="text"
                className="input text-center text-xl font-mono tracking-wider"
                placeholder="12345"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                maxLength={5}
              />
            </div>
            
            <div className="mb-4">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Senha 2FA (se habilitada)
              </label>
              <input
                type="password"
                id="password"
                className="input"
                placeholder="Sua senha de dois fatores"
              />
            </div>
            
            <div className="flex justify-end space-x-3">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setStep(1)}
              >
                Voltar
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading}
              >
                {loading ? 'Verificando...' : 'Conectar Conta'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// Componente principal
export default function Sessions() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [limitInfo, setLimitInfo] = useState({ limit: 3, used: 0 });

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const response = await axios.get('/api/sessions');
      setSessions(response.data.sessions);
      setLimitInfo({
        limit: response.data.limit,
        used: response.data.used
      });
    } catch (error) {
      console.error('Error fetching sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleSessionStatus = async (sessionId) => {
    try {
      console.log(`🎮 Alterando status da sessão ${sessionId}...`);
      const response = await axios.patch(`/api/sessions/${sessionId}/toggle-active`);
      
      // Recarregar as sessões para atualizar o status
      await fetchSessions();
      
      alert(response.data.message);
    } catch (error) {
      console.error('Erro ao alterar status da sessão:', error);
      alert(error.response?.data?.error || 'Erro ao alterar status da sessão');
    }
  };

  useEffect(() => {
    fetchSessions();
  }, []);

  const handleSessionConnect = () => {
    fetchSessions();
    setIsModalOpen(false);
  };

  const handleDisconnect = async (sessionId) => {
    try {
      await axios.post(`/api/sessions/${sessionId}/disconnect`);
      fetchSessions();
    } catch (error) {
      console.error('Error disconnecting session:', error);
    }
  };

  const handleDelete = async (sessionId) => {
    if (window.confirm('Tem certeza que deseja remover esta sessão?')) {
      try {
        await axios.delete(`/api/sessions/${sessionId}`);
        fetchSessions();
      } catch (error) {
        console.error('Error deleting session:', error);
      }
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="loading-spinner"></div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="page-header text-center">
          <h1 className="page-title flex items-center justify-center gap-3">
            <MessageSquare className="text-primary-600" size={32} />
            Sessões Telegram
          </h1>
          <p className="page-subtitle">Gerencie suas contas conectadas ao Telegram</p>
          <div className="flex justify-center space-x-3 mt-6">
            <button
              onClick={fetchSessions}
              className="btn btn-secondary inline-flex items-center gap-2"
            >
              <RefreshCw size={16} />
              Atualizar
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="btn btn-primary inline-flex items-center gap-2"
              disabled={limitInfo.used >= limitInfo.limit}
            >
              <Plus size={16} />
              Nova Sessão
            </button>
          </div>
        </div>

        {limitInfo.used >= limitInfo.limit && (
          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-2xl p-6 mb-8">
            <div className="flex items-center">
              <div className="w-10 h-10 bg-yellow-100 rounded-xl flex items-center justify-center mr-4">
                <MessageSquare className="text-yellow-600" size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-yellow-800">Limite de sessões atingido</h3>
                <p className="text-sm text-yellow-700 mt-1">
                  Você atingiu o limite de {limitInfo.limit} sessão(ões) do seu plano atual.
                  Para adicionar mais sessões, faça upgrade do seu plano.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center">
              <h2 className="text-xl font-bold text-gray-900">Sessões Ativas</h2>
              <span className="ml-4 bg-green-100 text-green-800 text-sm px-3 py-1 rounded-full font-medium">
                {sessions.filter(s => s.isActiveStatus !== false).length} ativas
              </span>
              <span className="ml-2 text-sm text-gray-500">
                de {sessions.length} total
              </span>
            </div>
          </div>
          
          {sessions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {sessions.map((session) => (
                <div 
                  key={session.id}
                  className="bg-gradient-to-br from-white to-gray-50 border border-gray-200 rounded-2xl shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden"
                >
                  <div className={`h-1 ${session.isActiveStatus !== false ? 'bg-gradient-to-r from-green-400 to-green-500' : 'bg-gradient-to-r from-gray-300 to-gray-400'}`}></div>
                  <div className="p-6">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <div className="flex items-center">
                          <h3 className="text-lg font-bold text-gray-900">{session.sessionName}</h3>
                          {session.isActiveStatus !== false && (
                            <span className="ml-3 inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                              Conectado
                            </span>
                          )}
                        </div>
                        <p className="text-gray-600 mt-1 font-medium">{session.phoneNumber}</p>
                      </div>
                      <div className="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center">
                        <MessageCircle className="text-blue-600" size={24} />
                      </div>
                    </div>
                    
                    <div className="space-y-3 text-sm mb-6">
                      <div className="flex justify-between items-center">
                        <span className="text-gray-600">Última Atividade</span>
                        <span className="font-semibold text-gray-900 text-xs">
                          {session.lastActivity ? new Date(session.lastActivity).toLocaleString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit'
                          }) : 'Nunca'}
                        </span>
                      </div>
                    </div>
                    
                    {/* Controles Principais de Play/Pause da Sessão */}
                    <div className="flex items-center justify-between mb-4 p-3 bg-gray-50 rounded-xl">
                      <div className="flex items-center gap-3">
                        <h4 className="text-sm font-semibold text-gray-700">Status da Sessão</h4>
                        <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                          session.isActiveStatus !== false 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          <div className={`w-2 h-2 rounded-full ${
                            session.isActiveStatus !== false ? 'bg-green-500' : 'bg-gray-400'
                          }`}></div>
                          {session.isActiveStatus !== false ? 'Ativa' : 'Pausada'}
                        </div>
                        
                        {/* Status de Conexão Separado */}
                        {session.isConnected && (
                          <div className="flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-blue-100 text-blue-800">
                            <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
                            Conectada
                          </div>
                        )}
                      </div>
                      
                      {/* Botão de Controle Principal */}
                      <button
                        onClick={() => toggleSessionStatus(session.id)}
                        className={`flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 ${
                          session.isActiveStatus !== false
                            ? 'text-orange-700 bg-orange-100 hover:bg-orange-200' 
                            : 'text-green-700 bg-green-100 hover:bg-green-200'
                        }`}
                        title={session.isActiveStatus !== false ? 'Pausar sessão' : 'Ativar sessão'}
                      >
                        {session.isActiveStatus !== false ? (
                          <>
                            <Pause size={16} />
                            Pausar
                          </>
                        ) : (
                          <>
                            <Play size={16} />
                            Iniciar
                          </>
                        )}
                      </button>
                    </div>
                    
                    <div className="flex justify-between items-center">
                      <button className="inline-flex items-center text-sm font-medium text-gray-700 bg-gray-100 px-4 py-2 rounded-xl hover:bg-gray-200 transition-colors">
                        <Settings size={16} className="mr-2" />
                        Configurar
                      </button>
                      
                      <div className="flex space-x-2">
                        {session.isActiveStatus !== false ? (
                          <button 
                            onClick={() => handleDisconnect(session.id)}
                            className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
                            title="Desconectar"
                          >
                            <MessageCircle size={16} />
                          </button>
                        ) : (
                          <button 
                            className="p-2 text-primary-600 hover:text-primary-700 hover:bg-primary-50 rounded-lg transition-colors"
                            title="Reconectar"
                          >
                            <MessageCircle size={16} />
                          </button>
                        )}
                        
                        <button 
                          onClick={() => handleDelete(session.id)}
                          className="p-2 text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                          title="Excluir"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <MessageSquare size={64} className="text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhuma sessão configurada</h3>
              <p className="text-gray-600 mb-6">Conecte sua primeira conta do Telegram para começar a usar a plataforma.</p>
              <button
                onClick={() => setIsModalOpen(true)}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                <Plus size={16} />
                Conectar Primeira Conta
              </button>
            </div>
          )}
        </div>

        <ConnectSessionModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          onConnect={handleSessionConnect}
        />
      </div>
    </div>
  );
} 