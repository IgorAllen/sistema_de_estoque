# ModaStock - Sistema Integrado de Gestão de Estoque (Moda & Varejo)

O **ModaStock** é um ERP e sistema de gestão de estoque de alta fidelidade desenvolvido especificamente para atender às complexidades do varejo de moda. O sistema gerencia grade de produtos (SKUs), coleções, sazonalidade, curva ABC por faturamento, heatmap de vendas por tamanho, reposição inteligente de fornecedores com lead time, transferências entre lojas e logística reversa.

---

## 🚀 Como Executar o Sistema (Inicialização Rápida)

Graças ao setup com **Docker Compose**, você pode subir toda a infraestrutura (banco PostgreSQL, cache Redis, backend FastAPI e frontend React + TypeScript) com apenas um comando!

### Requisitos
*   [Docker](https://www.docker.com/products/docker-desktop) instalado e rodando em sua máquina.

### Executando em Produção/Desenvolvimento Integrado
Abra o terminal na pasta raiz do projeto (`c:\Users\User\Documents\T.I\Projs\Sistema de Gestão`) e execute:

```bash
docker compose up --build
```

Isso fará o download das imagens, criará as redes virtuais e inicializará os seguintes serviços:
1.  **Frontend (React + TS)**: Acessível em `http://localhost:5173`
2.  **Backend (FastAPI)**: Acessível em `http://localhost:8000` (documentação Swagger interativa em `http://localhost:8000/docs`)
3.  **Banco de Dados (PostgreSQL)**: Porta `5432`
4.  **Cache & Reservas (Redis)**: Porta `6379`

> [!TIP]
> **Carga Automática de Dados (Seed):** Ao iniciar, o backend FastAPI detectará automaticamente se o banco de dados PostgreSQL está vazio e o preencherá com dados ricos simulados. Isso permite que você visualize e interaja com os gráficos da Curva ABC, o mapa de calor de tamanhos, as rupturas de grade e as sugestões de compra imediatamente no primeiro acesso!

---

## 🛠️ Arquitetura e Estrutura do Projeto

O sistema é dividido em dois serviços principais:

### 🐍 Backend (FastAPI + Python)
*   **Banco Relacional**: ORM SQLAlchemy integrado ao PostgreSQL.
*   **Cache e TTL**: Redis para caching de consultas pesadas de relatórios e controle de expiração (Time-To-Live) das reservas temporárias omnichannel de clientes.
*   **Lead-Time Simulado**: O fluxo de compras simula o tempo de entrega do fornecedor utilizando background tasks assíncronas do FastAPI.
*   **Estrutura de SKUs**: Modelagem relacional pai-filho entre `products` e `skus` com gerador determinístico de código de barras EAN-13.

### 🎨 Frontend (React + TypeScript + Vite)
*   **Design System Premium**: Visual em Dark Mode contemporâneo construído com CSS Vanilla customizado para controle visual absoluto e micro-animações.
*   **Resiliência Dual-Mode**: O frontend possui um conector inteligente (`services/api.ts`) que consome o backend local. Caso o backend ou o Docker estejam offline/carregando, o sistema ativa automaticamente o **Modo de Fallback com LocalStorage**, mantendo a aplicação 100% funcional e interativa no navegador para testes instantâneos.
*   **Impressão de Etiquetas**: Módulo com layout de etiquetas normais e promocionais configurado para impressão térmica/folha física com `@media print`.

---

## 📈 Roteiro de Testes Recomendados (Demonstração)

Para atestar o poder do sistema ModaStock, experimente o seguinte fluxo de uso:

1.  **Visualizar Dashboard**: Entre em `http://localhost:5173` e analise os KPIs, o **Mapa de Calor de Tamanhos** interativo e a **Curva ABC por Categoria** gerados a partir do histórico de vendas simuladas.
2.  **Verificar Ruptura**: Vá na aba *Curva ABC & Giro* → *Ruptura de Grade*. Identifique a perda de faturamento do SKU `CAM-LINHO-AZUL-M` que está zerado no estoque global.
3.  **Reposição Inteligente**: Acesse a aba *Compras & Reposição*. Veja que o sistema sugere a compra ideal de `CAM-LINHO-AZUL-M` para recompor a grade até o limite máximo. Faça o pedido assíncrono (que demorará alguns segundos simulando o lead time do fornecedor) ou clique em "Entrada Imediata" para ver o estoque centralizado atualizar em tempo real!
4.  **Transferência de Filial**: Acesse *Transferência Filiais* e envie 5 unidades do SKU que você acabou de reabastecer da **MATRIZ** (Depósito Central) para a **Loja Jardins**. Veja os saldos atualizarem na *Matriz de Estoques*.
5.  **Simular Venda no PDV**: Vá em *PDV & Reservas*, escolha a **Loja Jardins** como ponto de venda local, adicione o produto ao carrinho e finalize a compra. O sistema efetuará a baixa automatizada na grade.
6.  **Gerar e Imprimir Tags**: Acesse a aba *Impressão de Tags*, selecione as peças vendidas, escolha o layout (normal ou promocional com desconto) e clique em *Imprimir em Lote*. A prévia formatada será exibida pronta para envio à impressora.
7.  **Logística Reversa & Auditoria**: Se um cliente retornar uma peça, vá em *Trocas & Devoluções* para processar a troca imediata de cor/tamanho ou faça uma contagem física na aba *Inventário Periódico* para ver o sistema recalcular a divergência física e auditar os desvios.
