import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const SessionContext = createContext();

export const useSessionContext = () => {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error('useSessionContext deve ser usado dentro de SessionProvider');
  }
  return context;
};

export const SessionProvider = ({ children }) => {
  const [selectedSession, setSelectedSession] = useState(null);
  const [availableSessions, setAvailableSessions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Carregar sessões disponíveis
  const loadSessions = async () => {
    try {
      const response = await axios.get('/api/sessions');
      const sessions = response.data.sessions || [];
      
      // Processar sessões para incluir status unificado
      const processedSessions = sessions.map(session => ({
        ...session,
        // Criar status unificado baseado em isConnected e isActiveStatus
        status: session.isConnected && session.isActiveStatus !== false ? 'connected' : 
                session.isConnected ? 'inactive' : 'disconnected'
      }));
      
      setAvailableSessions(processedSessions);
      
      // Se não há sessão selecionada, selecionar a primeira conectada e ativa
      if (!selectedSession && processedSessions.length > 0) {
        // Priorizar sessões conectadas e ativas
        const activeSession = processedSessions.find(s => s.isConnected && s.isActiveStatus !== false) ||
                             processedSessions.find(s => s.isConnected) ||
                             processedSessions[0];
        
        if (activeSession) {
          setSelectedSession(activeSession);
          localStorage.setItem('selectedSessionId', activeSession.id);
        }
      }
    } catch (error) {
      console.error('Erro ao carregar sessões:', error);
      setAvailableSessions([]);
    } finally {
      setLoading(false);
    }
  };

  // Selecionar uma sessão específica
  const selectSession = (session) => {
    setSelectedSession(session);
    if (session) {
      localStorage.setItem('selectedSessionId', session.id);
    } else {
      localStorage.removeItem('selectedSessionId');
    }
  };

  // Recuperar sessão selecionada do localStorage na inicialização
  useEffect(() => {
    const savedSessionId = localStorage.getItem('selectedSessionId');
    
    // Primeiro carregar as sessões
    loadSessions().then(() => {
      // Depois tentar recuperar a sessão salva
      if (savedSessionId && availableSessions.length > 0) {
        const savedSession = availableSessions.find(s => s.id === savedSessionId);
        if (savedSession) {
          setSelectedSession(savedSession);
        }
      }
    });
  }, []);

  // Atualizar sessão selecionada quando as sessões disponíveis mudarem
  useEffect(() => {
    if (selectedSession && availableSessions.length > 0) {
      const updatedSession = availableSessions.find(s => s.id === selectedSession.id);
      if (updatedSession) {
        setSelectedSession(updatedSession);
      } else {
        // Se a sessão selecionada não existe mais, selecionar outra
        const activeSession = availableSessions.find(s => s.isConnected && s.isActiveStatus !== false) ||
                             availableSessions.find(s => s.isConnected) ||
                             availableSessions[0];
        
        if (activeSession) {
          setSelectedSession(activeSession);
          localStorage.setItem('selectedSessionId', activeSession.id);
        } else {
          setSelectedSession(null);
          localStorage.removeItem('selectedSessionId');
        }
      }
    }
  }, [availableSessions]);

  const value = {
    selectedSession,
    availableSessions,
    loading,
    selectSession,
    loadSessions,
    
    // Helpers
    isSessionSelected: !!selectedSession,
    selectedSessionId: selectedSession?.id || null,
    selectedSessionName: selectedSession?.sessionName || null,
    selectedSessionPhone: selectedSession?.phoneNumber || null,
    selectedSessionStatus: selectedSession?.status || null,
    
    // Helpers para verificação de estado
    isSelectedSessionConnected: selectedSession?.isConnected || false,
    isSelectedSessionActive: selectedSession?.isActiveStatus !== false,
    hasActiveSessions: availableSessions.some(s => s.isConnected && s.isActiveStatus !== false),
    connectedSessions: availableSessions.filter(s => s.isConnected),
    activeSessions: availableSessions.filter(s => s.isConnected && s.isActiveStatus !== false),
  };

  return (
    <SessionContext.Provider value={value}>
      {children}
    </SessionContext.Provider>
  );
}; 