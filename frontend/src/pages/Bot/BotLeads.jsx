import React, { useState, useEffect } from 'react'
import { Users, TrendingUp, Bot, Settings, Play, Square, AlertCircle, CheckCircle, Clock, ExternalLink, Edit, Trash2, Save, X, Search, Filter, Download, Upload, ChevronDown } from 'lucide-react'
import axios from 'axios'

function BotLeads() {
  const [leads, setLeads] = useState([])
  const [filteredLeads, setFilteredLeads] = useState([])
  const [bots, setBots] = useState([])
  const [stats, setStats] = useState([])
  const [sourceGroups, setSourceGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [webhookStatus, setWebhookStatus] = useState({})
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [activeTab, setActiveTab] = useState('leads')
  const [editingLead, setEditingLead] = useState(null)
  const [editForm, setEditForm] = useState({})
  
  // Estados para pesquisa e filtros
  const [searchTerm, setSearchTerm] = useState('')
  const [typeFilter, setTypeFilter] = useState('Todos') // Todos, Grupos, Canais, Bots
  const [sourceFilter, setSourceFilter] = useState('Todas') // Por origem específica
  
  // Estados para ações em massa
  const [selectedLeads, setSelectedLeads] = useState([])
  const [showBulkActions, setShowBulkActions] = useState(false)
  
  // Estados para paginação
  const [currentPage, setCurrentPage] = useState(1)
  const [leadsPerPage, setLeadsPerPage] = useState(10)
  const [totalLeads, setTotalLeads] = useState(0)

  // Carregar dados ao montar componente
  useEffect(() => {
    loadData()
  }, [])

  // Aplicar filtros quando dados ou filtros mudarem
  useEffect(() => {
    applyFilters()
  }, [leads, searchTerm, typeFilter, sourceFilter])

  const loadData = async () => {
    setLoading(true)
    try {
      // Carregar leads, bots e estatísticas em paralelo
      const [leadsRes, botsRes, statsRes] = await Promise.all([
        axios.get('/api/leads'),
        axios.get('/api/bots/my-bots?activeOnly=true'),
        axios.get('/api/bot-webhook/leads-stats')
      ])

      setLeads(leadsRes.data.leads || [])
      setSourceGroups(leadsRes.data.sourceGroups || [])
      setBots(botsRes.data.data.bots || [])
      setStats(statsRes.data.stats || [])

      // Carregar status de webhook apenas para bots com token
      const botStatuses = {}
      const botsWithToken = (botsRes.data.data.bots || []).filter(bot => bot.token && bot.token.length > 0 && bot.isActive)
      
      for (const bot of botsWithToken) {
        try {
          const statusRes = await axios.get(`/api/bot-webhook/info/${bot.id}`)
          botStatuses[bot.id] = statusRes.data.webhook
        } catch (err) {
          botStatuses[bot.id] = { isActive: false, error: err.response?.data?.message }
        }
      }
      setWebhookStatus(botStatuses)

    } catch (err) {
      setError('Erro ao carregar dados: ' + (err.response?.data?.message || err.message))
    } finally {
      setLoading(false)
    }
  }

  const applyFilters = () => {
    let filtered = [...leads]

    // Filtro por termo de busca
    if (searchTerm) {
      filtered = filtered.filter(lead => 
        lead.firstName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.lastName?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        lead.phoneNumber?.includes(searchTerm) ||
        lead.telegramId?.includes(searchTerm)
      )
    }

    // Filtro por tipo
    if (typeFilter !== 'Todos') {
      filtered = filtered.filter(lead => {
        const sourceGroup = lead.sourceGroup || ''
        
        switch (typeFilter) {
          case 'Bots':
            return sourceGroup.includes('bot_') && !sourceGroup.includes('channel_') && !sourceGroup.includes('group_') && !sourceGroup.includes('unique_link_')
          case 'Grupos':
            return sourceGroup.includes('group_')
          case 'Canais':
            return sourceGroup.includes('channel_')
          case 'Links':
            return sourceGroup.includes('unique_link_')
          default:
            return true
        }
      })
    }

    // Filtro por origem específica
    if (sourceFilter !== 'Todas') {
      filtered = filtered.filter(lead => lead.sourceGroup === sourceFilter)
    }

    setFilteredLeads(filtered)
    setTotalLeads(filtered.length)
  }

  // Funções de paginação
  const getPaginatedLeads = () => {
    const startIndex = (currentPage - 1) * leadsPerPage
    const endIndex = startIndex + leadsPerPage
    return filteredLeads.slice(startIndex, endIndex)
  }

  const getTotalPages = () => {
    return Math.ceil(totalLeads / leadsPerPage)
  }

  const changePage = (newPage) => {
    setCurrentPage(newPage)
  }

  // Funções de seleção em massa
  const toggleLeadSelection = (leadId) => {
    setSelectedLeads(prev => 
      prev.includes(leadId) 
        ? prev.filter(id => id !== leadId)
        : [...prev, leadId]
    )
  }

  const toggleSelectAll = () => {
    const currentPageLeadIds = getPaginatedLeads().map(lead => lead.id)
    const allSelected = currentPageLeadIds.every(id => selectedLeads.includes(id))
    
    if (allSelected) {
      // Desmarcar todos da página atual
      setSelectedLeads(prev => prev.filter(id => !currentPageLeadIds.includes(id)))
    } else {
      // Marcar todos da página atual
      setSelectedLeads(prev => [...new Set([...prev, ...currentPageLeadIds])])
    }
  }

  const selectBySource = async (sourceGroup) => {
    try {
      const response = await axios.get(`/api/leads/by-source/${encodeURIComponent(sourceGroup)}`, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      })
      
      const sourceLeadIds = response.data.leads.map(lead => lead.id)
      setSelectedLeads(prev => [...new Set([...prev, ...sourceLeadIds])])
      setShowBulkActions(true)
    } catch (err) {
      setError('Erro ao selecionar leads por origem: ' + (err.response?.data?.error || err.message))
    }
  }

  const deleteBulkLeads = async () => {
    if (selectedLeads.length === 0) return
    
    if (!confirm(`Confirma a exclusão de ${selectedLeads.length} leads selecionados?`)) {
      return
    }

    try {
      setError('')
      setSuccess('')
      
      await axios.delete('/api/leads/bulk', {
        data: { leadIds: selectedLeads },
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      })
      
      setSuccess(`${selectedLeads.length} leads excluídos com sucesso!`)
      setSelectedLeads([])
      setShowBulkActions(false)
      
      // Recarregar dados
      await loadData()
    } catch (err) {
      setError('Erro ao excluir leads: ' + (err.response?.data?.error || err.message))
    }
  }

  const exportSelectedLeads = () => {
    const leadsToExport = leads.filter(lead => selectedLeads.includes(lead.id))
    
    if (leadsToExport.length === 0) {
      setError('Nenhum lead selecionado para exportar')
      return
    }

    const csvContent = [
      ['Nome Completo', 'Username', 'Telefone', 'Telegram ID', 'Origem', 'Capturado em'].join(','),
      ...leadsToExport.map(lead => [
        `"${lead.displayName || ''}"`,
        `"${lead.username || ''}"`,
        `"${lead.phoneNumber || ''}"`,
        `"${lead.telegramId || ''}"`,
        `"${lead.formattedSource || ''}"`,
        `"${new Date(lead.capturedAt).toLocaleString('pt-BR')}"`
      ].join(','))
    ].join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `leads-${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  // Funções de webhook (mantidas do código original)
  const toggleWebhook = async (botId, isActive) => {
    try {
      setError('')
      setSuccess('')

      if (isActive) {
        await axios.delete(`/api/bot-webhook/setup/${botId}`)
        setSuccess('Webhook removido com sucesso!')
      } else {
        await axios.post(`/api/bot-webhook/setup/${botId}`)
        setSuccess('Webhook configurado com sucesso!')
      }

      await loadData()
    } catch (err) {
      setError('Erro ao configurar webhook: ' + (err.response?.data?.message || err.message))
    }
  }

  const setupAllWebhooks = async () => {
    try {
      setError('')
      setSuccess('')
      
      const response = await axios.post('/api/bot-webhook/setup-all')
      setSuccess(`Webhooks configurados: ${response.data.summary.success} sucessos, ${response.data.summary.errors} erros`)
      
      await loadData()
    } catch (err) {
      setError('Erro ao configurar webhooks: ' + (err.response?.data?.message || err.message))
    }
  }

  const diagnoseBotWebhook = async (botId) => {
    try {
      setError('')
      setSuccess('')
      
      const response = await axios.get(`/api/bot-webhook/diagnose/${botId}`)
      
      if (response.data.success) {
        const diagnosis = response.data.diagnosis
        const recommendations = diagnosis.recommendations.join('\n')
        alert(`🔍 DIAGNÓSTICO DO BOT @${diagnosis.bot.username}\n\n${recommendations}`)
        console.log('📊 Diagnóstico completo:', diagnosis)
      }
    } catch (err) {
      setError('Erro no diagnóstico: ' + (err.response?.data?.message || err.message))
    }
  }

  // Funções de edição de leads
  const startEditLead = (lead) => {
    setEditingLead(lead.id)
    setEditForm({
      firstName: lead.firstName || '',
      lastName: lead.lastName || '',
      username: lead.username || '',
      phoneNumber: lead.phoneNumber || ''
    })
  }

  const cancelEditLead = () => {
    setEditingLead(null)
    setEditForm({})
  }

  const saveEditLead = async (leadId) => {
    try {
      setError('')
      setSuccess('')
      
      await axios.put(`/api/leads/${leadId}`, editForm)
      setSuccess('Lead atualizado com sucesso!')
      setEditingLead(null)
      setEditForm({})
      
      await loadData()
    } catch (err) {
      setError('Erro ao atualizar lead: ' + (err.response?.data?.error || err.message))
    }
  }

  const deleteLead = async (leadId, leadName) => {
    if (!confirm(`Confirma a exclusão do lead "${leadName}"?`)) {
      return
    }
    
    try {
      setError('')
      setSuccess('')
      
      await axios.delete(`/api/leads/${leadId}`)
      setSuccess('Lead excluído com sucesso!')
      
      await loadData()
    } catch (err) {
      setError('Erro ao excluir lead: ' + (err.response?.data?.error || err.message))
    }
  }

  // Utilitários
  const formatDate = (date) => {
    return new Date(date).toLocaleString('pt-BR')
  }

  // Loading state
  if (loading) {
    return (
      <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
        <div className="max-w-6xl mx-auto w-full px-6 py-8">
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-7xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <Users className="w-10 h-10 text-primary-600" />
              Gerenciamento de Leads
            </h1>
            <p className="page-subtitle">Capture e gerencie leads automaticamente através dos seus bots</p>
          </div>

          {/* Alertas */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <p className="text-red-700">{error}</p>
              </div>
            </div>
          )}

          {success && (
          <div className="bg-green-50 border border-green-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
                <CheckCircle className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                <p className="text-green-700">{success}</p>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="flex space-x-1 bg-gray-100 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('leads')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium transition-colors ${
                activeTab === 'leads'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Users className="w-4 h-4" />
              Leads ({totalLeads})
            </button>
            <button
              onClick={() => setActiveTab('stats')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium transition-colors ${
                activeTab === 'stats'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              Estatísticas
            </button>
            <button
              onClick={() => setActiveTab('webhooks')}
              className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium transition-colors ${
                activeTab === 'webhooks'
                  ? 'bg-white text-primary-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Settings className="w-4 h-4" />
              Webhooks
            </button>
          </div>

          {/* Conteúdo das Tabs */}
          {activeTab === 'leads' && (
            <div className="space-y-6">
              {/* Cards de Estatísticas */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg">
                      <Users className="w-6 h-6 text-blue-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Total de Leads</p>
                      <p className="text-2xl font-bold text-blue-600">{leads.length}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-purple-100 rounded-lg">
                      <CheckCircle className="w-6 h-6 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Selecionados</p>
                      <p className="text-2xl font-bold text-purple-600">{selectedLeads.length}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-green-100 rounded-lg">
                      <Filter className="w-6 h-6 text-green-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Filtrados</p>
                      <p className="text-2xl font-bold text-green-600">{totalLeads}</p>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-orange-100 rounded-lg">
                      <Bot className="w-6 h-6 text-orange-600" />
                    </div>
                    <div>
                      <p className="text-sm text-gray-600">Origens</p>
                      <p className="text-2xl font-bold text-orange-600">{sourceGroups.length}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Controles de Pesquisa e Filtros */}
              <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  {/* Pesquisa */}
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Pesquisar Leads
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="Nome, username, telefone, ID do Telegram..."
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  {/* Filtro por Tipo */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Tipo de Origem
                    </label>
                    <select
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                      className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="Todos">Todos os Tipos</option>
                      <option value="Bots">Bots</option>
                      <option value="Grupos">Grupos</option>
                      <option value="Canais">Canais</option>
                      <option value="Links">Por Link</option>
                    </select>
                  </div>

                  {/* Filtro por Origem Específica */}
              <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Origem Específica
                    </label>
                    <select
                      value={sourceFilter}
                      onChange={(e) => setSourceFilter(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="Todas">Todas as origens</option>
                      {sourceGroups.map(group => (
                        <option key={group.name} value={group.name}>
                          {group.displayName} ({group.count})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Ações em Massa */}
              {selectedLeads.length > 0 && (
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle className="w-5 h-5 text-blue-600" />
                      <span className="text-blue-800 font-medium">
                        {selectedLeads.length} leads selecionados
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={exportSelectedLeads}
                        className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        Exportar
                      </button>
                      <button
                        onClick={deleteBulkLeads}
                        className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                        Excluir
                      </button>
                      <button
                        onClick={() => setSelectedLeads([])}
                        className="flex items-center gap-2 px-3 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                      >
                        <X className="w-4 h-4" />
                        Cancelar
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Seleção por Origem */}
              <div className="bg-white rounded-xl p-6 border border-gray-200 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Ações por Origem</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {sourceGroups.map(group => (
                    <button
                      key={group.name}
                      onClick={() => selectBySource(group.name)}
                      className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium text-gray-900">
                          {group.displayName}
                        </span>
                      </div>
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full">
                        {group.count}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tabela de Leads */}
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="flex items-center justify-between p-6 border-b border-gray-200">
                  <div className="flex items-center gap-4">
                    <h2 className="text-xl font-semibold text-gray-900">Leads Capturados</h2>
                    {getPaginatedLeads().length > 0 && (
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={getPaginatedLeads().every(lead => selectedLeads.includes(lead.id))}
                          onChange={toggleSelectAll}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-600">Selecionar todos da página</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={leadsPerPage}
                      onChange={(e) => setLeadsPerPage(Number(e.target.value))}
                      className="px-3 py-1 border border-gray-300 rounded-lg text-sm"
                    >
                      <option value={10}>10 por página</option>
                      <option value={25}>25 por página</option>
                      <option value={50}>50 por página</option>
                      <option value={100}>100 por página</option>
                    </select>
                  </div>
                </div>

                {getPaginatedLeads().length === 0 ? (
                  <div className="text-center py-12">
                    <Users size={64} className="text-gray-300 mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-gray-900 mb-2">
                      {searchTerm || typeFilter !== 'Todos' || sourceFilter !== 'Todas' 
                        ? 'Nenhum lead encontrado' 
                        : 'Nenhum lead capturado'
                      }
                    </h3>
                    <p className="text-gray-600">
                      {searchTerm || typeFilter !== 'Todos' || sourceFilter !== 'Todas'
                        ? 'Tente ajustar os filtros para encontrar leads'
                        : 'Configure webhooks nos seus bots para começar a capturar leads automaticamente.'
                      }
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Seleção</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Telegram ID</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Username</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Nome Completo</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Telefone</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Origem</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Capturado em</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-900 uppercase tracking-wider">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {getPaginatedLeads().map((lead) => {
                            const isEditing = editingLead === lead.id
                            const isSelected = selectedLeads.includes(lead.id)
                            return (
                              <tr key={lead.id} className={`hover:bg-gray-50 ${isSelected ? 'bg-blue-50' : ''}`}>
                                <td className="px-4 py-3">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleLeadSelection(lead.id)}
                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                  />
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  <span className="font-mono text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                    {lead.telegramId}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      value={editForm.username}
                                      onChange={(e) => setEditForm({...editForm, username: e.target.value})}
                                      className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
                                      placeholder="@username"
                                    />
                                  ) : (
                                    lead.username ? (
                                      <span className="text-green-700 bg-green-50 px-2 py-1 rounded">
                                        @{lead.username}
                                      </span>
                                    ) : (
                                      <span className="text-gray-400 italic">Sem username</span>
                                    )
                                  )}
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  {isEditing ? (
                                    <div className="space-y-1">
                                      <input
                                        type="text"
                                        value={editForm.firstName}
                                        onChange={(e) => setEditForm({...editForm, firstName: e.target.value})}
                                        className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
                                        placeholder="Nome"
                                      />
                                      <input
                                        type="text"
                                        value={editForm.lastName}
                                        onChange={(e) => setEditForm({...editForm, lastName: e.target.value})}
                                        className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
                                        placeholder="Sobrenome"
                                      />
                                    </div>
                                  ) : (
                                    <div className="font-medium text-gray-900">
                                      {lead.displayName || (
                                        <span className="text-gray-400 italic">Nome não informado</span>
                                      )}
                                    </div>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  {isEditing ? (
                                    <input
                                      type="text"
                                      value={editForm.phoneNumber}
                                      onChange={(e) => setEditForm({...editForm, phoneNumber: e.target.value})}
                                      className="w-full px-2 py-1 text-xs border border-gray-300 rounded"
                                      placeholder="+55 11 99999-9999"
                                    />
                                  ) : (
                                    lead.phoneNumber ? (
                                      <span className="text-purple-700 bg-purple-50 px-2 py-1 rounded font-mono">
                                        {lead.phoneNumber}
                                      </span>
                                    ) : (
                                      <span className="text-gray-400 italic">Não compartilhado</span>
                                    )
                                  )}
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  <span className="text-gray-900 bg-gray-100 px-2 py-1 rounded text-xs">
                                    {lead.formattedSource}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-xs text-gray-700">
                                  {formatDate(lead.capturedAt)}
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  {isEditing ? (
                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={() => saveEditLead(lead.id)}
                                        className="flex items-center gap-1 text-green-600 hover:text-green-800 bg-green-50 px-2 py-1 rounded"
                                        title="Salvar alterações"
                                      >
                                        <Save className="w-3 h-3" />
                                        Salvar
                                      </button>
                                      <button
                                        onClick={cancelEditLead}
                                        className="flex items-center gap-1 text-gray-600 hover:text-gray-800 bg-gray-50 px-2 py-1 rounded"
                                        title="Cancelar edição"
                                      >
                                        <X className="w-3 h-3" />
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <button
                                        onClick={() => startEditLead(lead)}
                                        className="flex items-center gap-1 text-blue-600 hover:text-blue-800 bg-blue-50 px-2 py-1 rounded"
                                        title="Editar lead"
                                      >
                                        <Edit className="w-3 h-3" />
                                        Editar
                                      </button>
                                      <button
                                        onClick={() => deleteLead(lead.id, lead.displayName || lead.username || 'Lead')}
                                        className="flex items-center gap-1 text-red-600 hover:text-red-800 bg-red-50 px-2 py-1 rounded"
                                        title="Excluir lead"
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        Excluir
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Paginação */}
                    {getTotalPages() > 1 && (
                      <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200">
                        <div className="text-sm text-gray-600">
                          Mostrando {((currentPage - 1) * leadsPerPage) + 1} a {Math.min(currentPage * leadsPerPage, totalLeads)} de {totalLeads} leads
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => changePage(1)}
                            disabled={currentPage === 1}
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Primeira
                          </button>
                          <button
                            onClick={() => changePage(currentPage - 1)}
                            disabled={currentPage === 1}
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Anterior
                          </button>
                          
                          {/* Páginas numeradas */}
                          {Array.from({ length: Math.min(5, getTotalPages()) }, (_, i) => {
                            const pageNum = Math.max(1, Math.min(getTotalPages() - 4, Math.max(1, currentPage - 2))) + i;
                            return (
                              <button
                                key={pageNum}
                                onClick={() => changePage(pageNum)}
                                className={`px-3 py-2 text-sm border rounded-lg transition-colors ${
                                  pageNum === currentPage 
                                    ? 'bg-blue-600 text-white border-blue-600' 
                                    : 'border-gray-300 hover:bg-gray-50'
                                }`}
                              >
                                {pageNum}
                              </button>
                            );
                          })}
                          
                          <button
                            onClick={() => changePage(currentPage + 1)}
                            disabled={currentPage === getTotalPages()}
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Próxima
                          </button>
                          <button
                            onClick={() => changePage(getTotalPages())}
                            disabled={currentPage === getTotalPages()}
                            className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            Última
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab === 'stats' && (
            <div className="card">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-gray-900">📊 Estatísticas de Leads por Origem</h2>
                <p className="text-sm text-gray-600">
                  Total: {stats.reduce((sum, stat) => sum + stat.count, 0)} leads capturados
                </p>
              </div>

              {stats.length === 0 ? (
                <div className="text-center py-12">
                  <TrendingUp size={64} className="text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhuma estatística disponível</h3>
                  <p className="text-gray-600">
                    As estatísticas aparecerão quando você começar a capturar leads.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Cards de Resumo por Tipo */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {['Grupo', 'Canal', 'Bot'].map(type => {
                      const typeStats = stats.filter(stat => stat.type === type);
                      const totalCount = typeStats.reduce((sum, stat) => sum + stat.count, 0);
                      
                      return (
                        <div key={type} className={`border rounded-xl p-4 ${
                          type === 'Grupo' ? 'bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200' :
                          type === 'Canal' ? 'bg-gradient-to-r from-purple-50 to-purple-100 border-purple-200' :
                          'bg-gradient-to-r from-green-50 to-green-100 border-green-200'
                        }`}>
                          <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                              type === 'Grupo' ? 'bg-blue-500' :
                              type === 'Canal' ? 'bg-purple-500' :
                              'bg-green-500'
                            }`}>
                              <span className="text-white text-xl">
                                {type === 'Grupo' ? '👥' : type === 'Canal' ? '📢' : '🤖'}
                              </span>
                            </div>
                            <div>
                              <h3 className="font-semibold text-gray-900">{type}s</h3>
                              <p className="text-sm text-gray-600">
                                {typeStats.length} origem{typeStats.length !== 1 ? 's' : ''}
                              </p>
                              <p className={`text-2xl font-bold ${
                                type === 'Grupo' ? 'text-blue-600' :
                                type === 'Canal' ? 'text-purple-600' :
                                'text-green-600'
                              }`}>
                                {totalCount} leads
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Agrupar estatísticas por tipo */}
                  {['Grupo', 'Canal', 'Bot'].map(type => {
                    const typeStats = stats.filter(stat => stat.type === type);
                    
                    if (typeStats.length === 0) return null;
                    
                    return (
                      <div key={type} className="space-y-3">
                        <h3 className="text-lg font-medium text-gray-900 flex items-center gap-2">
                          <span>{type === 'Grupo' ? '👥' : type === 'Canal' ? '📢' : '🤖'}</span>
                          {type}s ({typeStats.length})
                        </h3>
                        
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {typeStats.map((stat, index) => (
                            <div key={index} className={`border rounded-xl p-4 ${
                              type === 'Grupo' ? 'bg-gradient-to-r from-blue-50 to-blue-100 border-blue-200' :
                              type === 'Canal' ? 'bg-gradient-to-r from-purple-50 to-purple-100 border-purple-200' :
                              'bg-gradient-to-r from-green-50 to-green-100 border-green-200'
                            }`}>
                              <div className="flex items-center gap-3 mb-3">
                                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                  type === 'Grupo' ? 'bg-blue-500' :
                                  type === 'Canal' ? 'bg-purple-500' :
                                  'bg-green-500'
                                }`}>
                                  <span className="text-white text-lg">{stat.icon}</span>
                                </div>
                                <div className="flex-1 min-w-0">
                                  <h4 className="font-semibold text-gray-900 truncate" title={stat.name}>
                                    {stat.name}
                                  </h4>
                                  <p className="text-sm text-gray-600">{type}</p>
                                </div>
                              </div>
                              <div className="flex justify-between items-end">
                                <div>
                                  <p className={`text-2xl font-bold ${
                                    type === 'Grupo' ? 'text-blue-600' :
                                    type === 'Canal' ? 'text-purple-600' :
                                    'text-green-600'
                                  }`}>
                                    {stat.count}
                                  </p>
                                  <p className="text-sm text-gray-600">leads capturados</p>
                                </div>
                                <div className="text-right">
                                  <p className="text-xs text-gray-500">Último:</p>
                                  <p className="text-xs text-gray-600">{formatDate(stat.lastCapture)}</p>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'webhooks' && (
            <div className="card">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h2 className="text-xl font-semibold text-gray-900">Configuração de Webhooks</h2>
                  <p className="text-sm text-gray-600 mt-1">
                    {bots.filter(bot => bot.isActive && bot.token).length} bots com token / {bots.filter(bot => bot.isActive).length} bots ativos
                  </p>
                </div>
                <button
                  onClick={setupAllWebhooks}
                  disabled={bots.filter(bot => bot.isActive && bot.token).length === 0}
                  className={`flex items-center gap-2 px-4 py-2 rounded-md font-medium transition-colors ${
                    bots.filter(bot => bot.isActive && bot.token).length > 0
                      ? 'bg-blue-600 text-white hover:bg-blue-700'
                      : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                  }`}
                >
                  <Play className="w-4 h-4" />
                  Configurar Todos ({bots.filter(bot => bot.isActive && bot.token).length})
                </button>
          </div>

              {bots.filter(bot => bot.isActive).length === 0 ? (
                <div className="text-center py-12">
                  <Settings size={64} className="text-gray-300 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhum bot ativo encontrado</h3>
            <p className="text-gray-600">
                    Ative alguns bots na seção "Bot Connect" para habilitar a captura de leads.
            </p>
          </div>
              ) : (
                <div className="space-y-4">
                  {bots.filter(bot => bot.isActive).map((bot) => {
                    const status = webhookStatus[bot.id]
                    const isActive = status?.isActive || false
                    const hasToken = bot.token && bot.token.length > 0
                    
                    return (
                      <div key={bot.id} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
                              <Bot className="w-5 h-5 text-white" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-gray-900">@{bot.username}</h3>
                              <p className="text-sm text-gray-600">{bot.name}</p>
                              {!hasToken && (
                                <p className="text-xs text-amber-600 mt-1">⚠️ Token não configurado</p>
                              )}
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-4">
                            <div className="flex items-center gap-2">
                              {!hasToken ? (
                                <>
                                  <AlertCircle className="w-5 h-5 text-amber-500" />
                                  <span className="text-sm font-medium text-amber-600">
                                    Sem Token
                                  </span>
                                </>
                              ) : isActive ? (
                                <>
                                  <CheckCircle className="w-5 h-5 text-green-500" />
                                  <span className="text-sm font-medium text-green-600">
                                    Captura Ativa
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Clock className="w-5 h-5 text-gray-400" />
                                  <span className="text-sm font-medium text-gray-600">
                                    Captura Inativa
                                  </span>
                                </>
                              )}
                            </div>
                            
                            {hasToken ? (
                              <button
                                onClick={() => toggleWebhook(bot.id, isActive)}
                                className={`flex items-center gap-2 px-3 py-2 rounded-md font-medium transition-colors ${
                                  isActive
                                    ? 'bg-red-100 text-red-700 hover:bg-red-200'
                                    : 'bg-green-100 text-green-700 hover:bg-green-200'
                                }`}
                              >
                                {isActive ? (
                                  <>
                                    <Square className="w-4 h-4" />
                                    Desativar
                                  </>
                                ) : (
                                  <>
                                    <Play className="w-4 h-4" />
                                    Ativar
                                  </>
                                )}
                              </button>
                            ) : (
                              <div className="flex items-center gap-2 text-sm text-gray-500">
                                <span>Configure o token primeiro</span>
                                <button
                                  onClick={() => window.open('/bot/connect', '_blank')}
                                  className="text-blue-600 hover:text-blue-800 underline"
                                >
                                  Ir para Bots
                                </button>
                              </div>
                            )}

                            {hasToken && (
                              <button
                                onClick={() => diagnoseBotWebhook(bot.id)}
                                className="flex items-center gap-2 px-3 py-2 rounded-md font-medium transition-colors bg-blue-100 text-blue-700 hover:bg-blue-200"
                                title="Executar diagnóstico detalhado do webhook"
                              >
                                <Settings className="w-4 h-4" />
                                Diagnóstico
                              </button>
                            )}
                          </div>
                        </div>
                        
                        {status?.error && (
                          <div className="mt-3 pt-3 border-t border-gray-100">
                            <p className="text-sm text-red-600">{status.error}</p>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default BotLeads 