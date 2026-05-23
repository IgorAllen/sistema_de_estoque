import React, { useState, useEffect } from 'react';
import { 
  Undo2, RefreshCw, AlertOctagon, HelpCircle, Layers, ClipboardSignature, Activity
} from 'lucide-react';
import { api } from '../services/api';
import { StockMatrixItem, Warehouse } from '../types';

interface ReturnsProps {
  triggerNotification: (text: string, type: 'success' | 'warning' | 'danger') => void;
}

export default function Returns({ triggerNotification }: ReturnsProps) {
  const [activeTab, setActiveTab] = useState<'exchange' | 'return' | 'audit'>('exchange');
  const [stockMatrix, setStockMatrix] = useState<StockMatrixItem[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Exchange states
  const [exchOriginSkuId, setExchOriginSkuId] = useState('');
  const [exchNewSkuId, setExchNewSkuId] = useState('');
  const [exchWarehouseId, setExchWarehouseId] = useState('');
  const [exchReason, setExchReason] = useState('Troca de tamanho');

  // Return states
  const [retSkuId, setRetSkuId] = useState('');
  const [retWarehouseId, setRetWarehouseId] = useState('');
  const [retReason, setRetReason] = useState('Produto com defeito de costura');
  const [retAction, setRetAction] = useState<'reintegrate' | 'discard'>('discard');

  // Inventory Audit states
  const [audSkuId, setAudSkuId] = useState('');
  const [audWarehouseId, setAudWarehouseId] = useState('');
  const [audCountedQty, setAudCountedQty] = useState('');
  const [audReason, setAudReason] = useState('Auditoria periódica de prateleira');
  const [auditResult, setAuditResult] = useState<any | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const wData = await api.getWarehouses();
      setWarehouses(wData);
      
      const mData = await api.getStockMatrix();
      setStockMatrix(mData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleProcessExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exchOriginSkuId || !exchNewSkuId || !exchWarehouseId) {
      triggerNotification('Preencha os dados da troca.', 'warning');
      return;
    }

    try {
      const res = await api.exchangeItems({
        origin_sku_id: parseInt(exchOriginSkuId),
        new_sku_id: parseInt(exchNewSkuId),
        warehouse_id: parseInt(exchWarehouseId),
        quantity: 1,
        reason: exchReason
      });
      triggerNotification(res.message, 'success');
      // Reset
      setExchOriginSkuId(''); setExchNewSkuId('');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao processar troca.', 'danger');
    }
  };

  const handleProcessReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!retSkuId || !retWarehouseId) {
      triggerNotification('Preencha os dados da devolução.', 'warning');
      return;
    }

    try {
      const res = await api.returnItems({
        sku_id: parseInt(retSkuId),
        warehouse_id: parseInt(retWarehouseId),
        quantity: 1,
        reason: retReason,
        action: retAction
      });
      triggerNotification(res.message, 'success');
      // Reset
      setRetSkuId('');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao processar devolução.', 'danger');
    }
  };

  const handleProcessAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audSkuId || !audWarehouseId || audCountedQty === '') {
      triggerNotification('Preencha os dados de auditoria.', 'warning');
      return;
    }

    try {
      const res = await api.adjustInventoryCount({
        sku_id: parseInt(audSkuId),
        warehouse_id: parseInt(audWarehouseId),
        counted_quantity: parseInt(audCountedQty),
        reason: audReason
      });
      setAuditResult(res);
      triggerNotification(res.message, 'success');
      setAudCountedQty('');
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao processar ajuste.', 'danger');
    }
  };

  return (
    <div>
      <header>
        <div className="header-title">
          <h1>Devoluções, Trocas & Auditoria</h1>
          <p>Gerencie reversa de moda por tamanho/defeito e ajuste estoque físico por inventários.</p>
        </div>
      </header>

      {/* Sub-Abas */}
      <div style={{ display: 'flex', gap: '12px', borderBottom: '1px solid var(--border)', paddingBottom: '12px', marginBottom: '24px' }}>
        <button className={`btn ${activeTab === 'exchange' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('exchange')}>
          <Undo2 size={16} /> Troca de Tamanho / Cor
        </button>
        <button className={`btn ${activeTab === 'return' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setActiveTab('return')}>
          <AlertOctagon size={16} /> Devolução (Motivada)
        </button>
        <button className={`btn ${activeTab === 'audit' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => { setActiveTab('audit'); setAuditResult(null); }}>
          <ClipboardSignature size={16} /> Inventário Periódico (Físico)
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Carregando base de grade de SKUs...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
          {/* Formulários Dinâmicos */}
          <div className="card">
            {/* 1. TROCAS */}
            {activeTab === 'exchange' && (
              <form onSubmit={handleProcessExchange}>
                <h3 style={{ marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Undo2 size={18} color="var(--accent-secondary)" /> Registrar Troca Simples
                </h3>
                
                <div className="form-group">
                  <label>Loja onde ocorre a Troca</label>
                  <select className="form-control" required value={exchWarehouseId} onChange={(e) => setExchWarehouseId(e.target.value)}>
                    <option value="">Selecione a Filial...</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Peça Devolvida pelo Cliente (Aumentará Estoque)</label>
                  <select className="form-control" required value={exchOriginSkuId} onChange={(e) => setExchOriginSkuId(e.target.value)}>
                    <option value="">Selecione SKU...</option>
                    {stockMatrix.map(item => (
                      <option key={item.sku_id} value={item.sku_id}>
                        {item.sku_code} ({item.product_name} - {item.color}/{item.size})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Nova Peça Retirada (Dará Baixa no Estoque)</label>
                  <select className="form-control" required value={exchNewSkuId} onChange={(e) => setExchNewSkuId(e.target.value)}>
                    <option value="">Selecione SKU...</option>
                    {stockMatrix.map(item => (
                      <option key={item.sku_id} value={item.sku_id}>
                        {item.sku_code} ({item.product_name} - {item.color}/{item.size})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Motivo da Troca</label>
                  <select className="form-control" value={exchReason} onChange={(e) => setExchReason(e.target.value)}>
                    <option value="Tamanho ficou pequeno">Tamanho ficou pequeno (PP/P/M/G)</option>
                    <option value="Tamanho ficou grande">Tamanho ficou grande</option>
                    <option value="Mudança de cor/modelo">Mudança de cor/modelo por preferência</option>
                  </select>
                </div>

                <button type="submit" className="btn btn-primary" style={{ marginTop: '12px' }}>
                  Efetivar Troca na Grade
                </button>
              </form>
            )}

            {/* 2. DEVOLUÇÕES */}
            {activeTab === 'return' && (
              <form onSubmit={handleProcessReturn}>
                <h3 style={{ marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--danger)' }}>
                  <AlertOctagon size={18} /> Devolução de Mercadoria
                </h3>

                <div className="form-group">
                  <label>Receber Devolução na Loja</label>
                  <select className="form-control" required value={retWarehouseId} onChange={(e) => setRetWarehouseId(e.target.value)}>
                    <option value="">Selecione a Filial...</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>SKU Devolvido</label>
                  <select className="form-control" required value={retSkuId} onChange={(e) => setRetSkuId(e.target.value)}>
                    <option value="">Selecione SKU...</option>
                    {stockMatrix.map(item => (
                      <option key={item.sku_id} value={item.sku_id}>
                        {item.sku_code} ({item.product_name} - {item.color}/{item.size})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Motivo da Devolução</label>
                  <input type="text" className="form-control" required value={retReason} onChange={(e) => setRetReason(e.target.value)} placeholder="Ex: Costura lateral desfiando, mancha..." />
                </div>

                <div className="form-group">
                  <label>Destinação Física do Produto</label>
                  <div style={{ display: 'flex', gap: '20px', marginTop: '6px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                      <input type="radio" checked={retAction === 'reintegrate'} onChange={() => setRetAction('reintegrate')} /> Reintegrar ao Estoque (Para Venda)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', cursor: 'pointer' }}>
                      <input type="radio" checked={retAction === 'discard'} onChange={() => setRetAction('discard')} /> Enviar para Descarte / Defeito Crítico
                    </label>
                  </div>
                </div>

                <button type="submit" className="btn btn-primary" style={{ backgroundColor: 'var(--danger)', marginTop: '12px' }}>
                  Efetivar Recebimento Reversa
                </button>
              </form>
            )}

            {/* 3. INVENTÁRIO PERIÓDICO */}
            {activeTab === 'audit' && (
              <form onSubmit={handleProcessAudit}>
                <h3 style={{ marginBottom: '18px', display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--accent-primary)' }}>
                  <ClipboardSignature size={18} /> Contagem Física de Inventário
                </h3>

                <div className="form-group">
                  <label>Local da Contagem Física</label>
                  <select className="form-control" required value={audWarehouseId} onChange={(e) => setAudWarehouseId(e.target.value)}>
                    <option value="">Selecione Local...</option>
                    {warehouses.map(w => (
                      <option key={w.id} value={w.id}>{w.name}</option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>SKU Auditado</label>
                  <select className="form-control" required value={audSkuId} onChange={(e) => setAudSkuId(e.target.value)}>
                    <option value="">Selecione SKU...</option>
                    {stockMatrix.map(item => (
                      <option key={item.sku_id} value={item.sku_id}>
                        {item.sku_code} ({item.product_name} - {item.color}/{item.size})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Quantidade Física Contada na Prateleira</label>
                  <input type="number" className="form-control" required min="0" value={audCountedQty} onChange={(e) => setAudCountedQty(e.target.value)} placeholder="0" />
                </div>

                <div className="form-group">
                  <label>Justificativa do Ajuste de Contagem</label>
                  <input type="text" className="form-control" required value={audReason} onChange={(e) => setAudReason(e.target.value)} placeholder="Ex: Divergência de faturamento, furto, perda..." />
                </div>

                <button type="submit" className="btn btn-primary" style={{ backgroundColor: 'var(--accent-primary)', marginTop: '12px' }}>
                  Salvar Ajuste Físico
                </button>
              </form>
            )}
          </div>

          {/* Área de Visualização Lateral / Resultados Audit */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyItems: 'center', justifyContent: 'center' }}>
            {activeTab === 'audit' && auditResult ? (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <Activity size={48} color="var(--accent-primary)" style={{ alignSelf: 'center' }} />
                <h3 style={{ fontSize: '20px' }}>Resultado da Auditoria Física</h3>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '8px' }}>
                  <div style={{ padding: '12px', backgroundColor: 'var(--bg-main)', borderRadius: '8px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Saldo do Banco de Dados</span>
                    <div style={{ fontSize: '24px', fontWeight: 700, marginTop: '4px' }}>{auditResult.previous_quantity} pçs</div>
                  </div>
                  <div style={{ padding: '12px', backgroundColor: 'var(--bg-main)', borderRadius: '8px' }}>
                    <span style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>Contagem Física Real</span>
                    <div style={{ fontSize: '24px', fontWeight: 700, color: 'var(--accent-secondary)', marginTop: '4px' }}>{auditResult.new_quantity} pçs</div>
                  </div>
                </div>

                <div style={{ 
                  padding: '16px', 
                  backgroundColor: auditResult.difference < 0 ? 'rgba(239, 68, 68, 0.1)' : (auditResult.difference > 0 ? 'rgba(16, 185, 129, 0.1)' : 'var(--bg-main)'),
                  border: '1px solid',
                  borderColor: auditResult.difference < 0 ? 'var(--danger)' : (auditResult.difference > 0 ? 'var(--success)' : 'var(--border)'),
                  borderRadius: '8px',
                  marginTop: '8px'
                }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block' }}>Divergência Encontrada (Diferença)</span>
                  <strong style={{ fontSize: '20px', color: auditResult.difference < 0 ? 'var(--danger)' : (auditResult.difference > 0 ? 'var(--success)' : 'var(--text-primary)') }}>
                    {auditResult.difference > 0 ? '+' : ''}{auditResult.difference} unidades
                  </strong>
                  <span style={{ fontSize: '11px', display: 'block', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Ajuste devidamente processado e documentado no histórico de auditoria do sistema.
                  </span>
                </div>
              </div>
            ) : (
              <div style={{ color: 'var(--text-secondary)', padding: '24px', textAlign: 'center', border: '1px dashed var(--border)', borderRadius: '8px' }}>
                <ClipboardSignature size={32} style={{ marginBottom: '12px', color: 'var(--text-secondary)' }} />
                <h4>Controle de Logística Reversa & Contagens</h4>
                <p style={{ fontSize: '12px', marginTop: '6px' }}>
                  Utilize os formulários da esquerda para processar trocas por cor/tamanho de clientes, dar baixa/descarte por defeitos ou realizar contagens físicas de auditoria.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
