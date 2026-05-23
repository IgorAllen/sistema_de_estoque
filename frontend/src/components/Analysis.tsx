import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, AlertTriangle, CalendarDays, RefreshCw, BarChart2, ShieldAlert
} from 'lucide-react';
import { api } from '../services/api';
import { CurvaABCItem, RupturaItem, StockCoverageItem } from '../types';

export default function Analysis() {
  const [activeTab, setActiveTab] = useState<'abc' | 'ruptures' | 'coverage'>('abc');
  const [abcData, setAbcData] = useState<CurvaABCItem[]>([]);
  const [ruptures, setRuptures] = useState<RupturaItem[]>([]);
  const [coverage, setCoverage] = useState<StockCoverageItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'abc') {
        const data = await api.getCurvaABC();
        setAbcData(data);
      } else if (activeTab === 'ruptures') {
        const data = await api.getGradeRuptures();
        setRuptures(data);
      } else if (activeTab === 'coverage') {
        const data = await api.getStockCoverage();
        setCoverage(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  return (
    <div>
      <header>
        <div className="header-title">
          <h1>Análise & Relatórios de Giro</h1>
          <p>Curva ABC, perdas de vendas por ruptura de grade e cobertura projetada de estoque.</p>
        </div>
        <button className="btn btn-secondary" onClick={loadData}>
          <RefreshCw size={16} /> Atualizar Relatório
        </button>
      </header>

      {/* Roteamento de Sub-Abas do Relatório */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '24px' }}>
        <button 
          className={`btn ${activeTab === 'abc' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('abc')}
        >
          <BarChart2 size={16} /> Curva ABC por Categoria
        </button>
        <button 
          className={`btn ${activeTab === 'ruptures' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('ruptures')}
          style={{ position: 'relative' }}
        >
          <ShieldAlert size={16} /> Ruptura de Grade
          {ruptures.length > 0 && (
            <span style={{ position: 'absolute', top: '-5px', right: '-5px', width: '10px', height: '10px', borderRadius: '50%', backgroundColor: 'var(--danger)' }} />
          )}
        </button>
        <button 
          className={`btn ${activeTab === 'coverage' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('coverage')}
        >
          <TrendingUp size={16} /> Cobertura de Estoque
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Processando banco de dados e Redis...
        </div>
      ) : (
        <div className="card">
          {/* TAB 1: CURVA ABC */}
          {activeTab === 'abc' && (
            <div>
              <h3 style={{ marginBottom: '8px' }}>Classificação ABC de Vendas</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                Classificação baseada no princípio de Pareto. **Classe A** representa 80% do faturamento total, **Classe B** 15% e **Classe C** 5%.
              </p>

              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>Categoria</th>
                      <th>Peças Vendidas</th>
                      <th>Faturamento Bruto (R$)</th>
                      <th>Participação (%)</th>
                      <th>Acumulado (%)</th>
                      <th>Classificação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {abcData.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '20px' }}>Nenhum dado de vendas disponível para Curva ABC.</td>
                      </tr>
                    ) : (
                      abcData.map(item => (
                        <tr key={item.category}>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.category}</td>
                          <td>{item.units_sold} pçs</td>
                          <td>R$ {item.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</td>
                          <td>{item.percentage}%</td>
                          <td>{item.accumulated_percentage}%</td>
                          <td>
                            <span className={`badge ${
                              item.classification === 'A' ? 'badge-success' : 
                              item.classification === 'B' ? 'badge-info' : 'badge-warning'
                            }`} style={{ padding: '6px 12px', fontSize: '12px' }}>
                              Classe {item.classification}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: RUPTURA DE GRADE */}
          {activeTab === 'ruptures' && (
            <div>
              <h3 style={{ marginBottom: '8px', color: 'var(--danger)' }}>Rupturas Identificadas em Variações (Grade Furada)</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                Estas variações possuem estoque total **zerado** nas lojas, gerando perda potencial de vendas baseada na demanda ativa da categoria.
              </p>

              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>Código SKU</th>
                      <th>Nome do Produto</th>
                      <th>Cor</th>
                      <th>Tamanho</th>
                      <th>Vendas Perdidas Estimadas</th>
                      <th>Faturamento Perdido Projetado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ruptures.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--success)', fontWeight: 600 }}>
                          Excelente! Nenhuma ruptura identificada no estoque. Toda a grade está 100% preenchida.
                        </td>
                      </tr>
                    ) : (
                      ruptures.map(item => (
                        <tr key={item.sku_id}>
                          <td style={{ fontWeight: 600, color: 'var(--accent-secondary)' }}>{item.sku_code}</td>
                          <td>{item.product_name}</td>
                          <td>{item.color}</td>
                          <td style={{ fontWeight: 'bold' }}>{item.size}</td>
                          <td style={{ color: 'var(--danger)', fontWeight: 600 }}>{item.estimated_lost_sales_units} unidades</td>
                          <td style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>
                            R$ {item.potential_revenue_loss.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: COBERTURA DE ESTOQUE */}
          {activeTab === 'coverage' && (
            <div>
              <h3 style={{ marginBottom: '8px' }}>Cobertura de Estoque Projetada</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                Dias restantes para o estoque atual zerar completamente, calculado a partir da média móvel de vendas dos últimos 30 dias.
              </p>

              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>Código SKU</th>
                      <th>Produto</th>
                      <th>Cor / Tamanho</th>
                      <th>Estoque Atual</th>
                      <th>Venda Média Diária</th>
                      <th>Dias de Cobertura</th>
                      <th>Status Alerta</th>
                    </tr>
                  </thead>
                  <tbody>
                    {coverage.map(item => {
                      let statusBadge = <span className="badge badge-success">OK - Abastecido</span>;
                      if (item.days_coverage === 999.0) {
                        statusBadge = <span className="badge badge-info">Sem Giro / Encalhado</span>;
                      } else if (item.days_coverage < 10) {
                        statusBadge = <span className="badge badge-danger">Ruptura Imediata</span>;
                      } else if (item.days_coverage < 20) {
                        statusBadge = <span className="badge badge-warning">Atenção Crítica</span>;
                      }

                      return (
                        <tr key={item.sku_id}>
                          <td style={{ fontWeight: 600 }}>{item.sku_code}</td>
                          <td>{item.product_name}</td>
                          <td>{item.color} / {item.size}</td>
                          <td style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{item.current_stock} pçs</td>
                          <td>{item.avg_daily_sales} pçs/dia</td>
                          <td style={{ fontWeight: 700 }}>
                            {item.days_coverage === 999.0 ? 'Sem Vendas (30d)' : `${item.days_coverage} dias`}
                          </td>
                          <td>{statusBadge}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
