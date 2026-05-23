import React, { useState, useEffect } from 'react';
import { 
  Printer, Tag, RefreshCw, X, Plus, Sparkles, Check
} from 'lucide-react';
import { api } from '../services/api';
import { StockMatrixItem } from '../types';

interface LabelsProps {
  triggerNotification: (text: string, type: 'success' | 'warning' | 'danger') => void;
}

export default function Labels({ triggerNotification }: LabelsProps) {
  const [stockMatrix, setStockMatrix] = useState<StockMatrixItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  // Selection states
  const [selectedSkuId, setSelectedSkuId] = useState('');
  const [printList, setPrintList] = useState<{ item: StockMatrixItem, qty: number, isPromo: boolean }[]>([]);
  const [labelQty, setLabelQty] = useState('2');
  const [isPromoLabel, setIsPromoLabel] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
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

  const handleAddToList = () => {
    if (!selectedSkuId) {
      triggerNotification('Por favor, selecione um SKU.', 'warning');
      return;
    }

    const sku = stockMatrix.find(x => x.sku_id === parseInt(selectedSkuId));
    if (!sku) return;

    // Se já existe na lista, atualiza quantidade
    const qty = parseInt(labelQty) || 1;
    const existingIdx = printList.findIndex(x => x.item.sku_id === sku.sku_id && x.isPromo === isPromoLabel);
    
    if (existingIdx !== -1) {
      const newList = [...printList];
      newList[existingIdx].qty += qty;
      setPrintList(newList);
    } else {
      setPrintList([...printList, { item: sku, qty, isPromo: isPromoLabel }]);
    }

    triggerNotification(`Adicionado +{${qty}} etiquetas do SKU ${sku.sku_code} para a fila de impressão.`, 'success');
  };

  const handleRemoveFromList = (idx: number) => {
    setPrintList(printList.filter((_, i) => i !== idx));
  };

  const handlePrint = () => {
    if (printList.length === 0) {
      triggerNotification('A fila de impressão está vazia.', 'warning');
      return;
    }
    
    triggerNotification('Carregando spool de impressão do sistema operacional...', 'success');
    setTimeout(() => {
      window.print();
    }, 500);
  };

  // Desenha o código de barras estático para a etiqueta física impressa
  const renderBarcodeSVGForPrint = (barcode: string) => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '4px 0' }}>
        <svg width="140" height="28" viewBox="0 0 140 28" style={{ display: 'block' }}>
          {barcode.split('').map((char, idx) => {
            const width = parseInt(char) % 3 === 0 ? 1 : (parseInt(char) % 3 === 1 ? 2 : 3);
            const x = idx * 10;
            if (idx % 2 === 0) {
              return <rect key={idx} x={x} y="0" width={width} height="28" fill="#000" />;
            }
            return null;
          })}
        </svg>
        <span style={{ fontFamily: 'monospace', fontSize: '9px', letterSpacing: '1px', marginTop: '2px' }}>{barcode}</span>
      </div>
    );
  };

  return (
    <div>
      <header className="printable-hide">
        <div className="header-title">
          <h1>Etiquetas & Tags de Preço</h1>
          <p>Selecione itens da grade de SKU, configure tags promocionais e imprima em lote para etiquetadoras térmicas ou folhas A4.</p>
        </div>
        <button className="btn btn-primary" onClick={handlePrint} disabled={printList.length === 0}>
          <Printer size={16} /> Imprimir em Lote ({printList.reduce((a, b) => a + b.qty, 0)})
        </button>
      </header>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Carregando produtos...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px' }}>
          {/* Fila de Impressão e Painel de Seleção */}
          <div className="card printable-hide" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag size={18} color="var(--accent-secondary)" /> Configurar Tags de Variações
            </h3>

            {/* Form de adição */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', backgroundColor: 'var(--bg-main)', padding: '16px', borderRadius: '8px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label>Escolher SKU da Grade</label>
                <select 
                  className="form-control"
                  value={selectedSkuId}
                  onChange={(e) => setSelectedSkuId(e.target.value)}
                >
                  <option value="">Selecione Variação...</option>
                  {stockMatrix.map(item => (
                    <option key={item.sku_id} value={item.sku_id}>
                      {item.sku_code} ({item.product_name} - {item.color}/{item.size}) | R$ {(item.promotional_price || item.price).toFixed(2)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-grid-2">
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Quantidade de Etiquetas</label>
                  <input 
                    type="number" 
                    className="form-control"
                    min="1"
                    value={labelQty}
                    onChange={(e) => setLabelQty(e.target.value)}
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', justifyItems: 'center', justifyContent: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', height: '100%', fontSize: '13px', color: 'var(--text-primary)' }}>
                    <input 
                      type="checkbox" 
                      checked={isPromoLabel} 
                      onChange={(e) => setIsPromoLabel(e.target.checked)} 
                    /> 
                    Layout Promocional (De / Por)
                  </label>
                </div>
              </div>

              <button type="button" className="btn btn-primary" onClick={handleAddToList} style={{ alignSelf: 'flex-end', padding: '8px 16px' }}>
                <Plus size={16} /> Lançar na Fila
              </button>
            </div>

            {/* Tabela de Fila de Impressão */}
            <div>
              <h4 style={{ marginBottom: '10px', fontSize: '14px' }}>Fila de Impressão Ativa</h4>
              <div className="table-container">
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Cor/Tam</th>
                      <th>Tipo Tag</th>
                      <th>Qtd</th>
                      <th>Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {printList.length === 0 ? (
                      <tr>
                        <td colSpan={5} style={{ textAlign: 'center', padding: '16px', color: 'var(--text-secondary)' }}>
                          Nenhuma etiqueta na fila. Configure acima para lançar.
                        </td>
                      </tr>
                    ) : (
                      printList.map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600 }}>{item.item.sku_code}</td>
                          <td>{item.item.color} / {item.item.size}</td>
                          <td>
                            <span className={`badge ${item.isPromo ? 'badge-danger' : 'badge-success'}`}>
                              {item.isPromo ? 'PROMO' : 'CHEIO'}
                            </span>
                          </td>
                          <td style={{ fontWeight: 'bold' }}>{item.qty} un</td>
                          <td>
                            <button className="btn btn-secondary" onClick={() => handleRemoveFromList(idx)} style={{ padding: '4px', backgroundColor: 'transparent', color: 'var(--danger)', border: 'none' }}>
                              <X size={16} />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Visualização de Prévia de Tags */}
          <div className="card">
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <Printer size={18} color="var(--accent-primary)" /> Prévia das Etiquetas (Spool Impressão)
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '13px', marginBottom: '20px' }}>
              Representação real de como as etiquetas serão impressas em papel adesivo físico.
            </p>

            <div className="printable-area" style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxHeight: '480px', overflowY: 'auto', padding: '8px' }}>
              {printList.length === 0 ? (
                <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '40px', border: '1px dashed var(--border)', borderRadius: '8px' }}>
                  Fila de impressão vazia. Adicione itens para carregar a prévia visual.
                </div>
              ) : (
                <div className="tag-preview-grid print-grid">
                  {printList.flatMap((item, listIdx) => 
                    Array.from({ length: item.qty }).map((_, labelIdx) => (
                      <div 
                        key={`${listIdx}-${labelIdx}`} 
                        className={`label-tag ${item.isPromo ? 'label-tag-promo' : ''}`}
                      >
                        <div className="label-tag-brand">ModaStock Premium</div>
                        <div className="label-tag-name">{item.item.product_name}</div>
                        <div className="label-tag-details">
                          <span>Cor: {item.item.color}</span>
                          <span>|</span>
                          <span style={{ fontWeight: 'bold' }}>Tam: {item.item.size}</span>
                        </div>
                        {renderBarcodeSVGForPrint(item.item.sku_code)}
                        
                        {item.isPromo ? (
                          <div style={{ marginTop: '4px' }}>
                            <div className="label-tag-price-old">De: R$ {item.item.price.toFixed(2)}</div>
                            <div className="label-tag-price-promo">Por: R$ {(item.item.promotional_price || item.item.price * 0.8).toFixed(2)}</div>
                          </div>
                        ) : (
                          <div className="label-tag-price" style={{ marginTop: '4px' }}>
                            R$ {item.item.price.toFixed(2)}
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
