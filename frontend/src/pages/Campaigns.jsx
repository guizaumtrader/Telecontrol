import React, { useState, useEffect } from 'react'
import { Plus, Play, Pause, Edit2, Trash2, Send, Users, Clock, BarChart3, X, Calendar, MessageSquare, Bot, User, Paperclip, Settings, Target, FileText, CheckCircle2 } from 'lucide-react'

function Campaigns() {
  const [campaigns, setCampaigns] = useState([])
  const [showModal, setShowModal] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState(null)
  
  // ✅ ESTADO PARA ABAS DO MODAL
  const [activeTab, setActiveTab] = useState('basic')
  
  // Estados para carregar dados da API
  const [sourceGroups, setSourceGroups] = useState([])
  const [sessions, setSessions] = useState([])
  const [leadStats, setLeadStats] = useState({})
  const [loading, setLoading] = useState(false)
  const [campaignsLoading, setCampaignsLoading] = useState(true)
  
  // Estados do formulário
  const [formData, setFormData] = useState({
    name: '',
    message: '',
    type: 'Imediata',
    scheduledFor: '',
    selectedSourceGroups: [],
    sessionId: '',
    delayBetweenMessages: 5000
  })
  const [selectedFile, setSelectedFile] = useState(null)

  // ✅ CARREGAR CAMPANHAS DA API
  const loadCampaigns = async () => {
    setCampaignsLoading(true)
    try {
      const response = await fetch('/api/campaigns', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        console.log('📊 Campanhas carregadas da API:', data.campaigns.length)
        
        // Converter dados da API para o formato do frontend
        const formattedCampaigns = data.campaigns.map(campaign => ({
          id: campaign.id,
          name: campaign.title,
          message: campaign.content,
          sourceGroups: JSON.parse(campaign.targetGroups || '[]'),
          sendAs: 'user', // Valor padrão, pode ser expandido
          delay: 2000, // Valor padrão
          status: getStatusFromAPI(campaign.status),
          sentCount: campaign.sentCount || 0,
          scheduledFor: campaign.scheduledFor ? new Date(campaign.scheduledFor).toLocaleString('pt-BR') : null,
          createdAt: new Date(campaign.createdAt).toLocaleString('pt-BR'),
          type: campaign.scheduledFor ? 'Agendada' : 'Imediata'
        }))
        
        setCampaigns(formattedCampaigns)
      } else {
        console.error('Erro ao carregar campanhas')
        setCampaigns([])
      }
    } catch (error) {
      console.error('Erro ao carregar campanhas:', error)
      setCampaigns([])
    } finally {
      setCampaignsLoading(false)
    }
  }

  // ✅ CARREGAR CAMPANHAS AO MONTAR O COMPONENTE
  useEffect(() => {
    loadCampaigns()
  }, [])

  // Converter status da API para status do frontend
  const getStatusFromAPI = (apiStatus) => {
    switch (apiStatus) {
      case 'DRAFT': return 'Pausada'
      case 'SCHEDULED': return 'Agendada'
      case 'SENDING': return 'Ativa'
      case 'SENT': return 'Concluída'
      case 'ERROR': return 'Erro'
      default: return 'Pausada'
    }
  }

  // Carregar dados quando o modal abrir
  const loadModalData = async () => {
    setLoading(true)
    try {
      // Carregar grupos de origem dos leads existentes
      const leadsResponse = await fetch('/api/leads', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (!leadsResponse.ok) {
        throw new Error('Erro ao carregar leads')
      }
      
      const leadsData = await leadsResponse.json()
      
      // A API já retorna sourceGroups com estrutura { name, count }
      if (leadsData.sourceGroups && leadsData.sourceGroups.length > 0) {
        setSourceGroups(leadsData.sourceGroups)
        
        // Criar stats object para compatibilidade
        const stats = {}
        leadsData.sourceGroups.forEach(group => {
          stats[group.name] = group.count
        })
        setLeadStats(stats)
        
        console.log(`📊 Grupos de origem carregados: ${leadsData.sourceGroups.length}`, leadsData.sourceGroups)
      } else {
        console.log('⚠️ Nenhum grupo de origem encontrado')
        setSourceGroups([])
        setLeadStats({})
      }

      // Carregar sessões conectadas
      const sessionsResponse = await fetch('/api/sessions', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (sessionsResponse.ok) {
        const sessionsData = await sessionsResponse.json()
        const connectedSessions = sessionsData.sessions?.filter(s => s.isConnected) || []
        setSessions(connectedSessions)
        console.log(`🔗 Sessões conectadas carregadas: ${connectedSessions.length}`)
      } else {
        console.log('⚠️ Erro ao carregar sessões')
        setSessions([])
      }
      
    } catch (error) {
      console.error('Erro ao carregar dados do modal:', error)
      setSourceGroups([])
      setLeadStats({})
      setSessions([])
    } finally {
      setLoading(false)
    }
  }

  const handleCreateCampaign = () => {
    setEditingCampaign(null)
    setActiveTab('basic')
    setFormData({
      name: '',
      message: '',
      type: 'Imediata',
      scheduledFor: '',
      selectedSourceGroups: [],
      sessionId: '',
      delayBetweenMessages: 5000
    })
    setSelectedFile(null)
    setShowModal(true)
    loadModalData()
  }

  const handleEditCampaign = (campaign) => {
    setEditingCampaign(campaign)
    setActiveTab('basic')
    setFormData({
      name: campaign.name,
      message: campaign.message,
      type: campaign.type,
      scheduledFor: campaign.scheduledFor || '',
      selectedSourceGroups: campaign.sourceGroups || [],
      sessionId: campaign.sessionId || '',
      delayBetweenMessages: campaign.delay || 5000
    })
    setSelectedFile(null)
    setShowModal(true)
    loadModalData()
  }

  // ✅ EXCLUIR CAMPANHA DA API
  const handleDeleteCampaign = async (id) => {
    if (confirm('Tem certeza que deseja excluir esta campanha?')) {
      try {
        const response = await fetch(`/api/campaigns/${id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        })

        if (response.ok) {
          console.log(`✅ Campanha ${id} excluída com sucesso`)
          // Recarregar campanhas da API
          await loadCampaigns()
        } else {
          const error = await response.json()
          alert(`Erro ao excluir campanha: ${error.error}`)
        }
      } catch (error) {
        console.error('Erro ao excluir campanha:', error)
        alert('Erro ao excluir campanha')
      }
    }
  }

  // ✅ ATUALIZAR STATUS DA CAMPANHA NA API
  const toggleCampaignStatus = async (id) => {
    const campaign = campaigns.find(c => c.id === id)
    if (!campaign) return

    const newStatus = campaign.status === 'Ativa' ? 'DRAFT' : 'SENDING'
    
    try {
      const response = await fetch(`/api/campaigns/${id}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status: newStatus })
      })

      if (response.ok) {
        console.log(`✅ Status da campanha ${id} atualizado`)
        // Recarregar campanhas da API
        await loadCampaigns()
      } else {
        const error = await response.json()
        alert(`Erro ao atualizar status: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao atualizar status:', error)
      alert('Erro ao atualizar status da campanha')
    }
  }

  // ✅ CRIAR/EDITAR CAMPANHA NA API
  const handleSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Validação básica
      if (!formData.name.trim()) {
        alert('Nome da campanha é obrigatório')
        return
      }
      
      if (!formData.message.trim()) {
        alert('Mensagem é obrigatória')
        return
      }
      
      if (formData.selectedSourceGroups.length === 0) {
        alert('Selecione pelo menos um grupo de destinatários')
        return
      }

      if (!formData.sessionId.trim()) {
        alert('Selecione uma sessão do Telegram')
        return
      }

      const campaignData = new FormData()
      campaignData.append('title', formData.name)
      campaignData.append('content', formData.message)
      campaignData.append('targetGroups', JSON.stringify(formData.selectedSourceGroups))
      
      if (formData.type === 'Agendada' && formData.scheduledFor) {
        campaignData.append('scheduledFor', formData.scheduledFor)
      }

      campaignData.append('sessionId', formData.sessionId)

      if (selectedFile) {
        campaignData.append('media', selectedFile)
      }

      let response
      if (editingCampaign) {
        // Editar campanha existente
        response = await fetch(`/api/campaigns/${editingCampaign.id}`, {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: campaignData
        })
      } else {
        // Criar nova campanha
        response = await fetch('/api/campaigns', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: campaignData
        })
      }

      if (response.ok) {
        const result = await response.json()
        console.log(`✅ Campanha ${editingCampaign ? 'editada' : 'criada'} com sucesso:`, result.campaign)
        
        // Se for envio imediato, executar agora
        if (formData.type === 'Imediata') {
          await executeCampaign(formData)
        }

        // Recarregar campanhas da API
        await loadCampaigns()
        setShowModal(false)
        
        alert(`✅ Campanha ${editingCampaign ? 'editada' : 'criada'} com sucesso!`)
      } else {
        const error = await response.json()
        alert(`Erro ao ${editingCampaign ? 'editar' : 'criar'} campanha: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao salvar campanha:', error)
      alert('Erro ao salvar campanha')
    } finally {
      setLoading(false)
    }
  }

  const executeCampaign = async (campaignData) => {
    try {
      // Buscar todos os leads dos grupos selecionados
      const leadsPromises = campaignData.selectedSourceGroups.map(sourceGroup => 
        fetch(`/api/leads?sourceGroup=${encodeURIComponent(sourceGroup)}`, {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }).then(res => res.json())
      )

      const leadsResults = await Promise.all(leadsPromises)
      const allLeads = leadsResults.flatMap(result => result.leads || [])
      
      if (allLeads.length === 0) {
        alert('Nenhum lead encontrado nos grupos selecionados')
        return
      }

      // Preparar dados para envio em massa
      const formData = new FormData()
      formData.append('leadIds', JSON.stringify(allLeads.map(lead => lead.id)))
      formData.append('message', campaignData.message)
      formData.append('sendAs', 'user')
      formData.append('delayBetweenMessages', campaignData.delayBetweenMessages.toString())
      
      formData.append('sessionId', campaignData.sessionId)

      if (selectedFile) {
        formData.append('media', selectedFile)
      }

      const response = await fetch('/api/leads/send-bulk', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      })

      const result = await response.json()

      if (response.ok) {
        alert(`✅ Campanha "${campaignData.name}" executada com sucesso!\n\n📊 ${result.totalLeads} leads\n⏱️ Duração estimada: ${result.estimatedDuration}`)
      } else {
        alert(`❌ Erro na campanha: ${result.error}`)
      }
    } catch (error) {
      console.error('Erro ao executar campanha:', error)
      alert('❌ Erro ao executar campanha')
    }
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))

    // Carregar sessões quando mudar para envio como usuário
    if (field === 'sessionId' && value && sessions.length === 0) {
      loadModalData()
    }
  }

  const toggleSourceGroup = (groupName) => {
    setFormData(prev => ({
      ...prev,
      selectedSourceGroups: prev.selectedSourceGroups.includes(groupName)
        ? prev.selectedSourceGroups.filter(g => g !== groupName)
        : [...prev.selectedSourceGroups, groupName]
    }))
  }

  const getTotalLeadsCount = () => {
    return formData.selectedSourceGroups.reduce((total, group) => {
      return total + (leadStats[group] || 0)
    }, 0)
  }

  const removeSelectedFile = () => {
    setSelectedFile(null)
  }

  // Carregar sessões quando necessário
  useEffect(() => {
    if (showModal && sessions.length === 0) {
      loadModalData()
    }
  }, [showModal])

  const getStatusColor = (status) => {
    switch (status) {
      case 'Ativa': return 'bg-green-100 text-green-800'
      case 'Pausada': return 'bg-yellow-100 text-yellow-800'
      case 'Concluída': return 'bg-blue-100 text-blue-800'
      case 'Erro': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getTypeColor = (type) => {
    switch (type) {
      case 'Agendada': return 'bg-purple-100 text-purple-800'
      case 'Imediata': return 'bg-orange-100 text-orange-800'
      case 'Recorrente': return 'bg-indigo-100 text-indigo-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  // ✅ FUNÇÃO PARA VERIFICAR SE UMA ABA ESTÁ COMPLETA
  const isTabComplete = (tabName) => {
    switch (tabName) {
      case 'basic':
        return formData.name.trim() && 
               formData.type && 
               (formData.type === 'Imediata' || formData.scheduledFor)
      case 'recipients':
        return formData.selectedSourceGroups.length > 0
      case 'content':
        return formData.message.trim()
      case 'settings':
        return formData.sessionId.trim()
      default:
        return false
    }
  }

  // ✅ DEFINIR ABAS
  const tabs = [
    { id: 'basic', label: 'Básico', icon: '⚙️' },
    { id: 'recipients', label: 'Destinatários', icon: '🎯' },
    { id: 'content', label: 'Conteúdo', icon: '📝' },
    { id: 'settings', label: 'Configurações', icon: '🚀' }
  ]

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
      {/* Header */}
        <div className="page-header text-center">
          <h1 className="page-title flex items-center justify-center gap-3">
            <Send className="w-10 h-10 text-primary-600" />
            Campanhas
          </h1>
          <p className="page-subtitle">Gerencie suas campanhas de mensagens em massa</p>
        <button
          onClick={handleCreateCampaign}
            className="btn btn-primary mt-6 inline-flex items-center gap-2"
        >
            <Plus className="w-5 h-5" />
          Nova Campanha
        </button>
      </div>

      {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-12">
          <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Total Campanhas</p>
                <p className="text-3xl font-bold text-gray-900">{campaigns.length}</p>
            </div>
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center">
                <Send className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>

          <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Campanhas Ativas</p>
                <p className="text-3xl font-bold text-green-600">
                {campaigns.filter(campaign => campaign.status === 'Ativa').length}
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
                <p className="text-sm font-semibold text-gray-600 mb-1">Mensagens Enviadas</p>
                <p className="text-3xl font-bold text-purple-600">
                {campaigns.reduce((total, campaign) => total + campaign.sentCount, 0).toLocaleString()}
              </p>
            </div>
              <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center">
                <Users className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>

          <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Taxa Entrega</p>
                <p className="text-3xl font-bold text-orange-600">98.5%</p>
            </div>
              <div className="w-14 h-14 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center">
                <BarChart3 className="w-7 h-7 text-white" />
            </div>
          </div>
        </div>
      </div>

      {/* Campaigns Table */}
        <div className="card">
          <div className="border-b border-gray-200 pb-4 mb-6">
            <h2 className="text-xl font-bold text-gray-900">Campanhas Criadas</h2>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Campanha
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Grupos Alvo
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Tipo
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Agendamento
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Enviadas
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {/* ✅ LOADING STATE */}
              {campaignsLoading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center">
                        <div className="loading-spinner mb-4"></div>
                      <p className="text-gray-500">Carregando campanhas...</p>
                    </div>
                  </td>
                </tr>
                ) : campaigns.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-6 py-12 text-center">
                      <Send size={48} className="text-gray-300 mx-auto mb-4" />
                      <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhuma campanha criada</h3>
                      <p className="text-gray-600 mb-6">Crie sua primeira campanha de mensagens em massa.</p>
                      <button
                        onClick={handleCreateCampaign}
                        className="btn btn-primary inline-flex items-center gap-2"
                      >
                        <Plus className="w-5 h-5" />
                        Nova Campanha
                      </button>
                    </td>
                  </tr>
              ) : (
                campaigns.map((campaign) => (
                  <tr key={campaign.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{campaign.name}</div>
                      <div className="text-sm text-gray-500 max-w-xs truncate">
                        {campaign.message}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">
                        {campaign.sourceGroups.slice(0, 2).join(', ')}
                        {campaign.sourceGroups.length > 2 && (
                          <span className="text-gray-500"> +{campaign.sourceGroups.length - 2} mais</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getTypeColor(campaign.type)}`}>
                        {campaign.type}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {campaign.scheduledFor ? (
                          <div className="flex items-center gap-1">
                            <Clock className="w-4 h-4 text-gray-400" />
                            {campaign.scheduledFor}
                          </div>
                        ) : (
                          <span className="text-gray-500">Imediata</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <button
                        onClick={() => toggleCampaignStatus(campaign.id)}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(campaign.status)}`}
                        disabled={campaign.status === 'Concluída'}
                      >
                        {campaign.status}
                      </button>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {campaign.sentCount.toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center gap-2">
                        {campaign.status !== 'Concluída' && (
                          <button
                            onClick={() => toggleCampaignStatus(campaign.id)}
                              className={`p-2 rounded-xl transition-colors ${campaign.status === 'Ativa' ? 'text-yellow-600 hover:bg-yellow-50' : 'text-green-600 hover:bg-green-50'}`}
                          >
                            {campaign.status === 'Ativa' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                          </button>
                        )}
                        <button
                          onClick={() => handleEditCampaign(campaign)}
                            className="p-2 text-blue-600 hover:bg-blue-50 rounded-xl transition-colors"
                          disabled={campaign.status === 'Concluída'}
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCampaign(campaign.id)}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">Dica Pro</h3>
            <p className="text-blue-100">
              Agende suas campanhas para horários de maior engajamento (9h-11h e 14h-17h)
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold">9h-11h</div>
              <div className="text-sm text-blue-100">Manhã</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold">14h-17h</div>
              <div className="text-sm text-blue-100">Tarde</div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Criar/Editar Campanha */}
      {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl w-full max-w-6xl h-[90vh] overflow-hidden shadow-2xl flex flex-col">
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white flex-shrink-0">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-white bg-opacity-20 rounded-xl flex items-center justify-center">
                      <Send className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-2xl font-bold">
                        {editingCampaign ? 'Editar Campanha' : 'Nova Campanha de Envio'}
                      </h2>
                      <p className="text-blue-100 text-sm">
                        {editingCampaign ? 'Modifique as configurações da sua campanha' : 'Configure uma nova campanha para envio em massa'}
                      </p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowModal(false)} 
                    className="w-10 h-10 bg-white bg-opacity-20 rounded-xl flex items-center justify-center hover:bg-opacity-30 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Abas */}
                <div className="flex gap-1 mt-6 bg-white bg-opacity-10 p-1 rounded-xl">
                  {tabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-medium transition-all relative ${
                        activeTab === tab.id
                          ? 'bg-white text-blue-600 shadow-lg'
                          : 'text-white hover:bg-white hover:bg-opacity-20'
                      }`}
                    >
                      <span className="text-base">{tab.icon}</span>
                      <span>{tab.label}</span>
                      {activeTab !== tab.id && !isTabComplete(tab.id) && (
                        <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-white"></div>
                      )}
                      {activeTab !== tab.id && isTabComplete(tab.id) && (
                        <CheckCircle2 className="w-4 h-4 text-green-300 absolute -top-1 -right-1" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
                {/* Content Area com scroll fixo */}
                <div className="flex-1 overflow-y-auto p-6 min-h-0">
                  {/* ABA: BÁSICO */}
                  {activeTab === 'basic' && (
                    <div className="max-w-2xl mx-auto space-y-6">
                      <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                          <Settings className="w-8 h-8 text-white" />
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-2">Configuração Básica</h3>
                        <p className="text-gray-600">Defina as informações essenciais da sua campanha</p>
                      </div>

                      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                        <div className="space-y-6">
                  {/* Nome da Campanha */}
                  <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-3">
                      Nome da Campanha *
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      placeholder="Ex: Promoção Black Friday 2024"
                              className="w-full px-4 py-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all text-lg"
                      required
                    />
                            <p className="text-xs text-gray-500 mt-2">
                              Escolha um nome descritivo para identificar facilmente esta campanha
                            </p>
                  </div>

                  {/* Tipo de Campanha */}
                  <div>
                            <label className="block text-sm font-semibold text-gray-700 mb-4">
                      Tipo de Campanha
                    </label>
                            <div className="grid grid-cols-2 gap-4">
                      <button
                        type="button"
                        onClick={() => handleInputChange('type', 'Imediata')}
                                className={`p-6 rounded-xl border-2 transition-all duration-200 text-center ${
                          formData.type === 'Imediata'
                                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-lg scale-105'
                                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                }`}
                              >
                                <Send className="w-8 h-8 mx-auto mb-3" />
                                <div className="text-lg font-semibold mb-1">Imediata</div>
                                <div className="text-sm text-gray-500">
                                  Enviar agora mesmo
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInputChange('type', 'Agendada')}
                                className={`p-6 rounded-xl border-2 transition-all duration-200 text-center ${
                          formData.type === 'Agendada'
                                    ? 'border-blue-500 bg-blue-50 text-blue-700 shadow-lg scale-105'
                                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                                }`}
                              >
                                <Calendar className="w-8 h-8 mx-auto mb-3" />
                                <div className="text-lg font-semibold mb-1">Agendada</div>
                                <div className="text-sm text-gray-500">
                                  Programar para depois
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Agendamento (apenas se Agendada) */}
                  {formData.type === 'Agendada' && (
                            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6">
                              <label className="block text-sm font-semibold text-gray-700 mb-4">
                        Data e Hora do Envio
                      </label>
                      <input
                        type="datetime-local"
                        value={formData.scheduledFor}
                        onChange={(e) => handleInputChange('scheduledFor', e.target.value)}
                                className="w-full px-4 py-4 border border-blue-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-lg"
                        min={new Date().toISOString().slice(0, 16)}
                        required={formData.type === 'Agendada'}
                      />
                              <div className="mt-4 p-4 bg-blue-100 rounded-lg">
                                <p className="text-sm text-blue-700 font-medium flex items-center gap-2">
                                  <Clock className="w-4 h-4" />
                                  💡 Horários recomendados para melhor engajamento:
                                </p>
                                <div className="mt-2 text-sm text-blue-600">
                                  • <strong>9h-11h:</strong> Período matinal
                                  <br />
                                  • <strong>14h-17h:</strong> Período vespertino
                    </div>
                        </div>
                        </div>
                          )}
                    </div>
                  </div>
                    </div>
                  )}

                  {/* ABA: DESTINATÁRIOS */}
                  {activeTab === 'recipients' && (
                    <div className="max-w-4xl mx-auto space-y-6">
                      <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                          <Target className="w-8 h-8 text-white" />
                    </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-2">Selecionar Destinatários</h3>
                        <p className="text-gray-600">Escolha os grupos de leads que receberão a campanha</p>
                        <div className="mt-4 inline-flex items-center gap-2 bg-blue-100 text-blue-800 px-4 py-2 rounded-full">
                          <Users className="w-4 h-4" />
                          <span className="font-semibold">{getTotalLeadsCount()} leads selecionados</span>
                  </div>
              </div>

                      <div className="bg-white border border-gray-200 rounded-xl shadow-sm">
                  {loading ? (
                          <div className="p-12 text-center">
                            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                            <p className="text-gray-500 font-medium">Carregando grupos de leads...</p>
                    </div>
                        ) : sourceGroups.length === 0 ? (
                          <div className="p-12 text-center">
                            <Users className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                            <h4 className="text-xl font-semibold text-gray-900 mb-2">Nenhum lead encontrado</h4>
                            <p className="text-gray-600 mb-6">Importe leads primeiro na página Leads para poder criar campanhas</p>
                            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-700">
                              📝 <strong>Dica:</strong> Vá para a página "Leads" e importe contatos dos seus grupos do Telegram
                            </div>
                        </div>
                      ) : (
                          <div>
                            <div className="p-6 border-b border-gray-200">
                              <h4 className="text-lg font-semibold text-gray-900 mb-2">Grupos Disponíveis</h4>
                              <p className="text-gray-600 text-sm">Selecione os grupos de origem dos leads que receberão a campanha</p>
                            </div>
                            <div className="max-h-96 overflow-y-auto">
                              {sourceGroups.map((group, index) => (
                          <div
                            key={group.name}
                                  className={`p-6 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-all duration-200 ${
                              formData.selectedSourceGroups.includes(group.name) ? 'bg-blue-50 border-blue-200' : ''
                                  } ${index === sourceGroups.length - 1 ? 'border-b-0' : ''}`}
                            onClick={() => toggleSourceGroup(group.name)}
                          >
                            <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-4">
                                <input
                                  type="checkbox"
                                  checked={formData.selectedSourceGroups.includes(group.name)}
                                  onChange={() => toggleSourceGroup(group.name)}
                                        className="w-5 h-5 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500"
                                />
                                <div>
                                        <div className="font-semibold text-gray-900 text-lg">{group.name}</div>
                                        <div className="text-sm text-gray-500 flex items-center gap-2 mt-1">
                                          <Users className="w-4 h-4" />
                                          {group.count} leads disponíveis
                                </div>
                              </div>
                            </div>
                                    {formData.selectedSourceGroups.includes(group.name) && (
                                      <div className="flex items-center gap-2">
                                        <CheckCircle2 className="w-6 h-6 text-blue-500" />
                                        <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
                          </div>
                      )}
                                  </div>
                                </div>
                              ))}
                            </div>
                    </div>
                  )}
                </div>
                    </div>
                  )}

                  {/* ABA: CONTEÚDO */}
                  {activeTab === 'content' && (
                    <div className="max-w-4xl mx-auto space-y-6">
                      <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                          <FileText className="w-8 h-8 text-white" />
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-2">Conteúdo da Mensagem</h3>
                        <p className="text-gray-600">Crie a mensagem que será enviada para seus leads</p>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Editor de Mensagem */}
                        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                          <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <MessageSquare className="w-5 h-5 text-green-600" />
                            Mensagem da Campanha
                          </h4>
                          <div className="space-y-4">
                <div>
                  <textarea
                    value={formData.message}
                    onChange={(e) => handleInputChange('message', e.target.value)}
                    placeholder="Digite sua mensagem aqui..."
                                rows={8}
                                className="w-full px-4 py-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 resize-none text-lg"
                    required
                  />
                              <div className="flex justify-between text-sm mt-2">
                                <span className="text-gray-500">{formData.message.length} caracteres</span>
                                <span className={`font-medium ${formData.message.length > 4096 ? 'text-red-500' : 'text-gray-500'}`}>
                                  Máximo: 4096 caracteres
                                </span>
                  </div>
                </div>

                {/* Upload de arquivo */}
                <div>
                              <label className="block text-sm font-semibold text-gray-700 mb-3">
                    Anexar Arquivo (Opcional)
                  </label>
                  {!selectedFile ? (
                                <div className="relative border-2 border-dashed border-gray-300 rounded-xl p-8 text-center hover:border-gray-400 transition-colors cursor-pointer group">
                                  <Paperclip className="w-10 h-10 text-gray-400 mx-auto mb-3 group-hover:text-gray-500 transition-colors" />
                                  <div className="text-sm text-gray-600 mb-2 font-medium">
                        Clique para selecionar um arquivo
                      </div>
                      <input
                        type="file"
                        onChange={(e) => {
                          if (e.target.files && e.target.files.length > 0) {
                            setSelectedFile(e.target.files[0])
                          }
                        }}
                        accept="image/*,video/*,audio/*,.pdf,.zip"
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      <div className="text-xs text-gray-500">
                        Fotos, vídeos, áudios, PDF ou ZIP (máx. 50MB)
                      </div>
                    </div>
                  ) : (
                                <div className="border border-gray-300 rounded-xl p-4 bg-gradient-to-r from-gray-50 to-gray-100">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                                      <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                                        <Paperclip className="w-6 h-6 text-blue-600" />
                                      </div>
                          <div>
                                        <div className="text-sm font-semibold text-gray-900">
                              {selectedFile.name}
                            </div>
                            <div className="text-xs text-gray-500">
                              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={removeSelectedFile}
                                      className="w-8 h-8 bg-red-100 text-red-600 rounded-lg hover:bg-red-200 transition-colors flex items-center justify-center"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                            </div>
                          </div>
                </div>

                {/* Preview */}
                        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                          <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <MessageSquare className="w-5 h-5 text-blue-600" />
                      Preview da Mensagem
                    </h4>
                          {formData.message ? (
                            <div className="border border-gray-200 rounded-lg p-4 bg-gradient-to-br from-blue-50 to-white min-h-[200px]">
                              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-blue-200">
                                <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                                  <span className="text-white text-sm font-bold">TG</span>
                                </div>
                                <div>
                                  <div className="text-sm font-semibold text-gray-900">Sua Campanha</div>
                                  <div className="text-xs text-gray-500">agora</div>
                                </div>
                              </div>
                              <div className="whitespace-pre-wrap text-gray-800 mb-3">{formData.message}</div>
                              {selectedFile && (
                                <div className="mt-3 pt-3 border-t border-blue-200">
                                  <div className="flex items-center gap-2 text-sm text-blue-600 bg-blue-100 p-2 rounded">
                                    <Paperclip className="w-4 h-4" />
                                    {selectedFile.name}
                    </div>
                  </div>
                )}
              </div>
                          ) : (
                            <div className="border border-gray-200 rounded-lg p-8 text-center bg-gray-50 min-h-[200px] flex items-center justify-center">
                              <div>
                                <MessageSquare className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                                <p className="text-gray-500">Digite uma mensagem para ver o preview</p>
            </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ABA: CONFIGURAÇÕES */}
                  {activeTab === 'settings' && (
                    <div className="max-w-3xl mx-auto space-y-6">
                      <div className="text-center mb-8">
                        <div className="w-16 h-16 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
                          <Settings className="w-8 h-8 text-white" />
                        </div>
                        <h3 className="text-2xl font-bold text-gray-900 mb-2">Configurações de Envio</h3>
                        <p className="text-gray-600">Configure como sua campanha será enviada</p>
                      </div>

                      <div className="space-y-6">
                        {/* Configuração de Sessão */}
                        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                          <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <User className="w-5 h-5 text-green-600" />
                            Sessão do Telegram
                          </h4>
                          <select
                            value={formData.sessionId}
                            onChange={(e) => handleInputChange('sessionId', e.target.value)}
                            className="w-full px-4 py-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-green-500 text-lg"
                            required
                          >
                            <option value="">Selecione uma sessão conectada...</option>
                            {sessions.map(session => (
                              <option key={session.id} value={session.id}>
                                {session.sessionName} ({session.phoneNumber})
                              </option>
                            ))}
                          </select>
                          <p className="text-sm text-gray-500 mt-2">
                            💡 Certifique-se de que a sessão está conectada e ativa
                          </p>
                        </div>

                        {/* Delay entre mensagens */}
                        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
                          <h4 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
                            <Clock className="w-5 h-5 text-orange-600" />
                            Velocidade de Envio
                          </h4>
                          <select
                            value={formData.delayBetweenMessages}
                            onChange={(e) => handleInputChange('delayBetweenMessages', Number(e.target.value))}
                            className="w-full px-4 py-4 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-orange-500 text-lg"
                          >
                            <option value={5000}>5 segundos - Seguro 🛡️ (recomendado para usuários)</option>
                            <option value={8000}>8 segundos - Muito Seguro 🔒</option>
                            <option value={10000}>10 segundos - Ultra Seguro 🐌</option>
                            <option value={15000}>15 segundos - Máxima Segurança 🛡️🛡️</option>
                            <option value={2000}>2 segundos - Rápido ⚡ (apenas para testes)</option>
                          </select>
                          <div className="mt-4 p-4 bg-orange-50 border border-orange-200 rounded-lg">
                            <p className="text-sm text-orange-700 font-medium">
                              ⚠️ <strong>IMPORTANTE - Contas de Usuário:</strong>
                            </p>
                            <p className="text-sm text-orange-600 mt-2">
                              • <strong>5s+:</strong> Recomendado para evitar flood wait<br/>
                              • <strong>8s+:</strong> Ideal para campanhas grandes<br/>
                              • <strong>10s+:</strong> Máxima segurança contra banimento<br/>
                              • <strong>2s:</strong> ⚠️ RISCO ALTO - apenas para testes pequenos
                            </p>
                            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded">
                              <p className="text-xs text-red-700">
                                <strong>📋 Limites do Telegram para Usuários:</strong><br/>
                                • Muito mais restritivos que bots<br/>
                                • Flood wait pode durar até 30 minutos<br/>
                                • Banimento temporário em caso de abuso
                              </p>
                            </div>
                          </div>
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
                      <div className="flex items-center gap-1">
                        <div className={`w-3 h-3 rounded-full transition-colors ${isTabComplete('basic') ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                        <span className="text-xs">Básico</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className={`w-3 h-3 rounded-full transition-colors ${isTabComplete('recipients') ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                        <span className="text-xs">Destinatários</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className={`w-3 h-3 rounded-full transition-colors ${isTabComplete('content') ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                        <span className="text-xs">Conteúdo</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <div className={`w-3 h-3 rounded-full transition-colors ${isTabComplete('settings') ? 'bg-green-500' : 'bg-gray-300'}`}></div>
                        <span className="text-xs">Configurações</span>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() => setShowModal(false)}
                        className="px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-xl hover:bg-gray-50 transition-colors font-medium"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        className={`px-8 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
                          loading || !isTabComplete('basic') || !isTabComplete('content')
                            ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                            : 'bg-gradient-to-r from-blue-600 to-blue-700 text-white hover:from-blue-700 hover:to-blue-800 shadow-lg hover:shadow-xl transform hover:scale-105'
                        }`}
                        disabled={loading || !isTabComplete('basic') || !isTabComplete('content')}
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Salvando...
                          </>
                        ) : (
                          <>
                            {editingCampaign ? <Edit2 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                            {editingCampaign ? 'Atualizar Campanha' : 'Criar Campanha'}
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Campaigns