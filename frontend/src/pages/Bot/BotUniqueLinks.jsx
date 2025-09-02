import React, { useState, useEffect } from 'react'
import { Link2, Plus, Copy, Eye, Trash2, Users, TrendingUp, Settings, RefreshCw, ExternalLink, AlertCircle, CheckCircle, Calendar, BarChart3 } from 'lucide-react'
import axios from 'axios'
import { toast } from 'react-hot-toast'

function BotUniqueLinks() {
  const [uniqueLinks, setUniqueLinks] = useState([])
  const [groups, setGroups] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [creating, setCreating] = useState(false)
  const [activeTab, setActiveTab] = useState('links')
  
  // Estados para criação de link
  const [newLink, setNewLink] = useState({
    name: '',
    targetGroupId: '',
    targetGroupName: '',
    targetType: 'GROUP',
    description: ''
  })

  // Estados para estatísticas
  const [stats, setStats] = useState({
    totalLinks: 0,
    activeLinks: 0,
    totalClicks: 0,
    totalLeads: 0,
    conversionRate: 0
  })

  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

  // Carregar dados ao montar componente
  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    setLoading(true)
    try {
      await Promise.all([
        loadUniqueLinks(),
        loadGroups(),
        loadStats()
      ])
    } catch (error) {
      console.error('Erro ao carregar dados:', error)
      toast.error('Erro ao carregar dados')
    } finally {
      setLoading(false)
    }
  }

  const loadUniqueLinks = async () => {
    try {
      const response = await axios.get('/api/unique-links')
      setUniqueLinks(response.data.data?.links || [])
    } catch (error) {
      console.error('Erro ao carregar links únicos:', error)
      setUniqueLinks([])
    }
  }

  const loadGroups = async () => {
    try {
      const response = await axios.get('/api/groups')
      setGroups(response.data || [])
    } catch (error) {
      console.error('Erro ao carregar grupos:', error)
      setGroups([])
    }
  }

  const loadStats = async () => {
    try {
      const response = await axios.get('/api/unique-links/stats')
      setStats(response.data.data?.stats || stats)
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error)
    }
  }

  const handleCreateLink = async () => {
    if (!newLink.name.trim()) {
      toast.error('Nome do link é obrigatório')
      return
    }

    setCreating(true)
    try {
      const response = await axios.post('/api/unique-links', newLink)
      
      if (response.data.success) {
        toast.success('Link único criado com sucesso!')
        setShowCreateModal(false)
        setNewLink({
          name: '',
          targetGroupId: '',
          targetGroupName: '',
          targetType: 'GROUP',
          description: ''
        })
        loadData()
      } else {
        toast.error(response.data.message || 'Erro ao criar link')
      }
    } catch (error) {
      console.error('Erro ao criar link:', error)
      toast.error(error.response?.data?.message || 'Erro ao criar link')
    } finally {
      setCreating(false)
    }
  }

  const copyToClipboard = (link) => {
    const fullUrl = `${window.location.origin}/u/${link.linkToken}`
    navigator.clipboard.writeText(fullUrl)
    toast.success('Link copiado para a área de transferência!')
  }

  const deleteLink = async (linkId) => {
    if (!window.confirm('Tem certeza que deseja excluir este link?')) return

    try {
      await axios.delete(`/api/unique-links/${linkId}`)
      toast.success('Link excluído com sucesso!')
      loadData()
    } catch (error) {
      console.error('Erro ao excluir link:', error)
      toast.error('Erro ao excluir link')
    }
  }

  const toggleLinkStatus = async (linkId, currentStatus) => {
    try {
      await axios.patch(`/api/unique-links/${linkId}/toggle`)
      toast.success(`Link ${currentStatus ? 'desativado' : 'ativado'} com sucesso!`)
      loadData()
    } catch (error) {
      console.error('Erro ao alterar status:', error)
      toast.error('Erro ao alterar status do link')
    }
  }

  const getTypeIcon = (type) => {
    switch (type) {
      case 'CHANNEL': return '📢'
      case 'GROUP': return '👥'
      case 'BOT': return '🤖'
      default: return '📎'
    }
  }

  const getConversionRate = (clicks, leads) => {
    if (clicks === 0) return 0
    return ((leads / clicks) * 100).toFixed(1)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="animate-spin h-8 w-8 text-blue-600" />
        <span className="ml-3 text-gray-600">Carregando...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Link2 className="h-7 w-7 text-blue-600" />
            Link Únicos
          </h1>
          <p className="text-gray-600">Crie links únicos para capturar leads automaticamente</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="h-4 w-4 mr-2" />
          Criar Link Único
        </button>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          <button
            onClick={() => setActiveTab('links')}
            className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'links'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Link2 className="inline h-4 w-4 mr-2" />
            Meus Links ({uniqueLinks.length})
          </button>
          <button
            onClick={() => setActiveTab('stats')}
            className={`whitespace-nowrap py-2 px-1 border-b-2 font-medium text-sm ${
              activeTab === 'stats'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <BarChart3 className="inline h-4 w-4 mr-2" />
            Estatísticas
          </button>
        </nav>
      </div>

      {/* Content */}
      {activeTab === 'links' && (
        <div>
          {uniqueLinks.length === 0 ? (
            <div className="text-center py-12">
              <Link2 className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">Nenhum link único criado</h3>
              <p className="mt-1 text-sm text-gray-500">
                Crie seu primeiro link único para começar a capturar leads
              </p>
              <div className="mt-6">
                <button
                  onClick={() => setShowCreateModal(true)}
                  className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Criar Primeiro Link
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {uniqueLinks.map((link) => (
                <div key={link.id} className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="text-2xl">{getTypeIcon(link.targetType)}</div>
                      <div>
                        <h3 className="text-lg font-medium text-gray-900">{link.name}</h3>
                        <p className="text-sm text-gray-500">{link.targetGroupName || 'Acesso direto'}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        link.isActive 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {link.isActive ? (
                          <>
                            <CheckCircle className="w-3 h-3 mr-1" />
                            Ativo
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-3 h-3 mr-1" />
                            Inativo
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {link.description && (
                    <p className="mt-3 text-sm text-gray-600">{link.description}</p>
                  )}

                  {/* Estatísticas */}
                  <div className="mt-4 grid grid-cols-3 gap-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-blue-600">{link.clickCount}</p>
                      <p className="text-xs text-gray-500">Cliques</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">{link.leadCount}</p>
                      <p className="text-xs text-gray-500">Leads</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-purple-600">{getConversionRate(link.clickCount, link.leadCount)}%</p>
                      <p className="text-xs text-gray-500">Conversão</p>
                    </div>
                  </div>

                  {/* Link URL */}
                  <div className="mt-4 p-3 bg-gray-50 rounded-lg">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600 truncate">
                        {window.location.origin}/u/{link.linkToken}
                      </span>
                      <button
                        onClick={() => copyToClipboard(link)}
                        className="ml-2 p-1 text-gray-400 hover:text-gray-600"
                        title="Copiar link"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Ações */}
                  <div className="mt-4 flex justify-between">
                    <button
                      onClick={() => toggleLinkStatus(link.id, link.isActive)}
                      className={`inline-flex items-center px-3 py-1 text-sm font-medium rounded-md ${
                        link.isActive
                          ? 'text-red-700 bg-red-100 hover:bg-red-200'
                          : 'text-green-700 bg-green-100 hover:bg-green-200'
                      }`}
                    >
                      {link.isActive ? 'Desativar' : 'Ativar'}
                    </button>
                    <button
                      onClick={() => deleteLink(link.id)}
                      className="inline-flex items-center px-3 py-1 text-sm font-medium text-red-700 bg-red-100 rounded-md hover:bg-red-200"
                    >
                      <Trash2 className="h-3 w-3 mr-1" />
                      Excluir
                    </button>
                  </div>

                  {link.lastClicked && (
                    <div className="mt-3 text-xs text-gray-500 flex items-center">
                      <Calendar className="h-3 w-3 mr-1" />
                      Último clique: {new Date(link.lastClicked).toLocaleDateString('pt-BR')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Link2 className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total de Links</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalLinks}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Links Ativos</p>
                <p className="text-2xl font-bold text-gray-900">{stats.activeLinks}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Eye className="h-6 w-6 text-yellow-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total de Cliques</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalClicks}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border border-gray-200">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <Users className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Leads Capturados</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalLeads}</p>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-lg border border-gray-200 md:col-span-2 lg:col-span-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium text-gray-900">Taxa de Conversão Geral</h3>
                <p className="text-sm text-gray-500">Porcentagem de cliques que geraram leads</p>
              </div>
              <div className="text-right">
                <p className="text-3xl font-bold text-blue-600">{stats.conversionRate}%</p>
                <p className="text-sm text-gray-500">{stats.totalLeads} de {stats.totalClicks} cliques</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Criação */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Criar Link Único</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Nome do Link *
                </label>
                <input
                  type="text"
                  value={newLink.name}
                  onChange={(e) => setNewLink({ ...newLink, name: e.target.value })}
                  placeholder="Ex: Link Grupo VIP"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Destino
                </label>
                <select
                  value={newLink.targetType}
                  onChange={(e) => setNewLink({ ...newLink, targetType: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="GROUP">Grupo</option>
                  <option value="CHANNEL">Canal</option>
                  <option value="BOT">Bot</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Grupo/Canal de Destino
                </label>
                <select
                  value={newLink.targetGroupId}
                  onChange={(e) => {
                    const selectedGroup = groups.find(g => g.id === e.target.value)
                    setNewLink({ 
                      ...newLink, 
                      targetGroupId: e.target.value,
                      targetGroupName: selectedGroup?.name || ''
                    })
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Selecione um grupo/canal</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {getTypeIcon(group.type)} {group.name}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                  Opcional - deixe vazio para captura direta
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Descrição
                </label>
                <textarea
                  value={newLink.description}
                  onChange={(e) => setNewLink({ ...newLink, description: e.target.value })}
                  placeholder="Descreva o propósito deste link..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreateLink}
                disabled={creating || !newLink.name.trim()}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creating ? 'Criando...' : 'Criar Link'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default BotUniqueLinks 