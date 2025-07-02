import React, { useState } from 'react'
import { MessageSquare } from 'lucide-react'

function BotWelcome() {
  const [welcomeMessage, setWelcomeMessage] = useState('')

  const handleSave = () => {
    if (!welcomeMessage.trim()) {
      alert('Por favor, digite uma mensagem de boas-vindas.')
      return
    }
    
    // TODO: Implementar salvamento no backend
    console.log('Salvando mensagem de boas-vindas:', welcomeMessage)
    alert('Mensagem de boas-vindas salva com sucesso!')
  }

  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <MessageSquare className="w-10 h-10 text-primary-600" />
              Mensagem de Boas-vindas
            </h1>
            <p className="page-subtitle">Configure a mensagem que será enviada automaticamente para novos usuários</p>
          </div>

          {/* Info Card */}
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-purple-500 rounded-lg flex items-center justify-center flex-shrink-0">
                <MessageSquare className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-purple-900 mb-1">Mensagem de Boas-vindas</h4>
                <p className="text-purple-700 text-sm">
                  Configure a mensagem que será enviada automaticamente para novos usuários.
                </p>
              </div>
            </div>
          </div>

          {/* Form */}
          <div className="card">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Configurar Mensagem de Boas-vindas</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Mensagem de Boas-vindas
                </label>
                <textarea
                  value={welcomeMessage}
                  onChange={(e) => setWelcomeMessage(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all"
                  rows="6"
                  placeholder="Olá! 👋 Bem-vindo ao nosso bot.&#10;&#10;Como posso te ajudar hoje?"
                />
                <p className="text-xs text-gray-500 mt-2">
                  Use emojis e quebras de linha para tornar a mensagem mais atrativa.
                </p>
              </div>

              <div className="flex justify-end">
                <button 
                  onClick={handleSave}
                  className="btn btn-primary"
                >
                  Salvar Mensagem
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BotWelcome 