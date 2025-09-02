import React, { useState, useEffect, useRef } from 'react'
import { 
  MessageSquare, 
  Plus, 
  Bot, 
  Image, 
  Video, 
  Clock, 
  Link, 
  Play, 
  Save, 
  Trash2, 
  Settings,
  ArrowRight,
  MousePointer,
  Type,
  Timer,
  ExternalLink,
  Command,
  Eye,
  EyeOff,
  Download,
  Upload,
  X,
  ChevronDown,
  Bold,
  Italic,
  Underline,
  Check,
  Edit3,
  Power,
  ChevronUp,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Move
} from 'lucide-react'

// Componente FlowCard inteligente
const FlowCard = ({ flow, bots, onEdit, onDelete, onToggleActive, onUpdateFlow, onBotsChange }) => {
  const [isEditingName, setIsEditingName] = useState(false)
  const [tempName, setTempName] = useState(flow.name)
  const [showBotSelector, setShowBotSelector] = useState(false)
  
  const handleNameSave = () => {
    if (tempName.trim() && tempName !== flow.name) {
      onUpdateFlow(flow.id, { name: tempName.trim() })
    }
    setIsEditingName(false)
  }
  
  const handleNameCancel = () => {
    setTempName(flow.name)
    setIsEditingName(false)
  }
  
  const handleBotToggle = (botId, isChecked) => {
    const currentBots = flow.selectedBots || []
    const newBots = isChecked 
      ? [...currentBots, botId]
      : currentBots.filter(id => id !== botId)
    
    onBotsChange(flow.id, newBots)
  }
  
  const isFlowReady = flow.active && flow.selectedBots && flow.selectedBots.length > 0 && flow.nodes > 0
  
  return (
    <div className={`bg-white rounded-xl p-4 transition-all duration-200 border-2 ${
      isFlowReady 
        ? 'border-green-200 shadow-green-100 hover:shadow-lg' 
        : 'border-gray-200 hover:shadow-lg'
    }`}>
      {/* Header com nome editável e toggle */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          {isEditingName ? (
            <div className="flex items-center gap-2 mb-2">
              <input
                type="text"
                value={tempName}
                onChange={(e) => setTempName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleNameSave()
                  if (e.key === 'Escape') handleNameCancel()
                }}
                className="flex-1 text-lg font-semibold bg-gray-50 border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <button
                onClick={handleNameSave}
                className="text-green-600 hover:text-green-800"
                title="Salvar"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={handleNameCancel}
                className="text-gray-600 hover:text-gray-800"
                title="Cancelar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div 
              className="flex items-center gap-2 mb-2 cursor-pointer group"
              onClick={() => setIsEditingName(true)}
            >
              <h4 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600">
                {flow.name}
              </h4>
              <Edit3 className="w-4 h-4 text-gray-400 group-hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          )}
          
          <div className="flex items-center gap-4 text-sm text-gray-500">
            <span>{flow.nodes} nós</span>
            <span>{flow.selectedBots?.length || 0} bot(s)</span>
          </div>
        </div>
        
        {/* Toggle de Ativação */}
        <div className="flex items-center gap-2">
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={flow.active}
              onChange={(e) => onToggleActive(flow.id, e.target.checked)}
              className="sr-only peer"
            />
            <div className={`relative w-11 h-6 rounded-full peer transition-colors ${
              flow.active 
                ? 'bg-green-500' 
                : 'bg-gray-300'
            } peer-checked:bg-green-500 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-green-300`}>
              <div className={`absolute top-[2px] left-[2px] bg-white border border-gray-300 rounded-full h-5 w-5 transition-transform ${
                flow.active ? 'translate-x-full border-white' : ''
              }`}></div>
            </div>
          </label>
          <span className={`text-xs font-medium ${
            flow.active ? 'text-green-600' : 'text-gray-600'
          }`}>
            {flow.active ? 'Ativo' : 'Inativo'}
          </span>
        </div>
      </div>
      
      {/* Status inteligente */}
      <div className={`p-3 rounded-lg mb-4 ${
        isFlowReady
          ? 'bg-green-50 border border-green-200'
          : flow.active && (!flow.selectedBots || flow.selectedBots.length === 0)
            ? 'bg-orange-50 border border-orange-200'
            : !flow.active
              ? 'bg-gray-50 border border-gray-200'
              : 'bg-blue-50 border border-blue-200'
      }`}>
        <div className="flex items-center gap-2">
          {isFlowReady ? (
            <>
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-sm font-medium text-green-700">
                🚀 Funcionando! Bots respondem automaticamente
              </span>
            </>
          ) : flow.active && (!flow.selectedBots || flow.selectedBots.length === 0) ? (
            <>
              <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
              <span className="text-sm font-medium text-orange-700">
                ⚠️ Ativo mas sem bots conectados
              </span>
            </>
          ) : !flow.active ? (
            <>
              <div className="w-2 h-2 bg-gray-500 rounded-full"></div>
              <span className="text-sm font-medium text-gray-700">
                😴 Fluxo desativado
              </span>
            </>
          ) : (
            <>
              <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
              <span className="text-sm font-medium text-blue-700">
                ⚙️ Configurando...
              </span>
            </>
          )}
        </div>
      </div>
      
      {/* Seleção de Bots */}
      <div className="mb-4">
        <button
          onClick={() => setShowBotSelector(!showBotSelector)}
          className="w-full flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
        >
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-gray-600" />
            <span className="text-sm font-medium text-gray-700">
              Bots Conectados ({flow.selectedBots?.length || 0})
            </span>
          </div>
          <ChevronDown className={`w-4 h-4 text-gray-600 transition-transform ${
            showBotSelector ? 'rotate-180' : ''
          }`} />
        </button>
        
        {showBotSelector && (
          <div className="mt-2 p-3 bg-gray-50 rounded-lg space-y-2 max-h-40 overflow-y-auto">
            {bots.length === 0 ? (
              <div className="text-center py-4 text-gray-500">
                <Bot className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Nenhum bot disponível</p>
                <p className="text-xs">Conecte bots na seção "Sessões"</p>
              </div>
            ) : (
              bots.map((bot) => (
                <label key={bot.id} className="flex items-center gap-3 p-2 rounded cursor-pointer hover:bg-white transition-colors">
                  <input
                    type="checkbox"
                    checked={flow.selectedBots?.includes(bot.id) || false}
                    onChange={(e) => handleBotToggle(bot.id, e.target.checked)}
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="flex items-center gap-2 flex-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="text-sm font-medium text-gray-900">{bot.name}</span>
                    <span className="text-xs text-gray-500">({bot.username})</span>
                  </div>
                </label>
              ))
            )}
          </div>
        )}
      </div>
      
      {/* Ações */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => onEdit(flow)}
          className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors"
        >
          <Settings className="w-4 h-4" />
          Editar Fluxo
        </button>
        <button 
          onClick={() => onDelete(flow.id)}
          className="flex items-center justify-center gap-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors"
          title="Excluir fluxo"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

function BotWelcome() {
  const [bots, setBots] = useState([])
  const [flows, setFlows] = useState([])
  const [selectedFlow, setSelectedFlow] = useState(null)
  const [showFlowBuilder, setShowFlowBuilder] = useState(false)
  const [draggedNode, setDraggedNode] = useState(null)
  const [flowNodes, setFlowNodes] = useState([])
  const [connections, setConnections] = useState([])
  // Sistema simples sem selectedConnection
  const [selectedNode, setSelectedNode] = useState(null)
  const canvasRef = useRef(null)
  const [dragConnection, setDragConnection] = useState(null)
  
  // Estados para gatilhos
  const [newTriggerType, setNewTriggerType] = useState('contains')
  const [newTriggerKeyword, setNewTriggerKeyword] = useState('')
  
  // Estado para feedback de conexões
  const [connectionFeedback, setConnectionFeedback] = useState({ show: false, message: '', type: 'success' })
  
  // Estados para zoom e pan
  const [zoomLevel, setZoomLevel] = useState(1)
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [lastPanPoint, setLastPanPoint] = useState({ x: 0, y: 0 })
  

  
  // Event listeners globais para pan
  useEffect(() => {
    const handleGlobalMouseUp = () => {
      setIsPanning(false)
    }
    
    const handleGlobalMouseMove = (e) => {
      if (isPanning) {
        const deltaX = e.clientX - lastPanPoint.x
        const deltaY = e.clientY - lastPanPoint.y
        setPanOffset(prev => ({
          x: prev.x + deltaX,
          y: prev.y + deltaY
        }))
        setLastPanPoint({ x: e.clientX, y: e.clientY })
      }
    }
    
    if (isPanning) {
      document.addEventListener('mousemove', handleGlobalMouseMove)
      document.addEventListener('mouseup', handleGlobalMouseUp)
    }
    
    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove)
      document.removeEventListener('mouseup', handleGlobalMouseUp)
    }
  }, [isPanning, lastPanPoint])

  // Tipos de nós disponíveis (removido 'button')
  const nodeTypes = [
    { type: 'text', icon: Type, label: 'Texto', color: 'bg-blue-500' },
    { type: 'image', icon: Image, label: 'Imagem', color: 'bg-green-500' },
    { type: 'video', icon: Video, label: 'Vídeo', color: 'bg-purple-500' },
    { type: 'delay', icon: Timer, label: 'Delay', color: 'bg-red-500' }
  ]

  // Carregar bots do usuário
  useEffect(() => {
    const loadBots = async () => {
      try {
        const token = localStorage.getItem('token')
        const response = await fetch('/api/bots/my-bots?activeOnly=true', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        
        if (response.ok) {
          const data = await response.json()
          if (data.success) {
            // Filtrar apenas bots ativos e online
            const activeBots = data.data.bots.filter(bot => 
              bot.isActive && bot.status === 'ONLINE'
            ).map(bot => ({
              id: bot.id,
              name: bot.name,
              username: bot.username,
              status: 'online'
            }))
            setBots(activeBots)
          }
        }
      } catch (error) {
        console.error('Erro ao carregar bots:', error)
        setBots([])
      }
    }
    
    loadBots()
  }, [])

  // Carregar fluxos existentes do backend
  useEffect(() => {
    const loadFlows = async () => {
      try {
        const token = localStorage.getItem('token')
        const response = await fetch('/api/flows', {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        
        if (response.ok) {
          const data = await response.json()
          if (data.success) {
            const mappedFlows = data.data.map(flow => ({
              id: flow.id,
              name: flow.name,
              nodes: Array.isArray(flow.nodes) ? flow.nodes.length : 0,
              active: flow.isActive,
              selectedBots: flow.selectedBots || [],
              description: flow.description,
              triggers: flow.triggers || [], // ✅ CORRIGIDO: Carregar triggers do banco
              flowData: {
                nodes: flow.nodes || [],
                connections: flow.connections || []
              },
              createdAt: flow.createdAt,
              updatedAt: flow.updatedAt
            }))
            
            console.log('✅ Fluxos carregados com triggers:', mappedFlows.map(f => ({ 
              name: f.name, 
              triggers: f.triggers 
            })))
            setFlows(mappedFlows)
          }
        } else {
          console.error('Erro ao carregar fluxos:', response.statusText)
          setFlows([]) // Fallback para array vazio
        }
      } catch (error) {
        console.error('Erro ao carregar fluxos:', error)
        setFlows([]) // Fallback para array vazio
      }
    }
    
    loadFlows()
  }, [])

  // Sistema simples - sem teclas especiais para conexões

  const createNewFlow = async () => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch('/api/flows', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
      name: 'Novo Fluxo',
          description: '',
          isActive: false,
          nodes: [],
          connections: [],
          selectedBots: []
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          const newFlow = {
            id: data.data.id,
            name: data.data.name,
      nodes: 0,
            active: data.data.isActive,
            selectedBots: data.data.selectedBots || [],
            description: data.data.description,
            flowData: {
              nodes: data.data.nodes || [],
              connections: data.data.connections || []
            },
            createdAt: data.data.createdAt,
            updatedAt: data.data.updatedAt
          }
          
    setFlows([...flows, newFlow])
    setSelectedFlow(newFlow)
    setShowFlowBuilder(true)
    setFlowNodes([])
    setConnections([])
        }
      } else {
        console.error('Erro ao criar fluxo:', response.statusText)
        alert('Erro ao criar fluxo. Tente novamente.')
      }
    } catch (error) {
      console.error('Erro ao criar fluxo:', error)
      alert('Erro ao criar fluxo. Tente novamente.')
    }
  }

  const editFlow = (flow) => {
    setSelectedFlow(flow)
    setShowFlowBuilder(true)
    
    // Carregar nós e conexões do fluxo se existirem
    if (flow.flowData) {
      setFlowNodes(flow.flowData.nodes || [])
      setConnections(flow.flowData.connections || [])
    } else {
    setFlowNodes([])
    setConnections([])
    }
  }

  const handleDragStart = (nodeType) => {
    setDraggedNode(nodeType)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    
    // Tentar obter dados do dataTransfer primeiro
    let nodeTypeData = null
    try {
      const dataTransferData = e.dataTransfer.getData('nodeType')
      if (dataTransferData) {
        nodeTypeData = JSON.parse(dataTransferData)
      }
    } catch (error) {
      console.log('Erro ao parsear dados do dataTransfer:', error)
    }
    
    // Fallback para draggedNode se dataTransfer falhar
    const nodeType = nodeTypeData || draggedNode
    if (!nodeType) return

    const rect = canvasRef.current.getBoundingClientRect()
    // Ajustar coordenadas para zoom e pan
    const rawX = e.clientX - rect.left
    const rawY = e.clientY - rect.top
    const x = (rawX - panOffset.x) / zoomLevel
    const y = (rawY - panOffset.y) / zoomLevel

    const newNode = {
      id: Date.now().toString(),
      type: nodeType.type,
      x: x - 75, // Centralizar o nó
      y: y - 40,
      data: {
        label: nodeType.label,
        content: '', // Iniciar vazio para edição inline
        settings: {},
        buttons: [], // Array para botões quando aplicável
        isEditing: true // Auto-abrir edição ao dropar
      }
    }

    setFlowNodes([...flowNodes, newNode])
    setSelectedNode(newNode) // Selecionar automaticamente o novo nó
    setDraggedNode(null)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
  }

  // ✅ NOVO SISTEMA DE BOTÕES - SIMPLES E FUNCIONAL
  const SimpleButtonManager = ({ node, onUpdate, nodes }) => {
    const [buttons, setButtons] = useState(node.data.buttons || [])
    const [focusedField, setFocusedField] = useState(null)
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
    const inputRefs = useRef({})

    // Manter foco no campo ativo
    useEffect(() => {
      if (focusedField && inputRefs.current[focusedField]) {
        inputRefs.current[focusedField].focus()
      }
    }, [focusedField])

    // Sincronizar com node.data.buttons quando mudar externamente
    useEffect(() => {
      const nodeButtons = node.data.buttons || []
      const currentButtons = buttons || []
      
      // Só sincronizar se não há mudanças não salvas
      if (!hasUnsavedChanges && 
          (nodeButtons.length !== currentButtons.length || 
           JSON.stringify(nodeButtons) !== JSON.stringify(currentButtons))) {
        setButtons(nodeButtons)
      }
    }, [node.data.buttons, hasUnsavedChanges])

    const addButton = () => {
      const newButton = {
        id: Date.now().toString(),
        text: '', // ✅ CAMPO VAZIO por padrão
        actionType: '', // ✅ CAMPO VAZIO por padrão
        targetNodeId: '',
        url: ''
      }
      console.log('🔘 Criando novo botão vazio:', newButton);
      const newButtons = [...buttons, newButton]
      setButtons(newButtons)
      setHasUnsavedChanges(true)
    }

    const updateButton = (buttonId, field, value) => {
      const newButtons = buttons.map(btn => 
        btn.id === buttonId ? { ...btn, [field]: value } : btn
      )
      setButtons(newButtons)
      setHasUnsavedChanges(true)
    }

    const removeButton = (buttonId) => {
      const newButtons = buttons.filter(btn => btn.id !== buttonId)
      setButtons(newButtons)
      setHasUnsavedChanges(true)
    }

    const updateNodeWithButtons = (newButtons) => {
      // Evitar atualizações desnecessárias
      const currentButtons = node.data.buttons || []
      if (JSON.stringify(newButtons) === JSON.stringify(currentButtons)) {
        return
      }
      
      console.log('🔘 Atualizando botões do nó:', node.id, newButtons);
      console.log('🔘 Configuração dos botões:', newButtons.map(btn => ({
        id: btn.id,
        text: btn.text,
        actionType: btn.actionType,
        targetNodeId: btn.targetNodeId,
        url: btn.url
      })));
      
      // Verificar se os botões estão configurados corretamente
      newButtons.forEach(btn => {
        if (btn.actionType === 'goto' && (!btn.targetNodeId || btn.targetNodeId === '')) {
          console.log('✅ Botão goto configurado corretamente (sem targetNodeId específico)');
        } else if (btn.actionType === 'url' && btn.url) {
          console.log('✅ Botão URL configurado corretamente:', btn.url);
        }
      });
      
      onUpdate({
        ...node,
        data: {
          ...node.data,
          buttons: newButtons
        }
      })
    }

    return (
      <div className="border-t pt-3 mt-3" style={{ maxWidth: '100%', overflow: 'hidden' }}>
        <div className="flex items-center justify-between mb-3">
          <label className="text-sm font-medium text-gray-700">
            Botões {buttons.length > 0 && `(${buttons.length})`}
          </label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                updateNodeWithButtons(buttons)
                setHasUnsavedChanges(false)
              }}
              className={`text-xs px-2 py-1 rounded flex items-center gap-1 ${
                hasUnsavedChanges 
                  ? 'bg-orange-600 hover:bg-orange-700 text-white' 
                  : 'bg-green-600 hover:bg-green-700 text-white'
              }`}
              type="button"
              title={hasUnsavedChanges ? "Salvar alterações dos botões" : "Botões salvos"}
            >
              <Check className="w-3 h-3" />
              {hasUnsavedChanges ? 'Salvar*' : 'Salvo'}
            </button>
            <button
              onClick={addButton}
              className="text-sm bg-blue-600 text-white px-2 py-1 rounded hover:bg-blue-700 flex items-center gap-1 flex-shrink-0"
              type="button"
            >
              <Plus className="w-3 h-3" />
              Add
            </button>
          </div>
        </div>
        
        <div 
          className="space-y-3 max-h-48 overflow-y-auto overflow-x-hidden max-w-full"
          onWheel={(e) => e.stopPropagation()}
        >
          {buttons.map((button) => (
                        <div
              key={button.id}
              className="bg-white border border-gray-300 p-3 rounded-lg shadow-sm max-w-full"
              onClick={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              style={{ width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}
            >
              {/* Texto do Botão */}
              <div className="mb-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  📝 Texto do Botão
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={(el) => inputRefs.current[`text-${button.id}`] = el}
                    type="text"
                    value={button.text}
                    onChange={(e) => {
                      e.stopPropagation()
                      updateButton(button.id, 'text', e.target.value)
                    }}
                    placeholder="Ex: Suporte"
                    className="flex-1 p-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 min-w-0"
                    onClick={(e) => {
                      e.stopPropagation()
                      setFocusedField(`text-${button.id}`)
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation()
                    }}
                    onFocus={(e) => {
                      e.stopPropagation()
                      setFocusedField(`text-${button.id}`)
                    }}
                    style={{ maxWidth: '100%', userSelect: 'text' }}
                  />
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      removeButton(button.id)
                    }}
                    className="p-2 text-red-500 hover:text-red-700 hover:bg-red-100 rounded transition-colors"
                    type="button"
                    title="Remover este botão"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              {/* Ação do Botão */}
              <div className="mb-3">
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  ⚡ Ação do Botão
                </label>
                <div>
                  <select
                    value={button.actionType}
                    onChange={(e) => {
                      e.stopPropagation()
                      updateButton(button.id, 'actionType', e.target.value)
                    }}
                    onClick={(e) => {
                      e.stopPropagation()
                      setFocusedField(`action-${button.id}`)
                    }}
                    onFocus={(e) => {
                      e.stopPropagation()
                      setFocusedField(`action-${button.id}`)
                    }}
                    className="w-full p-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white cursor-pointer"
                    style={{ maxWidth: '100%', boxSizing: 'border-box' }}
                  >
                    <option value="">Selecione uma ação...</option>
                    <option value="goto">🎯 Próximo Nó</option>
                    <option value="url">🔗 URL</option>
                  </select>
                </div>
              </div>
              
              {/* Campo específico baseado na ação */}
              
              {button.actionType === 'url' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    🔗 URL de Destino
                  </label>
                  <input
                    ref={(el) => inputRefs.current[`url-${button.id}`] = el}
                    type="url"
                    value={button.url}
                    onChange={(e) => {
                      e.stopPropagation()
                      updateButton(button.id, 'url', e.target.value)
                    }}
                    placeholder="https://site.com"
                    className="w-full p-2 border border-gray-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    onClick={(e) => {
                      e.stopPropagation()
                      setFocusedField(`url-${button.id}`)
                    }}
                    onMouseDown={(e) => {
                      e.stopPropagation()
                    }}
                    onFocus={(e) => {
                      e.stopPropagation()
                      setFocusedField(`url-${button.id}`)
                    }}
                    style={{ maxWidth: '100%', boxSizing: 'border-box' }}
                  />
                  <p className="text-xs text-gray-500 mt-1">Redirecionará para este link</p>
                </div>
              )}
              

              


            </div>
          ))}
          
          {buttons.length === 0 && (
            <div className="text-center py-4 text-gray-500 text-sm">
              <p>Nenhum botão adicionado</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  // Componente para edição inline de nós
  const NodeEditor = ({ node, onUpdate }) => {
    const [content, setContent] = useState(node.data.content || '')
    const [settings, setSettings] = useState(node.data.settings || {})
    const [formatting, setFormatting] = useState({
      bold: false,
      italic: false,
      underline: false
    })
    const textareaRef = useRef(null)

    // Prevenir propagação de eventos para evitar conflitos
    const handleContainerClick = (e) => {
      e.stopPropagation()
    }

    // ✅ CORREÇÃO RADICAL: trabalhar DIRETO com node.data - sem estado local
    const currentButtons = node.data.buttons || []

    const applyFormatting = (type) => {
      const textarea = textareaRef.current
      if (!textarea) return

      const start = textarea.selectionStart
      const end = textarea.selectionEnd
      const currentContent = textarea.value // ✅ USAR VALOR ATUAL DO TEXTAREA
      const selectedText = currentContent.substring(start, end)
      
      console.log('🎨 APLICANDO FORMATAÇÃO:', type)
      console.log('📝 Texto selecionado:', selectedText)
      console.log('📍 Posição:', start, 'até', end)
      
      if (selectedText) {
        let formattedText = selectedText
        
        switch (type) {
          case 'bold':
            formattedText = `**${selectedText}**`
            break
          case 'italic':
            formattedText = `*${selectedText}*`
            break
          case 'underline':
            formattedText = `__${selectedText}__`
            break
        }
        
        const newContent = currentContent.substring(0, start) + formattedText + currentContent.substring(end)
        console.log('✅ Novo conteúdo:', newContent)
        setContent(newContent)
        
        // Refocar o textarea e posicionar o cursor após a formatação
        setTimeout(() => {
          textarea.focus()
          const newCursorPos = start + formattedText.length
          textarea.setSelectionRange(newCursorPos, newCursorPos)
        }, 10)
      } else {
        // Se não há texto selecionado, adicionar os marcadores vazios
        let markers = ''
        switch (type) {
          case 'bold':
            markers = '****'
            break
          case 'italic':
            markers = '**'
            break
          case 'underline':
            markers = '____'
            break
        }
        
        const newContent = currentContent.substring(0, start) + markers + currentContent.substring(end)
        console.log('✅ Marcadores vazios:', newContent)
        setContent(newContent)
        
        // Posicionar cursor no meio dos marcadores
        setTimeout(() => {
          textarea.focus()
          const cursorPos = start + (markers.length / 2)
          textarea.setSelectionRange(cursorPos, cursorPos)
        }, 10)
      }
      
      // ✅ Atualizar o nó imediatamente para salvar a formatação
      onUpdate({
        ...node,
        data: {
          ...node.data,
          content: newContent, // ✅ USAR newContent EM VEZ DE content
          isEditing: true
        }
      })
    }



    // 🗑️ FUNÇÕES ANTIGAS REMOVIDAS - AGORA USA ButtonManager



    const handleSave = () => {
      onUpdate({
        ...node,
        data: {
          ...node.data,
          content,
          settings,
          buttons: currentButtons,
          isEditing: false
        }
      })
    }

    const renderEditor = () => {
      switch (node.type) {
        case 'text':
          return (
            <div className="space-y-3">
              <div className="flex gap-1 p-2 bg-gray-100 rounded mb-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    applyFormatting('bold')
                  }}
                  className="p-2 rounded hover:bg-blue-100 hover:text-blue-600 transition-colors active:bg-blue-200"
                  title="Negrito (**texto**)"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    applyFormatting('italic')
                  }}
                  className="p-2 rounded hover:bg-blue-100 hover:text-blue-600 transition-colors active:bg-blue-200"
                  title="Itálico (*texto*)"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault()
                    applyFormatting('underline')
                  }}
                  className="p-2 rounded hover:bg-blue-100 hover:text-blue-600 transition-colors active:bg-blue-200"
                  title="Sublinhado (__texto__)"
                >
                  <Underline className="w-4 h-4" />
                </button>
                <div className="ml-2 text-xs text-gray-500 self-center">
                  Selecione texto e clique nos botões
                </div>
              </div>
              <textarea
                ref={textareaRef}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Digite sua mensagem..."
                className="w-full p-2 border rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
                autoFocus
                onMouseDown={(e) => e.stopPropagation()}
                style={{ userSelect: 'text' }}
              />
              
              {/* ✅ SISTEMA DE BOTÕES SIMPLES E FUNCIONAL */}
              <SimpleButtonManager node={node} onUpdate={onUpdate} nodes={flowNodes} />
            </div>
          )
        
        case 'image':
          return (
            <div className="space-y-3">
              <input
                type="url"
                value={settings.imageUrl || ''}
                onChange={(e) => setSettings({...settings, imageUrl: e.target.value})}
                placeholder="URL da imagem"
                className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Legenda da imagem (opcional)"
                className="w-full p-2 border rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={2}
              />
              
              {/* ✅ SISTEMA DE BOTÕES PARA IMAGEM */}
              <SimpleButtonManager node={node} onUpdate={onUpdate} nodes={flowNodes} />
            </div>
          )
        
        case 'video':
          return (
            <div className="space-y-3">
              <input
                type="url"
                value={settings.videoUrl || ''}
                onChange={(e) => setSettings({...settings, videoUrl: e.target.value})}
                placeholder="URL do vídeo"
                className="w-full p-2 border rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
              />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Descrição do vídeo (opcional)"
                className="w-full p-2 border rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={2}
              />
              
              {/* ✅ SISTEMA DE BOTÕES PARA VÍDEO */}
              <SimpleButtonManager node={node} onUpdate={onUpdate} nodes={flowNodes} />
            </div>
          )
        
        case 'delay':
          return (
            <div className="space-y-4">
              {/* Header explicativo */}
              <div className="text-center p-3 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Timer className="w-5 h-5 text-red-600" />
                  <span className="font-semibold text-red-800">Configurar Delay</span>
                </div>
                <p className="text-xs text-red-700">
                  Define quanto tempo o fluxo deve aguardar antes de continuar
                </p>
              </div>
              
              {/* Configuração de tempo */}
              <div className="space-y-3">
                <label className="block text-sm font-medium text-gray-700">
                  ⏱️ Duração do Delay
                </label>
                
                <div className="grid grid-cols-2 gap-3">
                  {/* Campo de valor */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Valor
                    </label>
                    <input
                      type="number"
                      value={settings.duration || 1}
                      onChange={(e) => setSettings({...settings, duration: parseInt(e.target.value) || 1})}
                      placeholder="5"
                      min="1"
                      max="999"
                      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 text-center text-lg font-semibold"
                      autoFocus
                    />
                  </div>
                  
                  {/* Dropdown de unidade */}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Unidade
                    </label>
                    <select
                      value={settings.unit || 'seconds'}
                      onChange={(e) => setSettings({...settings, unit: e.target.value})}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500 bg-white text-center font-medium"
                    >
                      <option value="seconds">⏱️ Segundos</option>
                      <option value="minutes">⏰ Minutos</option>
                      <option value="hours">🕐 Horas</option>
                      <option value="days">📅 Dias</option>
                    </select>
                  </div>
                </div>
              </div>
              
              {/* Preview do delay */}
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Timer className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700">Preview:</span>
                </div>
                <div className="text-sm text-gray-600">
                  Aguardar <span className="font-semibold text-red-600">{settings.duration || 1}</span> {
                    settings.unit === 'seconds' ? 'segundo(s)' : 
                    settings.unit === 'minutes' ? 'minuto(s)' : 
                    settings.unit === 'hours' ? 'hora(s)' : 'dia(s)'
                  } antes de continuar
                </div>
              </div>
              
              {/* Dicas de uso */}
              <div className="p-2 bg-blue-50 border border-blue-200 rounded text-xs text-blue-800">
                <div className="font-semibold mb-1">💡 Dicas:</div>
                <ul className="space-y-1">
                  <li>• Use para criar pausas naturais na conversa</li>
                  <li>• Útil para simular "digitando..." do bot</li>
                  <li>• Pode ser usado para aguardar ações do usuário</li>
                </ul>
              </div>
            </div>
          )
        
        default:
          return (
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Configurar conteúdo..."
              className="w-full p-2 border rounded resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              rows={3}
              autoFocus
            />
          )
      }
    }

    return (
      <div className="space-y-3" onClick={handleContainerClick}>
        {renderEditor()}
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            className="flex-1 bg-blue-500 text-white px-3 py-1 rounded hover:bg-blue-600 transition-colors flex items-center justify-center gap-1"
          >
            <Check className="w-4 h-4" />
            Salvar
          </button>
          <button
            onClick={() => onUpdate({...node, data: {...node.data, isEditing: false}})}
            className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
          >
            Cancelar
          </button>
        </div>
      </div>
    )
  }

  // Componente para exibição de nós
  const NodeDisplay = ({ node }) => {
    // Função auxiliar para renderizar botões
    const renderButtons = (buttons) => {
      if (!buttons || buttons.length === 0) return null;
      
      return (
        <div className="flex flex-wrap gap-2 mt-2">
          {buttons.map((button, index) => (
            <div key={button.id} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium shadow-sm hover:shadow-md transition-all duration-200 ${
              button.actionType === 'url' 
                ? 'bg-gradient-to-r from-yellow-500 to-yellow-600 text-white' 
                : button.actionType === 'goto'
                ? 'bg-gradient-to-r from-green-500 to-green-600 text-white'
                : 'bg-gradient-to-r from-blue-500 to-blue-600 text-white'
            }`}>
              <span>{button.text || `Botão ${index + 1}`}</span>
              {button.actionType === 'url' && <span className="text-yellow-200">🔗</span>}
              {button.actionType === 'goto' && <span className="text-green-200">🎯</span>}
            </div>
          ))}
        </div>
      );
    };

    // ✅ FUNÇÃO PARA RENDERIZAR TEXTO FORMATADO
    const renderFormattedText = (text) => {
      if (!text) return 'Texto não configurado'
      
      // Converter markdown para HTML
      let formattedText = text
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') // **negrito**
        .replace(/\*(.*?)\*/g, '<em>$1</em>') // *itálico*
        .replace(/__(.*?)__/g, '<u>$1</u>') // __sublinhado__
        .replace(/\n/g, '<br>') // quebras de linha
      
      return <div dangerouslySetInnerHTML={{ __html: formattedText }} />
    }

    const renderContent = () => {
      if (!node.data.content && !node.data.settings && (!node.data.buttons || node.data.buttons.length === 0)) {
        return (
          <div className="text-gray-400 text-sm italic">
            Clique no ícone de configuração para editar
          </div>
        )
      }

      switch (node.type) {
        case 'text':
          return (
            <div className="space-y-2">
              <div className="text-sm text-gray-700">
                {renderFormattedText(node.data.content)}
              </div>
              {renderButtons(node.data.buttons)}
            </div>
          )
        
        case 'image':
          return (
            <div className="space-y-2">
              {node.data.settings?.imageUrl && (
                <div className="text-xs text-blue-600 truncate">
                  🖼️ {node.data.settings.imageUrl.substring(0, 30)}...
                </div>
              )}
              {node.data.content && (
                <div className="text-sm text-gray-700">
                  {renderFormattedText(node.data.content)}
                </div>
              )}
              {renderButtons(node.data.buttons)}
            </div>
          )
        
        case 'video':
          return (
            <div className="space-y-2">
              {node.data.settings?.videoUrl && (
                <div className="text-xs text-purple-600 truncate">
                  🎥 {node.data.settings.videoUrl.substring(0, 30)}...
                </div>
              )}
              {node.data.content && (
                <div className="text-sm text-gray-700">
                  {renderFormattedText(node.data.content)}
                </div>
              )}
              {renderButtons(node.data.buttons)}
            </div>
          )
        
        case 'delay':
          const duration = node.data.settings?.duration || node.data.settings?.delay || 1;
          const unit = node.data.settings?.unit || 'seconds';
          const unitLabel = unit === 'seconds' ? 'segundo(s)' : unit === 'minutes' ? 'minuto(s)' : unit === 'hours' ? 'hora(s)' : 'dia(s)';
          const unitIcon = unit === 'seconds' ? '⏱️' : unit === 'minutes' ? '⏰' : unit === 'hours' ? '🕐' : '📅';
          return (
            <div className="space-y-2">
              <div className="flex items-center gap-2 p-2 bg-red-50 border border-red-200 rounded-lg">
                <Timer className="w-4 h-4 text-red-600" />
                <div className="flex-1">
                  <div className="text-sm font-medium text-red-800">
                    Aguardar {duration} {unitLabel}
                  </div>
                  <div className="text-xs text-red-600">
                    {unitIcon} Delay configurado
                  </div>
                </div>
              </div>
              {renderButtons(node.data.buttons)}
            </div>
          )
        
        default:
          return (
            <div className="text-sm text-gray-700">
              {renderFormattedText(node.data.content) || 'Conteúdo não configurado'}
            </div>
          )
      }
    }

    return (
      <div className="min-h-[40px] flex items-center">
        {renderContent()}
      </div>
    )
  }

  const NodeSettings = ({ node, onUpdate, onClose }) => {
    const [content, setContent] = useState(node.data.content || '')
    const [settings, setSettings] = useState(node.data.settings || {})

    const handleSave = () => {
      onUpdate({
        ...node,
        data: {
          ...node.data,
          content,
          settings
        }
      })
      onClose()
    }

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
        <div className="bg-white rounded-xl p-6 w-96 max-h-[80vh] overflow-y-auto node-config-panel">
          <h3 className="text-lg font-semibold mb-4">Configurar {node.data.label}</h3>
          
          {node.type === 'text' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Mensagem</label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows="4"
                  placeholder="Digite sua mensagem..."
                />
              </div>
            </div>
          )}

          {node.type === 'image' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL da Imagem</label>
                <input
                  type="url"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="https://exemplo.com/imagem.jpg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Legenda (opcional)</label>
                <textarea
                  value={settings.caption || ''}
                  onChange={(e) => setSettings({...settings, caption: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows="2"
                  placeholder="Legenda da imagem..."
                />
              </div>
            </div>
          )}

          {node.type === 'video' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">URL do Vídeo</label>
                <input
                  type="url"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="https://exemplo.com/video.mp4"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Legenda (opcional)</label>
                <textarea
                  value={settings.caption || ''}
                  onChange={(e) => setSettings({...settings, caption: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  rows="2"
                  placeholder="Legenda do vídeo..."
                />
              </div>
            </div>
          )}

          {node.type === 'button' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Texto do Botão</label>
                <input
                  type="text"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="Clique aqui"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Tipo de Ação</label>
                <select
                  value={settings.actionType || 'url'}
                  onChange={(e) => setSettings({...settings, actionType: e.target.value})}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="url">URL/Link</option>
                  <option value="command">Comando (/start)</option>
                  <option value="flow">Continuar Fluxo</option>
                </select>
              </div>
              {settings.actionType === 'url' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">URL</label>
                  <input
                    type="url"
                    value={settings.url || ''}
                    onChange={(e) => setSettings({...settings, url: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="https://exemplo.com"
                  />
                </div>
              )}
              {settings.actionType === 'command' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Comando</label>
                  <input
                    type="text"
                    value={settings.command || '/start'}
                    onChange={(e) => setSettings({...settings, command: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="/start"
                  />
                </div>
              )}
            </div>
          )}

          {node.type === 'delay' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Tempo de Espera</label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={settings.duration || 1}
                    onChange={(e) => setSettings({...settings, duration: parseInt(e.target.value)})}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    min="1"
                  />
                  <select
                    value={settings.unit || 'seconds'}
                    onChange={(e) => setSettings({...settings, unit: e.target.value})}
                    className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="seconds">Segundos</option>
                    <option value="minutes">Minutos</option>
                    <option value="hours">Horas</option>
                    <option value="days">Dias</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 mt-6">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
            >
              Salvar
            </button>
          </div>
        </div>
      </div>
    )
  }

  const updateNode = (updatedNode) => {
    setFlowNodes(flowNodes.map(node => 
      node.id === updatedNode.id ? updatedNode : node
    ))
  }

  const deleteNode = (nodeId) => {
    setFlowNodes(flowNodes.filter(node => node.id !== nodeId))
    setConnections(connections.filter(conn => conn.from !== nodeId && conn.to !== nodeId))
    setSelectedNode(null)
  }

  const deleteFlow = async (flowId) => {
    if (confirm('Tem certeza que deseja excluir este fluxo?')) {
      try {
        const token = localStorage.getItem('token')
        const response = await fetch(`/api/flows/${flowId}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        })
        
        if (response.ok) {
          const data = await response.json()
          if (data.success) {
      setFlows(flows.filter(flow => flow.id !== flowId))
      if (selectedFlow?.id === flowId) {
        setSelectedFlow(null)
        setShowFlowBuilder(false)
      }
            console.log('Fluxo deletado com sucesso')
          }
        } else {
          console.error('Erro ao deletar fluxo:', response.statusText)
          alert('Erro ao deletar fluxo. Tente novamente.')
        }
      } catch (error) {
        console.error('Erro ao deletar fluxo:', error)
        alert('Erro ao deletar fluxo. Tente novamente.')
      }
    }
  }

  const toggleFlowActive = async (flowId, newActiveState) => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/flows/${flowId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          isActive: newActiveState
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          // Atualizar estado local
          setFlows(flows.map(flow => 
            flow.id === flowId 
              ? { ...flow, active: newActiveState }
              : flow
          ))
          
          console.log(`✅ Fluxo ${newActiveState ? 'ativado' : 'desativado'} com sucesso`)
        }
      } else {
        console.error('Erro ao alterar status do fluxo:', response.statusText)
        alert('Erro ao alterar status do fluxo. Tente novamente.')
      }
    } catch (error) {
      console.error('Erro ao alterar status do fluxo:', error)
      alert('Erro ao alterar status do fluxo. Tente novamente.')
    }
  }

  const updateFlowDetails = async (flowId, updates) => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/flows/${flowId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updates)
      })
      
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          // Atualizar estado local
          setFlows(flows.map(flow => 
            flow.id === flowId 
              ? { ...flow, ...updates }
              : flow
          ))
          
          console.log(`✅ Fluxo atualizado com sucesso`)
        }
      } else {
        console.error('Erro ao atualizar fluxo:', response.statusText)
        alert('Erro ao atualizar fluxo. Tente novamente.')
      }
    } catch (error) {
      console.error('Erro ao atualizar fluxo:', error)
      alert('Erro ao atualizar fluxo. Tente novamente.')
    }
  }

  const updateFlowBots = async (flowId, selectedBots) => {
    try {
      const token = localStorage.getItem('token')
      const response = await fetch(`/api/flows/${flowId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          selectedBots: selectedBots
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          // Atualizar estado local
          setFlows(flows.map(flow => 
            flow.id === flowId 
              ? { ...flow, selectedBots: selectedBots }
              : flow
          ))
          
          console.log(`✅ Bots do fluxo atualizados com sucesso`)
        }
      } else {
        console.error('Erro ao atualizar bots do fluxo:', response.statusText)
      }
    } catch (error) {
      console.error('Erro ao atualizar bots do fluxo:', error)
    }
  }

  // Funções para gerenciar gatilhos
  const addTrigger = () => {
    if (!newTriggerKeyword.trim()) return;
    
    const newTrigger = {
      type: newTriggerType,
      keyword: newTriggerKeyword.trim()
    };
    
    const updatedFlow = {
      ...selectedFlow,
      triggers: [...(selectedFlow.triggers || []), newTrigger]
    };
    
    setSelectedFlow(updatedFlow);
    setNewTriggerKeyword('');
  };

  const removeTrigger = (index) => {
    const updatedFlow = {
      ...selectedFlow,
      triggers: selectedFlow.triggers.filter((_, i) => i !== index)
    };
    
    setSelectedFlow(updatedFlow);
  };

  const connectNodes = (fromNodeId, toNodeId, sourceType = 'main') => {
    // Verificar se já existe uma conexão entre esses nós
    const existingConnection = connections.find(conn => 
      (conn.sourceId === fromNodeId && conn.targetId === toNodeId && conn.sourceType === sourceType) ||
      (conn.from === fromNodeId && conn.to === toNodeId && conn.sourceType === sourceType)
    )
    
    if (existingConnection) {
      console.log('⚠️ Conexão já existe entre os nós:', fromNodeId, '->', toNodeId)
      // Mostrar feedback visual temporário
      showConnectionFeedback('Conexão já existe!', 'error')
      return
    }
    
    // Verificar se não está tentando conectar um nó a ele mesmo
    if (fromNodeId === toNodeId) {
      console.log('⚠️ Não é possível conectar um nó a ele mesmo')
      showConnectionFeedback('Não é possível conectar um nó a ele mesmo!', 'error')
      return
    }
    
    // Verificar se não está criando uma conexão circular
    const wouldCreateCycle = checkForCycles(fromNodeId, toNodeId)
    if (wouldCreateCycle) {
      console.log('⚠️ Conexão circular detectada, não permitida')
      showConnectionFeedback('Conexão circular não permitida!', 'error')
      return
    }
    
    const newConnection = {
      id: `${fromNodeId}-${toNodeId}-${sourceType}-${Date.now()}`,
      sourceId: fromNodeId,
      targetId: toNodeId,
      sourceType: sourceType
    }
    
    console.log('✅ Nova conexão criada:', newConnection)
    setConnections(prev => [...prev, newConnection])
    showConnectionFeedback('Conexão criada com sucesso!', 'success')
  }
  
  // Função para mostrar feedback visual de conexões
  const showConnectionFeedback = (message, type) => {
    setConnectionFeedback({ show: true, message, type })
    
    // Remover feedback após 3 segundos
    setTimeout(() => {
      setConnectionFeedback({ show: false, message: '', type: 'success' })
    }, 3000)
  }
  
  // Função para verificar se uma conexão criaria um ciclo
  const checkForCycles = (fromNodeId, toNodeId) => {
    const visited = new Set()
    const recursionStack = new Set()
    
    const hasCycle = (nodeId) => {
      if (recursionStack.has(nodeId)) return true
      if (visited.has(nodeId)) return false
      
      visited.add(nodeId)
      recursionStack.add(nodeId)
      
      // Encontrar todas as conexões que saem deste nó
      const outgoingConnections = connections.filter(conn => 
        (conn.sourceId === nodeId || conn.from === nodeId)
      )
      
      for (const conn of outgoingConnections) {
        const targetId = conn.targetId || conn.to
        if (hasCycle(targetId)) return true
      }
      
      recursionStack.delete(nodeId)
      return false
    }
    
    // Simular a nova conexão temporariamente
    const tempConnections = [...connections, {
      sourceId: fromNodeId,
      targetId: toNodeId
    }]
    
    // Verificar se há ciclo começando do nó de destino
    return hasCycle(toNodeId)
  }

  // ✅ FUNÇÃO CORRIGIDA para remover conexão
  const removeConnection = (connectionId) => {
    console.log('🗑️ === REMOVENDO CONEXÃO ===');
    console.log('🔍 ID da conexão:', connectionId);
    
    setConnections(prevConnections => {
      console.log('🔍 Conexões ANTES da remoção:', prevConnections.length);
      console.log('🔍 Lista atual:', prevConnections.map(c => ({ id: c.id, from: c.from, to: c.to })));
      
      const conexaoEncontrada = prevConnections.find(conn => conn.id === connectionId);
      if (!conexaoEncontrada) {
        console.error('❌ Conexão NÃO ENCONTRADA:', connectionId);
        return prevConnections; // Retorna estado anterior se não encontrar
      }
      
      console.log('✅ Conexão ENCONTRADA:', conexaoEncontrada);
      
      const novasConexoes = prevConnections.filter(conn => conn.id !== connectionId);
      console.log('🔍 Conexões DEPOIS da remoção:', novasConexoes.length);
      console.log('✅ === CONEXÃO REMOVIDA COM SUCESSO ===');
      
      return novasConexoes;
    });
  }

  const [nodeSettings, setNodeSettings] = useState({})

  const saveFlow = async () => {
    if (!selectedFlow) {
      console.error('❌ Nenhum fluxo selecionado para salvar')
      alert('Nenhum fluxo selecionado para salvar')
      return
    }
    
    try {
      const token = localStorage.getItem('token')
      
      // Verificar se token existe
      if (!token) {
        console.error('❌ Token não encontrado no localStorage')
        alert('Você precisa fazer login novamente. Redirecionando...')
        window.location.href = '/login'
        return
      }
      
      console.log('🔍 Salvando fluxo:', {
        id: selectedFlow.id,
        name: selectedFlow.name,
        nodes: flowNodes.length,
        connections: connections.length,
        tokenExists: !!token
      })
      
      // Verificar botões nos nós
      const nodesWithButtons = flowNodes.filter(node => node.data?.buttons?.length > 0);
      console.log('🔘 Nós com botões:', nodesWithButtons.map(node => ({
        id: node.id,
        type: node.type,
        buttons: node.data.buttons.map(btn => ({
          text: btn.text,
          actionType: btn.actionType,
          targetNodeId: btn.targetNodeId
        }))
      })));
      
      const url = `/api/flows/${selectedFlow.id}`
      console.log('📡 URL da requisição:', url)
      
      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: selectedFlow.name,
          description: selectedFlow.description,
          isActive: selectedFlow.active,
          nodes: flowNodes,
          connections: connections,
          selectedBots: selectedFlow.selectedBots || [],
          triggers: selectedFlow.triggers || []
        })
      })
      
      if (response.ok) {
        const data = await response.json()
        if (data.success) {
          // Atualizar o fluxo no estado local
          const updatedFlow = {
            ...selectedFlow,
            nodes: flowNodes.length,
            flowData: {
              nodes: flowNodes,
              connections: connections
            },
            updatedAt: data.data.updatedAt
          }
          
          // Atualizar na lista de fluxos
          setFlows(flows.map(flow => 
            flow.id === selectedFlow.id ? updatedFlow : flow
          ))
          
          // Atualizar o fluxo selecionado
          setSelectedFlow(updatedFlow)
          
                    console.log('Fluxo salvo no backend:', data.data)
          
          // Mostrar feedback visual
          const saveButton = document.querySelector('#save-button')
          if (saveButton) {
            const originalText = saveButton.innerHTML
            const originalColor = saveButton.style.backgroundColor
            saveButton.innerHTML = '<svg class="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path></svg>Salvo!'
            saveButton.style.backgroundColor = '#10b981'
            saveButton.disabled = true
            
            setTimeout(() => {
              saveButton.innerHTML = originalText
              saveButton.style.backgroundColor = originalColor
              saveButton.disabled = false
            }, 2000)
          }
        } else {
          console.error('Erro ao salvar fluxo:', response.statusText)
          alert('Erro ao salvar fluxo. Tente novamente.')
        }
      } else {
        console.error('❌ Erro na resposta do servidor:', {
          status: response.status,
          statusText: response.statusText,
          url: response.url
        })
        
        // Tratamento específico para erro 401
        if (response.status === 401) {
          alert('Sua sessão expirou. Faça login novamente.')
          window.location.href = '/login'
          return
        }
        
        // Tentar ler a mensagem de erro do servidor
        try {
          const errorData = await response.json()
          console.error('Detalhes do erro:', errorData)
          alert(`Erro ao salvar fluxo: ${errorData.error || response.statusText}`)
        } catch {
          alert(`Erro ao salvar fluxo (${response.status}). Tente novamente.`)
        }
      }
    } catch (error) {
      console.error('❌ Erro ao salvar fluxo:', error)
      
      if (error.name === 'TypeError' && error.message.includes('fetch')) {
        alert('Erro de conexão. Verifique se o servidor está rodando.')
      } else {
        alert(`Erro ao salvar fluxo: ${error.message}`)
      }
    }
  }
  
  // Funções de zoom e pan
  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.2, 3))
  }
  
  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.2, 0.3))
  }
  
  const handleResetView = () => {
    setZoomLevel(1)
    setPanOffset({ x: 0, y: 0 })
  }
  
  const handleCanvasMouseDown = (e) => {
    // Permitir pan com clique esquerdo no canvas vazio
    if (e.target === e.currentTarget) {
      e.preventDefault()
      setIsPanning(true)
      setLastPanPoint({ x: e.clientX, y: e.clientY })
    }
  }
  
  const handleCanvasMouseMove = (e) => {
    if (isPanning) {
      const deltaX = e.clientX - lastPanPoint.x
      const deltaY = e.clientY - lastPanPoint.y
      setPanOffset(prev => ({
        x: prev.x + deltaX,
        y: prev.y + deltaY
      }))
      setLastPanPoint({ x: e.clientX, y: e.clientY })
    }
  }
  
  const handleCanvasMouseUp = () => {
    setIsPanning(false)
  }
  
  const handleWheel = (e) => {
    // Verificar se o scroll está acontecendo dentro de um elemento editável
    const target = e.target
    const isEditableElement = target.tagName === 'TEXTAREA' || 
                             target.tagName === 'INPUT' || 
                             target.tagName === 'SELECT' ||
                             target.contentEditable === 'true' ||
                             target.closest('textarea') ||
                             target.closest('input') ||
                             target.closest('select') ||
                             target.closest('[contenteditable="true"]')
    
    // Verificar se está dentro da área de configuração do bloco
    const isInNodeConfig = target.closest('.node-config-panel') || selectedNode
    
    // Se estiver em elemento editável ou na configuração do bloco, não aplicar zoom
    if (isEditableElement || isInNodeConfig) {
      return
    }
    
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    setZoomLevel(prev => Math.max(0.3, Math.min(3, prev + delta)))
  }
  
  const handleCenterCanvas = () => {
    setZoomLevel(1)
    setPanOffset({ x: 0, y: 0 })
  }
  
  // Remover auto-save para evitar perder texto durante digitação
  // useEffect(() => {
  //   if (selectedFlow && (flowNodes.length > 0 || connections.length > 0)) {
  //     const timeoutId = setTimeout(() => {
  //       saveFlow()
  //     }, 2000) // Auto-salva após 2 segundos de inatividade
  //     
  //     return () => clearTimeout(timeoutId)
  //   }
  // }, [flowNodes, connections, selectedFlow])

  if (showFlowBuilder) {
    return (
      <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 min-h-screen">
        <div className="h-screen flex flex-col">
          {/* Header do Flow Builder */}
          <div className="bg-white border-b border-gray-200 px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setShowFlowBuilder(false)}
                  className="text-gray-600 hover:text-gray-800 transition-colors"
                >
                  ← Voltar
                </button>
                <h1 className="text-xl font-semibold text-gray-900">
                  {selectedFlow?.name || 'Novo Fluxo'}
                </h1>
              </div>
              <div className="flex items-center gap-2">
                {/* Controles de Zoom */}
                <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
                  <button
                    onClick={handleZoomOut}
                    className="p-2 text-gray-600 hover:text-gray-800 hover:bg-white rounded transition-colors"
                    title="Zoom Out (Scroll do Mouse)"
                  >
                    <ZoomOut className="w-4 h-4" />
                  </button>
                  <span className="px-2 py-1 text-sm font-medium text-gray-700 min-w-[60px] text-center">
                    {Math.round(zoomLevel * 100)}%
                  </span>
                  <button
                    onClick={handleZoomIn}
                    className="p-2 text-gray-600 hover:text-gray-800 hover:bg-white rounded transition-colors"
                    title="Zoom In (Scroll do Mouse)"
                  >
                    <ZoomIn className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleResetView}
                    className="p-2 text-gray-600 hover:text-gray-800 hover:bg-white rounded transition-colors"
                    title="Reset View"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleCenterCanvas}
                    className="p-2 text-gray-600 hover:text-gray-800 hover:bg-white rounded transition-colors"
                    title="Centralizar Canvas"
                  >
                    <Move className="w-4 h-4" />
                  </button>
                </div>
                
                <button
                  id="save-button"
                  onClick={saveFlow}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  Salvar Fluxo
                </button>
                
                {/* ✅ INFORMAÇÃO SOBRE DELETAR CONEXÕES */}
                {connections.length > 0 && (
                  <div className="flex items-center gap-2 px-3 py-2 bg-yellow-50 text-yellow-800 rounded-lg text-sm border border-yellow-200">
                    <span>🎯 <strong>SISTEMA NOVO:</strong> Clique no <strong>botão vermelho ×</strong> no meio da linha para deletar a conexão</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-1">
            {/* Sidebar com tipos de nós - Apenas ícones */}
            <div className="w-64 bg-white border-r border-gray-200 p-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Componentes</h3>
              
              <div className="space-y-2">
                {nodeTypes.map((nodeType) => {
                  const Icon = nodeType.icon
                  return (
                    <div
                      key={nodeType.type}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData('nodeType', JSON.stringify(nodeType))
                        setDraggedNode(nodeType)
                      }}
                      className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg cursor-move hover:bg-gray-100 transition-colors border border-gray-200"
                    >
                      <div className={`p-2 rounded-lg ${nodeType.color}`}>
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <div>
                        <div className="font-medium text-gray-900">{nodeType.label}</div>
                        <div className="text-sm text-gray-500">Arraste para o canvas</div>
                      </div>
                    </div>
                  )
                })}
              </div>
              
              {/* Seção de Gatilhos */}
              <div className="mt-6 pt-6 border-t border-gray-200">
                <h4 className="text-md font-semibold text-gray-900 mb-3">🎯 Gatilhos do Fluxo</h4>
                <p className="text-xs text-gray-600 mb-3">Palavras que iniciam este fluxo:</p>
                
                <div className="space-y-2 mb-3">
                  {(selectedFlow?.triggers || []).map((trigger, index) => (
                    <div key={index} className="flex items-center gap-2 p-2 bg-white border border-gray-200 rounded text-sm">
                      <span className={`px-2 py-1 rounded text-xs font-medium ${
                        trigger.type === 'exact' 
                          ? 'bg-purple-100 text-purple-700' 
                          : 'bg-blue-100 text-blue-700'
                      }`}>
                        {trigger.type === 'exact' ? 'EXATA' : 'CONTÉM'}
                      </span>
                      <span className="flex-1 font-mono">{trigger.keyword}</span>
                      <button
                        onClick={() => removeTrigger(index)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
                
                <div className="space-y-2">
                  <div className="flex gap-1">
                    <select
                      value={newTriggerType}
                      onChange={(e) => setNewTriggerType(e.target.value)}
                      className="text-xs border border-gray-300 rounded px-2 py-1"
                    >
                      <option value="contains">Contém</option>
                      <option value="exact">Exata</option>
                    </select>
                    <input
                      type="text"
                      value={newTriggerKeyword}
                      onChange={(e) => setNewTriggerKeyword(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          addTrigger();
                        }
                      }}
                      placeholder="ex: oi, /start"
                      className="flex-1 text-xs border border-gray-300 rounded px-2 py-1"
                    />
                  </div>
                  <button
                    onClick={addTrigger}
                    className="w-full text-xs bg-green-50 text-green-700 border border-green-200 rounded px-2 py-1 hover:bg-green-100 transition-colors"
                  >
                    + Adicionar Gatilho
                  </button>
                </div>
                
                <div className="mt-3 text-xs text-gray-500">
                  <div className="font-medium mb-1">💡 Dicas:</div>
                  <div className="space-y-1">
                    <div>• <strong>Contém</strong>: "oi" funciona para "oi", "oi tudo bem?"</div>
                    <div>• <strong>Exata</strong>: "/start" só funciona para "/start"</div>
                  </div>
                </div>
              </div>
            </div>

            {/* Canvas do Flow Builder */}
            <div className="flex-1 relative overflow-hidden">
              <div
                ref={canvasRef}
                className="w-full h-full bg-gray-50 relative"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onMouseDown={handleCanvasMouseDown}
                onMouseMove={handleCanvasMouseMove}
                onMouseUp={handleCanvasMouseUp}
                onWheel={handleWheel}
                style={{
                  backgroundImage: 'radial-gradient(circle, #e5e7eb 1px, transparent 1px)',
                  backgroundSize: `${20 * zoomLevel}px ${20 * zoomLevel}px`,
                  backgroundPosition: `${panOffset.x}px ${panOffset.y}px`,
                  cursor: isPanning ? 'grabbing' : 'default'
                }}
              >
                {/* Container com transformações de zoom e pan */}
                <div
                  style={{
                    transform: `translate(${panOffset.x}px, ${panOffset.y}px) scale(${zoomLevel})`,
                    transformOrigin: '0 0',
                    width: '100%',
                    height: '100%',
                    position: 'relative'
                  }}
                >
                {/* SISTEMA SUPER SIMPLES - VAI FUNCIONAR 100% */}
                <svg className="absolute inset-0 w-full h-full z-10 pointer-events-none">
                  {connections.map((connection) => {
                    // Compatibilidade com formato antigo e novo
                    const sourceId = connection.sourceId || connection.from
                    const targetId = connection.targetId || connection.to
                    const sourceType = connection.sourceType || 'main'
                    
                    const fromNode = flowNodes.find(n => n.id === sourceId)
                    const toNode = flowNodes.find(n => n.id === targetId)
                    
                    if (!fromNode || !toNode) return null
                    
                    // Posições dos pontos baseadas no tipo de saída - PERFEITAMENTE CENTRALIZADAS
                    let fromX = fromNode.x + 190 // Largura do nó (180px) + margem (10px)
                    let fromY
                    
                    if (sourceType === 'button') {
                      fromY = fromNode.y + 85 // Saída dos botões (inferior) - CENTRO do ponto verde
                    } else {
                      // Para 'main' ou conexões antigas
                      if (fromNode.data.buttons && fromNode.data.buttons.length > 0) {
                        fromY = fromNode.y + 25 // Saída principal (superior) - CENTRO do ponto azul superior
                      } else {
                        fromY = fromNode.y + 60 // Centro quando não há botões - CENTRO do ponto azul único
                      }
                    }
                    
                    const toX = toNode.x - 10
                    const toY = toNode.y + 60 // CENTRO do ponto de entrada
                    
                    // Curva
                    const distance = Math.abs(toX - fromX)
                    const controlOffset = Math.max(distance * 0.4, 80)
                    const pathData = `M ${fromX} ${fromY} C ${fromX + controlOffset} ${fromY}, ${toX - controlOffset} ${toY}, ${toX} ${toY}`
                    
                    return (
                      <g key={connection.id}>
                        {/* Linha com cor baseada no tipo de conexão */}
                        <path
                          d={pathData}
                          stroke={sourceType === 'button' ? '#10b981' : '#3b82f6'}
                          strokeWidth="3"
                          fill="none"
                          strokeDasharray={sourceType === 'button' ? '5,5' : 'none'}
                        />
                        {/* Seta */}
                        <polygon
                          points={`${toX-8},${toY-4} ${toX},${toY} ${toX-8},${toY+4}`}
                          fill={sourceType === 'button' ? '#10b981' : '#3b82f6'}
                        />
                      </g>
                    )
                  })}
                  
                  {/* Linha drag */}
                  {dragConnection && (
                    <g>
                      <path
                        d={`M ${dragConnection.sourceX} ${dragConnection.sourceY} C ${dragConnection.sourceX + 100} ${dragConnection.sourceY}, ${dragConnection.currentX - 100} ${dragConnection.currentY}, ${dragConnection.currentX} ${dragConnection.currentY}`}
                        stroke="#10b981"
                        strokeWidth="3"
                        fill="none"
                        strokeDasharray="8,4"
                      />
                      <polygon
                        points={`${dragConnection.currentX-6},${dragConnection.currentY-3} ${dragConnection.currentX},${dragConnection.currentY} ${dragConnection.currentX-6},${dragConnection.currentY+3}`}
                        fill="#10b981"
                      />
                    </g>
                  )}
                </svg>
                
                {/* BOTÕES DE DELETAR - SEPARADOS E SIMPLES */}
                {connections.map((connection) => {
                  // Compatibilidade com formato antigo e novo
                  const sourceId = connection.sourceId || connection.from
                  const targetId = connection.targetId || connection.to
                  const sourceType = connection.sourceType || 'main'
                  
                  const fromNode = flowNodes.find(n => n.id === sourceId)
                  const toNode = flowNodes.find(n => n.id === targetId)
                  
                  if (!fromNode || !toNode) return null
                  
                  // Posições dos pontos baseadas no tipo de saída - ALINHADAS COM OS PONTOS VISUAIS
                  let fromX = fromNode.x + 190 // Largura do nó (180px) + margem (10px)
                  let fromY
                  
                  if (sourceType === 'button') {
                    fromY = fromNode.y + 90 // Saída dos botões (inferior) - alinhado com bottom-1/4
                  } else {
                    // Para 'main' ou conexões antigas
                    if (fromNode.data.buttons && fromNode.data.buttons.length > 0) {
                      fromY = fromNode.y + 30 // Saída principal (superior) - alinhado com top-1/4
                    } else {
                      fromY = fromNode.y + 60 // Centro quando não há botões - alinhado com top-1/2
                    }
                  }
                  
                  const toX = toNode.x - 10
                  const toY = toNode.y + 60
                  const midX = (fromX + toX) / 2
                  const midY = (fromY + toY) / 2
                  
                  const deleteConnection = () => {
                    console.log('🔥🔥🔥 FUNÇÃO DELETE EXECUTADA - ID:', connection.id)
                    console.log('📋 Conexões atuais:', connections.map(c => c.id))
                    
                    const newConnections = connections.filter(c => c.id !== connection.id)
                    console.log('📋 Novas conexões:', newConnections.map(c => c.id))
                    
                    setConnections(newConnections)
                    console.log('✅✅✅ CONEXÃO REMOVIDA COM SUCESSO!')
                  }
                  
                  return (
                    <div
                      key={`delete-${connection.id}`}
                      className="absolute z-[60]"
                      style={{
                        left: midX - 10,
                        top: midY - 10,
                        width: '20px',
                        height: '20px',
                        pointerEvents: 'auto'
                      }}
                    >
                      <button
                        onClick={(e) => {
                          e.preventDefault()
                          e.stopPropagation()
                          console.log('🖱️🖱️🖱️ BOTÃO X CLICADO!')
                          console.log('🔍 Connection ID:', connection.id)
                          
                          // ✅ DELETAR DIRETAMENTE - SEM MODAL
                          const newConnections = connections.filter(c => c.id !== connection.id)
                          setConnections(newConnections)
                          console.log('✅✅✅ CONEXÃO REMOVIDA COM SUCESSO!')
                        }}
                        className="w-full h-full bg-red-500/90 hover:bg-red-600 text-white font-bold rounded-full shadow-md border border-white/50 flex items-center justify-center text-xs backdrop-blur-sm cursor-pointer"
                        title="Deletar conexão"
                        type="button"
                      >
                        ×
                      </button>
                    </div>
                  )
                })}



                {flowNodes.length === 0 && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center text-gray-500">
                      <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-medium mb-2">Comece criando seu fluxo</h3>
                      <p className="text-sm">Arraste componentes da barra lateral para criar seu funil de conversação</p>
                    </div>
                  </div>
                )}

                {/* Renderização dos nós no canvas */}
                <div className="p-8 min-h-full relative z-20">
                  {flowNodes.map((node) => {
                    const NodeIcon = nodeTypes.find(t => t.type === node.type)?.icon
                    const nodeColor = nodeTypes.find(t => t.type === node.type)?.color
                    
                    return (
                      <div
                        key={node.id}
                        data-node-id={node.id}
                          className={`absolute bg-white border-2 rounded-xl shadow-lg cursor-move min-w-48 hover:shadow-xl ${
                          selectedNode?.id === node.id ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200'
                          } ${
                            dragConnection && dragConnection.targetId === node.id ? 'ring-4 ring-green-400' : ''
                          }`}
                        style={{
                          left: node.x,
                          top: node.y,
                          minWidth: '180px',
                            maxWidth: '280px',
                            zIndex: selectedNode?.id === node.id ? 50 : 40,
                            transition: 'box-shadow 0.2s ease, border-color 0.2s ease' // Apenas transições específicas
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                            setSelectedNode(node)
                        }}
                        onMouseDown={(e) => {
                          // ✅ PREVENIR DRAG quando clicando em elementos de texto
                          if (e.target.closest('.connection-point')) return
                          if (e.target.closest('.node-button')) return
                          if (e.target.closest('textarea')) return // ✅ NOVO: Prevenir drag em textarea
                          if (e.target.closest('input')) return    // ✅ NOVO: Prevenir drag em input
                          if (e.target.closest('select')) return   // ✅ NOVO: Prevenir drag em select
                          if (e.target.closest('button')) return   // ✅ NOVO: Prevenir drag em button
                          
                          // ✅ VERIFICAR se está no modo de edição - não permitir drag
                          if (node.data.isEditing) {
                            console.log('🚫 Nó em modo de edição - drag desabilitado')
                            return
                          }
                          
                          // Ajustar coordenadas iniciais para zoom e pan
                          const rect = canvasRef.current.getBoundingClientRect()
                          const startX = (e.clientX - rect.left - panOffset.x) / zoomLevel - node.x
                          const startY = (e.clientY - rect.top - panOffset.y) / zoomLevel - node.y
                          
                          const handleMouseMove = (e) => {
                            // Ajustar coordenadas do mouse para zoom e pan
                            const mouseX = (e.clientX - rect.left - panOffset.x) / zoomLevel
                            const mouseY = (e.clientY - rect.top - panOffset.y) / zoomLevel
                            const newX = mouseX - startX
                            const newY = mouseY - startY
                            
                            setFlowNodes(nodes => 
                              nodes.map(n => 
                                n.id === node.id 
                                  ? { ...n, x: newX, y: newY }
                                  : n
                              )
                            )
                          }
                          
                          const handleMouseUp = () => {
                            document.removeEventListener('mousemove', handleMouseMove)
                            document.removeEventListener('mouseup', handleMouseUp)
                          }
                          
                          document.addEventListener('mousemove', handleMouseMove)
                          document.addEventListener('mouseup', handleMouseUp)
                        }}
                                                    onMouseEnter={(e) => {
                            setDragConnection(prev => {
                              if (prev && prev.sourceId !== node.id) {
                                console.log('Mouse enter node:', node.id, 'source:', prev.sourceId)
                                return {...prev, targetId: node.id}
                              }
                              return prev
                            })
                          }}
                          onMouseLeave={(e) => {
                            setDragConnection(prev => {
                              if (prev && prev.targetId === node.id) {
                                console.log('Mouse leave node:', node.id)
                                return {...prev, targetId: null}
                              }
                              return prev
                            })
                          }}
                          onMouseOver={(e) => {
                            // Melhorar a detecção de hover para nós que podem receber conexões
                            if (dragConnection && dragConnection.sourceId !== node.id) {
                              // Verificar se a conexão seria válida
                              const wouldBeValid = !connections.find(conn => 
                                (conn.sourceId === dragConnection.sourceId && conn.targetId === node.id && conn.sourceType === dragConnection.sourceType) ||
                                (conn.from === dragConnection.sourceId && conn.to === node.id && conn.sourceType === dragConnection.sourceType)
                              ) && dragConnection.sourceId !== node.id
                              
                              if (wouldBeValid) {
                                e.currentTarget.style.borderColor = '#10b981'
                                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.3)'
                              } else {
                                e.currentTarget.style.borderColor = '#ef4444'
                                e.currentTarget.style.boxShadow = '0 0 0 3px rgba(239, 68, 68, 0.3)'
                              }
                            }
                          }}
                          onMouseOut={(e) => {
                            // Restaurar estilo normal quando não está em hover
                            if (selectedNode?.id === node.id) {
                              e.currentTarget.style.borderColor = '#3b82f6'
                              e.currentTarget.style.boxShadow = '0 0 0 2px rgba(59, 130, 246, 0.2)'
                            } else {
                              e.currentTarget.style.borderColor = '#e5e7eb'
                              e.currentTarget.style.boxShadow = ''
                            }
                          }}
                      >
                        {/* Header do nó */}
                        <div className={`flex items-center gap-2 p-3 rounded-t-xl ${nodeColor || 'bg-gray-500'}`}>
                          <NodeIcon className="w-5 h-5 text-white" />
                          <span className="font-medium text-white">{node.data.label}</span>
                          <div className="ml-auto flex gap-1">
                            <button
                               onClick={(e) => {
                                 e.stopPropagation()
                                 updateNode({ ...node, data: { ...node.data, isEditing: !node.data.isEditing } })
                               }}
                               className="p-1 hover:bg-white/20 rounded transition-colors node-button"
                               title="Editar"
                             >
                               <Settings className="w-3 h-3 text-white" />
                             </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                deleteNode(node.id)
                              }}
                              className="p-1 hover:bg-white/20 rounded transition-colors node-button"
                              title="Excluir"
                            >
                              <Trash2 className="w-3 h-3 text-white" />
                            </button>
                          </div>
                        </div>
                        
                        {/* Conteúdo do nó */}
                        <div className="p-4">
                          {node.data.isEditing ? (
                            <NodeEditor node={node} onUpdate={updateNode} />
                          ) : (
                            <NodeDisplay node={node} />
                          )}
                        </div>
                        
                        {/* Pontos de conexão */}
                        {/* Ponto de entrada - À ESQUERDA */}
                        <div 
                          className="absolute top-1/2 -left-2 transform -translate-y-1/2 w-3 h-3 bg-gray-400 rounded-full border-2 border-white shadow-sm connection-point"
                          title="Ponto de entrada"
                        />
                        

                        
                        {/* Verificar se tem botões para mostrar duas saídas */}
                        {node.data.buttons && node.data.buttons.length > 0 ? (
                          <>
                            {/* Saída do bloco principal (superior) */}
                            <div 
                              className="absolute top-1/4 -right-2 transform -translate-y-1/2 w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-md cursor-pointer hover:bg-blue-600 transition-colors connection-point"
                              title="Saída do bloco principal (linha azul sólida)"
                              onMouseDown={(e) => {
                                e.stopPropagation()
                                e.preventDefault()
                                
                                console.log('Starting drag from node (main):', node.id)
                                
                                const rect = canvasRef.current.getBoundingClientRect()
                                let currentDragConnection = null
                                
                                const initialDragConnection = {
                                  sourceId: node.id,
                                  sourceType: 'main',
                                  sourceX: node.x + 190,
                                  sourceY: node.y + 30, // Posição superior
                                  targetId: null,
                                  currentX: e.clientX - rect.left,
                                  currentY: e.clientY - rect.top
                                }
                                
                                currentDragConnection = initialDragConnection
                                setDragConnection(currentDragConnection)
                                
                                const handleMouseMove = (e) => {
                                  if (currentDragConnection) {
                                    const newX = (e.clientX - rect.left - panOffset.x) / zoomLevel
                                    const newY = (e.clientY - rect.top - panOffset.y) / zoomLevel
                                    
                                    setDragConnection({
                                      ...currentDragConnection,
                                      currentX: newX,
                                      currentY: newY
                                    })
                                  }
                                }
                                
                                const handleMouseUp = (e) => {
                                  if (currentDragConnection) {
                                    const targetElement = document.elementFromPoint(e.clientX, e.clientY)
                                    const targetNode = targetElement?.closest('[data-node-id]')
                                    
                                    if (targetNode && targetNode.dataset.nodeId !== node.id) {
                                      const targetNodeId = targetNode.dataset.nodeId
                                      
                                      // Usar a função connectNodes para validação
                                      connectNodes(node.id, targetNodeId, 'main')
                                    }
                                  }
                                  
                                  setDragConnection(null)
                                  currentDragConnection = null
                                  document.removeEventListener('mousemove', handleMouseMove)
                                  document.removeEventListener('mouseup', handleMouseUp)
                                }
                                
                                document.addEventListener('mousemove', handleMouseMove)
                                document.addEventListener('mouseup', handleMouseUp)
                              }}
                            />
                            
                            {/* Saída dos botões (inferior) */}
                            <div 
                              className="absolute bottom-1/4 -right-2 transform translate-y-1/2 w-4 h-4 bg-green-500 rounded-full border-2 border-white shadow-md cursor-pointer hover:bg-green-600 transition-colors connection-point"
                              title="Saída dos botões (linha verde tracejada)"
                              onMouseDown={(e) => {
                                e.stopPropagation()
                                e.preventDefault()
                                
                                console.log('Starting drag from node (button):', node.id)
                                
                                const rect = canvasRef.current.getBoundingClientRect()
                                let currentDragConnection = null
                                
                                const initialDragConnection = {
                                  sourceId: node.id,
                                  sourceType: 'button',
                                  sourceX: node.x + 190,
                                  sourceY: node.y + 85, // CENTRO do ponto verde
                                  targetId: null,
                                  currentX: e.clientX - rect.left,
                                  currentY: e.clientY - rect.top
                                }
                                
                                currentDragConnection = initialDragConnection
                                setDragConnection(currentDragConnection)
                                
                                const handleMouseMove = (e) => {
                                  if (currentDragConnection) {
                                    const newX = (e.clientX - rect.left - panOffset.x) / zoomLevel
                                    const newY = (e.clientY - rect.top - panOffset.y) / zoomLevel
                                    
                                    setDragConnection({
                                      ...currentDragConnection,
                                      currentX: newX,
                                      currentY: newY
                                    })
                                  }
                                }
                                
                                const handleMouseUp = (e) => {
                                  if (currentDragConnection) {
                                    const targetElement = document.elementFromPoint(e.clientX, e.clientY)
                                    const targetNode = targetElement?.closest('[data-node-id]')
                                    
                                    if (targetNode && targetNode.dataset.nodeId !== node.id) {
                                      const targetNodeId = targetNode.dataset.nodeId
                                      
                                      // Usar a função connectNodes para validação
                                      connectNodes(node.id, targetNodeId, 'button')
                                    }
                                  }
                                  
                                  setDragConnection(null)
                                  currentDragConnection = null
                                  document.removeEventListener('mousemove', handleMouseMove)
                                  document.removeEventListener('mouseup', handleMouseUp)
                                }
                                
                                document.addEventListener('mousemove', handleMouseMove)
                                document.addEventListener('mouseup', handleMouseUp)
                              }}
                            />
                          </>
                        ) : (
                          /* Saída única quando não há botões */
                          <div 
                            className="absolute top-1/2 -right-2 transform -translate-y-1/2 w-4 h-4 bg-blue-500 rounded-full border-2 border-white shadow-md cursor-pointer hover:bg-blue-600 transition-colors connection-point"
                            title="Saída do bloco"
                            onMouseDown={(e) => {
                            e.stopPropagation()
                            e.preventDefault()
                            
                            console.log('Starting drag from node:', node.id)
                            
                            const rect = canvasRef.current.getBoundingClientRect()
                            let currentDragConnection = null
                            
                                                            const initialDragConnection = {
                                  sourceId: node.id,
                                  sourceType: 'main', // Tipo padrão para nós sem botões
                                  sourceX: node.x + 190, // Saída simples do nó
                                  sourceY: node.y + 25,   // CENTRO do ponto azul superior
                                  targetId: null,
                                  currentX: e.clientX - rect.left,
                                  currentY: e.clientY - rect.top
                                }
                            
                            currentDragConnection = initialDragConnection
                            setDragConnection(initialDragConnection)
                            
                            const handleMouseMove = (e) => {
                              const rect = canvasRef.current.getBoundingClientRect()
                              setDragConnection(prev => {
                                if (prev) {
                                  const updated = {
                                    ...prev,
                                    currentX: e.clientX - rect.left,
                                    currentY: e.clientY - rect.top
                                  }
                                  currentDragConnection = updated
                                  return updated
                                }
                                return prev
                              })
                            }
                            
                            const handleMouseUp = (e) => {
                              if (currentDragConnection) {
                                const targetElement = document.elementFromPoint(e.clientX, e.clientY)
                                const targetNode = targetElement?.closest('[data-node-id]')
                                
                                if (targetNode && targetNode.dataset.nodeId !== node.id) {
                                  const targetNodeId = targetNode.dataset.nodeId
                                  
                                  // Usar a função connectNodes para validação
                                  connectNodes(node.id, targetNodeId, 'main')
                                }
                              }
                              
                              setDragConnection(null)
                              currentDragConnection = null
                              document.removeEventListener('mousemove', handleMouseMove)
                              document.removeEventListener('mouseup', handleMouseUp)
                            }
                            
                            document.addEventListener('mousemove', handleMouseMove)
                            document.addEventListener('mouseup', handleMouseUp)
                          }}
                        />
                        )}
                      </div>
                    )
                  })}
                </div>
                </div> {/* Fecha container de transformações */}
              </div>
            </div>
          </div>
        </div>

        {/* Modal de configuração do nó */}
        {selectedNode?.showSettings && (
          <NodeSettings
            node={selectedNode}
            onUpdate={updateNode}
            onClose={() => setSelectedNode({...selectedNode, showSettings: false})}
          />
        )}
        

        
        {/* Feedback de conexões */}
        {connectionFeedback.show && (
          <div className={`fixed top-4 right-4 px-4 py-2 rounded-lg text-white font-medium z-[9999] transition-all duration-300 ${
            connectionFeedback.type === 'success' ? 'bg-green-500' : 'bg-red-500'
          }`}>
            {connectionFeedback.message}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 min-h-screen">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <MessageSquare className="w-10 h-10 text-primary-600" />
              Fluxos de Boas-vindas
            </h1>
            <p className="page-subtitle">Crie funis de conversação automatizados para seus bots</p>
          </div>

          {/* Lista de Fluxos */}
            <div className="card">
              <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <ArrowRight className="w-5 h-5 text-blue-500" />
                  Fluxos de Conversação
                </h3>
                <p className="text-sm text-gray-600 mt-1">Crie fluxos e depois selecione quais bots devem usá-los</p>
              </div>
                <button
                  onClick={createNewFlow}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Criar Fluxo
                </button>
              </div>

              {flows.length === 0 ? (
                <div className="text-center py-12">
                  <MessageSquare className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                  <h4 className="text-lg font-medium text-gray-900 mb-2">Nenhum fluxo criado</h4>
                  <p className="text-gray-500 mb-4">Crie seu primeiro fluxo de conversação para automatizar as interações com seus usuários</p>
                  <button
                    onClick={createNewFlow}
                    className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors mx-auto"
                  >
                    <Plus className="w-4 h-4" />
                    Criar Primeiro Fluxo
                  </button>
                </div>
              ) : (
              <>
                {/* Alerta sobre status dos fluxos */}
                {(() => {
                  const activeFlows = flows.filter(f => f.active);
                  const flowsWithBots = flows.filter(f => f.selectedBots && f.selectedBots.length > 0);
                  const activeFlowsWithBots = flows.filter(f => f.active && f.selectedBots && f.selectedBots.length > 0);
                  
                  if (activeFlowsWithBots.length === 0) {
                    return (
                      <div className="mb-6 p-4 bg-orange-50 border border-orange-200 rounded-xl">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Bot className="w-4 h-4 text-white" />
                          </div>
                        <div>
                            <h4 className="font-semibold text-orange-900 mb-1">
                              ⚠️ Bots não responderão ainda
                            </h4>
                            <div className="text-orange-700 text-sm space-y-1">
                              <p>Para que seus bots respondam automaticamente:</p>
                              <p>1. ✅ <strong>Ative pelo menos um fluxo</strong> (botão 👁️)</p>
                              <p>2. ✅ <strong>Conecte bots ao fluxo</strong> (seção abaixo)</p>
                              <p>3. ✅ <strong>Configure webhook do bot</strong> (seção Bots)</p>
                              <p className="mt-2 font-medium">
                                Status atual: {activeFlows.length} fluxo(s) ativo(s), {flowsWithBots.length} com bots conectados
                              </p>
                        </div>
                      </div>
                      </div>
                    </div>
                    )
                  } else {
                    return (
                      <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-xl">
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Bot className="w-4 h-4 text-white" />
                          </div>
                          <div>
                            <h4 className="font-semibold text-green-900 mb-1">
                              ✅ Sistema funcionando!
                            </h4>
                            <div className="text-green-700 text-sm">
                              <p>
                                <strong>{activeFlowsWithBots.length} fluxo(s) ativo(s)</strong> com bots conectados. 
                                Seus bots já podem responder automaticamente!
                              </p>
                              <p className="mt-1 text-xs">
                                💡 Teste enviando uma mensagem para qualquer bot conectado
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  }
                })()}
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                      {flows.map((flow) => (
                      <FlowCard 
                        key={flow.id} 
                        flow={flow} 
                        bots={bots}
                        onEdit={editFlow}
                        onDelete={deleteFlow}
                        onToggleActive={toggleFlowActive}
                        onUpdateFlow={updateFlowDetails}
                        onBotsChange={updateFlowBots}
                      />
                  ))}
                </div>
                </>
              )}
            </div>



          {/* Recursos Disponíveis */}
          {flows.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-500 to-blue-600 text-white p-4 rounded-xl">
                <Type className="w-8 h-8 mb-3 opacity-80" />
                <h4 className="font-semibold mb-1">Mensagens de Texto</h4>
                <p className="text-sm opacity-90">Crie mensagens personalizadas com formatação</p>
              </div>
              
              <div className="bg-gradient-to-br from-green-500 to-green-600 text-white p-4 rounded-xl">
                <Image className="w-8 h-8 mb-3 opacity-80" />
                <h4 className="font-semibold mb-1">Imagens e Vídeos</h4>
                <p className="text-sm opacity-90">Adicione conteúdo visual com botões opcionais</p>
              </div>
              
              <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white p-4 rounded-xl">
                <MousePointer className="w-8 h-8 mb-3 opacity-80" />
                <h4 className="font-semibold mb-1">Botões Integrados</h4>
                <p className="text-sm opacity-90">Adicione botões em textos, imagens e vídeos</p>
              </div>
              
              <div className="bg-gradient-to-br from-red-500 to-red-600 text-white p-4 rounded-xl">
                <Timer className="w-8 h-8 mb-3 opacity-80" />
                <h4 className="font-semibold mb-1">Delays Inteligentes</h4>
                <p className="text-sm opacity-90">Tempo de espera entre mensagens</p>
              </div>
            </div>
          )}
        </div>
      </div>
      
    </div>
  )
}



export default BotWelcome