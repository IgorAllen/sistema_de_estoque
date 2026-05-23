import React, { useState, useEffect } from 'react';
import { 
  Plus, ShoppingCart, RefreshCw, AlertTriangle, ShieldAlert, Sparkles, History, CheckCircle2, Timer
} from 'lucide-react';
import { api } from '../services/api';
import { Supplier, ReplenishmentSupplierGroup } from '../types';

interface PurchasesProps {
  triggerNotification: (text: string, type: 'success' | 'warning' | 'danger') => void;
}

export default function Purchases({ triggerNotification }: PurchasesProps) {
  const [activeTab, setActiveTab] = useState<'replenish' | 'suppliers'>('replenish');
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [replenishments, setReplenishments] = useState<ReplenishmentSupplierGroup[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [orderTimerMessage, setOrderTimerMessage] = useState<string | null>(null);

  // New Supplier form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [leadTime, setLeadTime] = useState('5');
  const [minOrder, setMinOrder] = useState('500');

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'replenish') {
        const data = await api.getReplenishments();
        setReplenishments(data);
      } else {
        const data = await api.getSuppliers();
        setSuppliers(data);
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

  const handleCreateSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createSupplier({
        name,
        email: email || null,
        phone: phone || null,
        lead_time_days: parseInt(leadTime) || 7,
        min_order_value: parseFloat(minOrder) || 500.0,
        performance_score: 100.0
      });
      triggerNotification(`Fornecedor ${name} cadastrado com sucesso!`, 'success');
      setIsModalOpen(false);
      setName(''); setEmail(''); setPhone('');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao cadastrar fornecedor.', 'danger');
    }
  };

  const handlePlaceOrder = async (group: ReplenishmentSupplierGroup, instant: boolean = false) => {
    const items = group.items.map(it => ({
      sku_id: it.sku_id,
      quantity: it.suggested_quantity
    }));

    try {
      if (instant) {
        await api.placeInstantPurchaseOrder(group.supplier_id, items);
        triggerNotification(`Sucesso! Grade abastecida no Depósito Central com os SKUs da ${group.supplier_name}.`, 'success');
        loadData();
      } else {
        const res = await api.placePurchaseOrder(group.supplier_id, items);
        setOrderTimerMessage(res.message);
        triggerNotification(`Pedido de compra assíncrono emitido!`, 'success');
        
        // Simular contagem regressiva para recarregar
        setTimeout(() => {
          setOrderTimerMessage(null);
          triggerNotification(`Pedido da ${group.supplier_name} foi entregue com sucesso! Saldo integrado ao estoque.`, 'success');
          loadData();
        }, res.arrival_eta_seconds * 1000);
      }
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao realizar pedido.', 'danger');
    }
  };

  return (
    <div>
      <header>
        <div className="header-title">
          <h1>Compras & Reposição Inteligente</h1>
          <p>Módulo de sugestões analíticas de compras para reposição de grade e gestão de fornecedores.</p>
        </div>
        {activeTab === 'suppliers' && (
          <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
            <Plus size={16} /> Novo Fornecedor
          </button>
        )}
      </header>

      {/* Navegação Interna */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '24px' }}>
        <button className={`btn ${activeTab === 'replenish' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('replenish')}>
          <ShoppingCart size={16} /> Sugestão de Compra por Grade
        </button>
        <button className={`btn ${activeTab === 'suppliers' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('suppliers')}>
          <History size={16} /> Fornecedores de Moda
        </button>
      </div>

      {orderTimerMessage && (
        <div className="card" style={{ borderLeft: '4px solid var(--accent-secondary)', backgroundColor: 'rgba(6, 182, 212, 0.1)', marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <Timer className="animate-spin" color="var(--accent-secondary)" />
          <span style={{ fontSize: '14px', fontWeight: '500' }}>{orderTimerMessage}</span>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Processando sugestões inteligentes de compra...
        </div>
      ) : (
        <div>
          {/* TAB 1: SUGESTÕES DE COMPRA */}
          {activeTab === 'replenish' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
              {replenishments.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '40px', color: 'var(--success)', fontWeight: 600 }}>
                  <CheckCircle2 size={36} style={{ marginBottom: '12px', color: 'var(--success)' }} />
                  Todos os SKUs estão devidamente abastecidos! Não há sugestões de compra pendentes.
                </div>
              ) : (
                replenishments.map(group => (
                  <div key={group.supplier_id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '16px' }}>
                      <div>
                        <h3 style={{ fontSize: '18px', fontWeight: 600 }}>{group.supplier_name}</h3>
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          Pedido Mínimo do Fornecedor: **R$ {group.min_order_value.toFixed(2)}** | Estimativa do lote: R$ {group.total_estimated_cost.toFixed(2)}
                        </span>
                      </div>
                      
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        {!group.meets_minimum && (
                          <span className="badge badge-warning" style={{ marginRight: '8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <AlertTriangle size={12} /> Abaixo do Pedido Mínimo
                          </span>
                        )}
                        <button className="btn btn-secondary" onClick={() => handlePlaceOrder(group, false)}>
                          <Timer size={14} /> Fazer Pedido (Lead Time)
                        </button>
                        <button className="btn btn-primary" onClick={() => handlePlaceOrder(group, true)}>
                          <Sparkles size={14} /> Entrada Imediata (Demo)
                        </button>
                      </div>
                    </div>

                    <div className="table-container">
                      <table className="table-premium">
                        <thead>
                          <tr>
                            <th>Código SKU</th>
                            <th>Produto</th>
                            <th>Cor / Tamanho</th>
                            <th>Estoque Atual</th>
                            <th>Limites (Mín / Máx)</th>
                            <th>Quantidade Sugerida</th>
                            <th>Custo de Compra Est.</th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.items.map(it => (
                            <tr key={it.sku_id}>
                              <td style={{ fontWeight: 600 }}>{it.sku_code}</td>
                              <td>{it.product_name}</td>
                              <td>{it.color} / {it.size}</td>
                              <td style={{ color: 'var(--danger)', fontWeight: 600 }}>{it.current_stock} pçs</td>
                              <td>{it.min_stock} / {it.max_stock} pçs</td>
                              <td style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>+{it.suggested_quantity} pçs</td>
                              <td>R$ {it.estimated_cost.toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 2: FORNECEDORES */}
          {activeTab === 'suppliers' && (
            <div className="card">
              <h3 style={{ marginBottom: '20px' }}>Histórico de Fornecedores e Notas de Performance</h3>
              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>Nome do Fornecedor</th>
                      <th>E-mail</th>
                      <th>Telefone</th>
                      <th>Prazo de Entrega (Lead Time)</th>
                      <th>Pedido Mínimo (R$)</th>
                      <th>Nota de Performance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {suppliers.map(sup => (
                      <tr key={sup.id}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{sup.name}</td>
                        <td>{sup.email || 'N/A'}</td>
                        <td>{sup.phone || 'N/A'}</td>
                        <td style={{ fontWeight: '500' }}>{sup.lead_time_days} dias</td>
                        <td>R$ {sup.min_order_value.toFixed(2)}</td>
                        <td>
                          <span className={`badge ${sup.performance_score >= 90 ? 'badge-success' : 'badge-warning'}`} style={{ padding: '6px 10px' }}>
                            ★ {sup.performance_score.toFixed(1)} / 100
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: Novo Fornecedor */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="modal-close" onClick={() => setIsModalOpen(false)}><Plus size={20} style={{ transform: 'rotate(45deg)' }} /></button>
            <h2 style={{ marginBottom: '20px' }}>Cadastrar Novo Fornecedor</h2>
            <form onSubmit={handleCreateSupplier}>
              <div className="form-group">
                <label>Nome / Razão Social</label>
                <input type="text" className="form-control" required placeholder="Ex: Tecidos & Cia" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label>E-mail</label>
                  <input type="email" className="form-control" placeholder="comercial@fornecedor.com" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Telefone</label>
                  <input type="text" className="form-control" placeholder="11-99999-9999" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label>Lead Time Estimado (Dias)</label>
                  <input type="number" className="form-control" required placeholder="5" value={leadTime} onChange={(e) => setLeadTime(e.target.value)} />
                </div>
                <div className="form-group">
                  <label>Pedido Mínimo (R$)</label>
                  <input type="number" className="form-control" required placeholder="500" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Cadastrar Fornecedor</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
