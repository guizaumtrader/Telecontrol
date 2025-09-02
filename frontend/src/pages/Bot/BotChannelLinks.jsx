import React, { useState, useEffect } from 'react';
import { useSessionContext } from '../../contexts/SessionContext';
import { Link2, Edit3, Save, X, AlertCircle, CheckCircle, ExternalLink } from 'lucide-react';

const BotChannelLinks = () => {
  const { selectedSession } = useSessionContext();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingGroup, setEditingGroup] = useState(null);
  const [newLink, setNewLink] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedSession) {
      fetchGroups();
    }
  }, [selectedSession]);

  const fetchGroups = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/groups', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setGroups(data);
      }
    } catch (error) {
      console.error('Erro ao carregar grupos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (group) => {
    setEditingGroup(group.id);
    setNewLink(group.telegramLink || '');
  };

  const handleSave = async (groupId) => {
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/groups/${groupId}/telegram-link`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ telegramLink: newLink })
      });

      if (response.ok) {
        await fetchGroups();
        setEditingGroup(null);
        setNewLink('');
      }
    } catch (error) {
      console.error('Erro ao salvar link:', error);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditingGroup(null);
    setNewLink('');
  };

  const validateLink = (link) => {
    if (!link) return false;
    return link.startsWith('https://t.me/') || link.startsWith('https://telegram.me/');
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Links dos Canais</h1>
          <p className="text-gray-600">Configure os links corretos dos seus canais e grupos</p>
        </div>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <div className="flex items-start">
          <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 mr-3" />
          <div>
            <h3 className="font-medium text-yellow-800">Como obter o link correto?</h3>
            <ul className="mt-2 text-sm text-yellow-700 space-y-1">
              <li>1. Abra seu canal/grupo no Telegram</li>
              <li>2. Vá em <strong>Configurações → Gerenciar Canal → Links de Convite</strong></li>
              <li>3. Copie o link de convite</li>
              <li>4. Cole aqui no campo correspondente</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="bg-white shadow rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-medium text-gray-900">Canais e Grupos</h2>
        </div>
        
        <div className="divide-y divide-gray-200">
          {groups.map((group) => (
            <div key={group.id} className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <div className={`w-3 h-3 rounded-full ${group.type === 'CHANNEL' ? 'bg-blue-500' : 'bg-green-500'}`}></div>
                    </div>
                    <div className="ml-3">
                      <h3 className="text-sm font-medium text-gray-900">{group.name}</h3>
                      <p className="text-sm text-gray-500">
                        {group.type === 'CHANNEL' ? 'Canal' : 'Grupo'} • ID: {group.groupId}
                      </p>
                    </div>
                  </div>
                  
                  <div className="mt-3">
                    {editingGroup === group.id ? (
                      <div className="flex items-center space-x-2">
                        <input
                          type="url"
                          value={newLink}
                          onChange={(e) => setNewLink(e.target.value)}
                          placeholder="https://t.me/joinchat/HASH_DO_CONVITE"
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          onClick={() => handleSave(group.id)}
                          disabled={saving || !validateLink(newLink)}
                          className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                        >
                          <Save className="h-4 w-4 mr-1" />
                          {saving ? 'Salvando...' : 'Salvar'}
                        </button>
                        <button
                          onClick={handleCancel}
                          className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                        >
                          <X className="h-4 w-4 mr-1" />
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <div className="flex-1">
                          {group.telegramLink ? (
                            <div className="flex items-center">
                              <CheckCircle className="h-4 w-4 text-green-500 mr-2" />
                              <a
                                href={group.telegramLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-blue-600 hover:text-blue-800 underline text-sm"
                              >
                                {group.telegramLink}
                              </a>
                              <ExternalLink className="h-4 w-4 ml-1 text-gray-400" />
                            </div>
                          ) : (
                            <div className="flex items-center">
                              <AlertCircle className="h-4 w-4 text-yellow-500 mr-2" />
                              <span className="text-sm text-gray-500">Link não configurado</span>
                            </div>
                          )}
                        </div>
                        <button
                          onClick={() => handleEdit(group)}
                          className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50"
                        >
                          <Edit3 className="h-4 w-4 mr-1" />
                          Editar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default BotChannelLinks; 