import React, { useState, useEffect } from 'react'
import { Users, Download, Filter, Search, Eye, MessageCircle, Upload, Send, Bot, User, Paperclip, X, CheckSquare, Square, Trash2, MoreVertical } from 'lucide-react'

function Leads() {
  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [sourceFilter, setSourceFilter] = useState('Todas')
  const [showImportModal, setShowImportModal] = useState(false)
  const [showBulkSendModal, setShowBulkSendModal] = useState(false)
  const [sessions, setSessions] = useState([])
  const [selectedSession, setSelectedSession] = useState('')
  const [groups, setGroups] = useState([])
  const [selectedGroup, setSelectedGroup] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  
  // Estados para paginação
  const [currentPage, setCurrentPage] = useState(1)
  const [leadsPerPage, setLeadsPerPage] = useState(50)
  const [totalLeads, setTotalLeads] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  
  // Estados para seleção em massa
  const [selectedLeads, setSelectedLeads] = useState([])
  const [selectMode, setSelectMode] = useState(false)
  const [sourceGroups, setSourceGroups] = useState([])
  
  // Estados para envio em massa
  const [bulkMessage, setBulkMessage] = useState('')
  const [sendAs, setSendAs] = useState('user')
  const [botToken, setBotToken] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [delayBetweenMessages, setDelayBetweenMessages] = useState(1000)
  const [isSending, setIsSending] = useState(false)

  // Carregar leads com paginação melhorada
  const loadLeads = async (page = currentPage, limit = leadsPerPage) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString()
      })
      
      if (searchTerm) params.append('search', searchTerm)
      if (sourceFilter !== 'Todas') params.append('sourceGroup', sourceFilter)
      
      const response = await fetch(`/api/leads?${params}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        
        // Usar dados formatados do backend
        const formattedLeads = data.leads.map(lead => ({
          id: lead.id,
          name: lead.displayName,
          username: lead.username ? `@${lead.username}` : '',
          phone: lead.phoneNumber || 'Não informado',
          source: lead.formattedSource, // Usar origem formatada do backend
          capturedAt: new Date(lead.capturedAt).toLocaleDateString('pt-BR') + ' ' + new Date(lead.capturedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          telegramId: lead.telegramId,
          sourceGroup: lead.sourceGroup // Manter para filtros
        }))
        
        setLeads(formattedLeads)
        setTotalLeads(data.pagination.total)
        setTotalPages(data.pagination.pages)
        setCurrentPage(data.pagination.page)
        
        // Usar sourceGroups formatados do backend
        if (data.sourceGroups && data.sourceGroups.length > 0) {
          setSourceGroups(data.sourceGroups.map(group => ({
            id: group.name,
            source: group.name,
            displayName: group.displayName,
            count: group.count
          })))
        }
        
      } else {
        console.error('Erro ao carregar leads')
        setLeads([])
        setSourceGroups([])
      }
    } catch (error) {
      console.error('Erro ao carregar leads:', error)
      setLeads([])
      setSourceGroups([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadLeads(1, leadsPerPage)
  }, [leadsPerPage, searchTerm, sourceFilter])
  
  // Funções de paginação
  const changePage = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      loadLeads(newPage, leadsPerPage)
    }
  }
  
  const changeLeadsPerPage = (newLimit) => {
    setLeadsPerPage(newLimit)
    setCurrentPage(1)
  }

  // Ações em massa
  const toggleLeadSelection = (leadId) => {
    setSelectedLeads(prev => 
      prev.includes(leadId)
        ? prev.filter(id => id !== leadId)
        : [...prev, leadId]
    )
  }

  const toggleSelectAll = () => {
    if (selectedLeads.length === leads.length) {
      setSelectedLeads([])
    } else {
      setSelectedLeads(leads.map(lead => lead.id))
    }
  }

  // Selecionar todos de uma origem
  const selectBySource = async (sourceGroup) => {
    try {
      const response = await fetch(`/api/leads/by-source/${encodeURIComponent(sourceGroup)}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      
      if (response.ok) {
        const data = await response.json()
        const sourceLeadIds = data.leads.map(lead => lead.id)
        setSelectedLeads(prev => [...new Set([...prev, ...sourceLeadIds])])
      }
    } catch (error) {
      console.error('Erro ao selecionar leads por origem:', error)
    }
  }

  // Deletar leads selecionados
  const deleteBulkLeads = async () => {
    if (selectedLeads.length === 0) return
    
    const confirmed = window.confirm(`Tem certeza que deseja deletar ${selectedLeads.length} lead(s)?`)
    if (!confirmed) return

    try {
      const response = await fetch('/api/leads/bulk', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ leadIds: selectedLeads })
      })

      if (response.ok) {
        const data = await response.json()
        alert(data.message)
        setSelectedLeads([])
        loadLeads(currentPage, leadsPerPage)
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao deletar leads:', error)
      alert('Erro ao deletar leads')
    }
  }

  const filteredLeads = leads

  const getStatusColor = (status) => {
    switch (status) {
      case 'Novo': return 'bg-blue-100 text-blue-800'
      case 'Contatado': return 'bg-yellow-100 text-yellow-800'
      case 'Qualificado': return 'bg-green-100 text-green-800'
      case 'Perdido': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const exportLeads = () => {
    const csvContent = [
      ['Nome', 'Username', 'Telefone', 'Origem', 'Data Captura'],
      ...filteredLeads.map(lead => [
        lead.name,
        lead.username,
        lead.phone,
        lead.source,
        lead.capturedAt
      ])
    ].map(row => row.join(',')).join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv' })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads_${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    window.URL.revokeObjectURL(url)
  }

  const openImportModal = async () => {
    setShowImportModal(true)
    setIsLoading(true)
    
    try {
      const sessionsResponse = await fetch('/api/sessions', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      const sessionsData = await sessionsResponse.json()
      setSessions(sessionsData.sessions || [])
    } catch (error) {
      console.error('Erro ao carregar sessões:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const loadGroups = async (sessionId) => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/sessions/${sessionId}/groups`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })
      const data = await response.json()
      setGroups(data.groups || [])
    } catch (error) {
      console.error('Erro ao carregar grupos:', error)
      setGroups([])
    } finally {
      setIsLoading(false)
    }
  }

  const importLeads = async () => {
    if (!selectedSession || !selectedGroup) {
      alert('Por favor, selecione uma sessão e um grupo')
      return
    }

    setIsLoading(true)
    try {
      const selectedGroupData = groups.find(g => g.id === selectedGroup)
      
      const response = await fetch('/api/leads/import-from-group', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          sessionId: selectedSession,
          groupId: selectedGroup,
          groupTitle: selectedGroupData?.title || `Grupo ${selectedGroup}`
        })
      })

      const result = await response.json()

      if (response.ok) {
        alert(`Sucesso! ${result.imported} leads importados, ${result.existing} já existiam`)
        setShowImportModal(false)
        await loadLeads()
        setSelectedSession('')
        setSelectedGroup('')
        setGroups([])
      } else {
        alert(`Erro: ${result.error}`)
      }
    } catch (error) {
      console.error('Erro ao importar leads:', error)
      alert('Erro ao importar leads')
    } finally {
      setIsLoading(false)
    }
  }

  const openBulkSendModal = () => {
    if (selectedLeads.length === 0) {
      alert('Selecione pelo menos um lead')
      return
    }
    setShowBulkSendModal(true)
  }

  // Carregar sessões quando necessário
  useEffect(() => {
    if (sendAs === 'user' && showBulkSendModal) {
      const loadSessionsForBulk = async () => {
        try {
          const sessionsResponse = await fetch('/api/sessions', {
            headers: {
              'Authorization': `Bearer ${localStorage.getItem('token')}`
            }
          })
          const sessionsData = await sessionsResponse.json()
          setSessions(sessionsData.sessions || [])
        } catch (error) {
          console.error('Erro ao carregar sessões:', error)
        }
      }
      loadSessionsForBulk()
    }
  }, [sendAs, showBulkSendModal])

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-7xl mx-auto w-full px-6 py-8">
        {/* Header */}
        <div className="page-header text-center">
          <h1 className="page-title flex items-center justify-center gap-3">
            <Users className="w-10 h-10 text-primary-600" />
            Leads Capturados
          </h1>
          <p className="page-subtitle">Gerencie todos os leads capturados dos bots Telegram</p>
          <div className="flex justify-center gap-3 mt-6">
            <button
              onClick={openImportModal}
              className="btn btn-primary inline-flex items-center gap-2"
            >
              <Upload className="w-5 h-5" />
              Importar Leads
            </button>
            <button
              onClick={exportLeads}
              className="btn btn-secondary inline-flex items-center gap-2"
            >
              <Download className="w-5 h-5" />
              Exportar CSV
            </button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Total de Leads</p>
                <p className="text-3xl font-bold text-gray-900">{totalLeads.toLocaleString()}</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center">
                <Users className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Selecionados</p>
                <p className="text-3xl font-bold text-blue-600">{selectedLeads.length}</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center">
                <CheckSquare className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Página Atual</p>
                <p className="text-3xl font-bold text-green-600">{currentPage} / {totalPages}</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center">
                <Eye className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>

          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-gray-600 mb-1">Origens</p>
                <p className="text-3xl font-bold text-purple-600">{sourceGroups.length}</p>
              </div>
              <div className="w-14 h-14 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center">
                <Bot className="w-7 h-7 text-white" />
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="card mb-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Buscar por nome, username ou telefone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="input pl-10"
                />
              </div>
            </div>
            <div className="sm:w-60">
              <select
                value={sourceFilter}
                onChange={(e) => setSourceFilter(e.target.value)}
                className="input"
              >
                <option value="Todas">Todas as Origens</option>
                {sourceGroups.map(group => (
                  <option key={group.id} value={group.source}>
                    {group.displayName} ({group.count})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:w-32">
              <select
                value={leadsPerPage}
                onChange={(e) => changeLeadsPerPage(Number(e.target.value))}
                className="input"
              >
                <option value={50}>50 / página</option>
                <option value={100}>100 / página</option>
                <option value={200}>200 / página</option>
              </select>
            </div>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        <div className="card mb-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <h3 className="text-lg font-semibold text-gray-900">Ações em Massa</h3>
              <span className="text-sm text-gray-600">
                {selectedLeads.length} de {leads.length} selecionados
              </span>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={toggleSelectAll}
                className="btn btn-outline inline-flex items-center gap-2 text-sm"
              >
                {selectedLeads.length === leads.length ? (
                  <>
                    <Square className="w-4 h-4" />
                    Desmarcar Todos
                  </>
                ) : (
                  <>
                    <CheckSquare className="w-4 h-4" />
                    Selecionar Todos
                  </>
                )}
              </button>
              
              {/* Botão de seleção por origem */}
              <div className="relative group">
                <button className="btn btn-outline inline-flex items-center gap-2 text-sm">
                  <Bot className="w-4 h-4" />
                  Por Origem
                  <MoreVertical className="w-4 h-4" />
                </button>
                <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10">
                  <div className="p-2 max-h-60 overflow-y-auto">
                    {sourceGroups.map(group => (
                      <button
                        key={group.id}
                        onClick={() => selectBySource(group.source)}
                        className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50 rounded flex items-center justify-between"
                      >
                        <span className="truncate">{group.displayName}</span>
                        <span className="text-xs bg-gray-100 px-2 py-1 rounded-full ml-2">
                          {group.count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {selectedLeads.length > 0 && (
                <>
                  <button
                    onClick={openBulkSendModal}
                    className="btn btn-primary inline-flex items-center gap-2 text-sm"
                  >
                    <Send className="w-4 h-4" />
                    Enviar Mensagem ({selectedLeads.length})
                  </button>
                  <button
                    onClick={deleteBulkLeads}
                    className="btn btn-danger inline-flex items-center gap-2 text-sm"
                  >
                    <Trash2 className="w-4 h-4" />
                    Deletar ({selectedLeads.length})
                  </button>
                  <button
                    onClick={() => setSelectedLeads([])}
                    className="btn btn-outline inline-flex items-center gap-2 text-sm"
                  >
                    <X className="w-4 h-4" />
                    Limpar
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Leads Table */}
        <div className="card">
          <div className="border-b border-gray-200 pb-4 mb-6">
            <h2 className="text-xl font-bold text-gray-900">
              Leads ({totalLeads.toLocaleString()})
            </h2>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                    <input
                      type="checkbox"
                      checked={selectedLeads.length === leads.length && leads.length > 0}
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Lead
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Contato
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Origem
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data Captura
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-20">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-12 text-center">
                      <div className="flex flex-col items-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-4"></div>
                        <p className="text-gray-500">Carregando leads...</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredLeads.map((lead) => (
                    <tr key={lead.id} className={`hover:bg-gray-50 transition-colors ${selectedLeads.includes(lead.id) ? 'bg-blue-50' : ''}`}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <input
                          type="checkbox"
                          checked={selectedLeads.includes(lead.id)}
                          onChange={() => toggleLeadSelection(lead.id)}
                          className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center">
                            <User className="w-5 h-5 text-white" />
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">{lead.name}</div>
                            {lead.username && (
                              <div className="text-xs text-gray-500">{lead.username}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{lead.phone}</div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900 max-w-xs">
                          <div className="bg-gray-100 px-3 py-1 rounded-full text-xs font-medium truncate">
                            {lead.source}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">{lead.capturedAt}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center gap-2">
                          <button 
                            className="text-blue-600 hover:text-blue-900 transition-colors"
                            title="Ver detalhes"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button 
                            className="text-green-600 hover:text-green-900 transition-colors"
                            title="Enviar mensagem"
                          >
                            <MessageCircle className="w-4 h-4" />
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

        {/* Paginação */}
        {!loading && totalPages > 1 && (
          <div className="bg-white rounded-lg shadow-sm border p-4 mt-6">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-600">
                Mostrando {leads.length} de {totalLeads.toLocaleString()} leads
                (Página {currentPage} de {totalPages})
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => changePage(1)}
                  disabled={currentPage === 1}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Primeira
                </button>
                
                <button
                  onClick={() => changePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Anterior
                </button>
                
                {/* Páginas numeradas */}
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const pageNum = Math.max(1, Math.min(totalPages - 4, Math.max(1, currentPage - 2))) + i;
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
                  disabled={currentPage === totalPages}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Próxima
                </button>
                
                <button
                  onClick={() => changePage(totalPages)}
                  disabled={currentPage === totalPages}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  Última
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredLeads.length === 0 && (
          <div className="text-center py-12">
            <Users className="mx-auto h-12 w-12 text-gray-400" />
            <h3 className="mt-2 text-sm font-medium text-gray-900">
              {searchTerm || sourceFilter !== 'Todas' ? 'Nenhum lead encontrado' : 'Nenhum lead importado ainda'}
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              {searchTerm || sourceFilter !== 'Todas' 
                ? 'Tente ajustar os filtros para encontrar leads'
                : 'Importe leads de grupos do Telegram para começar'
              }
            </p>
            {!searchTerm && sourceFilter === 'Todas' && (
              <div className="mt-6">
                <button
                  onClick={openImportModal}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 mx-auto transition-colors"
                >
                  <Upload className="w-4 h-4" />
                  Importar Leads
                </button>
              </div>
            )}
          </div>
        )}

        {/* Import Modal */}
        {showImportModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Importar Leads de Grupo/Canal</h3>
              
              {/* Explicação sobre tipos */}
              <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <h4 className="font-medium text-blue-900 mb-2">📖 Diferença entre Grupos e Canais:</h4>
                <div className="space-y-2 text-sm text-blue-800">
                  <div className="flex items-start gap-2">
                    <span className="font-medium">🏢 Grupo (Supergrupo):</span>
                    <span>Conversas onde todos podem enviar mensagens. Membros podem interagir entre si.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="font-medium">📢 Canal:</span>
                    <span>Apenas administradores podem postar. Membros só recebem mensagens.</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="font-medium">💬 Chat:</span>
                    <span>Conversas privadas ou grupos pequenos (não suportado para importação).</span>
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Selecionar Sessão
                  </label>
                  <select
                    value={selectedSession}
                    onChange={(e) => {
                      setSelectedSession(e.target.value)
                      loadGroups(e.target.value)
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={isLoading}
                  >
                    <option value="">Selecione uma sessão...</option>
                    {sessions.filter(s => s.isConnected).map(session => (
                      <option key={session.id} value={session.id}>
                        {session.sessionName} ({session.phoneNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Selecionar Grupo ou Canal
                  </label>
                  <select
                    value={selectedGroup}
                    onChange={(e) => setSelectedGroup(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    disabled={isLoading || !selectedSession}
                  >
                    <option value="">Selecione um grupo ou canal...</option>
                    {groups
                      .filter(group => group.type === 'group' || group.type === 'channel')
                      .map(group => {
                        const getIcon = (type) => {
                          switch(type) {
                            case 'group': return '🏢';
                            case 'channel': return '📢';
                            default: return '💬';
                          }
                        };
                        
                        const getTypeLabel = (type) => {
                          switch(type) {
                            case 'group': return 'Grupo';
                            case 'channel': return 'Canal';
                            default: return 'Chat';
                          }
                        };
                        
                        const getTypeColor = (type) => {
                          switch(type) {
                            case 'group': return 'text-green-600';
                            case 'channel': return 'text-blue-600';
                            default: return 'text-gray-600';
                          }
                        };
                        
                        return (
                          <option key={group.id} value={group.id}>
                            {getIcon(group.type)} {group.title} - {getTypeLabel(group.type)} ({group.membersCount} membros)
                          </option>
                        );
                      })
                    }
                  </select>
                  
                  {/* Lista visual dos grupos/canais */}
                  {groups.length > 0 && (
                    <div className="mt-3 max-h-60 overflow-y-auto border border-gray-200 rounded-lg">
                      {groups
                        .filter(group => group.type === 'group' || group.type === 'channel')
                        .map(group => {
                          const getIcon = (type) => {
                            switch(type) {
                              case 'group': return '🏢';
                              case 'channel': return '📢';
                              default: return '💬';
                            }
                          };
                          
                          const getTypeLabel = (type) => {
                            switch(type) {
                              case 'group': return 'Grupo';
                              case 'channel': return 'Canal';
                              default: return 'Chat';
                            }
                          };
                          
                          const getTypeColor = (type) => {
                            switch(type) {
                              case 'group': return 'bg-green-100 text-green-800';
                              case 'channel': return 'bg-blue-100 text-blue-800';
                              default: return 'bg-gray-100 text-gray-800';
                            }
                          };
                          
                          const isSelected = selectedGroup === group.id;
                          
                          return (
                            <div
                              key={group.id}
                              className={`p-3 border-b border-gray-100 cursor-pointer hover:bg-gray-50 ${isSelected ? 'bg-blue-50 border-blue-200' : ''}`}
                              onClick={() => setSelectedGroup(group.id)}
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <span className="text-2xl">{getIcon(group.type)}</span>
                                  <div>
                                    <div className="font-medium text-gray-900">{group.title}</div>
                                    <div className="text-sm text-gray-500">{group.membersCount} membros</div>
                                  </div>
                                </div>
                                <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(group.type)}`}>
                                  {getTypeLabel(group.type)}
                                </span>
                              </div>
                            </div>
                          );
                        })
                      }
                    </div>
                  )}
                  
                  {/* Aviso sobre chats privados */}
                  {groups.some(group => group.type === 'chat') && (
                    <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                      <div className="flex items-start gap-2">
                        <span className="text-yellow-600">⚠️</span>
                        <div className="text-sm text-yellow-800">
                          <strong>Nota:</strong> Chats privados e grupos pequenos não aparecem na lista pois não suportam importação de membros em massa.
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  onClick={() => setShowImportModal(false)}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                  disabled={isLoading}
                >
                  Cancelar
                </button>
                <button
                  onClick={importLeads}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg transition-colors disabled:opacity-50"
                  disabled={isLoading || !selectedSession || !selectedGroup}
                >
                  {isLoading ? 'Importando...' : 'Importar Leads'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Bulk Send Modal */}
        {showBulkSendModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white rounded-lg p-6 w-full max-w-4xl max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-gray-900">Enviar Mensagens em Massa</h3>
                <button
                  onClick={() => setShowBulkSendModal(false)}
                  className="text-gray-400 hover:text-gray-600"
                  disabled={isSending}
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Configurações de Envio */}
                <div className="space-y-4">
                  <h4 className="text-lg font-medium text-gray-900">Configurações de Envio</h4>
                  
                  {/* Tipo de Envio */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-3">
                      Tipo de Envio
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => setSendAs('user')}
                        className={`p-4 rounded-lg border-2 transition-all ${
                          sendAs === 'user'
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        disabled={isSending}
                      >
                        <User className="w-6 h-6 mx-auto mb-2" />
                        <div className="text-sm font-medium">Usuário</div>
                        <div className="text-xs text-gray-500 mt-1">
                          Mais natural, limites menores
                        </div>
                      </button>
                      <button
                        onClick={() => setSendAs('bot')}
                        className={`p-4 rounded-lg border-2 transition-all ${
                          sendAs === 'bot'
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        disabled={isSending}
                      >
                        <Bot className="w-6 h-6 mx-auto mb-2" />
                        <div className="text-sm font-medium">Bot</div>
                        <div className="text-xs text-gray-500 mt-1">
                          Mais rápido, limites maiores
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Sessão (apenas para usuário) */}
                  {sendAs === 'user' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Sessão do Telegram
                      </label>
                      <select
                        value={selectedSession}
                        onChange={(e) => setSelectedSession(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        disabled={isSending}
                      >
                        <option value="">Selecione uma sessão...</option>
                        {sessions.map(session => (
                          <option key={session.id} value={session.id}>
                            {session.sessionName} ({session.phoneNumber})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Token do Bot (apenas para bot) */}
                  {sendAs === 'bot' && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Token do Bot
                      </label>
                      <input
                        type="password"
                        value={botToken}
                        onChange={(e) => setBotToken(e.target.value)}
                        placeholder="123456789:ABCdefGhIjKlMnOpQrStUvWxYz"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        disabled={isSending}
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Obtenha o token do @BotFather no Telegram
                      </p>
                    </div>
                  )}

                  {/* Delay entre mensagens */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Delay entre Mensagens (ms)
                    </label>
                    <select
                      value={delayBetweenMessages}
                      onChange={(e) => setDelayBetweenMessages(Number(e.target.value))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      disabled={isSending}
                    >
                      <option value={500}>500ms - Muito Rápido (risky)</option>
                      <option value={1000}>1 segundo - Rápido</option>
                      <option value={2000}>2 segundos - Normal</option>
                      <option value={5000}>5 segundos - Conservador</option>
                      <option value={10000}>10 segundos - Muito Conservador</option>
                    </select>
                    <p className="text-xs text-gray-500 mt-1">
                      Delays maiores reduzem o risco de rate limiting
                    </p>
                  </div>
                </div>

                {/* Conteúdo da Mensagem */}
                <div className="space-y-4">
                  <h4 className="text-lg font-medium text-gray-900">Conteúdo da Mensagem</h4>
                  
                  {/* Mensagem */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Texto da Mensagem
                    </label>
                    <textarea
                      value={bulkMessage}
                      onChange={(e) => setBulkMessage(e.target.value)}
                      placeholder="Olá! Como você está? 👋"
                      rows={6}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                      disabled={isSending}
                    />
                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                      <span>{bulkMessage.length} caracteres</span>
                      <span>Máximo: 4096 caracteres</span>
                    </div>
                  </div>

                  {/* Upload de arquivo */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Anexar Arquivo (Opcional)
                    </label>
                    {!selectedFile ? (
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-gray-400 transition-colors">
                        <Paperclip className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                        <div className="text-sm text-gray-600 mb-2">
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
                          disabled={isSending}
                        />
                        <div className="text-xs text-gray-500">
                          Fotos, vídeos, áudios, PDF ou ZIP (máx. 50MB)
                        </div>
                      </div>
                    ) : (
                      <div className="border border-gray-300 rounded-lg p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Paperclip className="w-5 h-5 text-gray-400" />
                            <div>
                              <div className="text-sm font-medium text-gray-900">
                                {selectedFile.name}
                              </div>
                              <div className="text-xs text-gray-500">
                                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => setSelectedFile(null)}
                            className="text-red-600 hover:text-red-800"
                            disabled={isSending}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Leads selecionados */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Leads Selecionados ({selectedLeads.length})
                    </label>
                    <div className="border border-gray-300 rounded-lg p-3 max-h-32 overflow-y-auto bg-gray-50">
                      {selectedLeads.map(leadId => {
                        const lead = leads.find(l => l.id === leadId)
                        return lead ? (
                          <div key={leadId} className="flex items-center justify-between py-1">
                            <span className="text-sm text-gray-700">
                              {lead.name} {lead.username && `(${lead.username})`}
                            </span>
                            <button
                              onClick={() => toggleLeadSelection(leadId)}
                              className="text-red-600 hover:text-red-800 text-xs"
                              disabled={isSending}
                            >
                              Remover
                            </button>
                          </div>
                        ) : null
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Rodapé do Modal */}
              <div className="mt-6 pt-6 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-gray-600">
                    <div className="flex items-center gap-4">
                      <span>📊 {selectedLeads.length} leads</span>
                      <span>⏱️ ~{Math.ceil((selectedLeads.length * delayBetweenMessages) / 1000)}s</span>
                      <span> {sendAs === 'user' ? 'Usuário' : 'Bot'}</span>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <button
                      onClick={() => setShowBulkSendModal(false)}
                      className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                      disabled={isSending}
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={() => {
                        // Implemente a lógica para enviar mensagens em massa
                      }}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2"
                      disabled={
                        isSending || 
                        !bulkMessage.trim() || 
                        selectedLeads.length === 0 ||
                        (sendAs === 'user' && !selectedSession) || 
                        (sendAs === 'bot' && !botToken.trim())
                      }
                    >
                      {isSending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          Enviando...
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          Enviar Mensagens
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Leads