import React from 'react'
import { Send } from 'lucide-react'

function BotMass() {
  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <Send className="w-10 h-10 text-primary-600" />
              Envio em Massa
            </h1>
            <p className="page-subtitle">Envie mensagens para múltiplos usuários ou grupos simultaneamente</p>
          </div>

          {/* Info Card */}
          <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center flex-shrink-0">
                <Send className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-orange-900 mb-1">Envio em Massa</h4>
                <p className="text-orange-700 text-sm">
                  Envie mensagens para múltiplos usuários ou grupos simultaneamente.
                </p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="card text-center py-12">
            <Send size={64} className="text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Funcionalidade em Desenvolvimento</h3>
            <p className="text-gray-600">
              A funcionalidade de envio em massa será implementada em breve.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BotMass 