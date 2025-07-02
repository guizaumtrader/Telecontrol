import React from 'react'
import { MousePointer } from 'lucide-react'

function BotButtons() {
  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <MousePointer className="w-10 h-10 text-primary-600" />
              Botões Interativos
            </h1>
            <p className="page-subtitle">Configure botões e menus interativos para seus bots</p>
          </div>

          {/* Info Card */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
                <MousePointer className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-blue-900 mb-1">Botões Interativos</h4>
                <p className="text-blue-700 text-sm">
                  Configure botões e menus interativos para facilitar a navegação dos usuários.
                </p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="card text-center py-12">
            <MousePointer size={64} className="text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Funcionalidade em Desenvolvimento</h3>
            <p className="text-gray-600">
              A funcionalidade de botões interativos será implementada em breve.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BotButtons 