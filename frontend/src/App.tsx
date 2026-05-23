import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, Layers, CalendarDays, TrendingUp, 
  ShoppingCart, ArrowLeftRight, Undo2, Store, Tag, AlertTriangle
} from 'lucide-react';
import { api } from './services/api';
import Dashboard from './components/Dashboard';
import ProductsGrid from './components/ProductsGrid';
import Collections from './components/Collections';
import Analysis from './components/Analysis';
import Purchases from './components/Purchases';
import Transfers from './components/Transfers';
import Returns from './components/Returns';
import POS from './components/POS';
import Labels from './components/Labels';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [connectionStatus, setConnectionStatus] = useState<'online' | 'simulated'>('online');
  const [notification, setNotification] = useState<{ text: string, type: 'success' | 'warning' | 'danger' } | null>(null);

  useEffect(() => {
    // Verificar conexão inicial com o backend
    fetch('http://localhost:8000/')
      .then(res => {
        if (res.ok) {
          setConnectionStatus('online');
        } else {
          setConnectionStatus('simulated');
        }
      })
      .catch(() => {
        setConnectionStatus('simulated');
      });
  }, []);

  const triggerNotification = (text: string, type: 'success' | 'warning' | 'danger' = 'success') => {
    setNotification({ text, type });
    setTimeout(() => setNotification(null), 4000);
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard triggerNotification={triggerNotification} />;
      case 'products':
        return <ProductsGrid triggerNotification={triggerNotification} />;
      case 'collections':
        return <Collections triggerNotification={triggerNotification} />;
      case 'analysis':
        return <Analysis />;
      case 'purchases':
        return <Purchases triggerNotification={triggerNotification} />;
      case 'transfers':
        return <Transfers triggerNotification={triggerNotification} />;
      case 'returns':
        return <Returns triggerNotification={triggerNotification} />;
      case 'pos':
        return <POS triggerNotification={triggerNotification} />;
      case 'labels':
        return <Labels triggerNotification={triggerNotification} />;
      default:
        return <Dashboard triggerNotification={triggerNotification} />;
    }
  };

  return (
    <div className="app-container">
      {/* Sidebar Lateral */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">MS</div>
          <span className="brand-name">ModaStock</span>
        </div>

        <nav className="menu-list">
          <button 
            className={`menu-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard /> Visão Geral
          </button>
          <button 
            className={`menu-item ${activeTab === 'products' ? 'active' : ''}`}
            onClick={() => setActiveTab('products')}
          >
            <Layers /> Grade de SKUs
          </button>
          <button 
            className={`menu-item ${activeTab === 'collections' ? 'active' : ''}`}
            onClick={() => setActiveTab('collections')}
          >
            <CalendarDays /> Coleções & Sazonal
          </button>
          <button 
            className={`menu-item ${activeTab === 'analysis' ? 'active' : ''}`}
            onClick={() => setActiveTab('analysis')}
          >
            <TrendingUp /> Curva ABC & Giro
          </button>
          <button 
            className={`menu-item ${activeTab === 'purchases' ? 'active' : ''}`}
            onClick={() => setActiveTab('purchases')}
          >
            <ShoppingCart /> Compras & Reposição
          </button>
          <button 
            className={`menu-item ${activeTab === 'transfers' ? 'active' : ''}`}
            onClick={() => setActiveTab('transfers')}
          >
            <ArrowLeftRight /> Transferência Filiais
          </button>
          <button 
            className={`menu-item ${activeTab === 'returns' ? 'active' : ''}`}
            onClick={() => setActiveTab('returns')}
          >
            <Undo2 /> Trocas & Devoluções
          </button>
          <button 
            className={`menu-item ${activeTab === 'pos' ? 'active' : ''}`}
            onClick={() => setActiveTab('pos')}
          >
            <Store /> PDV & Reservas
          </button>
          <button 
            className={`menu-item ${activeTab === 'labels' ? 'active' : ''}`}
            onClick={() => setActiveTab('labels')}
          >
            <Tag /> Impressão de Tags
          </button>
        </nav>

        {/* Status de Conexão */}
        <div style={{ marginTop: 'auto', padding: '10px 8px 0 8px', borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px' }}>
            <span style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: connectionStatus === 'online' ? 'var(--success)' : 'var(--warning)',
              boxShadow: connectionStatus === 'online' ? '0 0 8px var(--success)' : '0 0 8px var(--warning)'
            }} />
            <span style={{ color: 'var(--text-secondary)' }}>
              {connectionStatus === 'online' ? 'Conectado PostgreSQL' : 'Simulação (Offline)'}
            </span>
          </div>
        </div>
      </aside>

      {/* Área Principal de Conteúdo */}
      <main className="main-content">
        {renderActiveView()}
      </main>

      {/* Banner de Notificações Global */}
      {notification && (
        <div className={`notification-banner ${notification.type}`}>
          <div style={{ fontWeight: 600 }}>{notification.text}</div>
        </div>
      )}
    </div>
  );
}
