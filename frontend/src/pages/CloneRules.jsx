import React, { useState, useEffect, useRef } from 'react'
import { Plus, Edit2, Trash2, Play, Pause, Copy, ArrowRight, X, Search, ChevronDown } from 'lucide-react'
import axios from 'axios'

function SearchableGroupSelect({ 
  label, 
  groups = [], 
  selectedId, 
  onChange, 
  disabled = false, 
  loading = false 
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);
  
  // Fechar dropdown ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
        setSearchTerm('');
      }
    };
    
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);
  
  // Filtrar grupos com base no termo de pesquisa
  const filteredGroups = searchTerm.trim() === '' 
    ? groups // Mostrar todos os grupos quando não há termo de pesquisa
    : groups.filter(group => 
        group.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        group.id.toString().includes(searchTerm)
      );
  
  // Encontrar o grupo selecionado para exibição
  const selectedGroup = groups.find(g => g.id === selectedId);
  
  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label} *
      </label>
      
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled || loading}
        className={`w-full px-3 py-2 text-left border border-gray-300 rounded-md flex items-center justify-between ${
          disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-white cursor-pointer hover:border-blue-300'
        }`}
      >
        <span className="truncate">
          {selectedGroup 
            ? `${selectedGroup.title} (${selectedGroup.id})` 
            : loading 
              ? 'Carregando grupos...' 
              : 'Selecione um grupo'}
        </span>
        {!disabled && <ChevronDown className="w-4 h-4 text-gray-500" />}
      </button>
      
      {isOpen && (
        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg">
          <div className="p-2 border-b">
            <div className="relative">
              <Search className="absolute left-2 top-2.5 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Pesquisar grupos..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
                autoFocus
              />
            </div>
          </div>
          
          <div className="max-h-60 overflow-y-auto py-1">
            {filteredGroups.length > 0 ? (
              filteredGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => {
                    onChange(group.id);
                    setIsOpen(false);
                    setSearchTerm('');
                  }}
                  className={`w-full text-left px-3 py-2 hover:bg-blue-50 flex items-start ${
                    selectedId === group.id ? 'bg-blue-50' : ''
                  }`}
                >
                  <div>
                    <div className="font-medium">{group.title}</div>
                    <div className="text-xs text-gray-500 flex items-center gap-2">
                      <span>ID: {group.id}</span>
                      <span>•</span>
                      <span className="capitalize">{group.type}</span>
                      {group.membersCount > 0 && (
                        <>
                          <span>•</span>
                          <span>{group.membersCount} membros</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>
              ))
            ) : (
              <div className="px-3 py-2 text-gray-500 text-center">
                {loading ? 'Carregando grupos...' : 'Nenhum grupo encontrado'}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Modal para criar/editar regra de clonagem
function CloneRuleModal({ isOpen, onClose, onSave, rule = null, sessions = [], isCloning }) {
  const [activeTab, setActiveTab] = useState('basic')
  const [formData, setFormData] = useState({
    name: '',
    sourceSessionId: '',
    targetSessionId: '',
    sourceGroupId: '',
    targetGroupId: '',
    cloneMedia: true,
    delaySeconds: 0,
    substitutions: [{ find: '', replace: '', useRegex: false, caseSensitive: false }],
    // New advanced features
    filters: {
      requireMedia: false,
      requireText: false,
      requireLinks: false,
      keywords: [],
      blacklistKeywords: [],
      ignoredUsers: [],
      keywordsCaseSensitive: false,
      blacklistCaseSensitive: false,
      keywordsMatchAny: false
    },
    delayConfig: {
      type: 'fixed', // 'fixed' or 'random'
      seconds: 0,
      minSeconds: 0,
      maxSeconds: 0
    },
    messagePrefix: '',
    messageSuffix: '',
    preserveFormatting: false,
    activeHours: {
      enabled: false,
      start: 8,
      end: 22
    },
    // Additional UI state
    sourceGroups: [],
    targetGroups: [],
    loadingGroups: false,
    keywordsRawText: '',
    blacklistRawText: ''
  });

  // Inicializar formulário com os dados da regra (se estiver editando)
  useEffect(() => {
    if (rule) {
      // Parse substitutions safely
      let parsedSubstitutions = [];
      try {
        if (typeof rule.substitutions === 'string') {
          parsedSubstitutions = JSON.parse(rule.substitutions);
        } else if (Array.isArray(rule.substitutions)) {
          parsedSubstitutions = rule.substitutions;
        }
      } catch (error) {
        console.error('Error parsing substitutions:', error);
        parsedSubstitutions = [];
      }
      
      // Ensure at least one empty substitution exists
      if (parsedSubstitutions.length === 0) {
        parsedSubstitutions = [{ find: '', replace: '', useRegex: false, caseSensitive: false }];
      }
      
      // Ensure all substitutions have caseSensitive field
      parsedSubstitutions = parsedSubstitutions.map(sub => ({
        ...sub,
        caseSensitive: sub.caseSensitive || false
      }));

      setFormData({
        name: rule.name || '',
        sourceSessionId: rule.sourceSessionId || '',
        targetSessionId: rule.targetSessionId || '',
        sourceGroupId: rule.sourceGroupId || '',
        targetGroupId: rule.targetGroupId || '',
        cloneMedia: rule.cloneMedia !== undefined ? rule.cloneMedia : true,
        delaySeconds: rule.delaySeconds || 0,
        substitutions: parsedSubstitutions,
        filters: {
          requireMedia: rule.filters?.requireMedia || false,
          requireText: rule.filters?.requireText || false,
          requireLinks: rule.filters?.requireLinks || false,
          keywords: Array.isArray(rule.filters?.keywords) ? rule.filters.keywords : [],
          blacklistKeywords: Array.isArray(rule.filters?.blacklistKeywords) ? rule.filters.blacklistKeywords : [],
          ignoredUsers: Array.isArray(rule.filters?.ignoredUsers) ? rule.filters.ignoredUsers : [],
          keywordsCaseSensitive: rule.filters?.keywordsCaseSensitive || false,
          blacklistCaseSensitive: rule.filters?.blacklistCaseSensitive || false,
          keywordsMatchAny: rule.filters?.keywordsMatchAny || false
        },
        delayConfig: {
          type: rule.delayConfig?.type || 'fixed',
          seconds: rule.delayConfig?.seconds || 0,
          minSeconds: rule.delayConfig?.minSeconds || 0,
          maxSeconds: rule.delayConfig?.maxSeconds || 0
        },
        messagePrefix: rule.messagePrefix || '',
        messageSuffix: rule.messageSuffix || '',
        preserveFormatting: rule.preserveFormatting || false,
        activeHours: {
          enabled: rule.activeHours?.enabled || false,
          start: rule.activeHours?.start || 8,
          end: rule.activeHours?.end || 22
        },
        // Reset UI state
        sourceGroups: [],
        targetGroups: [],
        loadingGroups: false,
        keywordsRawText: Array.isArray(rule.filters?.keywords) && rule.filters.keywords.length > 0 
          ? rule.filters.keywords.join(', ') 
          : '',
        blacklistRawText: Array.isArray(rule.filters?.blacklistKeywords) && rule.filters.blacklistKeywords.length > 0 
          ? rule.filters.blacklistKeywords.join(', ') 
          : ''
      });

      // Carregar grupos imediatamente quando editando uma regra
      if (rule.sourceSessionId) {
        loadGroups(rule.sourceSessionId, 'source');
      }
      if (rule.targetSessionId && rule.targetSessionId !== rule.sourceSessionId) {
        loadGroups(rule.targetSessionId, 'target');
      } else if (rule.targetSessionId === rule.sourceSessionId) {
        // Se source e target são a mesma sessão, compartilhar os grupos
        loadGroups(rule.sourceSessionId, 'both');
      }
    } else {
      // Reset form for new rule
      setFormData({
        name: '',
        sourceSessionId: '',
        targetSessionId: '',
        sourceGroupId: '',
        targetGroupId: '',
        cloneMedia: true,
        delaySeconds: 0,
        substitutions: [{ find: '', replace: '', useRegex: false, caseSensitive: false }],
        filters: {
          requireMedia: false,
          requireText: false,
          requireLinks: false,
          keywords: [],
          blacklistKeywords: [],
          ignoredUsers: [],
          keywordsCaseSensitive: false,
          blacklistCaseSensitive: false,
          keywordsMatchAny: false
        },
        delayConfig: {
          type: 'fixed',
          seconds: 0,
          minSeconds: 0,
          maxSeconds: 0
        },
        messagePrefix: '',
        messageSuffix: '',
        preserveFormatting: false,
        activeHours: {
          enabled: false,
          start: 8,
          end: 22
        },
        sourceGroups: [],
        targetGroups: [],
        loadingGroups: false,
        keywordsRawText: '',
        blacklistRawText: ''
      });
      setActiveTab('basic') // Reset to first tab
    }
  }, [rule])

  // Carregar grupos quando a sessão fonte mudar
  useEffect(() => {
    if (formData.sourceSessionId) {
      loadGroups(formData.sourceSessionId, 'source');
    }
  }, [formData.sourceSessionId]);

  // Carregar grupos quando a sessão destino mudar
  useEffect(() => {
    if (formData.targetSessionId) {
      loadGroups(formData.targetSessionId, 'target');
    }
  }, [formData.targetSessionId]);

  // Função para carregar grupos de uma sessão
  const loadGroups = async (sessionId, type) => {
    try {
      setFormData(prev => ({ ...prev, loadingGroups: true }));
      const response = await axios.get(`/api/sessions/${sessionId}/groups`);
      
      if (response.data && response.data.groups) {
        if (type === 'source') {
          setFormData(prev => ({ ...prev, sourceGroups: response.data.groups || [], loadingGroups: false }));
        } else if (type === 'target') {
          setFormData(prev => ({ ...prev, targetGroups: response.data.groups || [], loadingGroups: false }));
        } else if (type === 'both') {
          // Quando source e target usam a mesma sessão
          setFormData(prev => ({ 
            ...prev, 
            sourceGroups: response.data.groups || [], 
            targetGroups: response.data.groups || [], 
            loadingGroups: false 
          }));
        }
      }
    } catch (error) {
      console.error(`Error loading ${type} groups:`, error);
      setFormData(prev => ({ ...prev, loadingGroups: false }));
      
      // Verificar se é erro de sessionData NULL que precisa de reconexão
      if (error.response?.data?.needsReconnection) {
        const sessionName = sessions.find(s => s.id === sessionId)?.sessionName || 'Sessão';
        const shouldReconnect = window.confirm(
          `⚠️ Sessão "${sessionName}" precisa ser reconectada\n\n` +
          `Os dados da sessão foram perdidos e é necessário reconectar ao Telegram.\n\n` +
          `Clique em "OK" para iniciar o processo de reconexão ou "Cancelar" para fechar.`
        );
        
        if (shouldReconnect) {
          handleForceReconnect(sessionId);
        }
      } else {
        // Outros erros
        alert(`Erro ao carregar grupos: ${error.response?.data?.error || 'Erro desconhecido'}`);
      }
    }
  }

  // Função para forçar reconexão
  const handleForceReconnect = async (sessionId) => {
    try {
      const response = await axios.post(`/api/sessions/${sessionId}/force-reconnect`);
      
      if (response.data) {
        alert(
          `✅ Processo de reconexão iniciado!\n\n` +
          `${response.data.message}\n\n` +
          `Após inserir o código, volte aqui para criar a regra.`
        );
        
        // Opcional: redirecionar para página de sessões
        // window.location.href = '/sessions';
      }
    } catch (error) {
      console.error('Error forcing reconnection:', error);
      alert(`Erro ao forçar reconexão: ${error.response?.data?.error || 'Erro desconhecido'}`);
    }
  }

  // Adicionar um novo par de substituição
  const addSubstitution = () => {
    setFormData(prev => ({
      ...prev,
      substitutions: [...(prev.substitutions || []), { find: '', replace: '', useRegex: false, caseSensitive: false }]
    }));
  }

  // Remover um par de substituição
  const removeSubstitution = (index) => {
    setFormData(prev => ({
      ...prev,
      substitutions: (prev.substitutions || []).filter((_, i) => i !== index)
    }));
  }

  // Atualizar um par de substituição
  const updateSubstitution = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      substitutions: (prev.substitutions || []).map((sub, i) =>
        i === index ? { ...sub, [field]: value } : sub
      )
    }));
  }

  // Função para capturar a última mensagem do grupo de origem
  const fetchLastMessage = async () => {
    if (!formData.sourceSessionId || !formData.sourceGroupId) {
      alert('Selecione uma sessão e um grupo de origem primeiro');
      return;
    }

    try {
      const response = await axios.get(`/api/sessions/${formData.sourceSessionId}/group/${formData.sourceGroupId}/lastmessage`);
      
      if (response.data && response.data.message) {
        setFormData(prev => ({
          ...prev,
          lastMessage: response.data.message,
          showLastMessage: true
        }));
      } else {
        alert('Nenhuma mensagem encontrada no grupo');
      }
    } catch (error) {
      console.error('Error fetching last message:', error);
      alert(`Erro ao obter última mensagem: ${error.response?.data?.error || 'Erro desconhecido'}`);
    }
  };

  // Função para usar a última mensagem como texto para encontrar
  const useLastMessageAsFindText = (index) => {
    if (!formData.lastMessage) return;
    
    const newSubstitutions = [...formData.substitutions];
    newSubstitutions[index].find = formData.lastMessage;
    setFormData(prev => ({
      ...prev,
      substitutions: newSubstitutions,
      showLastMessage: false
    }));
  };

  // Salvar a regra de clonagem
  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!formData.name || !formData.sourceSessionId || !formData.targetSessionId || !formData.sourceGroupId || !formData.targetGroupId) {
      alert('Por favor, preencha todos os campos obrigatórios')
      return
    }
    
    setFormData(prev => ({ ...prev, loading: true }));
    
    try {
      // Filtrar substituições vazias com verificação de segurança
      const substitutions = Array.isArray(formData.substitutions) ? formData.substitutions : [];
      const filteredSubstitutions = substitutions.filter(
        s => s && s.find && s.find.trim() !== '' && s.replace !== undefined
      )
      
      // Criar objeto da regra
      const ruleData = {
        name: formData.name,
        sourceSessionId: formData.sourceSessionId,
        targetSessionId: formData.targetSessionId,
        sourceGroupId: formData.sourceGroupId,
        targetGroupId: formData.targetGroupId,
        cloneMedia: formData.cloneMedia,
        delaySeconds: Number(formData.delaySeconds),
        substitutions: filteredSubstitutions,
        filters: formData.filters || {},
        delayConfig: formData.delayConfig || {},
        messagePrefix: formData.messagePrefix || '',
        messageSuffix: formData.messageSuffix || '',
        preserveFormatting: formData.preserveFormatting || false,
        activeHours: formData.activeHours || {}
        // Nota: keywordsRawText e blacklistRawText são apenas para UI, não são enviados para o backend
      }
      
      // Se estamos clonando, não passar o ID da regra original
      const ruleIdToPass = isCloning ? null : rule?.id;
      await onSave(ruleData, ruleIdToPass)
      onClose()
    } catch (error) {
      console.error('Error saving clone rule:', error)
      alert('Erro ao salvar regra de clonagem')
    } finally {
      setFormData(prev => ({ ...prev, loading: false }));
    }
  }

  // Validação em tempo real
  const isBasicTabValid = () => {
    return formData.name && formData.sourceSessionId && formData.targetSessionId && 
           formData.sourceGroupId && formData.targetGroupId
  }

  const getTabIcon = (tabName) => {
    switch(tabName) {
      case 'basic': return '⚙️'
      case 'filters': return '🔍'
      case 'timing': return '⏱️'
      case 'format': return '📝'
      default: return '📋'
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl w-full max-w-6xl h-[90vh] overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-white bg-opacity-20 rounded-xl flex items-center justify-center">
                <Copy className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">
                  {isCloning 
                    ? 'Clonar Regra de Clonagem' 
                    : rule ? 'Editar Regra de Clonagem' : 'Nova Regra de Clonagem'
                  }
                </h2>
                <p className="text-blue-100 text-sm">
                  {isCloning
                    ? 'Criando uma cópia da regra selecionada - você pode modificar qualquer configuração'
                    : rule 
                      ? 'Modifique as configurações da sua regra' 
                      : 'Configure uma nova regra para clonar mensagens automaticamente'
                  }
                </p>
                {isCloning && (
                  <div className="mt-2">
                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-green-500 bg-opacity-20 text-green-100 text-xs font-medium rounded-full">
                      <Copy className="w-3 h-3" />
                      Modo Clonagem
                    </span>
                  </div>
                )}
              </div>
            </div>
            <button 
              onClick={onClose} 
              className="w-10 h-10 bg-white bg-opacity-20 rounded-xl flex items-center justify-center hover:bg-opacity-30 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-gray-50 border-b border-gray-200 flex-shrink-0">
          <div className="flex">
            {[
              { id: 'basic', label: 'Configuração Básica', icon: '⚙️' },
              { id: 'filters', label: 'Filtros Avançados', icon: '🔍' },
              { id: 'timing', label: 'Timing & Delay', icon: '⏱️' },
              { id: 'format', label: 'Formatação', icon: '📝' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 px-6 py-4 text-sm font-medium border-b-2 transition-all duration-200 ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600 bg-white'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                <div className="flex items-center justify-center gap-2">
                  <span className="text-lg">{tab.icon}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </div>
                {tab.id === 'basic' && !isBasicTabValid() && (
                  <div className="w-2 h-2 bg-red-500 rounded-full mx-auto mt-1"></div>
                )}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {/* Content Area com scroll fixo */}
          <div className="flex-1 overflow-y-auto p-6 min-h-0">
            {/* Basic Configuration Tab */}
            {activeTab === 'basic' && (
              <div className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-sm">ℹ️</span>
                    </div>
            <div>
                      <h4 className="font-semibold text-blue-900 mb-1">Configuração Básica</h4>
                      <p className="text-blue-700 text-sm">
                        Defina o nome da regra e selecione as sessões e grupos de origem e destino para a clonagem.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Nome da regra */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                Nome da Regra *
              </label>
              <input
                type="text"
                    className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                    placeholder="Ex: Clonagem de Notícias - Canal A para Canal B"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                required
              />
                  <p className="text-xs text-gray-500 mt-2">
                    Escolha um nome descritivo para identificar facilmente esta regra
                  </p>
            </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Origem */}
                  <div className="bg-white border border-gray-200 rounded-xl p-6">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
                        <span className="text-green-600">📤</span>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900">Origem</h3>
                    </div>
                    
              <div className="space-y-4">
                <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sessão de Origem *
                  </label>
                  <select
                          className="w-full px-3 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={formData.sourceSessionId}
                    onChange={(e) => setFormData(prev => ({ ...prev, sourceSessionId: e.target.value }))}
                    required
                  >
                    <option value="">Selecione uma sessão</option>
                    {sessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.sessionName} ({session.phoneNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <SearchableGroupSelect
                  label="Grupo de Origem"
                  groups={formData.sourceGroups || []}
                  selectedId={formData.sourceGroupId}
                  onChange={(id) => setFormData(prev => ({ ...prev, sourceGroupId: id }))}
                  disabled={!formData.sourceSessionId}
                  loading={formData.loadingGroups && formData.sourceSessionId && formData.sourceGroups.length === 0}
                />
                    </div>
              </div>

                  {/* Destino */}
                  <div className="bg-white border border-gray-200 rounded-xl p-6">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                        <span className="text-blue-600">📥</span>
                      </div>
                      <h3 className="text-lg font-semibold text-gray-900">Destino</h3>
                    </div>
                    
              <div className="space-y-4">
                <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sessão de Destino *
                  </label>
                  <select
                          className="w-full px-3 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    value={formData.targetSessionId}
                    onChange={(e) => setFormData(prev => ({ ...prev, targetSessionId: e.target.value }))}
                    required
                  >
                    <option value="">Selecione uma sessão</option>
                    {sessions.map((session) => (
                      <option key={session.id} value={session.id}>
                        {session.sessionName} ({session.phoneNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <SearchableGroupSelect
                  label="Grupo de Destino"
                  groups={formData.targetGroups || []}
                  selectedId={formData.targetGroupId}
                  onChange={(id) => setFormData(prev => ({ ...prev, targetGroupId: id }))}
                  disabled={!formData.targetSessionId}
                  loading={formData.loadingGroups && formData.targetSessionId && formData.targetGroups.length === 0}
                />
                    </div>
              </div>
            </div>

                {/* Configurações básicas */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <span>🛠️</span>
                    Configurações de Clonagem
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                  Delay entre mensagens (segundos)
                </label>
                <input
                  type="number"
                        className="w-full px-3 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  min="0"
                        max="300"
                  value={formData.delaySeconds}
                  onChange={(e) => setFormData(prev => ({ ...prev, delaySeconds: e.target.value }))}
                />
                      <p className="text-xs text-gray-500 mt-1">
                        Tempo de espera entre cada mensagem clonada
                      </p>
              </div>

                    <div className="flex flex-col justify-center">
                      <label className="flex items-center cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={formData.cloneMedia}
                      onChange={(e) => setFormData(prev => ({ ...prev, cloneMedia: e.target.checked }))}
                    />
                          <div className={`w-14 h-8 rounded-full transition-colors ${formData.cloneMedia ? 'bg-blue-600' : 'bg-gray-300'}`}></div>
                          <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform shadow-sm ${formData.cloneMedia ? 'transform translate-x-6' : ''}`}></div>
                  </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-700">Clonar Mídia</div>
                          <div className="text-xs text-gray-500">Inclui fotos, vídeos e documentos</div>
                  </div>
                </label>
              </div>
            </div>
                </div>
              </div>
            )}

            {/* Filters Tab */}
            {activeTab === 'filters' && (
              <div className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-sm">🔍</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-blue-900 mb-1">Filtros Avançados</h4>
                      <p className="text-blue-700 text-sm">
                        Defina quais mensagens serão clonadas com base em palavras-chave, conteúdo e outros critérios.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Content Type Filters */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <label className="block text-sm font-medium text-gray-700 mb-3">Tipos de Conteúdo:</label>
                  <div className="space-y-2">
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.filters.requireMedia}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          filters: { ...prev.filters, requireMedia: e.target.checked }
                        }))}
                        className="mr-2"
                      />
                      <span className="text-sm">Apenas mensagens com mídia</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.filters.requireText}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          filters: { ...prev.filters, requireText: e.target.checked }
                        }))}
                        className="mr-2"
                      />
                      <span className="text-sm">Apenas mensagens com texto</span>
                    </label>
                    <label className="flex items-center">
                      <input
                        type="checkbox"
                        checked={formData.filters.requireLinks}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          filters: { ...prev.filters, requireLinks: e.target.checked }
                        }))}
                        className="mr-2"
                      />
                      <span className="text-sm">Apenas mensagens com links</span>
                    </label>
                  </div>
                </div>

                {/* Keywords Filter */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <label className="block text-sm font-medium text-gray-700 mb-3">Palavras-chave obrigatórias:</label>
                  <textarea
                    placeholder="palavra1, palavra2, palavra3&#10;Você pode usar vírgulas e quebras de linha para separar as palavras"
                    value={formData.keywordsRawText || formData.filters.keywords.join(', ')}
                    onChange={(e) => {
                      const rawText = e.target.value;
                      
                      // Permitir vírgulas, quebras de linha e pontos e vírgulas como separadores
                      const separators = /[,;\n\r]+/;
                      const keywords = rawText
                        .split(separators)
                        .map(k => k.trim())
                        .filter(k => k.length > 0);
                      
                      setFormData(prev => ({
                        ...prev,
                        keywordsRawText: rawText, // Manter o texto original
                        filters: { 
                          ...prev.filters, 
                          keywords: keywords
                        }
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm resize-vertical min-h-[60px]"
                    rows="3"
                  />
                  
                  <div className="flex flex-col space-y-2">
                    <label className="flex items-center text-xs">
                      <input
                        type="checkbox"
                        checked={formData.filters.keywordsCaseSensitive || false}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          filters: { 
                            ...prev.filters, 
                            keywordsCaseSensitive: e.target.checked 
                          }
                        }))}
                        className="mr-1"
                      />
                      Correspondência exata (maiúscula/minúscula)
                    </label>
                    
                    <label className="flex items-center text-xs">
                      <input
                        type="checkbox"
                        checked={formData.filters.keywordsMatchAny || false}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          filters: { 
                            ...prev.filters, 
                            keywordsMatchAny: e.target.checked 
                          }
                        }))}
                        className="mr-1"
                      />
                      <span className="text-blue-700">
                        Capturar se contiver <strong>qualquer uma</strong> das palavras
                      </span>
                    </label>
                    <div className="text-xs text-gray-500 ml-4">
                      {formData.filters.keywordsMatchAny 
                        ? "✓ Mensagem será capturada se contiver pelo menos UMA palavra-chave"
                        : "• Mensagem será capturada apenas se contiver TODAS as palavras-chave"
                      }
                    </div>
                  </div>
                  
                  <label className="text-sm font-medium text-gray-700">Palavras-chave bloqueadas:</label>
                  <textarea
                    placeholder="spam, bot, promotional&#10;Você pode usar vírgulas e quebras de linha para separar as palavras"
                    value={formData.blacklistRawText || formData.filters.blacklistKeywords.join(', ')}
                    onChange={(e) => {
                      const rawText = e.target.value;
                      
                      // Permitir vírgulas, quebras de linha e pontos e vírgulas como separadores
                      const separators = /[,;\n\r]+/;
                      const blacklistKeywords = rawText
                        .split(separators)
                        .map(k => k.trim())
                        .filter(k => k.length > 0);
                      
                      setFormData(prev => ({
                        ...prev,
                        blacklistRawText: rawText, // Manter o texto original
                        filters: { 
                          ...prev.filters, 
                          blacklistKeywords: blacklistKeywords
                        }
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm resize-vertical min-h-[60px]"
                    rows="3"
                  />
                  
                  <div className="flex items-center space-x-4">
                    <label className="flex items-center text-xs">
                      <input
                        type="checkbox"
                        checked={formData.filters.blacklistCaseSensitive || false}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          filters: { 
                            ...prev.filters, 
                            blacklistCaseSensitive: e.target.checked 
                          }
                        }))}
                        className="mr-1"
                      />
                      Correspondência exata (maiúscula/minúscula)
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Timing & Delay Tab */}
            {activeTab === 'timing' && (
              <div className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-sm">⏱️</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-blue-900 mb-1">Timing & Delay</h4>
                      <p className="text-blue-700 text-sm">
                        Defina o tipo de delay e o tempo de espera entre mensagens.
                      </p>
                </div>
              </div>
            </div>

                {/* Delay Type */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <label className="block text-sm font-medium text-gray-700 mb-3">Tipo de Delay</label>
                <div className="flex space-x-4">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="delayType"
                      value="fixed"
                      checked={formData.delayConfig.type === 'fixed'}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        delayConfig: { ...prev.delayConfig, type: e.target.value }
                      }))}
                      className="mr-2"
                    />
                    <span className="text-sm">Delay fixo</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="delayType"
                      value="random"
                      checked={formData.delayConfig.type === 'random'}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        delayConfig: { ...prev.delayConfig, type: e.target.value }
                      }))}
                      className="mr-2"
                    />
                    <span className="text-sm">Delay aleatório</span>
                  </label>
                  </div>
                </div>
                
                {/* Delay Configuration */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                {formData.delayConfig.type === 'fixed' ? (
                  <div className="flex items-center space-x-2">
                      <label className="text-sm text-gray-700">Segundos:</label>
                    <input
                      type="number"
                      min="0"
                      max="300"
                      value={formData.delayConfig.seconds}
                      onChange={(e) => setFormData(prev => ({
                        ...prev,
                        delayConfig: { ...prev.delayConfig, seconds: parseInt(e.target.value) || 0 }
                      }))}
                      className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                    />
                  </div>
                ) : (
                  <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                        <label className="text-sm text-gray-700">De:</label>
                      <input
                        type="number"
                        min="0"
                        max="300"
                        value={formData.delayConfig.minSeconds}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          delayConfig: { ...prev.delayConfig, minSeconds: parseInt(e.target.value) || 0 }
                        }))}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                        <span className="text-sm text-gray-700">seg</span>
                    </div>
                    <div className="flex items-center space-x-2">
                        <label className="text-sm text-gray-700">Até:</label>
                      <input
                        type="number"
                        min="0"
                        max="300"
                        value={formData.delayConfig.maxSeconds}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          delayConfig: { ...prev.delayConfig, maxSeconds: parseInt(e.target.value) || 0 }
                        }))}
                        className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                      />
                        <span className="text-sm text-gray-700">seg</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
            )}

            {/* Format Tab */}
            {activeTab === 'format' && (
              <div className="space-y-6">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-sm">📝</span>
                    </div>
                    <div>
                      <h4 className="font-semibold text-blue-900 mb-1">Formatação</h4>
                      <p className="text-blue-700 text-sm">
                        Defina o prefixo, sufixo e formatação da mensagem clonada.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Message Formatting */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Prefixo da mensagem:
                  </label>
                  <input
                    type="text"
                    placeholder="[CANAL OFICIAL] "
                    value={formData.messagePrefix}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      messagePrefix: e.target.value
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  />
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Sufixo da mensagem:
                  </label>
                  <input
                    type="text"
                    placeholder=" - via @meucanal"
                    value={formData.messageSuffix}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      messageSuffix: e.target.value
                    }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm"
                  />
                </div>
              </div>
              
              <div className="mt-4">
                <label className="flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.preserveFormatting}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      preserveFormatting: e.target.checked
                    }))}
                    className="mr-2"
                  />
                  <span className="text-sm">Preservar formatação (negrito, itálico, links)</span>
                </label>
              </div>
            </div>

                {/* Time Restrictions */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                    <span>📅</span>
                    Restrições de Horário
                  </h3>
              
              <div className="space-y-4">
                    <label className="flex items-center cursor-pointer">
                      <div className="relative">
                  <input
                    type="checkbox"
                          className="sr-only"
                    checked={formData.activeHours.enabled}
                    onChange={(e) => setFormData(prev => ({
                      ...prev,
                      activeHours: { ...prev.activeHours, enabled: e.target.checked }
                    }))}
                        />
                        <div className={`w-14 h-8 rounded-full transition-colors ${formData.activeHours.enabled ? 'bg-blue-600' : 'bg-gray-300'}`}></div>
                        <div className={`absolute left-1 top-1 bg-white w-6 h-6 rounded-full transition-transform shadow-sm ${formData.activeHours.enabled ? 'transform translate-x-6' : ''}`}></div>
                      </div>
                      <div className="ml-3">
                        <div className="text-sm font-medium text-gray-700">Ativar apenas em horários específicos</div>
                        <div className="text-xs text-gray-500">Defina um período do dia para executar a clonagem</div>
                      </div>
                </label>
                
                {formData.activeHours.enabled && (
                      <div className="bg-gray-50 rounded-xl p-4 ml-6">
                        <div className="flex items-center space-x-4">
                    <div className="flex items-center space-x-2">
                            <label className="text-sm text-gray-700 font-medium">Das:</label>
                      <select
                        value={formData.activeHours.start}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          activeHours: { ...prev.activeHours, start: parseInt(e.target.value) }
                        }))}
                              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      >
                        {Array.from({ length: 24 }, (_, i) => (
                          <option key={i} value={i}>
                            {i.toString().padStart(2, '0')}:00
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center space-x-2">
                            <label className="text-sm text-gray-700 font-medium">Às:</label>
                      <select
                        value={formData.activeHours.end}
                        onChange={(e) => setFormData(prev => ({
                          ...prev,
                          activeHours: { ...prev.activeHours, end: parseInt(e.target.value) }
                        }))}
                              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      >
                        {Array.from({ length: 24 }, (_, i) => (
                          <option key={i} value={i}>
                            {i.toString().padStart(2, '0')}:00
                          </option>
                        ))}
                      </select>
                    </div>
                        </div>
                        <p className="text-xs text-gray-500 mt-2">
                          A clonagem funcionará apenas entre {formData.activeHours.start.toString().padStart(2, '0')}:00 e {formData.activeHours.end.toString().padStart(2, '0')}:00
                        </p>
                  </div>
                )}
              </div>
            </div>

            {/* Enhanced Substitutions Section */}
                <div className="bg-white border border-gray-200 rounded-xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                      <span>🔄</span>
                      Substituições de Texto
                    </h3>
                    <span className="text-xs bg-blue-100 text-blue-600 px-3 py-1 rounded-full">
                  Suporte a {`{{data}}`}, {`{{hora}}`}, {`{{timestamp}}`}
                </span>
                  </div>
              
                  <div className="space-y-4">
              {(formData.substitutions || []).map((substitution, index) => (
                      <div key={index} className="bg-gray-50 rounded-xl p-4 border border-gray-200">
                        <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                          <div className="lg:col-span-2">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Encontrar</label>
                      <input
                        type="text"
                        placeholder="Texto a substituir"
                        value={substitution?.find || ''}
                        onChange={(e) => {
                          const newSubs = [...(formData.substitutions || [])];
                          if (newSubs[index]) {
                            newSubs[index].find = e.target.value;
                            setFormData(prev => ({ ...prev, substitutions: newSubs }));
                          }
                        }}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                          <div className="lg:col-span-2">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Substituir por</label>
                      <input
                        type="text"
                              placeholder="Novo texto"
                        value={substitution?.replace || ''}
                        onChange={(e) => {
                          const newSubs = [...(formData.substitutions || [])];
                          if (newSubs[index]) {
                            newSubs[index].replace = e.target.value;
                            setFormData(prev => ({ ...prev, substitutions: newSubs }));
                          }
                        }}
                              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                          <div className="flex flex-col justify-between">
                            <div className="space-y-2">
                        <label className="flex items-center text-xs">
                          <input
                            type="checkbox"
                            checked={substitution?.useRegex || false}
                            onChange={(e) => {
                              const newSubs = [...(formData.substitutions || [])];
                              if (newSubs[index]) {
                                newSubs[index].useRegex = e.target.checked;
                                setFormData(prev => ({ ...prev, substitutions: newSubs }));
                              }
                            }}
                            className="mr-1"
                          />
                                <span className="text-gray-600">Regex</span>
                        </label>
                      <label className="flex items-center text-xs">
                        <input
                          type="checkbox"
                          checked={substitution?.caseSensitive || false}
                          onChange={(e) => {
                            const newSubs = [...(formData.substitutions || [])];
                            if (newSubs[index]) {
                              newSubs[index].caseSensitive = e.target.checked;
                              setFormData(prev => ({ ...prev, substitutions: newSubs }));
                            }
                          }}
                          className="mr-1"
                        />
                                <span className="text-gray-600">Sensível (Aa)</span>
                      </label>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newSubs = (formData.substitutions || []).filter((_, i) => i !== index);
                                setFormData(prev => ({ ...prev, substitutions: newSubs }));
                              }}
                              className="w-8 h-8 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors mt-2 self-end flex items-center justify-center"
                              title="Remover substituição"
                            >
                              <X className="w-4 h-4" />
                            </button>
                    </div>
                  </div>
                </div>
              ))}
              
              <button
                type="button"
                onClick={addSubstitution}
                      className="w-full py-3 border-2 border-dashed border-gray-300 rounded-xl text-gray-600 hover:border-blue-400 hover:text-blue-600 transition-colors flex items-center justify-center gap-2"
              >
                      <Plus className="w-4 h-4" />
                      Adicionar Substituição
              </button>
                  </div>
                </div>
              </div>
            )}
            </div>

          {/* Footer fixo */}
          <div className="bg-gray-50 border-t border-gray-200 p-6 flex-shrink-0">
            <div className="flex items-center justify-between">
              {/* Progress Indicator */}
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <div className={`w-3 h-3 rounded-full ${isBasicTabValid() ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                <span>Configuração {isBasicTabValid() ? 'completa' : 'pendente'}</span>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                  className="px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                  className={`px-8 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
                    formData.loading || !isBasicTabValid()
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800 shadow-lg hover:shadow-xl transform hover:scale-105'
                  }`}
                  disabled={formData.loading || !isBasicTabValid()}
                >
                  {formData.loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      Salvando...
                    </>
                  ) : (
                    <>
                      {isCloning ? (
                        <>
                          <Copy className="w-4 h-4" />
                          Criar Cópia da Regra
                        </>
                      ) : rule ? (
                        <>
                          <Edit2 className="w-4 h-4" />
                          Atualizar Regra
                        </>
                      ) : (
                        <>
                          <Plus className="w-4 h-4" />
                          Criar Regra
                        </>
                      )}
                    </>
                  )}
              </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

function CloneRules() {
  const [rules, setRules] = useState([])
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingRule, setEditingRule] = useState(null)
  const [cloningRule, setCloningRule] = useState(null)

  // Carregar regras e sessões ao iniciar
  useEffect(() => {
    fetchRules()
    fetchSessions()
  }, [])

  // Carregar regras de clonagem
  const fetchRules = async () => {
    try {
      setLoading(true)
      const response = await axios.get('/api/clone')
      setRules(response.data.cloneRules || [])
    } catch (error) {
      console.error('Error fetching clone rules:', error)
    } finally {
      setLoading(false)
    }
  }

  // Carregar sessões do Telegram
  const fetchSessions = async () => {
    try {
      const response = await axios.get('/api/sessions')
      const connectedSessions = response.data.sessions.filter(s => s.isConnected) || []
      console.log('📡 Sessões carregadas:', response.data.sessions)
      console.log('✅ Sessões conectadas:', connectedSessions)
      setSessions(connectedSessions)
    } catch (error) {
      console.error('Error fetching sessions:', error)
      setSessions([])
    }
  }

  // Criar ou atualizar uma regra
  const handleSaveRule = async (ruleData, ruleId = null) => {
    try {
      // Se estamos clonando, sempre criar nova regra (ignorar ruleId)
      if (cloningRule) {
        await axios.post('/api/clone', ruleData)
      } else if (ruleId) {
        // Atualizar regra existente
        await axios.put(`/api/clone/${ruleId}`, ruleData)
      } else {
        // Criar nova regra
        await axios.post('/api/clone', ruleData)
      }
      fetchRules()
      // Reset estado de clonagem
      setCloningRule(null)
    } catch (error) {
      console.error('Error saving rule:', error)
      throw error
    }
  }

  // Abrir modal para criar regra
  const handleCreateRule = () => {
    console.log('🔄 handleCreateRule chamado')
    console.log('📊 sessions.length:', sessions.length)
    console.log('📋 sessions:', sessions)
    
    if (sessions.length === 0) {
      alert('⚠️ Você precisa ter pelo menos uma sessão conectada para criar regras de clonagem.\n\n👉 Vá para a página "Sessões" e conecte uma conta do Telegram primeiro.')
      return
    }
    
    setEditingRule(null)
    setCloningRule(null)
    setShowModal(true)
    console.log('✅ Modal deve abrir agora - showModal:', true)
  }

  // Abrir modal para editar regra
  const handleEditRule = (rule) => {
    setEditingRule(rule)
    setCloningRule(null)
    setShowModal(true)
  }

  // Nova função para clonar uma regra
  const handleCloneRule = (rule) => {
    // Criar uma cópia da regra sem o ID e com nome modificado
    const clonedRule = {
      ...rule,
      id: undefined, // Remover ID para criar nova regra
      name: `${rule.name} - Cópia`, // Adicionar sufixo ao nome
      isActive: false // Iniciar como inativa
    }
    
    setEditingRule(clonedRule)
    setCloningRule(rule) // Marcar que estamos clonando
    setShowModal(true)
  }

  // Excluir uma regra
  const handleDeleteRule = async (id) => {
    if (confirm('Tem certeza que deseja excluir esta regra?')) {
      try {
        await axios.delete(`/api/clone/${id}`)
        fetchRules()
      } catch (error) {
        console.error('Error deleting rule:', error)
        alert('Erro ao excluir regra')
      }
    }
  }

  // Alternar status da regra (ativa/inativa)
  const toggleRuleStatus = async (id) => {
    // Encontrar a regra para verificar o status atual
    const rule = rules.find(r => r.id === id);
    if (!rule) return;
    
    // Se a regra está ativa, confirmar antes de pausar
    if (rule.isActive) {
      const confirmed = window.confirm(
        `Tem certeza que deseja PAUSAR a regra "${rule.name}"?\n\n` +
        `Isso irá parar completamente a clonagem de mensagens desta regra.`
      );
      if (!confirmed) return;
    }
    
    try {
      console.log(`🔄 [Frontend] Alterando status da regra ${id} (${rule.name}) de ${rule.isActive ? 'ATIVA' : 'PAUSADA'} para ${rule.isActive ? 'PAUSADA' : 'ATIVA'}`);
      
      // Mostrar feedback visual imediato
      const button = document.querySelector(`[data-rule-id="${id}"]`);
      if (button) {
        button.disabled = true;
        button.innerHTML = rule.isActive ? '⏸️ Pausando...' : '▶️ Iniciando...';
      }
      
      // Fazer a requisição
      const response = await axios.patch(`/api/clone/${id}/toggle`);
      
      console.log(`✅ [Frontend] Resposta do servidor:`, response.data);
      
      // Aguardar um momento para garantir que o backend processou completamente
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      // Recarregar as regras para garantir sincronização
      await fetchRules();
      
      console.log(`✅ [Frontend] Status da regra ${id} alterado com sucesso!`);
      
      // Mostrar notificação de sucesso
      const newStatus = rule.isActive ? 'pausada' : 'ativada';
      alert(`✅ Regra "${rule.name}" foi ${newStatus} com sucesso!`);
      
    } catch (error) {
      console.error('❌ [Frontend] Error toggling rule status:', error);
      
      // Restaurar botão em caso de erro
      const button = document.querySelector(`[data-rule-id="${id}"]`);
      if (button) {
        button.disabled = false;
        button.innerHTML = rule.isActive ? '⏸️' : '▶️';
      }
      
      alert('❌ Erro ao alterar status da regra. Tente novamente.');
    }
  }

  // Calcular estatísticas
  const stats = {
    total: rules.length,
    active: rules.filter(rule => rule.isActive).length,
    inactive: rules.filter(rule => !rule.isActive).length,
    messagesCloned: 0 // No futuro podemos adicionar contagem de mensagens
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
      {/* Header */}
        <div className="page-header text-center">
          <h1 className="page-title flex items-center justify-center gap-3">
            <Copy className="w-10 h-10 text-primary-600" />
            Regras de Clonagem
          </h1>
          <p className="page-subtitle">Configure e gerencie suas regras de clonagem de grupos/canais</p>
          <div className="relative inline-block">
            <button
              onClick={handleCreateRule}
              className={`btn inline-flex items-center gap-2 ${
                sessions.length === 0 
                  ? 'btn-disabled cursor-not-allowed opacity-50' 
                  : 'btn-primary hover:bg-blue-700'
              }`}
              disabled={sessions.length === 0}
              title={sessions.length === 0 ? 'Você precisa ter pelo menos uma sessão conectada' : 'Criar nova regra de clonagem'}
            >
              <Plus className="w-5 h-5" />
              Nova Regra de Clonagem
            </button>
          </div>
        </div>

        {/* Warning if no sessions */}
        {sessions.length === 0 && (
          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-2xl p-6 mt-8">
            <div className="flex items-center">
              <div className="w-10 h-10 bg-yellow-100 rounded-xl flex items-center justify-center mr-4">
                <Copy className="text-yellow-600" size={20} />
              </div>
              <div>
                <h3 className="font-semibold text-yellow-800">Atenção</h3>
                <p className="text-sm text-yellow-700 mt-1">
                  Você precisa ter pelo menos uma sessão conectada para criar regras de clonagem.
                  <a href="/sessions" className="ml-1 font-medium underline hover:text-yellow-900">Ir para Sessões</a>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Total de Regras</p>
                <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
            </div>
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center">
                <Copy className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>

          <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Regras Ativas</p>
                <p className="text-3xl font-bold text-green-600">
                {stats.active}
              </p>
            </div>
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center">
                <Play className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>

          <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Regras Pausadas</p>
                <p className="text-3xl font-bold text-orange-600">
                {stats.inactive}
              </p>
            </div>
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center">
                <Pause className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* Rules List */}
      {loading ? (
        <div className="flex justify-center items-center p-12">
            <div className="loading-spinner"></div>
        </div>
      ) : rules.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {rules.map((rule) => (
            <div 
              key={rule.id} 
                className="card"
            >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex-1">
                    <div className="flex items-center">
                      <h3 className="text-lg font-semibold text-gray-900">{rule.name}</h3>
                    </div>
                    
                    {/* Informações da regra */}
                    <div className="flex items-center mt-2 text-sm text-gray-500">
                      <span className="mr-2">
                        {rule.substitutions && typeof rule.substitutions === 'string' 
                          ? `${JSON.parse(rule.substitutions).length} substituições` 
                          : `${(rule.substitutions || []).length} substituições`
                        }
                      </span>
                      <span className="mx-2">•</span>
                      <span>Delay: {rule.delaySeconds}s</span>
                      {/* Mostrar palavras-chave se existirem */}
                      {rule.filters && rule.filters.keywords && rule.filters.keywords.length > 0 && (
                        <>
                          <span className="mx-2">•</span>
                          <span className="text-blue-600">
                            {rule.filters.keywords.length} palavra{rule.filters.keywords.length > 1 ? 's' : ''}-chave
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {/* Status visual melhorado */}
                    <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
                      rule.isActive 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-gray-100 text-gray-600'
                    }`}>
                      <div className={`w-2 h-2 rounded-full ${
                        rule.isActive ? 'bg-green-500' : 'bg-gray-400'
                      }`}></div>
                      {rule.isActive ? 'Ativa' : 'Pausada'}
                    </div>
                    
                    {/* Botão Play/Pause intuitivo */}
                    <button
                      onClick={() => toggleRuleStatus(rule.id)}
                      data-rule-id={rule.id}
                      className={`p-2 rounded-xl transition-all duration-200 ${
                        rule.isActive 
                          ? 'text-orange-600 hover:bg-orange-50 hover:text-orange-700' 
                          : 'text-green-600 hover:bg-green-50 hover:text-green-700'
                      }`}
                      title={rule.isActive ? 'Pausar regra' : 'Iniciar regra'}
                    >
                      {rule.isActive ? <Pause size={18} /> : <Play size={18} />}
                    </button>
                  </div>
                </div>
                
                <div className="flex items-center mb-4">
                  <div className="flex-1">
                    <div className="text-sm text-gray-600">Origem:</div>
                    <div className="text-sm font-medium">
                      ID: <span className="text-xs bg-gray-100 px-2 py-1 rounded-lg">{rule.sourceGroupId}</span>
                    </div>
                  </div>
                  <ArrowRight className="text-gray-400 mx-2" />
                  <div className="flex-1">
                    <div className="text-sm text-gray-600">Destino:</div>
                    <div className="text-sm font-medium">
                      ID: <span className="text-xs bg-gray-100 px-2 py-1 rounded-lg">{rule.targetGroupId}</span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between mt-4">
                  <div className="flex items-center">
                    <span className="text-sm text-gray-600 mr-2">Clonar Mídia:</span>
                    <span className={rule.cloneMedia ? 'text-green-600' : 'text-gray-500'}>
                      {rule.cloneMedia ? 'Sim' : 'Não'}
                    </span>
                  </div>
                  
                  <div className="flex space-x-2">
                      <button
                        onClick={() => handleEditRule(rule)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                      title="Editar regra"
                      >
                      <Edit2 size={16} />
                      </button>
                      <button
                        onClick={() => handleCloneRule(rule)}
                        className="p-2 text-green-600 hover:bg-green-50 rounded-xl transition-colors"
                        title="Clonar regra"
                      >
                        <Copy size={16} />
                      </button>
                      <button
                        onClick={() => handleDeleteRule(rule.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                      title="Excluir regra"
                      >
                      <Trash2 size={16} />
                      </button>
                </div>
              </div>
            </div>
              ))}
        </div>
      ) : (
          <div className="card text-center py-12">
            <Copy className="mx-auto h-16 w-16 text-gray-300 mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhuma regra configurada</h3>
            <p className="text-gray-600 mb-6">
            Comece criando sua primeira regra de clonagem.
          </p>
            <button
              onClick={handleCreateRule}
              className={`btn inline-flex items-center gap-2 ${
                sessions.length === 0 
                  ? 'btn-disabled cursor-not-allowed opacity-50' 
                  : 'btn-primary hover:bg-blue-700'
              }`}
              disabled={sessions.length === 0}
              title={sessions.length === 0 ? 'Você precisa ter pelo menos uma sessão conectada' : 'Criar nova regra de clonagem'}
            >
              <Plus className="w-5 h-5" />
              Nova Regra de Clonagem
            </button>
          </div>
        )}

        {/* Modal */}
        <CloneRuleModal
          isOpen={showModal}
          onClose={() => {
            setShowModal(false)
            setCloningRule(null)
          }}
          onSave={handleSaveRule}
          rule={editingRule}
          sessions={sessions}
          isCloning={!!cloningRule}
        />
      </div>
    </div>
  )
}

export default CloneRules