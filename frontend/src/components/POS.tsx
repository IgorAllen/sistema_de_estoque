import React, { useState, useEffect } from 'react';
import { 
  Store, ShoppingCart, RefreshCw, Barcode, Trash2, X, Sparkles, User, Calendar
} from 'lucide-react';
import { api } from '../services/api';
import { StockMatrixItem, Reservation } from '../types';

interface POSProps {
  triggerNotification: (text: string, type: 'success' | 'warning' | 'danger') => void;
}

export default function POS({ triggerNotification }: POSProps) {
  const [activeTab, setActiveTab] = useState<'checkout' | 'reservations'>('checkout');
  const [stockMatrix, setStockMatrix] = useState<StockMatrixItem[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Checkout states
  const [cart, setCart] = useState<{ sku_id: number, sku_code: string, product_name: string, color: string, size: string, price: number, qty: number }[]>([]);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('2'); // default JARDINS
  const [posSearch, setPosSearch] = useState('');

  // Reservation states
  const [resCustomerName, setResCustomerName] = useState('');
  const [resSkuId, setResSkuId] = useState('');
  const [resWarehouseId, setResWarehouseId] = useState('2');
  const [resExpiresMin, setResExpiresMin] = useState('15');
  const [isReserveModalOpen, setIsReserveModalOpen] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const mData = await api.getStockMatrix();
      setStockMatrix(mData);
      
      const rData = await api.getReservations();
      setReservations(rData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const handleAddToCart = (sku: StockMatrixItem) => {
    // Verificar se já está no carrinho
    const existing = cart.find(c => c.sku_id === sku.sku_id);
    const itemPrice = sku.promotional_price || sku.price;
    
    if (existing) {
      setCart(cart.map(c => c.sku_id === sku.sku_id ? { ...c, qty: c.qty + 1 } : c));
    } else {
      setCart([...cart, {
        sku_id: sku.sku_id,
        sku_code: sku.sku_code,
        product_name: sku.product_name,
        color: sku.color,
        size: sku.size,
        price: itemPrice,
        qty: 1
      }]);
    }
    triggerNotification(`Item ${sku.sku_code} adicionado ao caixa.`, 'success');
  };

  const handleRemoveFromCart = (skuId: number) => {
    setCart(cart.filter(c => c.sku_id !== skuId));
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      triggerNotification('O carrinho está vazio!', 'warning');
      return;
    }

    const payload = cart.map(c => ({
      sku_id: c.sku_id,
      quantity: c.qty
    }));

    try {
      await api.pdvCheckout(parseInt(selectedWarehouseId), payload);
      triggerNotification('Faturamento concluído com sucesso no PDV! Baixa realizada nas grades.', 'success');
      setCart([]);
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao finalizar venda.', 'danger');
    }
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resCustomerName || !resSkuId || !resWarehouseId) {
      triggerNotification('Preencha os dados da reserva.', 'warning');
      return;
    }

    try {
      await api.createReservation({
        sku_id: parseInt(resSkuId),
        warehouse_id: parseInt(resWarehouseId),
        customer_name: resCustomerName,
        quantity: 1,
        type: 'reservation',
        expires_in_minutes: parseInt(resExpiresMin) || 15
      });
      triggerNotification(`Reserva efetuada no Redis (TTL) para ${resCustomerName}!`, 'success');
      setIsReserveModalOpen(false);
      setResCustomerName('');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao efetuar reserva.', 'danger');
    }
  };

  const handleCommitReservation = async (id: number) => {
    try {
      await api.commitReservation(id);
      triggerNotification('Reserva faturada e integrada com sucesso!', 'success');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao faturar reserva.', 'danger');
    }
  };

  const handleCancelReservation = async (id: number) => {
    try {
      await api.cancelReservation(id);
      triggerNotification('Reserva cancelada e saldo de estoque liberado na grade.', 'success');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao cancelar reserva.', 'danger');
    }
  };

  const filteredSKUs = stockMatrix.filter(item => 
    item.sku_code.toLowerCase().includes(posSearch.toLowerCase()) ||
    item.product_name.toLowerCase().includes(posSearch.toLowerCase())
  );

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);

  return (
    <div>
      <header>
        <div className="header-title">
          <h1>PDV Frente de Caixa & Reservas</h1>
          <p>Realize checkouts físicos integrados com baixa em grade ou gerencie reservas Omnichannel.</p>
        </div>
        {activeTab === 'reservations' ? (
          <button className="btn btn-primary" onClick={() => setIsReserveModalOpen(true)}>
            <Sparkles size={16} /> Reservar Peça
          </button>
        ) : (
          <button className="btn btn-secondary" onClick={() => { setCart([]); triggerNotification('Carrinho esvaziado.', 'warning'); }}>
            Limpar Caixa
          </button>
        )}
      </header>

      {/* Navegação Sub-Abas */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '24px' }}>
        <button className={`btn ${activeTab === 'checkout' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('checkout')}>
          <Store size={16} /> Terminal PDV Vendas
        </button>
        <button className={`btn ${activeTab === 'reservations' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('reservations')}>
          <User size={16} /> Reservas Omnichannel (Redis TTL)
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Carregando estoques unificados...
        </div>
      ) : (
        <div>
          {/* TAB 1: TERMINAL PDV */}
          {activeTab === 'checkout' && (
            <div className="pos-layout">
              {/* Seleção de SKUs */}
              <div className="card">
                <h3 style={{ marginBottom: '12px' }}>Variações Disponíveis</h3>
                <div style={{ position: 'relative', marginBottom: '16px' }}>
                  <Barcode size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-secondary)' }} />
                  <input 
                    type="text" 
                    placeholder="Filtrar por nome ou código de barras/SKU..." 
                    className="form-control"
                    style={{ paddingLeft: '38px' }}
                    value={posSearch}
                    onChange={(e) => setPosSearch(e.target.value)}
                  />
                </div>

                <div style={{ maxHeight: '380px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {filteredSKUs.map(sku => {
                    const totalQty = sku.total_stock;
                    return (
                      <div 
                        key={sku.sku_id} 
                        style={{ 
                          padding: '12px', 
                          backgroundColor: 'var(--bg-main)', 
                          border: '1px solid var(--border)', 
                          borderRadius: '8px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '13px' }}>{sku.sku_code}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                            {sku.product_name} | {sku.color} / {sku.size}
                          </div>
                          <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--accent-secondary)', marginTop: '4px' }}>
                            Saldo Global: {totalQty} pçs
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                            R$ {(sku.promotional_price || sku.price).toFixed(2)}
                          </span>
                          <button 
                            className="btn btn-primary" 
                            disabled={totalQty <= 0}
                            onClick={() => handleAddToCart(sku)}
                            style={{ padding: '6px 12px', fontSize: '12px' }}
                          >
                            Lançar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Carrinho de Vendas */}
              <div className="pos-cart">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShoppingCart size={18} /> Carrinho de Checkout
                </h3>

                <div className="form-group" style={{ marginTop: '16px' }}>
                  <label>Ponto de Venda (Estoque Local)</label>
                  <select className="form-control" value={selectedWarehouseId} onChange={(e) => setSelectedWarehouseId(e.target.value)}>
                    <option value="2">Loja Jardins (Física)</option>
                    <option value="3">Loja Centro (Física)</option>
                    <option value="4">E-Commerce (Digital)</option>
                  </select>
                </div>

                <div className="pos-cart-items">
                  {cart.length === 0 ? (
                    <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '40px', fontSize: '13px' }}>
                      Nenhum item lançado no caixa.
                    </div>
                  ) : (
                    cart.map(c => (
                      <div key={c.sku_id} className="pos-cart-item">
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '13px' }}>{c.sku_code}</div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{c.product_name} | Qtd: **{c.qty}**</div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ fontWeight: 700 }}>R$ {(c.price * c.qty).toFixed(2)}</span>
                          <button className="btn btn-secondary" onClick={() => handleRemoveFromCart(c.sku_id)} style={{ padding: '4px', backgroundColor: 'transparent', border: 'none', color: 'var(--danger)' }}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div style={{ borderTop: '1px solid var(--border)', paddingTop: '16px', marginTop: '16px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
                    <span style={{ fontSize: '16px', fontWeight: 600 }}>Total do Pedido:</span>
                    <strong style={{ fontSize: '24px', color: 'var(--success)' }}>
                      R$ {cartTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </strong>
                  </div>

                  <button className="btn btn-primary" onClick={handleCheckout} style={{ width: '100%', padding: '12px' }} disabled={cart.length === 0}>
                    Finalizar e Dar Baixa em Lote
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RESERVAS OMNICHANNEL */}
          {activeTab === 'reservations' && (
            <div className="card">
              <h3 style={{ marginBottom: '16px' }}>Reservas Temporárias Ativas (Simulado no Redis)</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
                Estoque reservado que expira automaticamente no tempo definido, retornando os saldos da grade se não faturados.
              </p>

              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>ID Reserva</th>
                      <th>Cliente</th>
                      <th>SKU Reservado</th>
                      <th>Filial Reserva</th>
                      <th>Qtd</th>
                      <th>Status Redis</th>
                      <th>Expira Em</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '24px' }}>Nenhuma reserva temporária ativa no momento.</td>
                      </tr>
                    ) : (
                      reservations.map(res => (
                        <tr key={res.id}>
                          <td style={{ fontWeight: 600 }}>#{res.id}</td>
                          <td style={{ fontWeight: '500', color: 'var(--text-primary)' }}>{res.customer_name}</td>
                          <td><span style={{ color: 'var(--accent-secondary)', fontWeight: 600 }}>{res.sku_id}</span></td>
                          <td>Loja Jardins</td>
                          <td>{res.quantity} pçs</td>
                          <td>
                            <span className={`badge ${
                              res.status === 'active' ? 'badge-success' : 
                              res.status === 'completed' ? 'badge-info' : 'badge-danger'
                            }`}>
                              {res.status === 'active' ? 'Ativo (Redis TTL)' : res.status === 'completed' ? 'Faturado' : 'Expirado/Cancelado'}
                            </span>
                          </td>
                          <td>{res.status === 'active' ? new Date(res.expires_at).toLocaleTimeString('pt-BR') : 'Expirada'}</td>
                          <td>
                            {res.status === 'active' ? (
                              <div style={{ display: 'flex', gap: '8px' }}>
                                <button className="btn btn-primary" onClick={() => handleCommitReservation(res.id)} style={{ padding: '6px 10px', fontSize: '12px' }}>
                                  Faturar Venda
                                </button>
                                <button className="btn btn-secondary" onClick={() => handleCancelReservation(res.id)} style={{ padding: '6px 10px', fontSize: '12px', color: 'var(--danger)' }}>
                                  Cancelar
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Fase concluída</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: Criar Reserva */}
      {isReserveModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="modal-close" onClick={() => setIsReserveModalOpen(false)}><X size={20} /></button>
            <h2 style={{ marginBottom: '20px' }}>Efetuar Reserva Omnichannel</h2>
            <form onSubmit={handleCreateReservation}>
              <div className="form-group">
                <label>Nome do Cliente</label>
                <input 
                  type="text" 
                  className="form-control" 
                  required 
                  placeholder="Ex: João da Silva"
                  value={resCustomerName}
                  onChange={(e) => setResCustomerName(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label>Selecionar SKU / Peça da Grade</label>
                <select 
                  className="form-control"
                  required
                  value={resSkuId}
                  onChange={(e) => setResSkuId(e.target.value)}
                >
                  <option value="">Selecione Variação...</option>
                  {stockMatrix.map(item => (
                    <option key={item.sku_id} value={item.sku_id}>
                      {item.sku_code} ({item.product_name} - {item.color}/{item.size})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label>Loja de Retirada (Estoque Reserva)</label>
                  <select className="form-control" value={resWarehouseId} onChange={(e) => setResWarehouseId(e.target.value)}>
                    <option value="2">Loja Jardins (Física)</option>
                    <option value="3">Loja Centro (Física)</option>
                    <option value="4">E-Commerce (Digital)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Expiração do TTL (Minutos)</label>
                  <input 
                    type="number" 
                    className="form-control" 
                    required 
                    min="1"
                    value={resExpiresMin}
                    onChange={(e) => setResExpiresMin(e.target.value)}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsReserveModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Efetuar Reserva no Redis</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
