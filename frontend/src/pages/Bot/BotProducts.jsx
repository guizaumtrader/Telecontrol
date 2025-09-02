import React, { useState, useEffect } from 'react'
import { 
  Package, 
  Plus, 
  Edit2, 
  Trash2, 
  Eye,
  Copy,
  ExternalLink,
  RefreshCw,
  Settings,
  DollarSign,
  Calendar,
  Users,
  Link,
  AlertCircle,
  CheckCircle,
  XCircle,
  Zap,
  Globe,
  Bot
} from 'lucide-react'
import { useSessionContext } from '../../contexts/SessionContext'

function BotProducts() {
  // Contexto de sessão
  const { selectedSession, selectedSessionId } = useSessionContext()

  // Estados principais
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingAction, setLoadingAction] = useState(null)

  // Estados para modais
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [showDetailsModal, setShowDetailsModal] = useState(false)
  const [showWebhookModal, setShowWebhookModal] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)

  // Estados para opções
  const [options, setOptions] = useState({
    sessions: [],
    groups: []
  })

  // Estados para formulário
  const [formData, setFormData] = useState({
    sessionId: '',
    groupId: '',
    name: '',
    description: '',
    price: '',
    planType: 'MENSAL',
    planDays: 30,
    externalProductId: '',
    externalOfferId: '',
    platformName: '',
    allowMultiple: true,
    maxSubscriptions: ''
  })

  // Carregar dados ao montar
  useEffect(() => {
    loadProducts()
    loadOptions()
  }, [])

  // Atualizar sessionId do formulário quando a sessão ativa mudar
  useEffect(() => {
    if (selectedSessionId) {
      setFormData(prev => ({ ...prev, sessionId: selectedSessionId }))
    }
  }, [selectedSessionId])

  // Carregar produtos
  const loadProducts = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/products', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setProducts(data.products || [])
      } else {
        console.error('Erro ao carregar produtos')
        setProducts([])
      }
    } catch (error) {
      console.error('Erro ao carregar produtos:', error)
      setProducts([])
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

  // Criar produto
  const handleCreateProduct = async (e) => {
    e.preventDefault()
    
    if (!selectedSessionId) {
      alert('Nenhuma sessão ativa encontrada. Conecte um bot primeiro.')
      return
    }

    setLoadingAction('create')

    try {
      const response = await fetch('/api/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          ...formData,
          sessionId: selectedSessionId,
          price: formData.price ? parseFloat(formData.price) : null,
          planDays: parseInt(formData.planDays),
          maxSubscriptions: formData.maxSubscriptions ? parseInt(formData.maxSubscriptions) : null
        })
      })

      if (response.ok) {
        setShowCreateModal(false)
        resetForm()
        loadProducts()
        alert('Produto criado com sucesso!')
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao criar produto:', error)
      alert('Erro ao criar produto')
    } finally {
      setLoadingAction(null)
    }
  }

  // Editar produto
  const handleEditProduct = async (e) => {
    e.preventDefault()
    setLoadingAction('edit')

    try {
      const response = await fetch(`/api/products/${selectedProduct.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          ...formData,
          price: formData.price ? parseFloat(formData.price) : null,
          planDays: parseInt(formData.planDays),
          maxSubscriptions: formData.maxSubscriptions ? parseInt(formData.maxSubscriptions) : null
        })
      })

      if (response.ok) {
        setShowEditModal(false)
        setSelectedProduct(null)
        resetForm()
        loadProducts()
        alert('Produto atualizado com sucesso!')
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao editar produto:', error)
      alert('Erro ao editar produto')
    } finally {
      setLoadingAction(null)
    }
  }

  // Excluir produto
  const handleDeleteProduct = async (id) => {
    if (!confirm('Tem certeza que deseja excluir este produto?')) return

    setLoadingAction(`delete-${id}`)
    try {
      const response = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (response.ok) {
        loadProducts()
        alert('Produto excluído com sucesso!')
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao excluir produto:', error)
      alert('Erro ao excluir produto')
    } finally {
      setLoadingAction(null)
    }
  }

  // Obter URL do webhook
  const handleGetWebhookUrl = async (productId) => {
    setLoadingAction(`webhook-${productId}`)
    try {
      const response = await fetch(`/api/products/${productId}/webhook-url`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      })

      if (response.ok) {
        const data = await response.json()
        setSelectedProduct({ ...selectedProduct, webhookUrl: data.webhookUrl, instructions: data.instructions })
        setShowWebhookModal(true)
      } else {
        const error = await response.json()
        alert(`Erro: ${error.error}`)
      }
    } catch (error) {
      console.error('Erro ao obter URL do webhook:', error)
      alert('Erro ao obter URL do webhook')
    } finally {
      setLoadingAction(null)
    }
  }

  // Funções auxiliares
  const resetForm = () => {
    setFormData({
      sessionId: selectedSessionId || '',
      groupId: '',
      name: '',
      description: '',
      price: '',
      planType: 'MENSAL',
      planDays: 30,
      externalProductId: '',
      externalOfferId: '',
      platformName: '',
      allowMultiple: true,
      maxSubscriptions: ''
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

  const openEditModal = (product) => {
    setSelectedProduct(product)
    setFormData({
      sessionId: product.sessionId,
      groupId: product.groupId,
      name: product.name,
      description: product.description || '',
      price: product.price?.toString() || '',
      planType: product.planType,
      planDays: product.planDays,
      externalProductId: product.externalProductId || '',
      externalOfferId: product.externalOfferId || '',
      platformName: product.platformName || '',
      allowMultiple: product.allowMultiple,
      maxSubscriptions: product.maxSubscriptions?.toString() || ''
    })
    setShowEditModal(true)
  }

  const openDetailsModal = (product) => {
    setSelectedProduct(product)
    setShowDetailsModal(true)
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
    alert('Copiado para a área de transferência!')
  }

  const formatCurrency = (value) => {
    if (!value) return 'Gratuito'
    return new Intl.NumberFormat('pt-BR', { 
      style: 'currency', 
      currency: 'BRL' 
    }).format(value)
  }

  const getPlatformIcon = (platform) => {
    switch (platform) {
      case 'HOTMART': return '🔥'
      case 'MONETIZZE': return '💰' 
      case 'KIWIFY': return '🥝'
      default: return '🌐'
    }
  }

  const getPlanTypeLabel = (planType) => {
    const types = {
      MENSAL: 'Mensal (30 dias)',
      TRIMESTRAL: 'Trimestral (90 dias)', 
      SEMESTRAL: 'Semestral (180 dias)',
      ANUAL: 'Anual (365 dias)',
      VITALICIO: 'Vitalício'
    }
    return types[planType] || planType
  }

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
              <Package className="w-10 h-10 text-primary-600" />
              Produtos e Ofertas
            </h1>
            <p className="page-subtitle">Gerencie produtos que se integram automaticamente com plataformas de venda</p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={openCreateModal}
              className="btn btn-primary inline-flex items-center gap-2"
            >
              <Plus className="w-5 h-5" />
              Novo Produto
            </button>
            <button
              onClick={loadProducts}
              className="btn btn-secondary inline-flex items-center gap-2"
              disabled={loading}
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          </div>

          {/* Products Grid */}
          {products.length === 0 ? (
            <div className="text-center py-12">
              <Package size={64} className="text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Nenhum produto encontrado
              </h3>
              <p className="text-gray-600 mb-6">
                Crie seu primeiro produto para começar a vender acessos automaticamente.
              </p>
              <button
                onClick={openCreateModal}
                className="btn btn-primary inline-flex items-center gap-2"
              >
                <Plus className="w-5 h-5" />
                Criar Primeiro Produto
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <div key={product.id} className="card hover:shadow-lg transition-shadow">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                        <Package className="w-6 h-6 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900">{product.name}</h3>
                        <p className="text-sm text-gray-600">{product.group?.name}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {product.platformName && (
                        <span className="text-lg" title={product.platformName}>
                          {getPlatformIcon(product.platformName)}
                        </span>
                      )}
                      <span className={`w-3 h-3 rounded-full ${product.isActive ? 'bg-green-500' : 'bg-gray-400'}`}></span>
                    </div>
                  </div>

                  {product.description && (
                    <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                      {product.description}
                    </p>
                  )}

                  <div className="space-y-3 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Preço:</span>
                      <span className="font-semibold text-green-600">
                        {formatCurrency(product.price)}
                      </span>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Plano:</span>
                      <span className="text-sm font-medium">
                        {getPlanTypeLabel(product.planType)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-sm text-gray-600">Assinaturas:</span>
                      <span className="text-sm font-medium">
                        {product.activeSubscriptions || 0}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openDetailsModal(product)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Ver detalhes"
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      onClick={() => openEditModal(product)}
                      className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                      title="Editar"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleGetWebhookUrl(product.id)}
                      className="p-2 text-purple-600 hover:bg-purple-50 rounded-lg transition-colors"
                      title="Webhook"
                      disabled={loadingAction === `webhook-${product.id}`}
                    >
                      <Link size={16} />
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(product.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Excluir"
                      disabled={loadingAction === `delete-${product.id}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Modal Criar Produto */}
          {showCreateModal && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl max-w-3xl w-full p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-gray-900">Novo Produto</h3>
                  {selectedSession && (
                    <div className="flex items-center gap-2 text-sm text-gray-600 bg-blue-50 px-3 py-1 rounded-full">
                      <Bot className="w-4 h-4 text-blue-600" />
                      <span>{selectedSession.sessionName} ({selectedSession.phoneNumber})</span>
                    </div>
                  )}
                </div>

                <form onSubmit={handleCreateProduct} className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                      <label className="label">Nome do Produto *</label>
                      <input
                        type="text"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        className="input"
                        placeholder="Ex: Canal Investimentos Premium"
                        required
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="label">Descrição</label>
                      <textarea
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        className="input min-h-20"
                        placeholder="Descreva o que o cliente receberá..."
                      />
                    </div>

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
                      <label className="label">Preço (R$)</label>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.price}
                        onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                        className="input"
                        placeholder="0.00"
                      />
                    </div>

                    <div>
                      <label className="label">Tipo de Plano *</label>
                      <select
                        value={formData.planType}
                        onChange={(e) => {
                          const planDaysMap = { MENSAL: 30, TRIMESTRAL: 90, SEMESTRAL: 180, ANUAL: 365, VITALICIO: 3650 }
                          setFormData({ 
                            ...formData, 
                            planType: e.target.value,
                            planDays: planDaysMap[e.target.value] || 30
                          })
                        }}
                        className="input"
                        required
                      >
                        <option value="MENSAL">Mensal (30 dias)</option>
                        <option value="TRIMESTRAL">Trimestral (90 dias)</option>
                        <option value="SEMESTRAL">Semestral (180 dias)</option>
                        <option value="ANUAL">Anual (365 dias)</option>
                        <option value="VITALICIO">Vitalício</option>
                      </select>
                    </div>

                    <div>
                      <label className="label">Duração (dias)</label>
                      <input
                        type="number"
                        value={formData.planDays}
                        onChange={(e) => setFormData({ ...formData, planDays: e.target.value })}
                        className="input"
                        min="1"
                      />
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <h4 className="font-semibold text-gray-900 mb-3">Integração Externa</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="label">Plataforma</label>
                        <select
                          value={formData.platformName}
                          onChange={(e) => setFormData({ ...formData, platformName: e.target.value })}
                          className="input"
                        >
                          <option value="">Selecione...</option>
                          <option value="HOTMART">🔥 Hotmart</option>
                          <option value="MONETIZZE">💰 Monetizze</option>
                          <option value="KIWIFY">🥝 Kiwify</option>
                        </select>
                      </div>

                      <div>
                        <label className="label">ID do Produto</label>
                        <input
                          type="text"
                          value={formData.externalProductId}
                          onChange={(e) => setFormData({ ...formData, externalProductId: e.target.value })}
                          className="input"
                          placeholder="Ex: 12345"
                        />
                      </div>

                      <div>
                        <label className="label">ID da Oferta</label>
                        <input
                          type="text"
                          value={formData.externalOfferId}
                          onChange={(e) => setFormData({ ...formData, externalOfferId: e.target.value })}
                          className="input"
                          placeholder="Ex: 67890"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="border-t pt-4">
                    <h4 className="font-semibold text-gray-900 mb-3">Configurações Avançadas</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          id="allowMultiple"
                          checked={formData.allowMultiple}
                          onChange={(e) => setFormData({ ...formData, allowMultiple: e.target.checked })}
                          className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                        />
                        <label htmlFor="allowMultiple" className="text-sm font-medium text-gray-700">
                          Permitir múltiplas compras
                        </label>
                      </div>

                      <div>
                        <label className="label">Limite de Assinaturas</label>
                        <input
                          type="number"
                          value={formData.maxSubscriptions}
                          onChange={(e) => setFormData({ ...formData, maxSubscriptions: e.target.value })}
                          className="input"
                          placeholder="Deixe vazio para ilimitado"
                          min="1"
                        />
                      </div>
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
                      {loadingAction === 'create' ? 'Criando...' : 'Criar Produto'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Modal Webhook */}
          {showWebhookModal && selectedProduct && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-2xl max-w-4xl w-full p-6 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-gray-900">Configurar Webhook</h3>
                  <button
                    onClick={() => setShowWebhookModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <XCircle size={24} />
                  </button>
                </div>

                <div className="space-y-6">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <h4 className="font-semibold text-blue-900 mb-2">URL do Webhook</h4>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={selectedProduct.webhookUrl || ''}
                        readOnly
                        className="input flex-1 text-sm font-mono"
                      />
                      <button
                        onClick={() => copyToClipboard(selectedProduct.webhookUrl)}
                        className="btn btn-secondary inline-flex items-center gap-2"
                      >
                        <Copy size={16} />
                        Copiar
                      </button>
                    </div>
                  </div>

                  {selectedProduct.instructions && (
                    <div className="space-y-4">
                      <h4 className="font-semibold text-gray-900">Instruções por Plataforma</h4>
                      
                      {Object.entries(selectedProduct.instructions).map(([platform, instruction]) => (
                        <div key={platform} className="bg-gray-50 rounded-xl p-4">
                          <h5 className="font-medium text-gray-900 mb-2 capitalize">
                            {getPlatformIcon(platform.toUpperCase())} {platform}
                          </h5>
                          <p className="text-sm text-gray-700">{instruction}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="bg-yellow-50 rounded-xl p-4">
                    <h4 className="font-semibold text-yellow-900 mb-2">⚡ Como Funciona</h4>
                    <ol className="list-decimal list-inside space-y-2 text-sm text-yellow-800">
                      <li>Configure esta URL na sua plataforma de vendas</li>
                      <li>Quando alguém comprar, o webhook será chamado automaticamente</li>
                      <li>O sistema criará uma assinatura e gerará um link único</li>
                      <li>O cliente receberá acesso ao grupo/canal automaticamente</li>
                      <li>Quando vencer, será removido automaticamente</li>
                    </ol>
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

export default BotProducts 