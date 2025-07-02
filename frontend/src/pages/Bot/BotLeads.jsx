import React from 'react'
import { Users } from 'lucide-react'

function BotLeads() {
  return (
    <div className="bg-gradient-to-br from-gray-50 via-white to-gray-100 flex">
      <div className="max-w-6xl mx-auto w-full px-6 py-8">
        <div className="space-y-6">
          {/* Header */}
          <div className="page-header">
            <h1 className="page-title flex items-center gap-3">
              <Users className="w-10 h-10 text-primary-600" />
              Gerenciamento de Leads
            </h1>
            <p className="page-subtitle">Visualize e gerencie todos os leads capturados pelos seus bots</p>
          </div>

          {/* Info Card */}
          <div className="bg-green-50 border border-green-200 rounded-xl p-4">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center flex-shrink-0">
                <Users className="w-4 h-4 text-white" />
              </div>
              <div>
                <h4 className="font-semibold text-green-900 mb-1">Gerenciamento de Leads</h4>
                <p className="text-green-700 text-sm">
                  Visualize e gerencie todos os leads capturados pelos seus bots.
                </p>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="card text-center py-12">
            <Users size={64} className="text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">Funcionalidade em Desenvolvimento</h3>
            <p className="text-gray-600">
              A funcionalidade de gerenciamento de leads será implementada em breve.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default BotLeads 