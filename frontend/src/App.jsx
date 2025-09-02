import React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { SessionProvider } from './contexts/SessionContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import { BotConnect, BotLeads, BotWelcome, BotButtons, BotMass, BotChatbot, BotGroups, BotSubscriptions, BotIntegrations, BotUniqueLinks, BotProducts, BotChannelLinks } from './pages/Bot'
import Sessions from './pages/Sessions'
import CloneRules from './pages/CloneRules'
import Leads from './pages/Leads'
import Campaigns from './pages/Campaigns'

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600"></div>
      </div>
    )
  }
  
  return user ? (
    <SessionProvider>
      {children}
    </SessionProvider>
  ) : <Navigate to="/login" />
}

function AppRoutes() {
  const { user } = useAuth()
  
  return (
    <Routes>
      <Route 
        path="/login" 
        element={user ? <Navigate to="/" /> : <Login />} 
      />
      <Route 
        path="/" 
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="bot" element={<Navigate to="/bot/connect" replace />} />
        <Route path="bot/connect" element={<BotConnect />} />
        <Route path="bot/leads" element={<BotLeads />} />
        <Route path="bot/unique-links" element={<BotUniqueLinks />} />
        <Route path="bot/products" element={<BotProducts />} />
        <Route path="bot/welcome" element={<BotWelcome />} />
        <Route path="bot/buttons" element={<BotButtons />} />
        <Route path="bot/mass" element={<BotMass />} />
        <Route path="bot/chatbot" element={<BotChatbot />} />
        <Route path="bot/groups" element={<BotGroups />} />
        <Route path="bot/subscriptions" element={<BotSubscriptions />} />
        <Route path="bot/integrations" element={<BotIntegrations />} />
        <Route path="bot/channel-links" element={<BotChannelLinks />} />
        <Route path="sessions" element={<Sessions />} />
        <Route path="clone" element={<CloneRules />} />
        <Route path="leads" element={<Leads />} />
        <Route path="campaigns" element={<Campaigns />} />
      </Route>
    </Routes>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
            },
          }}
        />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App 