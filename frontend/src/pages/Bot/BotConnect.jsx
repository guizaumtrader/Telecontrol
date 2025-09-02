import React, { useState, useEffect } from 'react'
import { Plus, Bot, Copy, Eye, EyeOff, RefreshCw, ExternalLink, Trash2, Edit2, List, Grid, CheckCircle, AlertTriangle, Info, Power, PowerOff, Settings, Zap } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import axios from 'axios'

function BotConnect() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('botfather')
  const [bots, setBots] = useState([]) // Bots do BotFather
  const [myBots, setMyBots] = useState([]) // Meus Bots (gerenciamento)
  const [thirdPartyBots, setThirdPartyBots] = useState([])
  const [loading, setLoading] = useState(false)
  const [loadingToken, setLoadingToken] = useState({})
  const [copiedStates, setCopiedStates] = useState({})
  const [viewMode, setViewMode] = useState('grid') // 'list' ou 'grid'
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [createBotData, setCreateBotData] = useState({
    name: '',
    username: '',
    description: ''
  })
  const [createBotLoading, setCreateBotLoading] = useState(false)
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deleteBotData, setDeleteBotData] = useState(null)
  const [deleteConfirmation, setDeleteConfirmation] = useState('')
  const [deleteBotLoading, setDeleteBotLoading] = useState(false)
  const [deleteStep, setDeleteStep] = useState(1) // 1: Info, 2: Verificações, 3: Confirmação final

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

  // Carregar dados ao montar o componente
  useEffect(() => {
    loadAllBots()
  }, [])

  const loadAllBots = async () => {
    setLoading(true)
    try {
      await Promise.all([
        loadThirdPartyBots(),
        loadMyBots()
      ])
    } finally {
      setLoading(false)
    }
  }

  // Carregar meus bots (para gerenciamento)
  const loadMyBots = async () => {
    try {
      console.log('📋 Carregando meus bots...')
      
      const token = localStorage.getItem('token')
      const url = `${API_BASE_URL}/api/bots/my-bots`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      const data = await response.json()
      
      if (response.ok) {
        setMyBots(data.data?.bots || [])
        console.log('✅ Meus bots carregados:', data.data?.bots?.length || 0)
      } else {
        console.error('❌ Erro ao carregar meus bots:', data)
        setMyBots([])
      }
    } catch (error) {
      console.error('❌ Erro ao carregar meus bots:', error)
      setMyBots([])
    }
  }

  // Carregar bots de terceiros da sessão conectada
  const loadThirdPartyBots = async () => {
    try {
      console.log('🔄 Carregando bots de terceiros da sessão conectada...')
      
      const token = localStorage.getItem('token')
      const url = `${API_BASE_URL}/api/bots/from-session`
      
      console.log('📡 URL da requisição (bots de terceiros):', url)
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      console.log('📡 Status da resposta (bots de terceiros):', response.status)
      const data = await response.json()
      console.log('📊 Dados recebidos (bots de terceiros):', data)
      
      if (response.ok) {
        // Agora só temos bots de terceiros na resposta
        setThirdPartyBots(data.data?.bots || [])
        console.log('✅ Bots de terceiros carregados:', data.data?.bots?.length || 0)
      } else {
        console.error('❌ Erro na resposta (bots de terceiros):', data)
        setThirdPartyBots([])
      }
    } catch (error) {
      console.error('❌ Erro ao carregar bots de terceiros:', error)
      setThirdPartyBots([])
    }
  }

  // Carregar bots diretamente do @BotFather
  const loadBotFatherBots = async (forceRefresh = false) => {
    setLoading(true)
    try {
      console.log(`🤖 ${forceRefresh ? 'Atualizando' : 'Carregando'} bots do @BotFather...`)
      
      const token = localStorage.getItem('token')
      const url = `${API_BASE_URL}/api/bots/from-botfather${forceRefresh ? '?forceRefresh=true' : ''}`
      
      console.log('📡 URL da requisição (BotFather):', url)
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      console.log('📡 Status da resposta (BotFather):', response.status)
      const data = await response.json()
      console.log('📊 Dados recebidos (BotFather):', data)
      
      if (response.ok) {
        setBots(data.data?.bots || [])
        console.log('✅ Bots do @BotFather carregados:', data.data?.bots?.length || 0)
        
        if (data.data?.message) {
          console.log('📝 Mensagem do @BotFather:', data.data.message)
        }

        // Recarregar meus bots também
        await loadMyBots()
      } else {
        console.error('❌ Erro na resposta (BotFather):', data)
      setBots([])
        alert(data.message || 'Erro ao carregar bots do @BotFather')
      }
    } catch (error) {
      console.error('❌ Erro ao carregar bots do @BotFather:', error)
      setBots([])
      alert(`Erro de conexão: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  // Atualizar bots do @BotFather (verificar novos/removidos)
  const updateBotFatherBots = async () => {
    setLoading(true)
    try {
      console.log('🔄 Atualizando bots do @BotFather...')
      
      const token = localStorage.getItem('token')
      const url = `${API_BASE_URL}/api/bots/update-from-botfather`
      
      console.log('📡 URL da requisição (Atualizar BotFather):', url)
      
      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      console.log('📡 Status da resposta (Atualizar BotFather):', response.status)
      const data = await response.json()
      console.log('📊 Dados recebidos (Atualizar BotFather):', data)
      
      if (response.ok) {
        setBots(data.data?.bots || [])
        console.log('✅ Bots do @BotFather atualizados:', data.data?.bots?.length || 0)
        
        // Mostrar estatísticas da atualização
        const stats = data.data?.stats
        if (stats) {
          let message = `Atualização concluída!\n`
          message += `• Total: ${stats.total} bots\n`
          if (stats.added > 0) message += `• Novos: ${stats.added}\n`
          if (stats.removed > 0) message += `• Removidos: ${stats.removed}\n`
          alert(message)
        }
        
        if (data.data?.message) {
          console.log('📝 Mensagem do @BotFather:', data.data.message)
        }

        // Recarregar meus bots também
        await loadMyBots()
      } else {
        console.error('❌ Erro na resposta (Atualizar BotFather):', data)
        alert(data.message || 'Erro ao atualizar bots do @BotFather')
      }
    } catch (error) {
      console.error('❌ Erro ao atualizar bots do @BotFather:', error)
      alert(`Erro de conexão: ${error.message}`)
    } finally {
      setLoading(false)
    }
  }

  // Obter token específico do @BotFather
  const getBotToken = async (botName) => {
    setLoadingToken(prev => ({ ...prev, [botName]: true }))
    try {
      console.log(`🔑 Obtendo token do bot: ${botName}`)
      
      const token = localStorage.getItem('token')
      const url = `${API_BASE_URL}/api/bots/token/${encodeURIComponent(botName)}`
      
      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })
      
      const data = await response.json()
      
      if (response.ok && data.data.success) {
        console.log(`✅ Token obtido para ${botName}`)
        
        // Atualizar o bot na lista com o token
        setBots(prevBots => 
          prevBots.map(bot => 
            bot.name === botName 
              ? { ...bot, token: data.data.token, hasToken: true, status: 'ONLINE' }
              : bot
          )
        )
        
        // Copiar token automaticamente
        await copyToClipboard(data.data.token, 'token')
        
        alert(`Token obtido e copiado para área de transferência!`)
        
        // Recarregar listas para mostrar dados atualizados do banco
        setTimeout(async () => {
          await Promise.all([
            loadBotFatherBots(false), // Não forçar refresh, apenas recarregar do banco
            loadMyBots()
          ])
        }, 1000)
        
      } else {
        console.error(`❌ Erro ao obter token do bot ${botName}:`, data)
        alert(data.message || data.data?.message || 'Erro ao obter token do bot')
      }
    } catch (error) {
      console.error(`❌ Erro ao obter token do bot ${botName}:`, error)
      alert(`Erro de conexão: ${error.message}`)
    } finally {
      setLoadingToken(prev => ({ ...prev, [botName]: false }))
    }
  }

  // Alternar ativação do bot na plataforma
  const toggleBotActive = async (botId) => {
    try {
      const token = localStorage.getItem('token')
      const response = await axios.put(
        `${API_BASE_URL}/api/bots/${botId}/toggle-active`,
        {},
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      )

      if (response.data.success) {
        console.log('✅ Status do bot alterado:', response.data.message)
        // Recarregar lista de bots
        await loadMyBots()
      }
    } catch (error) {
      console.error('❌ Erro ao alterar status do bot:', error)
      alert('Erro ao alterar status do bot: ' + (error.response?.data?.message || error.message))
    }
  }

  // Função para copiar texto
  const copyToClipboard = async (text, type) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedStates({ ...copiedStates, [type]: text })
      setTimeout(() => setCopiedStates({ ...copiedStates, [type]: '' }), 2000)
    } catch (error) {
      console.error('Erro ao copiar:', error)
      alert('Erro ao copiar para área de transferência')
    }
  }

  const createBotAutomatically = async (botData) => {
    try {
      const token = localStorage.getItem('token')
      const response = await axios.post(
        `${API_BASE_URL}/api/bots/create-with-botfather`,
        botData,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        }
      )

      if (response.data.success) {
        console.log('✅ Bot criado automaticamente:', response.data.data.bot)
        return response.data
      }
      } catch (error) {
      console.error('❌ Erro ao criar bot automaticamente:', error)
      throw error
    }
  }

  const handleCreateBot = async (e) => {
    e.preventDefault()
    
    if (!createBotData.name.trim() || !createBotData.username.trim()) {
      alert('Nome e username são obrigatórios')
      return
    }

    setCreateBotLoading(true)
    
    try {
      const result = await createBotAutomatically(createBotData)
      
      // Mostrar sucesso
      alert(`Bot @${result.data.bot.username} criado com sucesso!\n\nInstruções:\n${result.data.instructions.join('\n')}`)
      
      // Fechar modal e limpar formulário
      setShowCreateModal(false)
      resetCreateBotForm()
      
      // Recarregar listas
      await loadBotFatherBots(false)
      await loadMyBots()
      
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Erro ao criar bot'
      alert(`Erro ao criar bot: ${errorMessage}`)
    } finally {
      setCreateBotLoading(false)
    }
  }

  const resetCreateBotForm = () => {
    setCreateBotData({
      name: '',
      username: '',
      description: ''
    })
  }

  // Iniciar processo de exclusão de bot
  const startBotDeletion = (bot) => {
    setDeleteBotData(bot)
    setShowDeleteModal(true)
    setDeleteStep(1)
    setDeleteConfirmation('')
  }

  // Executar exclusão do bot
  const deleteBotPermanently = async () => {
    if (!deleteBotData || deleteConfirmation !== 'DELETE_BOT_PERMANENTLY') {
      alert('Por favor, digite exatamente: DELETE_BOT_PERMANENTLY')
      return
    }

    setDeleteBotLoading(true)
    try {
      console.log(`🗑️ Excluindo bot: @${deleteBotData.username}`)
      
      const token = localStorage.getItem('token')
      const response = await axios.delete(
        `${API_BASE_URL}/api/bots/${deleteBotData.id}/delete-from-botfather`,
        {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          data: {
            confirmation: deleteConfirmation
          }
        }
      )

      if (response.data.success) {
        console.log('✅ Bot excluído com sucesso:', response.data.message)
        
        // Mostrar detalhes da exclusão
        const details = response.data.deletionDetails
        let message = `Bot @${deleteBotData.username} excluído com sucesso!\n\n`
        
        if (details.instructions) {
          message += details.instructions.join('\n')
        }
        
        alert(message)
        
        // Recarregar listas
        await loadMyBots()
        await loadBotFatherBots(false)
        
        // Fechar modal
        resetDeleteModal()
      }
    } catch (error) {
      console.error('❌ Erro ao excluir bot:', error)
      
      const errorMessage = error.response?.data?.message || error.message
      
      if (error.response?.data?.requiresDeactivation) {
        alert(`Erro: ${errorMessage}\n\nDesative o bot primeiro na aba "Meus Bots" antes de excluí-lo.`)
      } else if (error.response?.data?.requiresCloneRuleDeactivation) {
        alert(`Erro: ${errorMessage}\n\nDesative todas as regras de clonagem que usam este bot antes de excluí-lo.`)
      } else {
        alert(`Erro ao excluir bot: ${errorMessage}`)
      }
    } finally {
      setDeleteBotLoading(false)
    }
  }

  // Resetar modal de exclusão
  const resetDeleteModal = () => {
    setShowDeleteModal(false)
    setDeleteBotData(null)
    setDeleteConfirmation('')
    setDeleteStep(1)
    setDeleteBotLoading(false)
  }

  // Renderizar card de bot de terceiros
  const renderThirdPartyBotCard = (bot) => (
    <div key={bot.id} className="bg-white rounded-lg shadow-md border border-gray-200 p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center">
            <Bot className="w-6 h-6 text-gray-600" />
              </div>
              <div>
            <h3 className="text-lg font-semibold text-gray-900">
              {bot.firstName} {bot.lastName}
            </h3>
            {bot.username && (
              <p className="text-sm text-gray-600">@{bot.username}</p>
            )}
            <div className="flex items-center space-x-2 mt-1">
              <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                <AlertTriangle className="w-3 h-3 mr-1" />
                Bot de Terceiros
              </span>
              {bot.isVerified && (
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                  ✓ Verificado
                </span>
              )}
            </div>
              </div>
            </div>
          </div>

      {bot.botLink && (
        <div className="bg-gray-50 p-3 rounded-lg">
          <div className="flex items-center justify-between">
            <div>
              <label className="text-sm font-medium text-gray-700">Link do Bot</label>
              <p className="text-sm text-blue-600 break-all">{bot.botLink}</p>
            </div>
            <button
              onClick={() => window.open(bot.botLink, '_blank')}
              className="p-2 text-gray-400 hover:text-gray-600 transition-colors"
              title="Abrir no Telegram"
            >
              <ExternalLink className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
        <p className="text-sm text-yellow-800">
          <Info className="w-4 h-4 inline mr-1" />
          Este bot não foi criado por você. Você não tem acesso ao token.
        </p>
      </div>
    </div>
  )

  // Renderizar card de bot do @BotFather
  const renderBotFatherCard = (bot) => {
    const isLoadingThisToken = loadingToken[bot.name]
    
    if (viewMode === 'list') {
      return (
        <div key={bot.id || bot.username} className="bg-white rounded-lg border border-gray-200 p-4 hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                <Bot className="w-5 h-5 text-blue-600" />
              </div>
                <div>
                <h3 className="font-medium text-gray-900">{bot.name}</h3>
                <p className="text-sm text-gray-500">@{bot.username}</p>
                {bot.hasToken && (
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 mt-1">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Token obtido
                  </span>
                )}
                </div>
                </div>
            
            <div className="flex items-center space-x-2">
              {bot.botLink && (
                <button
                  onClick={() => window.open(bot.botLink, '_blank')}
                  className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                  title="Abrir bot no Telegram"
                >
                  <ExternalLink className="w-4 h-4" />
                </button>
              )}
              
              {bot.hasToken && bot.token ? (
                <button
                  onClick={() => copyToClipboard(bot.token, 'token')}
                  className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 flex items-center space-x-1"
                  title="Copiar token"
                >
                  {copiedStates['token'] === bot.token ? (
                    <CheckCircle className="w-3 h-3" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>Copiar Token</span>
                </button>
              ) : (
                <button
                  onClick={() => getBotToken(bot.name)}
                  disabled={isLoadingThisToken}
                  className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center space-x-1"
                >
                  {isLoadingThisToken ? (
                    <RefreshCw className="w-3 h-3 animate-spin" />
                  ) : (
                    <Eye className="w-3 h-3" />
                  )}
                  <span>{isLoadingThisToken ? 'Obtendo...' : 'Ver Token'}</span>
                </button>
              )}
              </div>
            </div>

          {/* Mostrar token se disponível */}
          {bot.hasToken && bot.token && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <label className="text-sm font-medium text-gray-700">Token</label>
                  <p className="text-sm text-gray-600 font-mono break-all">
                    {bot.token.substring(0, 20)}...
                  </p>
                </div>
                <button
                  onClick={() => copyToClipboard(bot.token, 'token')}
                  className="ml-2 p-2 text-gray-400 hover:text-gray-600 transition-colors"
                  title="Copiar token completo"
                >
                  {copiedStates['token'] === bot.token ? (
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                </div>
              </div>
          )}
            </div>
      )
    }

    // Modo grid (cards maiores)
    return (
      <div key={bot.id || bot.username} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-4">
          <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
            <Bot className="w-6 h-6 text-blue-600" />
                </div>
          <div className="flex items-center space-x-2">
            <span className="text-xs px-2 py-1 bg-green-100 text-green-800 rounded-full">
              BotFather
            </span>
            {bot.hasToken && (
              <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-full">
                Token obtido
              </span>
            )}
                </div>
              </div>
        
        <h3 className="font-semibold text-gray-900 mb-1">{bot.name}</h3>
        <p className="text-sm text-gray-500 mb-4">@{bot.username}</p>
        
        {/* Mostrar token se disponível */}
        {bot.hasToken && bot.token && (
          <div className="bg-gray-50 p-3 rounded-lg mb-4">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <label className="text-sm font-medium text-gray-700">Token</label>
                <p className="text-sm text-gray-600 font-mono break-all">
                  {bot.token.substring(0, 20)}...
                </p>
            </div>
              <button
                onClick={() => copyToClipboard(bot.token, 'token')}
                className="ml-2 p-2 text-gray-400 hover:text-gray-600 transition-colors"
                title="Copiar token completo"
              >
                {copiedStates['token'] === bot.token ? (
                  <CheckCircle className="w-4 h-4 text-green-500" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )}
        
              <div className="flex items-center justify-between">
          {bot.botLink && (
            <button
              onClick={() => window.open(bot.botLink, '_blank')}
              className="flex items-center space-x-1 text-blue-600 hover:text-blue-800 text-sm"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Abrir</span>
            </button>
          )}
          
          {bot.hasToken && bot.token ? (
            <button
              onClick={() => copyToClipboard(bot.token, 'token')}
              className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 flex items-center space-x-1"
            >
              {copiedStates['token'] === bot.token ? (
                <CheckCircle className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>Copiar Token</span>
            </button>
          ) : (
            <button
              onClick={() => getBotToken(bot.name)}
              disabled={isLoadingThisToken}
              className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50 flex items-center space-x-1"
            >
              {isLoadingThisToken ? (
                <RefreshCw className="w-3 h-3 animate-spin" />
              ) : (
                <Eye className="w-3 h-3" />
              )}
              <span>{isLoadingThisToken ? 'Obtendo...' : 'Ver Token'}</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="loading-spinner"></div>
      </div>
    )
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 min-h-screen">
      <div className="max-w-7xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <Bot className="w-10 h-10 text-primary-600" />
              Gerenciar Bots
            </h1>
            <p className="page-subtitle">Visualize bots da sua instância conectada e gerencie seus bots</p>
          </div>

          {/* Tabs */}
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('botfather')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-all ${
                activeTab === 'botfather'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Bot className="w-4 h-4" />
              Bots do @BotFather ({bots.length})
            </button>
            <button
              onClick={() => setActiveTab('mybots')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-all ${
                activeTab === 'mybots'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Settings className="w-4 h-4" />
              Meus Bots ({myBots.length}) ({myBots.filter(bot => bot.isActive).length} ativos)
            </button>
            <button
              onClick={() => setActiveTab('thirdparty')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-all ${
                activeTab === 'thirdparty'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              <Bot className="w-4 h-4" />
              Bots Terceiros ({thirdPartyBots.length})
            </button>
          </div>

      {/* Content based on active tab */}
      {activeTab === 'botfather' ? (
        // BotFather Bots
        <div>
          {/* Header com controles */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                  <Bot className="w-6 h-6 text-primary-600" />
                  Bots do @BotFather
                </h2>
                <p className="text-gray-600 mt-1">Bots criados por você no @BotFather</p>
              </div>
              <div className="flex items-center space-x-3">
              {/* Controles de visualização */}
              <div className="flex items-center bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded-md transition-colors ${
                    viewMode === 'list' 
                      ? 'bg-white shadow-sm text-gray-900' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  title="Visualização em lista"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-md transition-colors ${
                    viewMode === 'grid' 
                      ? 'bg-white shadow-sm text-gray-900' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  title="Visualização em grade"
                >
                  <Grid className="w-4 h-4" />
                </button>
          </div>

                {/* Botão Criar Bot */}
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors shadow-sm"
                >
                  <Zap className="w-4 h-4 mr-2" />
                  Criar Bot
                </button>
                
                {/* Botão Atualizar */}
                <button
                  onClick={bots.length > 0 ? () => loadBotFatherBots(true) : () => loadBotFatherBots(false)}
                  disabled={loading}
                  className="inline-flex items-center px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition-colors shadow-sm disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
                  {loading ? 'Carregando...' : (bots.length > 0 ? 'Atualizar do @BotFather' : 'Buscar Meus Bots')}
                </button>
              </div>
            </div>
          </div>
            
          {/* Informação educativa */}
          {bots.length === 0 && (
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-6 mb-6">
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0">
                  <Bot className="h-6 w-6 text-blue-600" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-medium text-blue-900 mb-2">
                    Bots Criados no @BotFather
                  </h3>
                  <div className="text-sm text-blue-800 space-y-2">
                    <p>
                      <strong>Sistema inteligente:</strong> Conversa diretamente com o @BotFather usando sua instância conectada para obter a lista real dos seus bots.
                    </p>
                    <p>Funcionalidades:</p>
                    <ul className="list-disc list-inside space-y-1 ml-4">
                      <li>Lista todos os bots que você criou no @BotFather</li>
                      <li>Obtém tokens automaticamente quando solicitado</li>
                      <li>Mostra informações completas de cada bot</li>
                      <li>Acesso direto aos links dos bots</li>
                    </ul>
                  </div>
                  <div className="mt-4">
                <button
                      onClick={() => window.open('https://t.me/botfather', '_blank')}
                      className="inline-flex items-center px-3 py-2 border border-blue-300 shadow-sm text-sm font-medium rounded-md text-blue-700 bg-white hover:bg-blue-50"
                >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      Abrir @BotFather
                </button>
          </div>
                </div>
              </div>
            </div>
          )}

          {/* Lista de bots */}
          {bots.length > 0 ? (
            <div className={viewMode === 'list' ? 'space-y-3' : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'}>
              {bots.map(renderBotFatherCard)}
            </div>
          ) : !loading && (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <Bot className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum bot encontrado</h3>
              <p className="text-gray-500">
                Clique em "Buscar Meus Bots" para carregar seus bots do @BotFather
              </p>
            </div>
          )}
        </div>
      ) : activeTab === 'thirdparty' ? (
        // Third Party Bots
        <div>
          {/* Header */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <div className="flex items-center gap-2">
              <Bot className="w-6 h-6 text-primary-600" />
              <h2 className="text-xl font-semibold text-gray-900">Bots Terceiros</h2>
            </div>
            <p className="text-gray-600 mt-1">Bots de terceiros detectados na sua instância</p>
          </div>
          
          {thirdPartyBots.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <Bot className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum bot de terceiros encontrado</h3>
              <p className="text-gray-500">
                Não há bots de terceiros na sua instância conectada do Telegram
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {thirdPartyBots.map((bot) => renderThirdPartyBotCard(bot))}
            </div>
          )}
        </div>
      ) : (
        // My Bots
        <div>
          {/* Header com controles */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-xl font-semibold text-gray-900 flex items-center gap-2">
                  <Settings className="w-6 h-6 text-primary-600" />
                  Meus Bots
                </h2>
                <p className="text-gray-600 mt-1">Gerencie seus bots e ative/desative o uso na plataforma</p>
              </div>
              <div className="flex items-center space-x-3">
                {/* Botão Atualizar */}
                <button
                  onClick={() => loadBotFatherBots(true)} // Forçar refresh
                  disabled={loading}
                  className="inline-flex items-center px-4 py-2 bg-primary-600 text-white text-sm font-medium rounded-lg hover:bg-primary-700 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Atualizando...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2" />
                      Atualizar do @BotFather
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Lista de bots */}
          {myBots.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {myBots.map((bot) => (
                <div key={bot.id} className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-lg transition-shadow">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-14 h-14 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center shadow-sm">
                        <Bot className="w-7 h-7 text-white" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          {bot.name}
                        </h3>
                        <p className="text-gray-600">@{bot.username}</p>
                        <div className="flex items-center space-x-2 mt-2">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700">
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Meu Bot
                          </span>
                          {bot.hasToken && (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                              Token Disponível
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-medium ${
                        bot.isActive 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-gray-100 text-gray-700'
                      }`}>
                        {bot.isActive ? (
                          <>
                            <Power className="w-4 h-4 mr-1.5" />
                            Ativo na Plataforma
                          </>
                        ) : (
                           <>
                             <PowerOff className="w-4 h-4 mr-1.5" />
                             Inativo na Plataforma
                           </>
                         )}
                       </span>
                     </div>
                     
                     <div className="flex items-center space-x-2">
                       {/* Botão Ativar/Desativar */}
                       <button
                         onClick={() => toggleBotActive(bot.id)}
                         className={`px-4 py-2 text-sm rounded-lg font-medium flex items-center space-x-2 transition-colors ${
                           bot.isActive
                             ? 'bg-red-100 text-red-700 hover:bg-red-200'
                             : 'bg-green-100 text-green-700 hover:bg-green-200'
                         }`}
                         title={bot.isActive ? 'Desativar bot na plataforma' : 'Ativar bot na plataforma'}
                       >
                         {bot.isActive ? (
                           <>
                             <PowerOff className="w-4 h-4" />
                             <span>Desativar</span>
                           </>
                         ) : (
                           <>
                             <Power className="w-4 h-4" />
                             <span>Ativar</span>
                           </>
                         )}
                       </button>
                       
                       {/* Botão Link */}
                       {bot.botLink && (
                         <button
                           onClick={() => window.open(bot.botLink, '_blank')}
                           className="p-2 text-gray-400 hover:text-primary-600 transition-colors rounded-lg hover:bg-gray-50"
                           title="Abrir bot no Telegram"
                         >
                           <ExternalLink className="w-4 h-4" />
                         </button>
                      )}
                      
                      {/* Botão Token */}
                      {bot.hasToken && bot.token ? (
                            <button
                          onClick={() => copyToClipboard(bot.token, 'token')}
                          className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 flex items-center space-x-1"
                          title="Copiar token"
                        >
                          {copiedStates['token'] === bot.token ? (
                            <CheckCircle className="w-3 h-3" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>Copiar Token</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => getBotToken(bot.name)}
                          disabled={loadingToken[bot.name]}
                          className="px-3 py-1.5 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1"
                          title="Obter token do bot"
                        >
                          {loadingToken[bot.name] ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <Bot className="w-3 h-3" />
                          )}
                          <span>Obter Token</span>
                        </button>
                      )}
                      
                      {/* Botão Excluir Bot */}
                      <button
                        onClick={() => startBotDeletion(bot)}
                        className="px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700 flex items-center space-x-1"
                        title="Excluir bot permanentemente"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Excluir Bot</span>
                            </button>
                          </div>
                  </div>
                  
                  {/* Informações adicionais */}
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Token (se disponível) */}
                    {bot.hasToken && bot.token && (
                      <div className="bg-gray-50 p-3 rounded-lg">
              <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <label className="text-sm font-medium text-gray-700">Token</label>
                            <p className="text-sm text-gray-600 font-mono break-all">
                              {bot.token.substring(0, 20)}...
                            </p>
                          </div>
                          <button
                            onClick={() => copyToClipboard(bot.token, 'token')}
                            className="ml-2 p-2 text-gray-400 hover:text-gray-600 transition-colors"
                            title="Copiar token completo"
                          >
                            {copiedStates['token'] === bot.token ? (
                              <CheckCircle className="w-4 h-4 text-green-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                </div>
                    )}
                    
                    {/* Estatísticas */}
                    <div className="bg-gray-50 p-3 rounded-lg">
                      <label className="text-sm font-medium text-gray-700">Estatísticas</label>
                      <div className="mt-1 space-y-1">
                        <p className="text-sm text-gray-600">
                          Mensagens enviadas: {bot.messagesCount || 0}
                        </p>
                        <p className="text-sm text-gray-600">
                          Última atividade: {bot.lastActivity ? new Date(bot.lastActivity).toLocaleDateString('pt-BR') : 'Nunca'}
                        </p>
                </div>
              </div>
            </div>

                  {/* Descrição */}
                  {bot.description && (
                    <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                      <p className="text-sm text-blue-800">
                        <Info className="w-4 h-4 inline mr-1" />
                        {bot.description}
                      </p>
                </div>
                  )}
                </div>
              ))}
            </div>
          ) : !loading && (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <Bot className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum bot encontrado</h3>
              <p className="text-gray-500">
                Clique em "Atualizar do @BotFather" para carregar seus bots
              </p>
            </div>
          )}
          </div>
      )}

      {/* Modal de Criação de Bot */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-gray-900">
                  <Zap className="inline h-5 w-5 mr-2 text-green-600" />
                  Criar Bot Automaticamente
                </h3>
                <button
                  onClick={() => {
                    setShowCreateModal(false)
                    resetCreateBotForm()
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              </div>
              
              <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                <div className="flex items-start">
                  <Info className="h-5 w-5 text-blue-400 mt-0.5 mr-2" />
                  <div className="text-sm text-blue-800">
                    <p className="font-medium mb-1">Como funciona:</p>
                    <ul className="list-disc list-inside space-y-1 text-xs">
                      <li>Conversa automaticamente com o @BotFather</li>
                      <li>Cria o bot usando suas informações</li>
                      <li>Obtém o token automaticamente</li>
                      <li>Salva tudo no banco de dados</li>
                    </ul>
                            </div>
                          </div>
              </div>

              <form onSubmit={handleCreateBot} className="space-y-4">
                  <div>
                  <label htmlFor="botName" className="block text-sm font-medium text-gray-700 mb-1">
                    Nome do Bot *
                  </label>
                    <input
                    id="botName"
                      type="text"
                    value={createBotData.name}
                    onChange={(e) => setCreateBotData(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="Ex: Meu Bot Incrível"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    disabled={createBotLoading}
                    />
                  <p className="text-xs text-gray-500 mt-1">Nome amigável para identificar seu bot</p>
                  </div>
                  
                  <div>
                  <label htmlFor="botUsername" className="block text-sm font-medium text-gray-700 mb-1">
                    Username do Bot *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-gray-500">@</span>
                    <input
                      id="botUsername"
                      type="text"
                      value={createBotData.username}
                      onChange={(e) => setCreateBotData(prev => ({ ...prev, username: e.target.value.toLowerCase() }))}
                      placeholder="meubot (será: @meubotbot)"
                      className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                      disabled={createBotLoading}
                    />
                  </div>
                    <p className="text-xs text-gray-500 mt-1">
                    Apenas letras, números e underscore. Será adicionado "bot" no final automaticamente.
                    </p>
                  </div>
                  
                  <div>
                  <label htmlFor="botDescription" className="block text-sm font-medium text-gray-700 mb-1">
                    Descrição (Opcional)
                  </label>
                    <textarea
                    id="botDescription"
                    value={createBotData.description}
                    onChange={(e) => setCreateBotData(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Descrição do que seu bot faz..."
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    disabled={createBotLoading}
                    />
                  </div>
                  
                <div className="flex justify-end space-x-3 pt-4">
                    <button
                      type="button"
                    onClick={() => {
                      setShowCreateModal(false)
                      resetCreateBotForm()
                    }}
                    className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
                    disabled={createBotLoading}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                    disabled={createBotLoading || !createBotData.name.trim() || !createBotData.username.trim()}
                    className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {createBotLoading ? (
                      <>
                        <RefreshCw className="animate-spin h-4 w-4 mr-2" />
                        Criando Bot...
                      </>
                    ) : (
                      <>
                        <Zap className="h-4 w-4 mr-2" />
                        Criar Bot
                      </>
                    )}
                    </button>
                  </div>
                </form>
              </div>
              </div>
            </div>
          )}

      {/* Modal de Exclusão de Bot */}
      {showDeleteModal && deleteBotData && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-md shadow-lg rounded-md bg-white">
            <div className="mt-3">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-medium text-red-900">
                  <Trash2 className="inline h-5 w-5 mr-2 text-red-600" />
                  Excluir Bot Permanentemente
                </h3>
                <button
                  onClick={resetDeleteModal}
                  className="text-gray-400 hover:text-gray-600"
                  disabled={deleteBotLoading}
                >
                  ✕
                </button>
        </div>
              
              {/* Etapa 1: Informações e Avisos */}
              {deleteStep === 1 && (
                <div className="space-y-4">
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-start">
                      <AlertTriangle className="h-6 w-6 text-red-600 mt-0.5 mr-3" />
                      <div>
                        <h4 className="text-sm font-medium text-red-800 mb-2">
                          ⚠️ ATENÇÃO: Ação Irreversível
                        </h4>
                        <div className="text-sm text-red-700 space-y-2">
                          <p>Você está prestes a excluir permanentemente:</p>
                          <div className="bg-white p-3 rounded border border-red-200">
                            <p className="font-medium">🤖 {deleteBotData.name}</p>
                            <p className="text-xs text-gray-600">@{deleteBotData.username}</p>
      </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                    <h4 className="text-sm font-medium text-yellow-800 mb-2">
                      📋 O que será excluído:
                    </h4>
                    <ul className="text-sm text-yellow-700 space-y-1">
                      <li>✅ Bot será removido do @BotFather</li>
                      <li>✅ Token será invalidado permanentemente</li>
                      <li>✅ Todas as configurações serão perdidas</li>
                      <li>✅ Bot será removido do banco de dados</li>
                      <li>⚠️ Usuários não conseguirão mais usar o bot</li>
                    </ul>
                  </div>
                  
                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={resetDeleteModal}
                      className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => setDeleteStep(2)}
                      className="px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-md hover:bg-orange-700"
                    >
                      Continuar
                    </button>
                  </div>
                </div>
              )}
              
              {/* Etapa 2: Verificações de Segurança */}
              {deleteStep === 2 && (
                <div className="space-y-4">
                  <div className="p-4 bg-orange-50 border border-orange-200 rounded-lg">
                    <div className="flex items-start">
                      <Info className="h-6 w-6 text-orange-600 mt-0.5 mr-3" />
                      <div>
                        <h4 className="text-sm font-medium text-orange-800 mb-2">
                          🔍 Verificações de Segurança
                        </h4>
                        <div className="text-sm text-orange-700 space-y-2">
                          <div className="flex items-center">
                            {deleteBotData.isActive ? (
                              <>
                                <AlertTriangle className="h-4 w-4 text-red-500 mr-2" />
                                <span className="text-red-600 font-medium">
                                  Bot está ATIVO na plataforma
                                </span>
                              </>
                            ) : (
                              <>
                                <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                                <span className="text-green-600">
                                  Bot está inativo na plataforma
                                </span>
                              </>
                            )}
                          </div>
                          
                          <div className="flex items-center">
                            <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                            <span className="text-green-600">
                              Verificação de regras de clonagem
                            </span>
                          </div>
                          
                          <div className="flex items-center">
                            <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                            <span className="text-green-600">
                              Verificação de sessões ativas
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {deleteBotData.isActive && (
                    <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                      <div className="flex items-start">
                        <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5 mr-2" />
                        <div className="text-sm text-red-700">
                          <p className="font-medium mb-1">⚠️ Ação Necessária:</p>
                          <p>Desative o bot primeiro na plataforma antes de excluí-lo.</p>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => setDeleteStep(1)}
                      className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Voltar
                    </button>
                    <button
                      onClick={() => setDeleteStep(3)}
                      disabled={deleteBotData.isActive}
                      className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {deleteBotData.isActive ? 'Desative o Bot Primeiro' : 'Prosseguir'}
                    </button>
                  </div>
                </div>
              )}
              
              {/* Etapa 3: Confirmação Final */}
              {deleteStep === 3 && (
                <div className="space-y-4">
                  <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
                    <div className="flex items-start">
                      <AlertTriangle className="h-6 w-6 text-red-600 mt-0.5 mr-3" />
                      <div>
                        <h4 className="text-sm font-medium text-red-800 mb-2">
                          🚨 Confirmação Final
                        </h4>
                        <div className="text-sm text-red-700 space-y-2">
                          <p>Para confirmar a exclusão permanente do bot:</p>
                          <div className="bg-white p-3 rounded border border-red-200">
                            <p className="font-medium">🤖 {deleteBotData.name}</p>
                            <p className="text-xs text-gray-600">@{deleteBotData.username}</p>
                          </div>
                          <p className="font-medium">
                            Digite exatamente: <code className="bg-gray-100 px-1 rounded">DELETE_BOT_PERMANENTLY</code>
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Confirmação de Exclusão *
                    </label>
                    <input
                      type="text"
                      value={deleteConfirmation}
                      onChange={(e) => setDeleteConfirmation(e.target.value)}
                      placeholder="DELETE_BOT_PERMANENTLY"
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-transparent"
                      disabled={deleteBotLoading}
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      {deleteConfirmation === 'DELETE_BOT_PERMANENTLY' ? (
                        <span className="text-green-600">✅ Confirmação válida</span>
                      ) : (
                        <span className="text-red-600">❌ Digite exatamente como mostrado acima</span>
                      )}
                    </p>
                  </div>
                  
                  <div className="flex justify-end space-x-3">
                    <button
                      onClick={() => setDeleteStep(2)}
                      className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                      disabled={deleteBotLoading}
                    >
                      Voltar
                    </button>
                    <button
                      onClick={deleteBotPermanently}
                      disabled={deleteBotLoading || deleteConfirmation !== 'DELETE_BOT_PERMANENTLY'}
                      className="px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-md hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                    >
                      {deleteBotLoading ? (
                        <>
                          <RefreshCw className="animate-spin h-4 w-4 mr-2" />
                          Excluindo Bot...
                        </>
                      ) : (
                        <>
                          <Trash2 className="h-4 w-4 mr-2" />
                          Excluir Permanentemente
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </div>
  )
}

export default BotConnect