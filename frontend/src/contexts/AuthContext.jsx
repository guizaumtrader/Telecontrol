import React, { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'
import toast from 'react-hot-toast'

const AuthContext = createContext()

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

// Configure axios defaults
axios.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

axios.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      localStorage.removeItem('user')
      window.location.href = '/login'
    }
    return Promise.reject(error)
  }
)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  // Função para limpar localStorage corrompido
  const clearCorruptedStorage = () => {
    console.log('🧹 AuthContext - Limpando localStorage corrompido')
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
  }

  useEffect(() => {
    const token = localStorage.getItem('token')
    const userData = localStorage.getItem('user')
    
    console.log('🔍 AuthContext - Verificando localStorage:', { 
      hasToken: !!token, 
      hasUserData: !!userData,
      userData: userData,
      userDataType: typeof userData
    })
    
    // Verificar se os dados são válidos
    if (!token || !userData || userData === 'undefined' || userData === 'null') {
      console.log('ℹ️ AuthContext - Dados de autenticação inválidos ou ausentes')
      clearCorruptedStorage()
      setLoading(false)
      return
    }
    
    try {
      const parsedUser = JSON.parse(userData)
      console.log('✅ AuthContext - Usuário carregado do localStorage:', parsedUser)
      
      // Verificar se o objeto parseado é válido
      if (!parsedUser || typeof parsedUser !== 'object' || !parsedUser.id) {
        console.log('❌ AuthContext - Dados do usuário inválidos')
        clearCorruptedStorage()
        setLoading(false)
        return
      }
      
      setUser(parsedUser)
      
      // Verify token validity
      axios.get('/api/auth/me')
        .then(response => {
          console.log('✅ AuthContext - Token validado via API:', response.data)
          setUser(response.data.user)
        })
        .catch((error) => {
          console.log('❌ AuthContext - Token inválido, limpando localStorage:', error.response?.status)
          clearCorruptedStorage()
        })
        .finally(() => setLoading(false))
        
    } catch (error) {
      console.error('❌ AuthContext - Erro ao fazer parse do userData:', error)
      clearCorruptedStorage()
      setLoading(false)
    }
  }, [])

  const login = async (email, password) => {
    try {
      const response = await axios.post('/api/auth/login', { email, password })
      const { token, user: userData } = response.data
      
      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(userData))
      setUser(userData)
      
      toast.success('Login realizado com sucesso!')
      return { success: true }
    } catch (error) {
      const message = error.response?.data?.error || 'Erro ao fazer login'
      toast.error(message)
      return { success: false, error: message }
    }
  }

  const register = async (email, password, plano = 'PLANO_1') => {
    try {
      const response = await axios.post('/api/auth/register', { email, password, plano })
      const { token, user: userData } = response.data
      
      localStorage.setItem('token', token)
      localStorage.setItem('user', JSON.stringify(userData))
      setUser(userData)
      
      toast.success('Conta criada com sucesso!')
      return { success: true }
    } catch (error) {
      const message = error.response?.data?.error || 'Erro ao criar conta'
      toast.error(message)
      return { success: false, error: message }
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    setUser(null)
    toast.success('Logout realizado com sucesso!')
  }

  const value = {
    user,
    loading,
    login,
    register,
    logout
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
} 