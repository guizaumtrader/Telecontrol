import React, { useState, useEffect } from 'react'
import { 
  CreditCard, 
  Plus, 
  Users, 
  Calendar, 
  DollarSign, 
  AlertCircle, 
  CheckCircle, 
  XCircle, 
  Edit2, 
  Trash2, 
  ExternalLink, 
  RefreshCw,
  Clock,
  User,
  Bot,
  Hash,
  Copy,
  Eye,
  Search,
  Filter,
  Download,
  Mail,
  Phone,
  MessageSquare,
  Settings,
  Play,
  Pause,
  MoreVertical
} from 'lucide-react'
import { useSessionContext } from '../../contexts/SessionContext'

/**
 * SISTEMA DE ASSINATURAS - TELEGRAM SAAS
 * 
 * Componente responsável pelo gerenciamento completo de assinaturas
 * Funcionalidades principais:
 * - Criação e edição de assinaturas
 * - Automação de acesso via webhooks
 * - Monitoramento de vencimentos
 * - Integração com bots do Telegram
 * 
 * @author TeleControl Team
 * @version 1.0.0
 */

function BotSubscriptions() {
  // Contexto de sessão
  const { selectedSession, selectedSessionId } = useSessionContext()

  // Estados principais
  const [subscriptions, setSubscriptions] = useState([])
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    expired: 0,
    pending: 0,
    cancelled: 0
  })
  const [loading, setLoading] = useState(true)
  const [loadingAction, setLoadingAction] = useState(null)

  // Estados para modais
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [selectedSubscription, setSelectedSubscription] = useState(null)

  // Estados para filtros
  const [filters, setFilters] = useState({
    status: '',
    groupId: '',
    sessionId: '',
    search: ''
  })

  // Estados para opções
  const [options, setOptions] = useState({
    sessions: [],
    groups: [],
    bots: [],
    planTypes: {}
  })

  // Estados para formulário
  const [formData, setFormData] = useState({
    sessionId: '',
    groupId: '',
    customerName: '',
    customerPhone: '',
    customerUsername: '',
    customerTgId: '',
    planType: 'MENSAL'
  })

  // Carregar dados ao montar
  useEffect(() => {
    loadSubscriptions()
    loadOptions()
  }, [])

  // Atualizar sessionId do formulário quando a sessão ativa mudar
  useEffect(() => {
    if (selectedSessionId) {
      setFormData(prev => ({ ...prev, sessionId: selectedSessionId }))
    }
  }, [selectedSessionId])

  // Carregar assinaturas
  const loadSubscriptions = async () => {
    setLoading(true)
    try {
      const queryParams = new URLSearchParams()
      if (filters.status) queryParams.append('status', filters.status)
      if (filters.groupId) queryParams.append('groupId', filters.groupId)
      if (filters.sessionId) queryParams.append('sessionId', filters.sessionId)

      const response = await fetch(`/api/subscriptions?${queryParams}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setSubscriptions(data.subscriptions || [])
        setStats(data.stats || {})
      } else {
        console.error('Erro ao carregar assinaturas')
        setSubscriptions([])
      }
    } catch (error) {
      console.error('Erro ao carregar assinaturas:', error)
      setSubscriptions([])
    } finally {
      setLoading(false)
    }
  }

  // Carregar opções para dropdowns
  const loadOptions = async () => {
    try {
      const response = await fetch('/api/subscriptions/options', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        setOptions(data)
      }
    } catch (error) {
      console.error('Erro ao carregar opções:', error)
    }
  }

  // Criar assinatura
  const handleCreateSubscription = async (e) => {
    e.preventDefault()
    
    // Verificar se há sessão ativa
    if (!selectedSessionId) {
      alert('Nenhuma sessão ativa encontrada. Conecte um bot primeiro.')
      return
    }

    setLoadingAction('create')

    try {
      const response = await fetch('/api/subscriptions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          ...formData,
          sessionId: selectedSessionId // Usar sempre a sessão ativa
        })
      })

      if (response.ok) {
        setShowCreateModal(false)
        resetForm()
        loadSubscriptions()
        alert('Assinatura criada com sucesso!')
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao criar assinatura:', error)
      alert('Erro ao criar assinatura')
    } finally {
      setLoadingAction(null)
    }
  }

  // Editar assinatura
  const handleEditSubscription = async (e) => {
    e.preventDefault()
    setLoadingAction('edit')

    try {
      const response = await fetch(`/api/subscriptions/${selectedSubscription.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(formData)
      })

      if (response.ok) {
        setShowEditModal(false)
        setSelectedSubscription(null)
        resetForm()
        loadSubscriptions()
        alert('Assinatura atualizada com sucesso!')
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao editar assinatura:', error)
      alert('Erro ao editar assinatura')
    } finally {
      setLoadingAction(null)
    }
  }

  // Excluir assinatura
  const handleDeleteSubscription = async (id) => {
    if (!confirm('Tem certeza que deseja excluir esta assinatura?')) return

    setLoadingAction(`delete-${id}`)
    try {
      const response = await fetch(`/api/subscriptions/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (response.ok) {
        loadSubscriptions()
        alert('Assinatura excluída com sucesso!')
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao excluir assinatura:', error)
      alert('Erro ao excluir assinatura')
    } finally {
      setLoadingAction(null)
    }
  }

  // Estender assinatura
  const handleExtendSubscription = async (id, days) => {
    const daysToExtend = prompt('Quantos dias deseja estender?', '30')
    if (!daysToExtend || isNaN(daysToExtend)) return

    setLoadingAction(`extend-${id}`)
    try {
      const response = await fetch(`/api/subscriptions/${id}/extend`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ days: parseInt(daysToExtend) })
      })

      if (response.ok) {
        loadSubscriptions()
        alert(`Assinatura estendida por ${daysToExtend} dias!`)
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao estender assinatura:', error)
      alert('Erro ao estender assinatura')
    } finally {
      setLoadingAction(null)
    }
  }

  // Funções auxiliares
  const resetForm = () => {
    setFormData({
      sessionId: selectedSessionId || '',
      groupId: '',
      customerName: '',
      customerPhone: '',
      customerUsername: '',
      customerTgId: '',
      planType: 'MENSAL'
    })
  }

  const openCreateModal = () => {
    if (!selectedSessionId) {
      alert('Nenhuma sessão ativa encontrada. Conecte um bot primeiro.')
      return
    }
    resetForm()
    setShowCreateModal(true)
  }

  const openEditModal = (subscription) => {
    setSelectedSubscription(subscription)
    setFormData({
      sessionId: subscription.sessionId,
      groupId: subscription.groupId,
      customerName: subscription.customerName,
      customerPhone: subscription.customerPhone || '',
      customerUsername: subscription.customerUsername || '',
      customerTgId: subscription.customerTgId || '',
      planType: subscription.planType
    })
    setShowEditModal(true)
  }

  const openDetailsModal = (subscription) => {
    setSelectedSubscription(subscription)
    setShowDetailsModal(true)
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-100 text-green-800 border-green-200'
      case 'EXPIRED': return 'bg-red-100 text-red-800 border-red-200'
      case 'CANCELLED': return 'bg-gray-100 text-gray-800 border-gray-200'
      case 'PENDING': return 'bg-yellow-100 text-yellow-800 border-yellow-200'
      default: return 'bg-gray-100 text-gray-800 border-gray-200'
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'ACTIVE': return <CheckCircle size={16} />
      case 'EXPIRED': return <XCircle size={16} />
      case 'CANCELLED': return <XCircle size={16} />
      case 'PENDING': return <Clock size={16} />
      default: return <AlertCircle size={16} />
    }
  }

  const getStatusLabel = (status) => {
    switch (status) {
      case 'ACTIVE': return 'Ativa'
      case 'EXPIRED': return 'Expirada'
      case 'CANCELLED': return 'Cancelada'
      case 'PENDING': return 'Pendente'
      default: return status
    }
  }

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('pt-BR')
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    alert('Copiado para a área de transferência!')
  }

  const filteredSubscriptions = subscriptions.filter(sub => {
    if (filters.search && !sub.customerName.toLowerCase().includes(filters.search.toLowerCase())) {
      return false
    }
    return true
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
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
              <CreditCard className="w-10 h-10 text-primary-600" />
            Sistema de Assinaturas
          </h1>
            <p className="page-subtitle">Gerenciamento completo de assinaturas com automação via webhook</p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={openCreateModal}
              className="btn btn-primary inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Nova Assinatura
            </button>
            <button
              onClick={loadSubscriptions}
              className="btn btn-secondary inline-flex items-center gap-2"
              disabled={loading}
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
            <div className="stat-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-600 mb-1">Total</p>
                  <p className="text-3xl font-bold text-gray-900">{stats.total}</p>
                </div>
                <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center">
                  <CreditCard className="w-7 h-7 text-white" />
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-600 mb-1">Ativas</p>
                  <p className="text-3xl font-bold text-green-600">{stats.active}</p>
                </div>
                <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center">
                  <CheckCircle className="w-7 h-7 text-white" />
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-600 mb-1">Expiradas</p>
                  <p className="text-3xl font-bold text-red-600">{stats.expired}</p>
                </div>
                <div className="w-14 h-14 bg-gradient-to-br from-red-500 to-red-600 rounded-2xl flex items-center justify-center">
                  <XCircle className="w-7 h-7 text-white" />
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-600 mb-1">Pendentes</p>
                  <p className="text-3xl font-bold text-yellow-600">{stats.pending}</p>
                </div>
                <div className="w-14 h-14 bg-gradient-to-br from-yellow-500 to-yellow-600 rounded-2xl flex items-center justify-center">
                  <Clock className="w-7 h-7 text-white" />
                </div>
              </div>
            </div>

            <div className="stat-card">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-gray-600 mb-1">Canceladas</p>
                  <p className="text-3xl font-bold text-gray-600">{stats.cancelled}</p>
                </div>
                <div className="w-14 h-14 bg-gradient-to-br from-gray-500 to-gray-600 rounded-2xl flex items-center justify-center">
                  <XCircle className="w-7 h-7 text-white" />
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="card">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex-1 min-w-64">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Buscar por nome do cliente..."
                    value={filters.search}
                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                    className="input pl-10"
                  />
                </div>
              </div>

              <select
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                className="input min-w-32"
              >
                <option value="">Todos os Status</option>
                <option value="ACTIVE">Ativas</option>
                <option value="EXPIRED">Expiradas</option>
                <option value="PENDING">Pendentes</option>
                <option value="CANCELLED">Canceladas</option>
              </select>

              <select
                value={filters.sessionId}
                onChange={(e) => setFilters({ ...filters, sessionId: e.target.value })}
                className="input min-w-48"
              >
                <option value="">Todos os Bots</option>
                {(options.sessions || []).map(session => (
                  <option key={session.id} value={session.id}>
                    {session.sessionName} ({session.phoneNumber})
                  </option>
                ))}
              </select>

              <select
                value={filters.groupId}
                onChange={(e) => setFilters({ ...filters, groupId: e.target.value })}
                className="input min-w-48"
              >
                <option value="">Todos os Grupos</option>
                {(options.groups || []).map(group => (
                  <option key={group.id} value={group.id}>
                    {group.name} ({group.type})
                  </option>
                ))}
              </select>

              <button
                onClick={loadSubscriptions}
                className="btn btn-secondary inline-flex items-center gap-2"
              >
                <Filter className="w-4 h-4" />
                Filtrar
              </button>
            </div>
        </div>

          {/* Subscriptions Table */}
          <div className="card">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900">
                Assinaturas ({filteredSubscriptions.length})
            </h2>
            </div>
            
            {filteredSubscriptions.length === 0 ? (
              <div className="text-center py-12">
                <CreditCard size={64} className="text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {subscriptions.length === 0 ? 'Nenhuma assinatura encontrada' : 'Nenhuma assinatura corresponde aos filtros'}
                </h3>
                <p className="text-gray-600 mb-6">
                  {subscriptions.length === 0 
                    ? 'Crie sua primeira assinatura para começar a gerenciar clientes.'
                    : 'Tente ajustar os filtros para encontrar as assinaturas desejadas.'
                  }
                </p>
                {subscriptions.length === 0 && (
                  <button
                    onClick={openCreateModal}
                    className="btn btn-primary inline-flex items-center gap-2"
                  >
                    <Plus className="w-5 h-5" />
                    Criar Primeira Assinatura
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Cliente
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Grupo/Canal
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Plano
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Período
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Ações
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredSubscriptions.map((subscription) => (
                      <tr key={subscription.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center mr-3">
                              <User className="w-5 h-5 text-blue-600" />
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-gray-900">
                                {subscription.customerName}
                              </div>
                              <div className="text-sm text-gray-600">
                                {subscription.customerPhone && (
                                  <span className="flex items-center gap-1">
                                    <Phone className="w-3 h-3" />
                                    {subscription.customerPhone}
                                  </span>
                                )}
                                {subscription.customerUsername && (
                                  <span className="flex items-center gap-1">
                                    <MessageSquare className="w-3 h-3" />
                                    @{subscription.customerUsername}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center mr-2">
                              <Hash className="w-4 h-4 text-purple-600" />
                            </div>
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {subscription.group?.name}
                              </div>
                              <div className="text-xs text-gray-500">
                                {subscription.group?.type === 'GROUP' ? 'Grupo' : 'Canal'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">
                            {(options.planTypes && options.planTypes[subscription.planType])?.label || subscription.planType}
                          </div>
                          <div className="text-xs text-gray-500">
                            {subscription.planDays} dias
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm text-gray-900">
                            {formatDate(subscription.startDate)} - {formatDate(subscription.endDate)}
                          </div>
                          <div className="text-xs text-gray-500">
                            {Math.ceil((new Date(subscription.endDate) - new Date()) / (1000 * 60 * 60 * 24))} dias restantes
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-medium rounded-full border ${getStatusColor(subscription.status)}`}>
                            {getStatusIcon(subscription.status)}
                            {getStatusLabel(subscription.status)}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => openDetailsModal(subscription)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Ver detalhes"
                            >
                              <Eye size={16} />
                            </button>
                            <button
                              onClick={() => openEditModal(subscription)}
                              className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                              title="Editar"
                            >
                              <Edit2 size={16} />
                            </button>
                            <button
                              onClick={() => handleExtendSubscription(subscription.id)}
                              className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                              title="Estender"
                              disabled={loadingAction === `extend-${subscription.id}`}
                            >
                              <Calendar size={16} />
                            </button>
                            {subscription.inviteLink && (
                              <button
                                onClick={() => copyToClipboard(subscription.inviteLink)}
                                className="p-2 text-orange-600 hover:bg-orange-50 rounded-lg transition-colors"
                                title="Copiar link"
                              >
                                <Copy size={16} />
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteSubscription(subscription.id)}
                              className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Excluir"
                              disabled={loadingAction === `delete-${subscription.id}`}
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Modal Criar Assinatura */}
          {showCreateModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-gray-900">Nova Assinatura</h3>
                  {selectedSession && (
                    <div className="flex items-center gap-2 text-sm text-gray-600 bg-blue-50 px-3 py-1 rounded-full">
                      <Bot className="w-4 h-4 text-blue-600" />
                      <span>{selectedSession.sessionName} ({selectedSession.phoneNumber})</span>
                    </div>
                  )}
                </div>
                
                <form onSubmit={handleCreateSubscription} className="space-y-4">
                  <div>
                    <label className="label">Grupo/Canal *</label>
                    <select
                      value={formData.groupId}
                      onChange={(e) => setFormData({ ...formData, groupId: e.target.value })}
                      className="input"
                      required
                    >
                      <option value="">Selecione um grupo...</option>
                      {(options.groups || []).map(group => (
                        <option key={group.id} value={group.id}>
                          {group.name} ({group.type})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="label">Nome do Cliente *</label>
                    <input
                      type="text"
                      value={formData.customerName}
                      onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                      className="input"
                      placeholder="Ex: João Silva"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="label">Telefone</label>
                      <input
                        type="text"
                        value={formData.customerPhone}
                        onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                        className="input"
                        placeholder="Ex: +5511999999999"
                      />
                    </div>
                    
                    <div>
                      <label className="label">Username Telegram</label>
                      <input
                        type="text"
                        value={formData.customerUsername}
                        onChange={(e) => setFormData({ ...formData, customerUsername: e.target.value })}
                        className="input"
                        placeholder="Ex: joaosilva"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="label">ID do Telegram</label>
                      <input
                        type="text"
                        value={formData.customerTgId}
                        onChange={(e) => setFormData({ ...formData, customerTgId: e.target.value })}
                        className="input"
                        placeholder="Ex: 123456789"
                      />
                    </div>
                    
                    <div>
                      <label className="label">Tipo de Plano *</label>
                      <select
                        value={formData.planType}
                        onChange={(e) => setFormData({ ...formData, planType: e.target.value })}
                        className="input"
                        required
                      >
                        {Object.entries(options.planTypes || {}).map(([key, plan]) => (
                          <option key={key} value={key}>
                            {plan.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  
                  <div className="flex gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => setShowCreateModal(false)}
                      className="btn btn-secondary flex-1"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary flex-1"
                      disabled={loadingAction === 'create'}
                    >
                      {loadingAction === 'create' ? 'Criando...' : 'Criar Assinatura'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal Editar Assinatura */}
          {showEditModal && selectedSubscription && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
                <h3 className="text-xl font-bold text-gray-900 mb-6">Editar Assinatura</h3>
                
                <form onSubmit={handleEditSubscription} className="space-y-4">
                  <div>
                    <label className="label">Nome do Cliente *</label>
                    <input
                      type="text"
                      value={formData.customerName}
                      onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                      className="input"
                      placeholder="Ex: João Silva"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="label">Telefone</label>
                      <input
                        type="text"
                        value={formData.customerPhone}
                        onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                        className="input"
                        placeholder="Ex: +5511999999999"
                      />
                    </div>
                    
                    <div>
                      <label className="label">Username Telegram</label>
                      <input
                        type="text"
                        value={formData.customerUsername}
                        onChange={(e) => setFormData({ ...formData, customerUsername: e.target.value })}
                        className="input"
                        placeholder="Ex: joaosilva"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="label">ID do Telegram</label>
                      <input
                        type="text"
                        value={formData.customerTgId}
                        onChange={(e) => setFormData({ ...formData, customerTgId: e.target.value })}
                        className="input"
                        placeholder="Ex: 123456789"
                      />
                    </div>
                    
                    <div>
                      <label className="label">Tipo de Plano *</label>
                      <select
                        value={formData.planType}
                        onChange={(e) => setFormData({ ...formData, planType: e.target.value })}
                        className="input"
                        required
                      >
                        {Object.entries(options.planTypes || {}).map(([key, plan]) => (
                          <option key={key} value={key}>
                            {plan.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  
                  <div className="flex gap-3 pt-4">
                    <button
                      type="button"
                      onClick={() => setShowEditModal(false)}
                      className="btn btn-secondary flex-1"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="btn btn-primary flex-1"
                      disabled={loadingAction === 'edit'}
                    >
                      {loadingAction === 'edit' ? 'Salvando...' : 'Salvar Alterações'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal Detalhes */}
          {showDetailsModal && selectedSubscription && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-gray-900">Detalhes da Assinatura</h3>
                  <button
                    onClick={() => setShowDetailsModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <XCircle size={24} />
                  </button>
                </div>
                
                <div className="space-y-6">
                  {/* Status */}
                  <div className="flex items-center gap-3">
                    <span className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-full border ${getStatusColor(selectedSubscription.status)}`}>
                      {getStatusIcon(selectedSubscription.status)}
                      {getStatusLabel(selectedSubscription.status)}
                    </span>
                  </div>

                  {/* Informações do Cliente */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <h4 className="font-semibold text-gray-900 mb-3">Informações do Cliente</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600">Nome</label>
                        <p className="text-gray-900">{selectedSubscription.customerName}</p>
                      </div>
                      {selectedSubscription.customerPhone && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Telefone</label>
                          <p className="text-gray-900">{selectedSubscription.customerPhone}</p>
                        </div>
                      )}
                      {selectedSubscription.customerUsername && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Username</label>
                          <p className="text-gray-900">@{selectedSubscription.customerUsername}</p>
                        </div>
                      )}
                      {selectedSubscription.customerTgId && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">ID do Telegram</label>
                          <p className="text-gray-900">{selectedSubscription.customerTgId}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Informações da Assinatura */}
                  <div className="bg-blue-50 rounded-xl p-4">
                    <h4 className="font-semibold text-gray-900 mb-3">Informações da Assinatura</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600">Plano</label>
                        <p className="text-gray-900">
                          {(options.planTypes && options.planTypes[selectedSubscription.planType])?.label || selectedSubscription.planType}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Duração</label>
                        <p className="text-gray-900">{selectedSubscription.planDays} dias</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Data de Início</label>
                        <p className="text-gray-900">{formatDate(selectedSubscription.startDate)}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Data de Término</label>
                        <p className="text-gray-900">{formatDate(selectedSubscription.endDate)}</p>
                      </div>
                    </div>
                  </div>

                  {/* Informações do Grupo */}
                  <div className="bg-purple-50 rounded-xl p-4">
                    <h4 className="font-semibold text-gray-900 mb-3">Grupo/Canal</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600">Nome</label>
                        <p className="text-gray-900">{selectedSubscription.group?.name}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Tipo</label>
                        <p className="text-gray-900">
                          {selectedSubscription.group?.type === 'GROUP' ? 'Grupo' : 'Canal'}
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Bot</label>
                        <p className="text-gray-900">
                          {selectedSubscription.session?.sessionName} ({selectedSubscription.session?.phoneNumber})
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Link de Convite */}
                  {selectedSubscription.inviteLink && (
                    <div className="bg-green-50 rounded-xl p-4">
                      <h4 className="font-semibold text-gray-900 mb-3">Link de Convite</h4>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={selectedSubscription.inviteLink}
                          readOnly
                          className="input flex-1 text-sm"
                        />
                        <button
                          onClick={() => copyToClipboard(selectedSubscription.inviteLink)}
                          className="btn btn-secondary inline-flex items-center gap-2"
                        >
                          <Copy size={16} />
                          Copiar
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Datas */}
                  <div className="bg-gray-50 rounded-xl p-4">
                    <h4 className="font-semibold text-gray-900 mb-3">Histórico</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-600">Criado em</label>
                        <p className="text-gray-900">{formatDate(selectedSubscription.createdAt)}</p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-600">Atualizado em</label>
                        <p className="text-gray-900">{formatDate(selectedSubscription.updatedAt)}</p>
                      </div>
                      {selectedSubscription.lastVerification && (
                        <div>
                          <label className="text-sm font-medium text-gray-600">Última Verificação</label>
                          <p className="text-gray-900">{formatDate(selectedSubscription.lastVerification)}</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default BotSubscriptions 