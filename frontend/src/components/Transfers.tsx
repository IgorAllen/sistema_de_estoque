import React, { useState, useEffect } from 'react';
import { 
  ArrowLeftRight, RefreshCw, Layers, CheckCircle2, ShieldAlert, X, Truck, Plus
} from 'lucide-react';
import { api } from '../services/api';
import { StockMatrixItem, Warehouse, Transfer } from '../types';

interface TransfersProps {
  triggerNotification: (text: string, type: 'success' | 'warning' | 'danger') => void;
}

export default function Transfers({ triggerNotification }: TransfersProps) {
  const [activeTab, setActiveTab] = useState<'matrix' | 'requests'>('matrix');
  const [stockMatrix, setStockMatrix] = useState<StockMatrixItem[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  // Transfer Request Form
  const [selectedSkuId, setSelectedSkuId] = useState<string>('');
  const [originWarehouseId, setOriginWarehouseId] = useState<string>('');
  const [destWarehouseId, setDestWarehouseId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('5');

  const loadData = async () => {
    setLoading(true);
    try {
      const wData = await api.getWarehouses();
      setWarehouses(wData);

      if (activeTab === 'matrix') {
        const mData = await api.getStockMatrix();
        setStockMatrix(mData);
      } else {
        const tData = await api.getTransfers();
        setTransfers(tData);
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

  const handleCreateTransfer = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedSkuId || !originWarehouseId || !destWarehouseId) {
      triggerNotification('Preencha todas as informações do pedido de transferência.', 'warning');
      return;
    }

    const skuId = parseInt(selectedSkuId);
    const originId = parseInt(originWarehouseId);
    const destId = parseInt(destWarehouseId);
    const qty = parseInt(quantity);

    if (originId === destId) {
      triggerNotification('Os depósitos de origem e destino devem ser diferentes.', 'warning');
      return;
    }

    try {
      await api.createTransfer({
        origin_warehouse_id: originId,
        dest_warehouse_id: destId,
        sku_id: skuId,
        quantity: qty
      });
      triggerNotification('Solicitação de transferência criada e emitida como "Em Trânsito"!', 'success');
      setIsModalOpen(false);
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao solicitar transferência.', 'danger');
    }
  };

  const handleCompleteTransfer = async (id: number) => {
    try {
      await api.completeTransfer(id);
      triggerNotification('Carga recebida no destino! Estoques atualizados com sucesso.', 'success');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao concluir transferência.', 'danger');
    }
  };

  const getWarehouseNameById = (id: number) => {
    return warehouses.find(w => w.id === id)?.name || `Depósito ${id}`;
  };

  const getSkuCodeById = (id: number) => {
    // Procura na matriz de estoque
    return stockMatrix.find(x => x.sku_id === id)?.sku_code || `SKU ${id}`;
  };

  return (
    <div>
      <header>
        <div className="header-title">
          <h1>Transferências & Filiais</h1>
          <p>Gerencie estoques distribuídos entre matriz e filiais físicas ou canais digitais.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={16} /> Solicitar Transferência
        </button>
      </header>

      {/* Roteamento de Sub-Abas */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '24px' }}>
        <button className={`btn ${activeTab === 'matrix' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('matrix')}>
          <Layers size={16} /> Matriz de Estoques (Omnichannel)
        </button>
        <button className={`btn ${activeTab === 'requests' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('requests')}>
          <Truck size={16} /> Painel de Trânsito / Solicitações
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Processando distribuição de estoques...
        </div>
      ) : (
        <div>
          {/* TAB 1: MATRIZ DE ESTOQUES POR FILIAL */}
          {activeTab === 'matrix' && (
            <div className="card">
              <h3 style={{ marginBottom: '16px' }}>Visão Multiloja de Saldos</h3>
              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>Código SKU</th>
                      <th>Produto</th>
                      <th>Cor / Tamanho</th>
                      {warehouses.map(wh => (
                        <th key={wh.id} style={{ textAlign: 'center' }}>{wh.name} ({wh.code})</th>
                      ))}
                      <th style={{ textAlign: 'center', fontWeight: 'bold' }}>Saldo Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockMatrix.map(item => (
                      <tr key={item.sku_id}>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.sku_code}</td>
                        <td>{item.product_name}</td>
                        <td>{item.color} / {item.size}</td>
                        {warehouses.map(wh => {
                          const qty = item.stocks[wh.code] || 0;
                          return (
                            <td key={wh.id} style={{ 
                              textAlign: 'center', 
                              fontWeight: qty > 0 ? 600 : 400, 
                              color: qty === 0 ? 'var(--text-secondary)' : 'var(--text-primary)',
                              backgroundColor: qty === 0 ? 'rgba(255, 255, 255, 0.01)' : 'transparent'
                            }}>
                              {qty}
                            </td>
                          );
                        })}
                        <td style={{ textAlign: 'center', fontWeight: 800, color: 'var(--accent-secondary)' }}>
                          {item.total_stock} pçs
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: PAINEL DE TRÂNSITO */}
          {activeTab === 'requests' && (
            <div className="card">
              <h3 style={{ marginBottom: '20px' }}>Histórico de Guias de Trânsito</h3>
              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>ID Guia</th>
                      <th>SKU Enviado</th>
                      <th>Origem</th>
                      <th>Destino</th>
                      <th>Quantidade</th>
                      <th>Status da Guia</th>
                      <th>Data Envio</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transfers.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: '24px' }}>Nenhuma transferência registrada no histórico.</td>
                      </tr>
                    ) : (
                      transfers.map(t => (
                        <tr key={t.id}>
                          <td style={{ fontWeight: 600 }}>#{t.id}</td>
                          <td>
                            {/* Buscar código de SKU de forma segura */}
                            <span style={{ color: 'var(--accent-secondary)', fontWeight: 600 }}>{getSkuCodeById(t.sku_id)}</span>
                          </td>
                          <td>{getWarehouseNameById(t.origin_warehouse_id)}</td>
                          <td>{getWarehouseNameById(t.dest_warehouse_id)}</td>
                          <td style={{ fontWeight: 'bold' }}>{t.quantity} pçs</td>
                          <td>
                            <span className={`badge ${t.status === 'completed' ? 'badge-success' : 'badge-warning'}`}>
                              {t.status === 'completed' ? 'Recebido' : 'Em Trânsito'}
                            </span>
                          </td>
                          <td>{new Date(t.requested_date).toLocaleString('pt-BR')}</td>
                          <td>
                            {t.status === 'in_transit' ? (
                              <button className="btn btn-primary" onClick={() => handleCompleteTransfer(t.id)} style={{ padding: '6px 12px', fontSize: '12px' }}>
                                Confirmar Recebimento
                              </button>
                            ) : (
                              <span style={{ color: 'var(--text-secondary)', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <CheckCircle2 size={14} color="var(--success)" /> Integrado
                              </span>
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

      {/* MODAL: Solicitação de Transferência */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={20} /></button>
            <h2 style={{ marginBottom: '20px' }}>Nova Solicitação de Transferência</h2>
            <form onSubmit={handleCreateTransfer}>
              
              <div className="form-group">
                <label>Selecionar SKU / Peça da Grade</label>
                <select 
                  className="form-control"
                  required
                  value={selectedSkuId}
                  onChange={(e) => setSelectedSkuId(e.target.value)}
                >
                  <option value="">Selecione Variação...</option>
                  {stockMatrix.map(item => (
                    <option key={item.sku_id} value={item.sku_id}>
                      {item.sku_code} ({item.product_name} - {item.color}/{item.size}) | Saldo Total: {item.total_stock}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label>Depósito Origem (Saída)</label>
                  <select 
                    className="form-control"
                    required
                    value={originWarehouseId}
                    onChange={(e) => setOriginWarehouseId(e.target.value)}
                  >
                    <option value="">Selecione...</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Depósito Destino (Entrada)</label>
                  <select 
                    className="form-control"
                    required
                    value={destWarehouseId}
                    onChange={(e) => setDestWarehouseId(e.target.value)}
                  >
                    <option value="">Selecione...</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Quantidade a Transferir</label>
                <input 
                  type="number" 
                  className="form-control" 
                  required 
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Emitir Guia e Enviar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
