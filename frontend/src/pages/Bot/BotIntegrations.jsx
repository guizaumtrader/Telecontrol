import React, { useState, useEffect } from 'react'
import { Zap, Settings, Plus, Check, X, ExternalLink, Key, Globe, Database, Webhook, Mail, ShoppingCart, CreditCard, Copy, Edit, Trash2, Play, AlertCircle, Save, Eye, EyeOff, ArrowLeft, RefreshCw, Users } from 'lucide-react'

function BotIntegrations() {
  const [activeTab, setActiveTab] = useState('active')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showTestModal, setShowTestModal] = useState(false)
  const [showMappingModal, setShowMappingModal] = useState(false)
  const [showMappingInterface, setShowMappingInterface] = useState(false)
  const [selectedWebhook, setSelectedWebhook] = useState(null)
  const [isListening, setIsListening] = useState(false)
  const [capturedData, setCapturedData] = useState(null)
  const [showSecretKey, setShowSecretKey] = useState(false)
  const [draggedField, setDraggedField] = useState(null)
  const [pollingInterval, setPollingInterval] = useState(null)
  const [listeningStartTime, setListeningStartTime] = useState(null)
  const [loading, setLoading] = useState(false)
  
  // Estado para grupos
  const [availableGroups, setAvailableGroups] = useState([])
  const [loadingGroups, setLoadingGroups] = useState(false)
  const [showGroupField, setShowGroupField] = useState(false)
  
  // Estado para criação de webhook
  const [newWebhook, setNewWebhook] = useState({
    name: '',
    generatedLink: ''
  })

  // Estado para dados de teste
  const [testData, setTestData] = useState(null)
  const [mappings, setMappings] = useState({})

  // Webhooks do banco de dados
  const [webhooks, setWebhooks] = useState([])

  // Campos da plataforma predefinidos
  const platformFields = [
    { id: 'nome', label: 'Nome', description: 'Nome completo do usuário', mappedFrom: null },
    { id: 'email', label: 'E-mail', description: 'E-mail do usuário', mappedFrom: null },
    { id: 'senha', label: 'Senha', description: 'Senha do usuário', mappedFrom: null },
    { id: 'cpf', label: 'CPF', description: 'CPF do usuário', mappedFrom: null },
    { id: 'telefone', label: 'Telefone', description: 'Telefone (ex: +55(11)999999999)', mappedFrom: null, format: 'Formato automático: +55(ddd)número' }
  ]

  // Campo de grupos (dinâmico)
  const groupField = {
    id: 'grupo',
    label: 'Grupo',
    description: 'Grupo do Telegram para adicionar o usuário',
    mappedFrom: null,
    type: 'group_selector',
    groups: availableGroups,
    canRemove: true
  }

  // Combinar campos base com campo de grupo se ativo
  const getAllPlatformFields = () => {
    const fields = [...platformFields]
    if (showGroupField) {
      fields.push(groupField)
    }
    return fields
  }

  const [mappedFields, setMappedFields] = useState(getAllPlatformFields())

  // Atualizar mappedFields quando showGroupField ou availableGroups mudarem
  useEffect(() => {
    setMappedFields(getAllPlatformFields())
  }, [showGroupField, availableGroups])

  // Carregar webhooks na inicialização
  useEffect(() => {
    loadWebhooks()
  }, [])

  // Função para carregar grupos
  const loadGroups = async () => {
    setLoadingGroups(true)
    try {
      const response = await fetch('/api/groups', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (!response.ok) {
        throw new Error('Erro ao carregar grupos')
      }

      const groups = await response.json()
      setAvailableGroups(groups)
    } catch (error) {
      console.error('Erro ao carregar grupos:', error)
      alert('Erro ao carregar grupos: ' + error.message)
    } finally {
      setLoadingGroups(false)
    }
  }

  // Função para adicionar campo de grupo
  const handleAddGroupField = async () => {
    if (!showGroupField) {
      await loadGroups()
      setShowGroupField(true)
    }
  }

  // Função para remover campo de grupo
  const handleRemoveGroupField = () => {
    setShowGroupField(false)
    // Remover qualquer mapeamento existente para o campo de grupo
    setMappings(prev => {
      const newMappings = { ...prev }
      delete newMappings.grupo
      return newMappings
    })
  }

  const loadWebhooks = async () => {
    try {
      setLoading(true)
      const response = await fetch('http://localhost:3000/api/webhooks/list')
      const result = await response.json()
      
      if (result.success) {
        const formattedWebhooks = result.webhooks.map(webhook => ({
          id: webhook.id,
          webhookId: webhook.webhookId,
          name: webhook.name,
          generatedLink: webhook.url,
          status: webhook.status.toLowerCase(),
          created: new Date(webhook.createdAt).toLocaleString(),
          lastEvent: webhook.lastEvent ? new Date(webhook.lastEvent).toLocaleString() : null,
          totalEvents: webhook.totalEvents,
          mappings: webhook.mappings || {},
          secretKey: webhook.secretKey
        }))
        setWebhooks(formattedWebhooks)
      }
    } catch (error) {
      console.error('Erro ao carregar webhooks:', error)
    } finally {
      setLoading(false)
    }
  }

  // Função para extrair webhookId da URL
  const extractWebhookId = (url) => {
    const match = url.match(/\/api\/webhooks\/receive\/([^\/]+)/)
    return match ? match[1] : null
  }

  const handleCreateWebhook = async () => {
    if (newWebhook.name) {
      try {
        setLoading(true)
        const response = await fetch('http://localhost:3000/api/webhooks/create', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ name: newWebhook.name })
        })
        
        const result = await response.json()
        
        if (result.success) {
          setNewWebhook({ name: '', generatedLink: '' })
          setShowCreateModal(false)
          await loadWebhooks() // Recarregar lista
        } else {
          console.error('Erro ao criar webhook:', result.error)
        }
      } catch (error) {
        console.error('Erro ao criar webhook:', error)
      } finally {
        setLoading(false)
      }
    }
  }

  const handleNameChange = (name) => {
    const generatedLink = name.trim() ? `http://localhost:3000/api/webhooks/receive/[gerado-automaticamente]` : ''
    setNewWebhook({ name, generatedLink })
  }

  const handleTestWebhook = async (webhook) => {
    setSelectedWebhook(webhook)
    
    try {
      // Buscar dados reais do webhook
      const webhookId = extractWebhookId(webhook.generatedLink)
      if (!webhookId) {
        console.error('Não foi possível extrair o ID do webhook da URL')
        return
      }

      const response = await fetch(`http://localhost:3000/api/webhooks/data/${webhookId}/latest`)
      const result = await response.json()
      
      if (result.success && result.payload) {
        setTestData(result.payload.data)
        setShowTestModal(true)
        console.log('Dados de teste carregados:', result.payload.data)
      } else {
        // Se não há dados, mostrar instruções
        setTestData(null)
        setShowTestModal(true)
        console.log('Nenhum dado encontrado para o webhook')
      }
    } catch (error) {
      console.error('Erro ao buscar dados de teste:', error)
      setTestData(null)
      setShowTestModal(true)
    }
  }

  const handleStartMapping = () => {
    setShowTestModal(false)
    setShowMappingModal(true)
    
    // Resetar mapeamentos para o estado inicial incluindo campo de grupo se ativo
    const fieldsToMap = getAllPlatformFields().map(field => ({ ...field, mappedFrom: null }))
    setMappedFields(fieldsToMap)
    setMappings({})
  }

  const handleOpenMappingInterface = (webhook) => {
    setSelectedWebhook(webhook)
    setShowMappingInterface(true)
    setMappings(webhook.mappings || {})
  }

  const handleStartListening = async () => {
    if (!selectedWebhook) return
    
    setIsListening(true)
    setCapturedData(null)
    setListeningStartTime(Date.now())
    
    const webhookId = extractWebhookId(selectedWebhook.generatedLink)
    if (!webhookId) {
      console.error('Não foi possível extrair o ID do webhook')
      setIsListening(false)
      return
    }

    // Limpar dados anteriores do webhook
    try {
      await fetch(`http://localhost:3000/api/webhooks/data/${webhookId}`, {
        method: 'DELETE'
      })
      console.log('Dados anteriores limpos')
    } catch (error) {
      console.error('Erro ao limpar dados anteriores:', error)
    }

    // Iniciar polling para verificar novos dados
    const pollForData = async () => {
      try {
        const response = await fetch(`http://localhost:3000/api/webhooks/data/${webhookId}/latest`)
        const result = await response.json()
        
        if (result.success && result.payload) {
          // Verificar se o payload é novo (após o início da escuta)
          const payloadTime = new Date(result.payload.timestamp).getTime()
          if (payloadTime >= listeningStartTime) {
            console.log('Novos dados capturados:', result.payload.data)
            setCapturedData(result.payload.data)
            setIsListening(false)
            if (pollingInterval) {
              clearInterval(pollingInterval)
              setPollingInterval(null)
            }
            return
          }
        }
      } catch (error) {
        console.error('Erro ao fazer polling dos dados:', error)
      }
    }

    // Verificar a cada 2 segundos por 30 segundos
    const interval = setInterval(pollForData, 2000)
    setPollingInterval(interval)
    
    // Timeout após 30 segundos
    setTimeout(() => {
      if (interval) {
        clearInterval(interval)
        setPollingInterval(null)
      }
      setIsListening(false)
      console.log('Timeout: Nenhum dado recebido em 30 segundos')
    }, 30000)
  }

  // Limpar polling quando componente for desmontado
  useEffect(() => {
    return () => {
      if (pollingInterval) {
        clearInterval(pollingInterval)
      }
    }
  }, [pollingInterval])

  const handleMappingChange = (jsonPath, variableName) => {
    setMappings(prev => ({
      ...prev,
      [jsonPath]: variableName
    }))
  }

  const saveMappings = async () => {
    try {
      // Converter mapeamentos do formato drag & drop para o formato original
      const finalMappings = {}
      mappedFields.forEach(field => {
        if (field.mappedFrom) {
          finalMappings[field.mappedFrom] = field.id
        }
      })

      const webhookId = extractWebhookId(selectedWebhook.generatedLink)
      if (!webhookId) {
        console.error('Não foi possível extrair o ID do webhook')
        return
      }

      const response = await fetch(`http://localhost:3000/api/webhooks/${webhookId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          mappings: finalMappings,
          status: 'ACTIVE'
        })
      })

      const result = await response.json()
      
      if (result.success) {
        setShowMappingModal(false)
        setShowMappingInterface(false)
        setSelectedWebhook(null)
        await loadWebhooks() // Recarregar lista
      } else {
        console.error('Erro ao salvar mapeamentos:', result.error)
      }
    } catch (error) {
      console.error('Erro ao salvar mapeamentos:', error)
    }
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    // Aqui você pode adicionar uma notificação de sucesso
  }

  const getJsonPaths = (obj, prefix = '') => {
    let paths = []
    for (const key in obj) {
      const newPath = prefix ? `${prefix}.${key}` : key
      if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
        paths = paths.concat(getJsonPaths(obj[key], newPath))
      } else {
        paths.push({
          path: newPath,
          value: obj[key],
          type: typeof obj[key]
        })
      }
    }
    return paths
  }

  const jsonPaths = (testData || capturedData) ? getJsonPaths(testData || capturedData) : []

  const handleEditWebhook = (webhook) => {
    // Funcionalidade de edição será implementada
    console.log('Editar webhook:', webhook)
  }

  const handleDeleteWebhook = async (webhook) => {
    if (confirm('Tem certeza que deseja excluir este webhook?')) {
      try {
        const webhookId = extractWebhookId(webhook.generatedLink)
        if (!webhookId) {
          console.error('Não foi possível extrair o ID do webhook')
          return
        }

        const response = await fetch(`http://localhost:3000/api/webhooks/${webhookId}`, {
          method: 'DELETE'
        })

        const result = await response.json()
        
        if (result.success) {
          await loadWebhooks() // Recarregar lista
        } else {
          console.error('Erro ao deletar webhook:', result.error)
        }
      } catch (error) {
        console.error('Erro ao deletar webhook:', error)
      }
    }
  }

  // Funções de Drag & Drop
  const handleDragStart = (e, field) => {
    setDraggedField(field)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleDrop = (e, targetField) => {
    e.preventDefault()
    if (draggedField) {
      // Atualizar mapeamentos
      setMappedFields(prev => prev.map(field => {
        if (field.id === targetField.id) {
          return { ...field, mappedFrom: draggedField.path }
        }
        // Remover mapeamento anterior se existir
        if (field.mappedFrom === draggedField.path) {
          return { ...field, mappedFrom: null }
        }
        return field
      }))
      setDraggedField(null)
    }
  }

  const handleRemoveMapping = (fieldId) => {
    setMappedFields(prev => prev.map(field => 
      field.id === fieldId ? { ...field, mappedFrom: null } : field
    ))
  }

  // Interface de Mapeamento Principal
  if (showMappingInterface && selectedWebhook) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50">
        <div className="max-w-7xl mx-auto p-6">
          {/* Header */}
          <div className="flex items-center gap-4 mb-8">
            <button 
              onClick={() => setShowMappingInterface(false)}
              className="flex items-center gap-2 text-gray-600 hover:text-gray-900 transition-colors px-3 py-2 rounded-lg hover:bg-white shadow-sm border border-gray-200"
            >
              <ArrowLeft size={20} />
              Voltar
            </button>
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center shadow-lg">
                <Webhook className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">{selectedWebhook.name}</h1>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`px-3 py-1 rounded-full text-sm font-medium shadow-sm ${
                    selectedWebhook.status === 'active' 
                      ? 'bg-green-100 text-green-800 border border-green-200' 
                      : 'bg-amber-100 text-amber-800 border border-amber-200'
                  }`}>
                    {selectedWebhook.status === 'active' ? '✓ Ativo' : '⏳ Pendente'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Seção Configurações */}
            <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-100">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-gradient-to-br from-gray-500 to-gray-600 rounded-xl flex items-center justify-center">
                  <Settings className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-xl font-bold text-gray-900">Configurações</h2>
              </div>

              <div className="space-y-8">
                {/* URL do Webhook */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    URL do Webhook
                  </label>
                  <div className="relative">
                    <div className="flex items-center bg-gray-50 border-2 border-gray-200 rounded-xl p-4 hover:border-blue-300 transition-colors">
                      <div className="flex-1 pr-4">
                        <p className="text-sm font-mono text-gray-800 break-all leading-relaxed">
                          {selectedWebhook.generatedLink}
                        </p>
                      </div>
                      <button 
                        onClick={() => copyToClipboard(selectedWebhook.generatedLink)}
                        className="group flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg transform hover:scale-105 font-medium text-sm"
                        title="Copiar URL do webhook"
                      >
                        <Copy size={16} className="group-hover:scale-110 transition-transform" />
                        <span className="hidden sm:inline">Copiar</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                    <Globe size={12} />
                    Cole esta URL na sua plataforma externa para receber eventos
                  </p>
                </div>

                {/* Secret Key */}
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Chave Secreta
                  </label>
                  <div className="relative">
                    <div className="flex items-center bg-gray-50 border-2 border-gray-200 rounded-xl p-4 hover:border-blue-300 transition-colors">
                      <div className="flex-1 pr-4">
                        <p className="text-sm font-mono text-gray-800 break-all leading-relaxed">
                          {showSecretKey ? selectedWebhook.secretKey : '•'.repeat(40)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => setShowSecretKey(!showSecretKey)}
                          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
                          title={showSecretKey ? "Ocultar chave" : "Mostrar chave"}
                        >
                          {showSecretKey ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                        <button 
                          onClick={() => copyToClipboard(selectedWebhook.secretKey)}
                          className="group flex items-center gap-2 bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-lg transition-all duration-200 shadow-md hover:shadow-lg transform hover:scale-105 font-medium text-sm"
                          title="Copiar chave secreta"
                        >
                          <Copy size={16} className="group-hover:scale-110 transition-transform" />
                          <span className="hidden sm:inline">Copiar</span>
                        </button>
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                    <Key size={12} />
                    Use esta chave para validar a autenticidade dos dados recebidos
                  </p>
                </div>

                {/* Aguardar Dados */}
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 border border-blue-200">
                  <h3 className="text-lg font-bold text-blue-900 mb-4 flex items-center gap-2">
                    <RefreshCw size={18} />
                    Capturar Dados da Plataforma
                  </h3>
                  
                  {isListening && (
                    <div className="bg-blue-100 border border-blue-300 rounded-xl p-4 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="animate-spin">
                          <RefreshCw size={20} className="text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-blue-900">Aguardando dados em tempo real...</p>
                          <p className="text-sm text-blue-700">Faça uma ação na sua plataforma externa</p>
                        </div>
                      </div>
                    </div>
                  )}

                  {!isListening && !capturedData && (
                    <div className="bg-white border border-blue-200 rounded-xl p-4 mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                        <div>
                          <p className="font-medium text-gray-900">Sistema pronto para receber dados</p>
                          <p className="text-sm text-gray-600">Clique no botão abaixo para iniciar a escuta</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <button 
                    onClick={handleStartListening}
                    disabled={isListening}
                    className="w-full bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-gray-400 disabled:to-gray-500 text-white font-semibold py-4 px-6 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-[1.02] disabled:transform-none disabled:cursor-not-allowed flex items-center justify-center gap-3"
                  >
                    <RefreshCw size={20} className={isListening ? 'animate-spin' : ''} />
                    {isListening ? 'Aguardando dados...' : 'Iniciar Captura de Dados'}
                  </button>
                  
                  <div className="mt-4 text-xs text-blue-700 space-y-1">
                    <p>💡 <strong>Dica:</strong> Após clicar no botão, você tem 30 segundos para gerar um evento na sua plataforma</p>
                    <p>🔄 O sistema detectará automaticamente quando novos dados chegarem</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Seção Sistema de Mapeamento */}
            <div className="bg-white rounded-2xl p-8 shadow-lg border border-gray-100">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-10 h-10 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center">
                  <Database className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-xl font-bold text-gray-900">Sistema de Mapeamento</h2>
              </div>

              {!capturedData ? (
                <div className="text-center py-12">
                  <div className="w-20 h-20 bg-gradient-to-br from-gray-100 to-gray-200 rounded-2xl flex items-center justify-center mx-auto mb-6">
                    <div className="text-4xl text-gray-400">⟨⟩</div>
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">Nenhum payload capturado</h3>
                  <p className="text-gray-600 mb-8 max-w-md mx-auto leading-relaxed">
                    Configure sua plataforma externa para enviar dados para este webhook e inicie a captura de dados.
                  </p>
                  
                  <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-6 text-left border border-blue-200">
                    <h4 className="font-bold text-blue-900 mb-4 flex items-center gap-2">
                      <span className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm">?</span>
                      Como capturar dados REAIS:
                    </h4>
                    <div className="space-y-3">
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">1</span>
                        <div>
                          <p className="font-medium text-blue-900">Copie a URL do webhook</p>
                          <p className="text-sm text-blue-700">Use o botão "Copiar" na seção de configurações</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">2</span>
                        <div>
                          <p className="font-medium text-blue-900">Configure sua plataforma</p>
                          <p className="text-sm text-blue-700">Hotmart, Monetizze, Eduzz, etc. para enviar dados para esta URL</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">3</span>
                        <div>
                          <p className="font-medium text-blue-900">Inicie a captura</p>
                          <p className="text-sm text-blue-700">Clique em "Iniciar Captura de Dados" para entrar em modo de escuta</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 bg-blue-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">4</span>
                        <div>
                          <p className="font-medium text-blue-900">Gere um evento</p>
                          <p className="text-sm text-blue-700">Faça uma venda, cadastro ou qualquer ação que dispare o webhook</p>
                        </div>
                      </div>
                      <div className="flex items-start gap-3">
                        <span className="w-7 h-7 bg-green-600 text-white rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0 mt-0.5">✓</span>
                        <div>
                          <p className="font-medium text-green-900">Dados capturados!</p>
                          <p className="text-sm text-green-700">Os dados REAIS serão exibidos aqui automaticamente</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-6">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
                        <Check className="w-5 h-5 text-white" />
                      </div>
                      <h4 className="text-green-900 font-bold text-lg">Dados REAIS Capturados com Sucesso!</h4>
                    </div>
                    <p className="text-green-800 ml-11">
                      <strong>{jsonPaths.length} campos</strong> detectados. Arraste os campos do JSON para os campos da plataforma para criar os mapeamentos.
                    </p>
                  </div>

                  {/* Área de Mapeamento com Drag & Drop */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Campos do JSON Recebido */}
                    <div className="overflow-hidden">
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-6 h-6 bg-orange-500 rounded-lg flex items-center justify-center">
                          <span className="text-white text-xs font-bold">J</span>
                        </div>
                        <h4 className="font-bold text-gray-900 uppercase tracking-wide text-sm">CAMPOS DO JSON RECEBIDO</h4>
                      </div>
                      <div className="space-y-3 max-h-96 overflow-y-auto bg-gray-50 rounded-xl p-4 border-2 border-gray-200">
                        {jsonPaths.map((field) => (
                          <div
                            key={field.path}
                            draggable
                            onDragStart={(e) => handleDragStart(e, field)}
                            className="bg-white border-2 border-gray-200 rounded-xl p-4 cursor-move hover:border-orange-300 hover:shadow-md transition-all duration-200 transform hover:scale-[1.02] relative overflow-hidden"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0 pr-3">
                                <p className="font-mono text-sm text-gray-900 font-bold mb-1 break-all">{field.path}</p>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className={`px-2 py-1 rounded-md text-xs font-medium flex-shrink-0 ${
                                    field.type === 'string' ? 'bg-blue-100 text-blue-800' :
                                    field.type === 'number' ? 'bg-green-100 text-green-800' :
                                    'bg-gray-100 text-gray-800'
                                  }`}>
                                    {field.type}
                                  </span>
                                  <span className="text-xs text-gray-600 bg-gray-100 px-2 py-1 rounded break-all min-w-0">
                                    "{String(field.value).length > 25 ? String(field.value).substring(0, 25) + '...' : String(field.value)}"
                                  </span>
                                </div>
                              </div>
                              <div className="text-orange-400 text-xl flex-shrink-0">⋮⋮</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Campos da Plataforma */}
                    <div className="overflow-hidden">
                      <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-3 flex-1">
                          <div className="w-8 h-8 bg-blue-500 rounded-xl flex items-center justify-center">
                            <span className="text-white text-sm font-bold">P</span>
                          </div>
                          <h4 className="font-bold text-gray-900 uppercase tracking-wide">CAMPOS DA PLATAFORMA</h4>
                        </div>
                        {!showGroupField && (
                          <button
                            onClick={handleAddGroupField}
                            disabled={loadingGroups}
                            className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-xs px-2 py-1.5 rounded-lg flex items-center gap-1 transition-colors shadow-sm ml-2"
                            title="Adicionar campo de grupo"
                          >
                            <Users size={12} />
                            <span className="whitespace-nowrap">{loadingGroups ? 'Carregando...' : 'Adicionar'}</span>
                          </button>
                        )}
                      </div>
                      <div className="space-y-4 bg-blue-50 rounded-xl p-4 border-2 border-blue-200 overflow-hidden">
                        {mappedFields.map((field) => (
                          <div
                            key={field.id}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, field)}
                            className={`border-2 border-dashed rounded-xl p-4 min-h-[90px] transition-all duration-200 overflow-hidden ${
                              field.mappedFrom 
                                ? 'border-blue-500 bg-blue-100 shadow-md' 
                                : 'border-blue-300 hover:border-blue-400 bg-white hover:shadow-sm'
                            }`}
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-2">
                                  <p className="font-bold text-gray-900 truncate">{field.label}</p>
                                  {field.canRemove && (
                                    <button
                                      onClick={handleRemoveGroupField}
                                      className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1 rounded transition-colors flex-shrink-0"
                                      title="Remover campo"
                                    >
                                      <X size={14} />
                                    </button>
                                  )}
                                </div>
                                <p className="text-sm text-gray-600 mb-3">{field.description}</p>
                                
                                {/* Mostrar dropdown para campo de grupo */}
                                {field.type === 'group_selector' && field.groups && field.groups.length > 0 && (
                                  <div className="mb-3">
                                    <select 
                                      className="w-full text-sm border-2 border-gray-300 rounded-lg px-3 py-2 bg-white focus:border-blue-500 focus:outline-none"
                                      defaultValue=""
                                    >
                                      <option value="">Selecione um grupo...</option>
                                      {field.groups.map(group => (
                                        <option key={group.id} value={group.id}>
                                          {group.name} ({group.type === 'GROUP' ? 'Grupo' : 'Canal'})
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )}
                                
                                {field.format && (
                                  <p className="text-xs text-blue-700 bg-blue-50 px-2 py-1 rounded mb-2">{field.format}</p>
                                )}
                                {field.mappedFrom && (
                                  <div className="flex items-center gap-2">
                                    <span className="bg-blue-600 text-white px-3 py-1 rounded-lg text-xs font-mono font-bold border shadow-sm break-all">
                                      {field.mappedFrom.length > 20 ? field.mappedFrom.substring(0, 20) + '...' : field.mappedFrom}
                                    </span>
                                    <button
                                      onClick={() => handleRemoveMapping(field.id)}
                                      className="text-red-500 hover:text-red-700 hover:bg-red-50 p-1 rounded transition-colors flex-shrink-0"
                                      title="Remover mapeamento"
                                    >
                                      <X size={14} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <button 
                    onClick={saveMappings}
                    className="w-full bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-bold py-4 px-6 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-[1.02] flex items-center justify-center gap-3"
                  >
                    <Save size={20} />
                    Salvar Mapeamentos e Ativar Webhook
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <Webhook className="w-10 h-10 text-primary-600" />
              Webhooks
            </h1>
            <p className="page-subtitle">Configure webhooks para integrar com plataformas externas de vendas</p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Webhooks Ativos</p>
                  <p className="text-2xl font-bold text-gray-900">{webhooks.filter(w => w.status === 'active').length}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                  <Check className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>

            <div className="card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total Configurados</p>
                  <p className="text-2xl font-bold text-gray-900">{webhooks.length}</p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                  <Webhook className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Eventos Hoje</p>
                  <p className="text-2xl font-bold text-gray-900">{webhooks.reduce((total, w) => total + (w.totalEvents || 0), 0)}</p>
                </div>
                <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                  <Zap className="w-6 h-6 text-purple-600" />
                </div>
              </div>
            </div>

            <div className="card p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Taxa de Sucesso</p>
                  <p className="text-2xl font-bold text-gray-900">{webhooks.length > 0 ? '98.5%' : '0%'}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                  <Check className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="card">
            <div className="border-b border-gray-200 p-6">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-semibold text-gray-900">Meus Webhooks</h3>
                <button 
                  onClick={() => setShowCreateModal(true)}
                  className="btn-primary flex items-center gap-2"
                  disabled={loading}
                >
                  <Plus size={16} />
                  {loading ? 'Carregando...' : 'Novo Webhook'}
                </button>
              </div>
            </div>

            <div className="p-6">
              {loading ? (
                <div className="text-center py-12">
                  <RefreshCw size={32} className="text-gray-300 mx-auto mb-4 animate-spin" />
                  <p className="text-gray-600">Carregando webhooks...</p>
                </div>
              ) : webhooks.length === 0 ? (
                <div className="text-center py-12">
                  <Webhook size={64} className="text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhum webhook configurado</h3>
                  <p className="text-gray-600 mb-4">
                    Crie seu primeiro webhook para integrar com plataformas externas.
                  </p>
                  <button 
                    onClick={() => setShowCreateModal(true)}
                    className="btn-primary"
                  >
                    Criar Primeiro Webhook
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {webhooks.map((webhook) => (
                    <div key={webhook.id} className="border border-gray-200 rounded-xl p-6 hover:shadow-sm transition-shadow">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h4 className="font-semibold text-gray-900">{webhook.name}</h4>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium flex items-center gap-1 ${
                              webhook.status === 'active' ? 'bg-green-100 text-green-800' :
                              webhook.status === 'pending' ? 'bg-yellow-100 text-yellow-800' :
                              'bg-red-100 text-red-800'
                            }`}>
                              {webhook.status === 'active' ? <Check size={12} /> : 
                               webhook.status === 'pending' ? <AlertCircle size={12} /> : <X size={12} />}
                              {webhook.status === 'active' ? 'Ativo' : 
                               webhook.status === 'pending' ? 'Configuração Pendente' : 'Erro'}
                            </span>
                          </div>
                          
                          <div className="grid grid-cols-1 gap-4 text-sm mb-4">
                            <div>
                              <span className="font-medium text-gray-700">Link do Webhook:</span>
                              <div className="flex items-center gap-2">
                                <p className="text-gray-600 break-all flex-1 bg-gray-50 border border-gray-200 rounded px-3 py-2 font-mono text-xs">{webhook.generatedLink}</p>
                                <button 
                                  onClick={() => copyToClipboard(webhook.generatedLink)}
                                  className="text-blue-600 hover:text-blue-800 flex-shrink-0"
                                  title="Copiar link"
                                >
                                  <Copy size={16} />
                                </button>
                              </div>
                              <p className="text-xs text-gray-500 mt-1">
                                Cole este link na sua plataforma externa para receber eventos
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                            <div>
                              <span className="font-medium text-gray-700">Criado em:</span>
                              <p className="text-gray-600">{webhook.created}</p>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Último evento:</span>
                              <p className="text-gray-600">{webhook.lastEvent || 'Nenhum'}</p>
                            </div>
                            <div>
                              <span className="font-medium text-gray-700">Total de eventos:</span>
                              <p className="text-gray-600">{webhook.totalEvents}</p>
                            </div>
                          </div>

                          {Object.keys(webhook.mappings).length > 0 && (
                            <div className="mt-4">
                              <span className="font-medium text-gray-700 text-sm">Mapeamentos configurados:</span>
                              <div className="mt-2 flex flex-wrap gap-2">
                                {Object.entries(webhook.mappings).map(([jsonPath, variable]) => (
                                  <span key={jsonPath} className="bg-blue-50 text-blue-700 px-2 py-1 rounded text-xs">
                                    {jsonPath} → {variable}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                        
                        <div className="flex gap-2 ml-4">
                          <button 
                            onClick={() => handleOpenMappingInterface(webhook)}
                            className="btn-primary text-sm px-3 py-2 flex items-center gap-2"
                            title="Configurar mapeamento"
                          >
                            <Settings size={16} />
                            Configurar
                          </button>
                          <button 
                            onClick={() => handleTestWebhook(webhook)}
                            className="btn-outline text-sm px-3 py-2 flex items-center gap-2"
                            title="Testar webhook"
                          >
                            <Play size={16} />
                            Testar
                          </button>
                          <button 
                            onClick={() => handleEditWebhook(webhook)}
                            className="btn-outline text-sm px-3 py-2"
                            title="Editar webhook"
                          >
                            <Edit size={16} />
                          </button>
                          <button 
                            onClick={() => handleDeleteWebhook(webhook)}
                            className="btn-outline text-red-600 border-red-200 hover:bg-red-50 px-3 py-2"
                            title="Excluir webhook"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Info Card */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                <Key className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-blue-900 mb-1">Como usar os Webhooks</h4>
                <p className="text-blue-700 text-sm">
                  1. Crie um novo webhook informando apenas o nome<br/>
                  2. Copie o link gerado automaticamente<br/>
                  3. Cole este link na sua plataforma externa (Hotmart, Eduzz, etc.)<br/>
                  4. Envie um evento de teste da plataforma externa<br/>
                  5. Configure o mapeamento dos campos recebidos<br/>
                  6. Seu webhook estará ativo e pronto para receber eventos!
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Criar Webhook */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Criar Novo Webhook</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome do Webhook *
                </label>
                <input
                  type="text"
                  value={newWebhook.name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="input w-full"
                  placeholder="Ex: Sistema de Vendas Principal"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Nome para identificar este webhook internamente
                </p>
              </div>

              {newWebhook.generatedLink && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Link do Webhook (será gerado automaticamente)
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                      <p className="text-xs font-mono text-gray-700 break-all">{newWebhook.generatedLink}</p>
                    </div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    O link real será gerado após a criação
                  </p>
                </div>
              )}
            </div>
            
            <div className="flex gap-3 mt-6">
              <button 
                onClick={() => {
                  setShowCreateModal(false)
                  setNewWebhook({ name: '', generatedLink: '' })
                }}
                className="btn-outline flex-1"
                disabled={loading}
              >
                Cancelar
              </button>
              <button 
                onClick={handleCreateWebhook}
                disabled={!newWebhook.name || loading}
                className="btn-primary flex-1 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Criando...' : 'Criar Webhook'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Dados de Teste */}
      {showTestModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-4xl max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              Dados do Webhook - {selectedWebhook?.name}
            </h3>
            
            {testData ? (
              <div className="mb-4">
                <p className="text-sm text-gray-600 mb-2">
                  Últimos dados JSON recebidos pelo webhook:
                </p>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 overflow-x-auto">
                  <pre className="text-sm text-gray-800">
                    {JSON.stringify(testData, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="mb-4">
                <div className="text-center py-8">
                  <Webhook size={48} className="text-gray-300 mx-auto mb-4" />
                  <h4 className="text-lg font-semibold text-gray-900 mb-2">Nenhum dado recebido ainda</h4>
                  <p className="text-gray-600 mb-4">
                    Este webhook ainda não recebeu nenhum dado. Configure sua plataforma externa para enviar dados para a URL do webhook.
                  </p>
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-left">
                    <h5 className="font-medium text-blue-900 mb-2">Como enviar dados para o webhook:</h5>
                    <ol className="text-sm text-blue-800 space-y-1">
                      <li>1. Acesse sua plataforma (Hotmart, Monetizze, etc.)</li>
                      <li>2. Configure o postback/webhook com a URL gerada</li>
                      <li>3. Faça uma venda de teste ou ação que dispare o webhook</li>
                      <li>4. Os dados aparecerão aqui automaticamente</li>
                    </ol>
                  </div>
                </div>
              </div>
            )}
            
            <div className="flex gap-3">
              <button 
                onClick={() => setShowTestModal(false)}
                className="btn-outline"
              >
                Fechar
              </button>
              {testData && (
                <button 
                  onClick={handleStartMapping}
                  className="btn-primary"
                >
                  Configurar Mapeamento
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Mapeamento de Campos */}
      {showMappingModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-8 w-full max-w-7xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center gap-4 mb-6">
              <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl flex items-center justify-center">
                <Database className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-gray-900">
                  Mapeamento de Campos
                </h3>
                <p className="text-gray-600">{selectedWebhook?.name}</p>
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 mb-8">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                  <span className="text-white text-sm font-bold">?</span>
                </div>
                <div>
                  <h4 className="font-bold text-blue-900 mb-2">Como fazer o mapeamento:</h4>
                  <p className="text-blue-800 text-sm leading-relaxed">
                    <strong>Arraste</strong> os campos do JSON (lado esquerdo) para os campos da plataforma (lado direito) para criar as conexões. 
                    Cada campo da plataforma pode receber apenas um campo do JSON.
                  </p>
                </div>
              </div>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
              {/* Campos do JSON Recebido */}
              <div>
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-8 h-8 bg-orange-500 rounded-xl flex items-center justify-center">
                    <span className="text-white text-sm font-bold">J</span>
                  </div>
                  <h4 className="font-bold text-gray-900 uppercase tracking-wide">CAMPOS DO JSON RECEBIDO</h4>
                </div>
                <div className="space-y-4 max-h-96 overflow-y-auto bg-gray-50 rounded-2xl p-6 border-2 border-gray-200">
                  {jsonPaths.map((field) => (
                    <div
                      key={field.path}
                      draggable
                      onDragStart={(e) => handleDragStart(e, field)}
                      className="bg-white border-2 border-gray-200 rounded-xl p-4 cursor-move hover:border-orange-300 hover:shadow-lg transition-all duration-200 transform hover:scale-[1.02] relative overflow-hidden"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0 pr-3">
                          <p className="font-mono text-sm text-gray-900 font-bold mb-2">{field.path}</p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-1 rounded-md text-xs font-medium flex-shrink-0 ${
                              field.type === 'string' ? 'bg-blue-100 text-blue-800' :
                              field.type === 'number' ? 'bg-green-100 text-green-800' :
                              'bg-gray-100 text-gray-800'
                            }`}>
                              {field.type}
                            </span>
                            <span className="text-xs text-gray-600 bg-gray-100 px-2 py-1 rounded break-all min-w-0">
                              "{String(field.value).length > 25 ? String(field.value).substring(0, 25) + '...' : String(field.value)}"
                            </span>
                          </div>
                        </div>
                        <div className="text-orange-400 text-2xl ml-3 flex-shrink-0">⋮⋮</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Campos da Plataforma */}
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-8 h-8 bg-blue-500 rounded-xl flex items-center justify-center">
                      <span className="text-white text-sm font-bold">P</span>
                    </div>
                    <h4 className="font-bold text-gray-900 uppercase tracking-wide">CAMPOS DA PLATAFORMA</h4>
                  </div>
                  {!showGroupField && (
                    <button
                      onClick={handleAddGroupField}
                      disabled={loadingGroups}
                      className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white text-xs px-2 py-1.5 rounded-lg flex items-center gap-1 transition-colors shadow-sm ml-2"
                      title="Adicionar campo de grupo"
                    >
                      <Users size={12} />
                      <span className="whitespace-nowrap">{loadingGroups ? 'Carregando...' : 'Adicionar'}</span>
                    </button>
                  )}
                </div>
                <div className="space-y-4 bg-blue-50 rounded-2xl p-6 border-2 border-blue-200 overflow-hidden">
                  {mappedFields.map((field) => (
                    <div
                      key={field.id}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, field)}
                      className={`border-2 border-dashed rounded-xl p-5 min-h-[100px] transition-all duration-200 overflow-hidden ${
                        field.mappedFrom 
                          ? 'border-blue-500 bg-blue-100 shadow-lg' 
                          : 'border-blue-300 hover:border-blue-400 bg-white hover:shadow-md'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-3">
                            <p className="font-bold text-gray-900 truncate">{field.label}</p>
                            {field.canRemove && (
                              <button
                                onClick={handleRemoveGroupField}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors flex-shrink-0"
                                title="Remover campo"
                              >
                                <X size={16} />
                              </button>
                            )}
                          </div>
                          <p className="text-sm text-gray-600 mb-4">{field.description}</p>
                          
                          {/* Mostrar dropdown para campo de grupo */}
                          {field.type === 'group_selector' && field.groups && field.groups.length > 0 && (
                            <div className="mb-4">
                              <select 
                                className="w-full text-sm border-2 border-gray-300 rounded-xl px-4 py-3 bg-white focus:border-blue-500 focus:outline-none shadow-sm"
                                defaultValue=""
                              >
                                <option value="">Selecione um grupo...</option>
                                {field.groups.map(group => (
                                  <option key={group.id} value={group.id}>
                                    {group.name} ({group.type === 'GROUP' ? 'Grupo' : 'Canal'})
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          
                          {field.format && (
                            <div className="mb-3">
                              <span className="text-xs text-blue-700 bg-blue-50 px-3 py-2 rounded-lg border border-blue-200">
                                💡 {field.format}
                              </span>
                            </div>
                          )}
                          {field.mappedFrom && (
                            <div className="flex items-center gap-3">
                              <span className="bg-blue-600 text-white px-4 py-2 rounded-xl text-sm font-mono font-bold shadow-md break-all">
                                {field.mappedFrom.length > 20 ? field.mappedFrom.substring(0, 20) + '...' : field.mappedFrom}
                              </span>
                              <button
                                onClick={() => handleRemoveMapping(field.id)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors flex-shrink-0"
                                title="Remover mapeamento"
                              >
                                <X size={16} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            <div className="flex gap-4 mt-8 pt-6 border-t border-gray-200">
              <button 
                onClick={() => setShowMappingModal(false)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-4 px-6 rounded-xl transition-colors"
              >
                Cancelar
              </button>
              <button 
                onClick={saveMappings}
                className="flex-2 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white font-bold py-4 px-8 rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl transform hover:scale-[1.02] flex items-center justify-center gap-3"
                disabled={loading}
              >
                <Save size={20} />
                {loading ? 'Salvando...' : 'Salvar Mapeamento e Ativar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default BotIntegrations 