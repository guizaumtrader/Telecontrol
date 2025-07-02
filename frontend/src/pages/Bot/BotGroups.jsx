import React, { useState, useEffect } from 'react'
import { Users, Plus, Edit, Trash2, Hash, CheckCircle, AlertCircle, X, Save, RefreshCw, Download } from 'lucide-react'
import { toast } from 'react-hot-toast'

function BotGroups() {
  const [groups, setGroups] = useState([])
  const [sessions, setSessions] = useState([])
  const [loading, setLoading] = useState(true)
  const [syncingGroups, setSyncingGroups] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [showSyncModal, setShowSyncModal] = useState(false)
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const [editingGroup, setEditingGroup] = useState(null)
  const [formData, setFormData] = useState({
    name: '',
    groupId: '',
    type: 'GROUP'
  })

  console.log('🔍 BotGroups renderizando...', { groups, loading, showModal })

  // Carregar grupos e sessões ao montar o componente
  useEffect(() => {
    console.log('🔍 BotGroups useEffect executando...')
    loadGroups()
    loadSessions()
  }, [])

  const loadGroups = async () => {
    try {
      console.log('🔍 Carregando grupos...')
      setLoading(true)
      const response = await fetch('/api/groups', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      console.log('🔍 Response status:', response.status)

      if (!response.ok) {
        throw new Error('Erro ao carregar grupos')
      }

      const data = await response.json()
      console.log('🔍 Dados recebidos:', data)
      setGroups(data)
    } catch (error) {
      console.error('❌ Erro ao carregar grupos:', error)
      toast.error('Erro ao carregar grupos')
      setGroups([]) // Garantir que groups seja um array
    } finally {
      setLoading(false)
      console.log('🔍 Loading finalizado')
    }
  }

  const loadSessions = async () => {
    try {
      const response = await fetch('/api/sessions', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (!response.ok) {
        throw new Error('Erro ao carregar sessões')
      }

      const data = await response.json()
      console.log('🔍 Dados das sessões recebidos:', data)
      
      // Verificar se data.sessions existe e é um array
      const sessionsArray = Array.isArray(data.sessions) ? data.sessions : Array.isArray(data) ? data : []
      setSessions(sessionsArray.filter(session => session.isConnected))
    } catch (error) {
      console.error('❌ Erro ao carregar sessões:', error)
      setSessions([])
    }
  }

  const handleSyncGroups = async () => {
    if (!selectedSessionId) {
      toast.error('Selecione uma sessão conectada')
      return
    }

    try {
      setSyncingGroups(true)
      console.log('🔄 Sincronizando grupos da sessão:', selectedSessionId)
      
      const response = await fetch(`/api/groups/sync-from-telegram/${selectedSessionId}`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Erro ao sincronizar grupos')
      }

      toast.success(`Sincronização concluída! ${data.stats.created} criados, ${data.stats.updated} atualizados`)
      setShowSyncModal(false)
      loadGroups() // Recarregar lista de grupos
    } catch (error) {
      console.error('❌ Erro ao sincronizar grupos:', error)
      toast.error(error.message)
    } finally {
      setSyncingGroups(false)
    }
  }

  const handleCreateGroup = () => {
    setEditingGroup(null)
    setFormData({
      name: '',
      groupId: '',
      type: 'GROUP'
    })
    setShowModal(true)
  }

  const handleEditGroup = (group) => {
    setEditingGroup(group)
    setFormData({
      name: group.name,
      groupId: group.groupId,
      type: group.type
    })
    setShowModal(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.name.trim() || !formData.groupId.trim()) {
      toast.error('Nome e ID do grupo são obrigatórios')
      return
    }

    try {
      const url = editingGroup 
        ? `/api/groups/${editingGroup.id}`
        : '/api/groups'
      
      const method = editingGroup ? 'PUT' : 'POST'

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(formData)
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Erro ao salvar grupo')
      }

      toast.success(editingGroup ? 'Grupo atualizado com sucesso!' : 'Grupo criado com sucesso!')
      setShowModal(false)
      loadGroups()
    } catch (error) {
      console.error('Erro ao salvar grupo:', error)
      toast.error(error.message)
    }
  }

  const handleDeleteGroup = async (group) => {
    if (!confirm(`Tem certeza que deseja deletar o grupo "${group.name}"?`)) {
      return
    }

    try {
      const response = await fetch(`/api/groups/${group.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Erro ao deletar grupo')
      }

      toast.success('Grupo deletado com sucesso!')
      loadGroups()
    } catch (error) {
      console.error('Erro ao deletar grupo:', error)
      toast.error(error.message)
    }
  }

  const formatGroupType = (type) => {
    const typeMap = {
      'GROUP': 'Grupo',
      'group': 'Grupo',
      'CHANNEL': 'Canal',
      'channel': 'Canal',
      'supergroup': 'Supergrupo',
      'chat': 'Chat'
    }
    return typeMap[type] || 'Desconhecido'
  }

  const getGroupTypeColor = (type) => {
    const colorMap = {
      'GROUP': 'bg-blue-100 text-blue-800',
      'group': 'bg-blue-100 text-blue-800',
      'CHANNEL': 'bg-purple-100 text-purple-800',
      'channel': 'bg-purple-100 text-purple-800',
      'supergroup': 'bg-green-100 text-green-800',
      'chat': 'bg-gray-100 text-gray-800'
    }
    return colorMap[type] || 'bg-gray-100 text-gray-800'
  }

  console.log('🔍 Renderizando com loading:', loading)

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f9fafb 0%, #ffffff 50%, #f9fafb 100%)', display: 'flex' }}>
        <div style={{ maxWidth: '1152px', margin: '0 auto', width: '100%', padding: '2rem 1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '16rem' }}>
            <div style={{ 
              animation: 'spin 1s linear infinite', 
              borderRadius: '50%', 
              height: '8rem', 
              width: '8rem', 
              borderBottom: '2px solid #2563eb' 
            }}>
              Carregando...
            </div>
          </div>
        </div>
      </div>
    )
  }

  console.log('🔍 Renderizando conteúdo principal')

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #f9fafb 0%, #ffffff 50%, #f9fafb 100%)', padding: '2rem' }}>
      <div style={{ maxWidth: '1152px', margin: '0 auto', width: '100%' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Header */}
          <div style={{ marginBottom: '2rem' }}>
            <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', color: '#111827', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <Users style={{ width: '2.5rem', height: '2.5rem', color: '#2563eb' }} />
              Grupos/Canais
            </h1>
            <p style={{ color: '#6b7280', fontSize: '1.125rem' }}>Gerencie seus grupos e canais do Telegram</p>
          </div>

          {/* Info Card */}
          <div style={{ background: '#eff6ff', border: '1px solid #dbeafe', borderRadius: '0.75rem', padding: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
              <div style={{ width: '2rem', height: '2rem', background: '#3b82f6', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Users style={{ width: '1rem', height: '1rem', color: 'white' }} />
              </div>
              <div>
                <h4 style={{ fontWeight: '600', color: '#1e3a8a', marginBottom: '0.25rem' }}>Grupos e Canais</h4>
                <p style={{ color: '#1d4ed8', fontSize: '0.875rem' }}>
                  Adicione e gerencie seus grupos e canais do Telegram para usar em campanhas e clonagem.
                </p>
              </div>
            </div>
          </div>

          {/* Action Button */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ background: 'white', borderRadius: '0.75rem', padding: '1rem', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #f3f4f6', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', minWidth: '5rem' }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#111827' }}>{Array.isArray(groups) ? groups.length : 0}</span>
                <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Total</span>
              </div>
              <div style={{ background: 'white', borderRadius: '0.75rem', padding: '1rem', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #f3f4f6', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', minWidth: '5rem' }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#2563eb' }}>{Array.isArray(groups) ? groups.filter(g => g.type === 'GROUP').length : 0}</span>
                <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Grupos</span>
              </div>
              <div style={{ background: 'white', borderRadius: '0.75rem', padding: '1rem', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #f3f4f6', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', minWidth: '5rem' }}>
                <span style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#7c3aed' }}>{Array.isArray(groups) ? groups.filter(g => g.type === 'CHANNEL').length : 0}</span>
                <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>Canais</span>
              </div>
            </div>
            
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                onClick={() => setShowSyncModal(true)}
                disabled={sessions.length === 0}
                style={{ 
                  background: sessions.length === 0 ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)', 
                  color: 'white',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  cursor: sessions.length === 0 ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
                }}
                title={sessions.length === 0 ? 'Nenhuma sessão conectada' : 'Listar grupos/canais do Telegram'}
              >
                <Download style={{ width: '1.25rem', height: '1.25rem' }} />
                Listar do Telegram
              </button>
              
              <button
                onClick={handleCreateGroup}
                style={{ 
                  background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)', 
                  color: 'white',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)'
                }}
              >
                <Plus style={{ width: '1.25rem', height: '1.25rem' }} />
                Adicionar Manual
              </button>
            </div>
          </div>

          {/* Groups List */}
          {!Array.isArray(groups) || groups.length === 0 ? (
            <div style={{ background: 'white', borderRadius: '1rem', padding: '3rem', textAlign: 'center', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #f3f4f6' }}>
              <Users size={64} style={{ color: '#d1d5db', margin: '0 auto 1rem' }} />
              <h3 style={{ fontSize: '1.125rem', fontWeight: '600', color: '#111827', marginBottom: '0.5rem' }}>Nenhum grupo cadastrado</h3>
              <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>
                Adicione seus grupos e canais do Telegram para começar a usar.
              </p>
              <button
                onClick={handleCreateGroup}
                style={{ 
                  background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)', 
                  color: 'white',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '0.75rem',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.875rem',
                  fontWeight: '500'
                }}
              >
                <Plus style={{ width: '1.25rem', height: '1.25rem' }} />
                Adicionar Primeiro Grupo
              </button>
            </div>
          ) : (
            <div style={{ background: 'white', borderRadius: '1rem', padding: '1.5rem', boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)', border: '1px solid #f3f4f6' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #e5e7eb' }}>
                      <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontWeight: '600', color: '#374151' }}>Nome</th>
                      <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontWeight: '600', color: '#374151' }}>ID do Grupo</th>
                      <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontWeight: '600', color: '#374151' }}>Tipo</th>
                      <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontWeight: '600', color: '#374151' }}>Permissão</th>
                      <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontWeight: '600', color: '#374151' }}>Participantes</th>
                      <th style={{ textAlign: 'left', padding: '0.75rem 1rem', fontWeight: '600', color: '#374151' }}>Data de Criação</th>
                      <th style={{ textAlign: 'center', padding: '0.75rem 1rem', fontWeight: '600', color: '#374151' }}>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((group) => (
                      <tr key={group.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '1rem' }}>
                          <div style={{ fontWeight: '500', color: '#111827' }}>{group.name}</div>
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Hash style={{ width: '1rem', height: '1rem', color: '#9ca3af' }} />
                            <span style={{ fontFamily: 'monospace', fontSize: '0.875rem', color: '#6b7280' }}>{group.groupId}</span>
                          </div>
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{ 
                            padding: '0.25rem 0.5rem', 
                            borderRadius: '9999px', 
                            fontSize: '0.75rem', 
                            fontWeight: '500',
                            ...getGroupTypeColorInline(group.type)
                          }}>
                            {formatGroupType(group.type)}
                          </span>
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            {group.creator && (
                              <span style={{ 
                                padding: '0.125rem 0.375rem', 
                                borderRadius: '9999px', 
                                fontSize: '0.625rem', 
                                fontWeight: '500',
                                background: '#fef3c7',
                                color: '#92400e'
                              }}>
                                Criador
                              </span>
                            )}
                            {group.admin && !group.creator && (
                              <span style={{ 
                                padding: '0.125rem 0.375rem', 
                                borderRadius: '9999px', 
                                fontSize: '0.625rem', 
                                fontWeight: '500',
                                background: '#dbeafe',
                                color: '#1e40af'
                              }}>
                                Admin
                              </span>
                            )}
                            {!group.creator && !group.admin && (
                              <span style={{ 
                                padding: '0.125rem 0.375rem', 
                                borderRadius: '9999px', 
                                fontSize: '0.625rem', 
                                fontWeight: '500',
                                background: '#f3f4f6',
                                color: '#6b7280'
                              }}>
                                Membro
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Users style={{ width: '1rem', height: '1rem', color: '#9ca3af' }} />
                            <span style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                              {group.participantCount || group.participantCount === 0 ? group.participantCount.toLocaleString() : '-'}
                            </span>
                          </div>
                        </td>
                        <td style={{ padding: '1rem', fontSize: '0.875rem', color: '#6b7280' }}>
                          {new Date(group.createdAt).toLocaleDateString('pt-BR')}
                        </td>
                        <td style={{ padding: '1rem', textAlign: 'center' }}>
                          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
                            <button
                              onClick={() => handleEditGroup(group)}
                              style={{ 
                                padding: '0.5rem', 
                                background: '#fbbf24', 
                                color: 'white', 
                                borderRadius: '0.5rem', 
                                border: 'none', 
                                cursor: 'pointer' 
                              }}
                            >
                              <Edit style={{ width: '1rem', height: '1rem' }} />
                            </button>
                            <button
                              onClick={() => handleDeleteGroup(group)}
                              style={{ 
                                padding: '0.5rem', 
                                background: '#ef4444', 
                                color: 'white', 
                                borderRadius: '0.5rem', 
                                border: 'none', 
                                cursor: 'pointer' 
                              }}
                            >
                              <Trash2 style={{ width: '1rem', height: '1rem' }} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal */}
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50
        }}>
          <div style={{
            background: 'white',
            borderRadius: '1rem',
            padding: '2rem',
            width: '100%',
            maxWidth: '32rem',
            margin: '1rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#111827' }}>
                {editingGroup ? 'Editar Grupo/Canal' : 'Novo Grupo/Canal'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                style={{ 
                  padding: '0.5rem', 
                  background: 'transparent', 
                  border: 'none', 
                  cursor: 'pointer',
                  color: '#6b7280'
                }}
              >
                <X style={{ width: '1.5rem', height: '1.5rem' }} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                  Nome do Grupo/Canal
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  style={{
                    display: 'block',
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.75rem',
                    fontSize: '0.875rem'
                  }}
                  placeholder="Ex: Meu Grupo de Vendas"
                  required
                />
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                  ID do Grupo/Canal
                </label>
                <input
                  type="text"
                  value={formData.groupId}
                  onChange={(e) => setFormData({ ...formData, groupId: e.target.value })}
                  style={{
                    display: 'block',
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.75rem',
                    fontSize: '0.875rem',
                    fontFamily: 'monospace'
                  }}
                  placeholder="Ex: -1001234567890"
                  required
                />
              </div>

              <div style={{ marginBottom: '1.5rem' }}>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                  Tipo
                </label>
                <select
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  style={{
                    display: 'block',
                    width: '100%',
                    padding: '0.75rem 1rem',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.75rem',
                    fontSize: '0.875rem'
                  }}
                >
                  <option value="GROUP">Grupo</option>
                  <option value="CHANNEL">Canal</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  style={{
                    padding: '0.75rem 1.5rem',
                    background: 'white',
                    color: '#374151',
                    border: '1px solid #d1d5db',
                    borderRadius: '0.75rem',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: '500'
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  style={{
                    padding: '0.75rem 1.5rem',
                    background: 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.75rem',
                    cursor: 'pointer',
                    fontSize: '0.875rem',
                    fontWeight: '500',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Save style={{ width: '1rem', height: '1rem' }} />
                  {editingGroup ? 'Atualizar' : 'Criar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Sincronização */}
      {showSyncModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 50
        }}>
          <div style={{
            background: 'white',
            borderRadius: '1rem',
            padding: '2rem',
            width: '100%',
            maxWidth: '32rem',
            margin: '1rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#111827' }}>
                Listar Grupos/Canais do Telegram
              </h2>
              <button
                onClick={() => setShowSyncModal(false)}
                style={{ 
                  padding: '0.5rem', 
                  background: 'transparent', 
                  border: 'none', 
                  cursor: 'pointer',
                  color: '#6b7280'
                }}
              >
                <X style={{ width: '1.5rem', height: '1.5rem' }} />
              </button>
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: '0.75rem', padding: '1rem', marginBottom: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <AlertCircle style={{ width: '1.25rem', height: '1.25rem', color: '#f59e0b', flexShrink: 0, marginTop: '0.125rem' }} />
                  <div>
                    <h4 style={{ fontWeight: '600', color: '#92400e', marginBottom: '0.25rem' }}>Como funciona</h4>
                    <p style={{ color: '#92400e', fontSize: '0.875rem' }}>
                      Esta função vai buscar todos os grupos e canais que você administra ou tem acesso no Telegram conectado e salvar/atualizar no banco de dados.
                    </p>
                  </div>
                </div>
              </div>

              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: '600', color: '#374151', marginBottom: '0.5rem' }}>
                Selecione a sessão conectada
              </label>
              <select
                value={selectedSessionId}
                onChange={(e) => setSelectedSessionId(e.target.value)}
                style={{
                  display: 'block',
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid #d1d5db',
                  borderRadius: '0.75rem',
                  fontSize: '0.875rem'
                }}
                required
              >
                <option value="">Escolha uma sessão...</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {session.sessionName} ({session.phoneNumber})
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                disabled={syncingGroups}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: 'white',
                  color: '#374151',
                  border: '1px solid #d1d5db',
                  borderRadius: '0.75rem',
                  cursor: syncingGroups ? 'not-allowed' : 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500'
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSyncGroups}
                disabled={syncingGroups || !selectedSessionId}
                style={{
                  padding: '0.75rem 1.5rem',
                  background: syncingGroups || !selectedSessionId ? '#9ca3af' : 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: '0.75rem',
                  cursor: syncingGroups || !selectedSessionId ? 'not-allowed' : 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                {syncingGroups ? (
                  <>
                    <RefreshCw style={{ width: '1rem', height: '1rem', animation: 'spin 1s linear infinite' }} />
                    Sincronizando...
                  </>
                ) : (
                  <>
                    <Download style={{ width: '1rem', height: '1rem' }} />
                    Listar e Salvar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Função auxiliar para cores inline
function getGroupTypeColorInline(type) {
  const colorMap = {
    'GROUP': { background: '#dbeafe', color: '#1e40af' },
    'group': { background: '#dbeafe', color: '#1e40af' },
    'CHANNEL': { background: '#ede9fe', color: '#7c2d12' },
    'channel': { background: '#ede9fe', color: '#7c2d12' },
    'supergroup': { background: '#dcfce7', color: '#166534' },
    'chat': { background: '#f3f4f6', color: '#374151' }
  }
  return colorMap[type] || { background: '#f3f4f6', color: '#374151' }
}

export default BotGroups 