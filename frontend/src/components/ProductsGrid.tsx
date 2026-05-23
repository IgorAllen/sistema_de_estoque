import React, { useState, useEffect } from 'react';
import { 
  Plus, Search, Layers, RefreshCw, Barcode, Trash2, X, Archive, Tag
} from 'lucide-react';
import { api } from '../services/api';
import { Product, Collection } from '../types';

interface ProductsGridProps {
  triggerNotification: (text: string, type: 'success' | 'warning' | 'danger') => void;
}

export default function ProductsGrid({ triggerNotification }: ProductsGridProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [search, setSearch] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState<boolean>(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Form states for creating a new product
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Camisetas');
  const [collectionId, setCollectionId] = useState<string>('');
  
  // Grade builder state
  const [colors, setColors] = useState<string[]>(['Branco']);
  const [newColorInput, setNewColorInput] = useState('');
  const [selectedSizes, setSelectedSizes] = useState<{ [key: string]: boolean }>({
    PP: false, P: true, M: true, G: true, GG: false
  });
  const [price, setPrice] = useState('119.90');

  const loadData = async () => {
    setLoading(true);
    try {
      const pData = await api.getProducts(search, categoryFilter);
      setProducts(pData);
      
      const cData = await api.getCollections();
      setCollections(cData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search, categoryFilter]);

  const handleAddColor = () => {
    if (newColorInput.trim() && !colors.includes(newColorInput.trim())) {
      setColors([...colors, newColorInput.trim()]);
      setNewColorInput('');
    }
  };

  const handleRemoveColor = (col: string) => {
    setColors(colors.filter(c => c !== col));
  };

  const handleSizeToggle = (size: string) => {
    setSelectedSizes(prev => ({ ...prev, [size]: !prev[size] }));
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();

    const activeSizes = Object.keys(selectedSizes).filter(s => selectedSizes[s]);
    if (colors.length === 0) {
      triggerNotification('Defina ao menos uma cor para a grade de variações.', 'danger');
      return;
    }
    if (activeSizes.length === 0) {
      triggerNotification('Escolha ao menos um tamanho para a grade de variações.', 'danger');
      return;
    }

    // Gerar as combinações de SKUs
    const skus = [];
    for (const color of colors) {
      for (const size of activeSizes) {
        skus.push({
          color: color,
          size: size,
          price: parseFloat(price) || 99.90,
          min_stock: 2,
          max_stock: 50
        });
      }
    }

    const payload = {
      name,
      code,
      description,
      category,
      unit_of_measure: 'un',
      active: true,
      collection_id: collectionId ? parseInt(collectionId) : null,
      skus
    };

    try {
      await api.createProduct(payload);
      triggerNotification(`Produto ${name} cadastrado com sua grade de ${skus.length} SKUs!`, 'success');
      setIsModalOpen(false);
      // Reset form
      setName(''); setCode(''); setDescription(''); setColors(['Branco']);
      loadData();
    } catch (error: any) {
      triggerNotification(error.message || 'Erro ao cadastrar produto.', 'danger');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (confirm('Tem certeza que deseja remover este produto e todos os seus SKUs associados?')) {
      try {
        await api.deleteProduct(id);
        triggerNotification('Produto excluído com sucesso!', 'success');
        setIsDetailsModalOpen(false);
        loadData();
      } catch (error: any) {
        triggerNotification(error.message || 'Erro ao deletar produto.', 'danger');
      }
    }
  };

  // Desenha um código de barras estático fictício em SVG para demonstrar
  const renderFakeBarcodeSVG = (barcode: string) => {
    return (
      <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', backgroundColor: '#fff', padding: '8px', borderRadius: '4px', border: '1px solid #eee' }}>
        <svg width="120" height="40" viewBox="0 0 120 40">
          {/* Desenha as listras */}
          {barcode.split('').map((char, idx) => {
            const width = parseInt(char) % 3 === 0 ? 1 : (parseInt(char) % 3 === 1 ? 2 : 3);
            const x = idx * 9;
            if (idx % 2 === 0) {
              return <rect key={idx} x={x} y="2" width={width} height="36" fill="#000" />;
            }
            return null;
          })}
        </svg>
        <span style={{ fontFamily: 'monospace', fontSize: '9px', color: '#333', letterSpacing: '1px', marginTop: '2px' }}>{barcode}</span>
      </div>
    );
  };

  return (
    <div>
      <header>
        <div className="header-title">
          <h1>Grade de Produtos & SKUs</h1>
          <p>Gerencie produtos base, suas grades de cores/tamanhos e códigos de barras.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          <Plus size={16} /> Novo Produto
        </button>
      </header>

      {/* Busca e Filtros */}
      <section className="card" style={{ marginBottom: '24px', padding: '16px' }}>
        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-secondary)' }} />
            <input 
              type="text" 
              placeholder="Buscar por nome do produto ou código de referência..." 
              className="form-control"
              style={{ paddingLeft: '38px' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div style={{ width: '200px' }}>
            <select className="form-control" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">Todas Categorias</option>
              <option value="Camisetas">Camisetas</option>
              <option value="Casacos">Casacos</option>
              <option value="Calças">Calças</option>
              <option value="Vestidos">Vestidos</option>
            </select>
          </div>
        </div>
      </section>

      {/* Grid de Produtos */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} className="animate-spin" /> Carregando produtos e grades...
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px' }}>
          {products.length === 0 ? (
            <div className="card full-width-grid" style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: '40px' }}>
              Nenhum produto cadastrado que atenda aos critérios de busca.
            </div>
          ) : (
            products.map(product => (
              <div 
                key={product.id} 
                className="card" 
                style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: '12px' }}
                onClick={() => { setSelectedProduct(product); setIsDetailsModalOpen(true); }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <span className="badge badge-info">{product.category}</span>
                  <span style={{ fontSize: '11px', color: 'var(--text-secondary)', fontWeight: 600 }}>Ref: {product.code}</span>
                </div>
                <div>
                  <h3 style={{ fontSize: '18px', fontWeight: 600, marginBottom: '6px' }}>{product.name}</h3>
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {product.description || 'Sem descrição cadastrada.'}
                  </p>
                </div>
                {product.collection && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--accent-secondary)' }}>
                    <Archive size={14} /> {product.collection.name}
                  </div>
                )}
                <div style={{ marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid var(--border)', display: 'flex', justifyItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  <span>Variações na Grade: <strong style={{ color: 'var(--text-primary)' }}>{product.skus?.length || 0}</strong></span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <Barcode size={14} /> Barcodes ativos
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL: Novo Produto com Criador de Grade */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px' }}>
            <button className="modal-close" onClick={() => setIsModalOpen(false)}><X size={20} /></button>
            <h2 style={{ marginBottom: '20px' }}>Cadastrar Novo Produto & Grade</h2>
            <form onSubmit={handleCreateProduct}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label>Nome do Produto</label>
                  <input type="text" className="form-control" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Camiseta Linho Nobile" />
                </div>
                <div className="form-group">
                  <label>Código Geral de Referência (Referência)</label>
                  <input type="text" className="form-control" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Ex: CAM-LINHO" />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label>Categoria</label>
                  <select className="form-control" value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="Camisetas">Camisetas</option>
                    <option value="Casacos">Casacos</option>
                    <option value="Calças">Calças</option>
                    <option value="Vestidos">Vestidos</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Coleção / Temporada</label>
                  <select className="form-control" value={collectionId} onChange={(e) => setCollectionId(e.target.value)}>
                    <option value="">Nenhuma Coleção</option>
                    {collections.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Descrição Curta</label>
                <textarea className="form-control" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detalhes técnicos, tecido, modelagem..." />
              </div>

              {/* GRADE BUILDER */}
              <div className="sku-grade-creator">
                <div className="sku-grid-header">🛠️ Criador Inteligente de Grade SKU</div>
                
                {/* Cores */}
                <div className="form-group">
                  <label>Cores Cadastradas na Grade</label>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
                    {colors.map(col => (
                      <span key={col} className="badge badge-info" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px' }}>
                        {col} <X size={12} style={{ cursor: 'pointer' }} onClick={() => handleRemoveColor(col)} />
                      </span>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input type="text" className="form-control" placeholder="Adicionar Cor (Ex: Azul Marinho)" value={newColorInput} onChange={(e) => setNewColorInput(e.target.value)} />
                    <button type="button" className="btn btn-secondary" onClick={handleAddColor} style={{ padding: '8px 12px' }}>Adicionar</button>
                  </div>
                </div>

                {/* Tamanhos */}
                <div className="form-group">
                  <label>Tamanhos Disponíveis</label>
                  <div style={{ display: 'flex', gap: '14px', marginTop: '6px' }}>
                    {['PP', 'P', 'M', 'G', 'GG'].map(size => (
                      <label key={size} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '13px', color: 'var(--text-primary)' }}>
                        <input type="checkbox" checked={selectedSizes[size]} onChange={() => handleSizeToggle(size)} /> {size}
                      </label>
                    ))}
                  </div>
                </div>

                {/* Preço base */}
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label>Preço Base de Venda (R$)</label>
                  <input type="text" className="form-control" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="119.90" />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setIsModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary">Criar Grade de SKUs</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Detalhes do Produto e Visualização de Barcodes por SKU */}
      {isDetailsModalOpen && selectedProduct && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '750px' }}>
            <button className="modal-close" onClick={() => setIsDetailsModalOpen(false)}><X size={20} /></button>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
              <div>
                <span className="badge badge-info" style={{ marginBottom: '8px' }}>{selectedProduct.category}</span>
                <h2 style={{ fontSize: '24px' }}>{selectedProduct.name}</h2>
                <span style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Referência Geral: <strong>{selectedProduct.code}</strong></span>
              </div>
              <button className="btn btn-danger" onClick={() => handleDeleteProduct(selectedProduct.id)} style={{ padding: '8px 12px' }}>
                <Trash2 size={16} /> Excluir Produto
              </button>
            </div>

            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px', borderBottom: '1px solid var(--border)', paddingBottom: '16px' }}>
              {selectedProduct.description || 'Sem descrição.'}
            </p>

            <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '12px' }}>Variações SKU e Códigos de Barras Gerados</h3>
            
            <div className="table-container" style={{ maxHeight: '300px', overflowY: 'auto' }}>
              <table className="table-premium">
                <thead>
                  <tr>
                    <th>Código SKU</th>
                    <th>Cor</th>
                    <th>Tamanho</th>
                    <th>Preço Cheio</th>
                    <th>Código de Barras (EAN-13)</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedProduct.skus?.map(sku => (
                    <tr key={sku.id}>
                      <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{sku.sku_code}</td>
                      <td>{sku.color}</td>
                      <td style={{ fontWeight: 'bold' }}>{sku.size}</td>
                      <td>
                        {sku.promotional_price ? (
                          <span>
                            <span style={{ textDecoration: 'line-through', color: 'var(--text-secondary)', fontSize: '12px', marginRight: '6px' }}>
                              R$ {sku.price.toFixed(2)}
                            </span>
                            <span style={{ color: 'var(--danger)', fontWeight: 'bold' }}>
                              R$ {sku.promotional_price.toFixed(2)}
                            </span>
                          </span>
                        ) : (
                          <span>R$ {sku.price.toFixed(2)}</span>
                        )}
                      </td>
                      <td>{renderFakeBarcodeSVG(sku.barcode)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '24px' }}>
              <button className="btn btn-secondary" onClick={() => setIsDetailsModalOpen(false)}>Fechar Detalhes</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
