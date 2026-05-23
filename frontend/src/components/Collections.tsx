import React, { useState, useEffect } from 'react';
import { 
  Plus, CalendarDays, RefreshCw, Sparkles, Percent, BarChart3, TrendingUp, X
} from 'lucide-react';
import { api } from '../services/api';
import { Collection } from '../types';

interface CollectionsProps {
  triggerNotification: (text: string, type: 'success' | 'warning' | 'danger') => void;
}

export default function Collections({ triggerNotification }: CollectionsProps) {
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [selectedColPerformance, setSelectedColPerformance] = useState<any | null>(null);

  // New Collection Form
  const [name, setName] = useState('');
  const [season, setSeason] = useState('Verão');
  const [year, setYear] = useState('2026');

  // Clearance Form
  const [targetCollectionId, setTargetCollectionId] = useState<string>('');
  const [discountPercent, setDiscountPercent] = useState<string>('20');

  const loadData = async () => {
    setLoading(true);
    try {
      const cData = await api.getCollections();
      setCollections(cData);
      
      // Auto select first active collection performance
      if (cData.length > 0) {
        handleViewPerformance(cData[0].id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createCollection({
        name,
        season,
        year: parseInt(year) || 2026,
        discount_percentage: 0.0,
        status: 'active'
      });
      triggerNotification(`Coleção ${name} cadastrada com sucesso!`, 'success');
      setIsModalOpen(false);
      setName('');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao cadastrar coleção.', 'danger');
    }
  };

  const handleApplyClearance = async () => {
    if (!targetCollectionId) {
      triggerNotification('Por favor, selecione uma coleção para liquidar.', 'warning');
      return;
    }
    const percent = parseFloat(discountPercent);
    if (isNaN(percent) || percent <= 0 || percent > 100) {
      triggerNotification('Defina um percentual de desconto válido entre 1% e 100%.', 'warning');
      return;
    }

    const col = collections.find(c => c.id === parseInt(targetCollectionId));
    if (confirm(`Atenção: Esta ação aplicará ${percent}% de desconto em LOTE em TODOS os SKUs da coleção "${col?.name}". Confirmar liquidação automática?`)) {
      try {
        await api.applyClearance(parseInt(targetCollectionId), percent);
        triggerNotification(`Liquidação ativada! Preços promocionais atualizados com sucesso em todos os SKUs da coleção "${col?.name}".`, 'success');
        loadData();
      } catch (error: any) {
        triggerNotification(error.message || 'Erro ao aplicar liquidação.', 'danger');
      }
    }
  };

  const handleViewPerformance = async (id: number) => {
    try {
      const perf = await api.getCollectionPerformance(id);
      setSelectedColPerformance(perf);
    } catch (error) {
      console.error(error);
    }
  };

  return (
    <div>
      <header>
        <div className="header-title">
          <h1>Coleções & Sazonalidade</h1>
          <p>Organize suas temporadas, analise vendas passadas e execute promoções programadas.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={16} /> Nova Coleção
        </button>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Carregando temporadas...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
          {/* Lista de Coleções & Liquidação */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Lista */}
            <div className="card">
              <h3 style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CalendarDays size={18} color="var(--accent-secondary)" /> Suas Coleções Ativas
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {collections.map(col => (
                  <div 
                    key={col.id} 
                    className="card" 
                    style={{ 
                      backgroundColor: 'var(--bg-main)', 
                      padding: '16px', 
                      cursor: 'pointer',
                      borderColor: selectedColPerformance?.collection_id === col.id ? 'var(--accent-primary)' : 'var(--border)'
                    }}
                    onClick={() => handleViewPerformance(col.id)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <h4 style={{ fontSize: '16px', fontWeight: 600 }}>{col.name}</h4>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Temporada: {col.season} {col.year}</span>
                      </div>
                      <span className={`badge ${col.status === 'clearance' ? 'badge-danger' : 'badge-success'}`}>
                        {col.status === 'clearance' ? `LIQUIDAÇÃO (${col.discount_percentage}%)` : 'GRADE ATIVA'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Liquidação Automática */}
            <div className="card" style={{ borderLeft: '4px solid var(--danger)' }}>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <Percent size={18} color="var(--danger)" /> Liquidação Automática (Em Lote)
              </h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                Selecione uma coleção antiga para aplicar preços promocionais automaticamente em todos os seus SKUs no banco de dados.
              </p>
              
              <div style={{ display: 'flex', gap: '16px', alignItems: 'flex-end' }}>
                <div style={{ flex: 1.5 }}>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>Coleção Alvo</label>
                  <select 
                    className="form-control"
                    value={targetCollectionId}
                    onChange={(e) => setTargetCollectionId(e.target.value)}
                  >
                    <option value="">Selecione Coleção...</option>
                    {collections.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '6px' }}>Desconto (%)</label>
                  <input 
                    type="number" 
                    className="form-control" 
                    placeholder="20"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                  />
                </div>
                <button type="button" className="btn btn-primary" onClick={handleApplyClearance} style={{ backgroundColor: 'var(--danger)', height: '40px' }}>
                  <Sparkles size={16} /> Aplicar Liquidação
                </button>
              </div>
            </div>
          </div>

          {/* Histórico e Desempenho da Coleção Selecionada */}
          <div className="card">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '20px' }}>
              <BarChart3 size={18} color="var(--accent-primary)" /> Performance de Vendas da Coleção
            </h3>

            {selectedColPerformance ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                <div style={{ textAlign: 'center', padding: '16px', backgroundColor: 'var(--bg-main)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '1px' }}>Faturamento Estimado</span>
                  <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--success)', marginTop: '4px' }}>
                    R$ {selectedColPerformance.total_revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </div>
                  <span style={{ fontSize: '13px', color: 'var(--text-secondary)', display: 'block', marginTop: '6px' }}>
                    Coleção Analisada: <strong style={{ color: 'var(--text-primary)' }}>{selectedColPerformance.name}</strong>
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  {/* Unidades Vendidas */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                      <span>Unidades Vendidas</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{selectedColPerformance.total_sold_units} pçs</strong>
                    </div>
                    <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--border)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div 
                        style={{ 
                          width: `${Math.min(100, (selectedColPerformance.total_sold_units / (selectedColPerformance.total_sold_units + selectedColPerformance.inventory_remaining)) * 100)}%`, 
                          height: '100%', 
                          backgroundColor: 'var(--accent-primary)',
                          borderRadius: '4px'
                        }} 
                      />
                    </div>
                  </div>

                  {/* Unidades Restantes */}
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                      <span>Grade Restante em Loja</span>
                      <strong style={{ color: 'var(--text-primary)' }}>{selectedColPerformance.inventory_remaining} pçs</strong>
                    </div>
                    <div style={{ width: '100%', height: '8px', backgroundColor: 'var(--border)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div 
                        style={{ 
                          width: `${Math.min(100, (selectedColPerformance.inventory_remaining / (selectedColPerformance.total_sold_units + selectedColPerformance.inventory_remaining)) * 100)}%`, 
                          height: '100%', 
                          backgroundColor: 'var(--accent-secondary)',
                          borderRadius: '4px'
                        }} 
                      />
                    </div>
                  </div>

                  {/* Taxa de Escoamento */}
                  <div style={{ padding: '16px', backgroundColor: 'var(--bg-main)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '12px' }}>
                    <div>
                      <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Taxa de Escoamento (Sell-Through)</span>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '4px' }}>
                        {((selectedColPerformance.total_sold_units / (selectedColPerformance.total_sold_units + selectedColPerformance.inventory_remaining || 1)) * 100).toFixed(1)}%
                      </div>
                    </div>
                    <TrendingUp size={24} color="var(--success)" />
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ color: 'var(--text-secondary)', padding: '40px', textAlign: 'center' }}>
                Clique em uma das coleções ao lado para carregar os gráficos de desempenho histórico.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Nova Coleção */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={20} /></button>
            <h2 style={{ marginBottom: '20px' }}>Cadastrar Nova Coleção</h2>
            <form onSubmit={handleCreateCollection}>
              <div className="form-group">
                <label>Nome da Coleção</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  placeholder="Ex: Verão 2026 - Casual Chic"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label>Estação</label>
                  <select 
                    className="form-control"
                    value={season}
                    onChange={(e) => setSeason(e.target.value)}
                  >
                    <option value="Verão">Verão</option>
                    <option value="Inverno">Inverno</option>
                    <option value="Outono">Outono</option>
                    <option value="Primavera">Primavera</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Ano</label>
                  <input 
                    type="number" 
                    className="form-control" 
                    required 
                    placeholder="2026"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Cadastrar Temporada</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
