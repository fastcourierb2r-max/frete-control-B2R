# 🚛 B2R Frete Controle - Gestão Completa de Frota

Sistema **100% online, gratuito e sem servidor próprio**, com visual moderno, tema escuro neon verde e identidade visual **B2R**.

Usa o **Firebase** (Google) como backend gratuito: autenticação e banco de dados ficam na nuvem. Você só hospeda os arquivos estáticos (GitHub Pages, Firebase Hosting ou abre o `index.html` direto).

---

## 🎨 Visual & Identidade

- Tema escuro (dark mode) com gradientes e efeitos de vidro (glassmorphism)
- Acento **neon ciano/verde** (`#06b6d4` / `#10b981`)
- Logo **B2R** com brilho animado
- Cartões com efeito de brilho ao passar o mouse
- Tabelas responsivas com cabeçalho fixo
- Gráficos interativos (Chart.js)
- Notificações toast modernas
- Sistema de abas por módulo

---

## 👥 Perfis de Usuário

### Motorista
- Lança viagens com **valor do frete**, origem, destino, distância, diesel, arla/pedágio, alimentação, outras despesas e observações
- Acompanha lucro por viagem (frete menos despesas)
- Envia **Notas Fiscais (NF)** no financeiro
- Lança **manutenções** do veículo (pneus: compra, troca, vulcanização, colagem, outro)
- Visualiza resumo: viagens, receita, distância, lucro líquido

### Administrador
- Visão geral de toda a frota
- **Dashboard de Lucro**: receita total, despesas operacionais, manutenções e lucro líquido da frota
- Gráfico de lucro por mês e tabela detalhada
- Aprova/rejeita/marca viagens como pagas
- Cadastra veículos (placa, modelo, motorista responsável)
- Cadastra motoristas
- Lança manutenções da frota
- **Financeiro/NF**: visualiza e aprova NFs enviadas pelos motoristas
- Exporta CSV de todas as viagens

---

## 🚀 Como colocar no ar

### 1. Firebase Console
1. Acesse https://console.firebase.google.com
2. Crie um projeto (ou use seu projeto `b2r-frete-control`)
3. **Authentication → Começar → E-mail/Senha (ativar)**
4. **Firestore Database → Criar banco → Modo de teste**

### 2. Credenciais
O arquivo `sistema-carreta/firebase-config.js` já está preenchido com as credenciais do projeto `b2r-frete-control`.

### 3. Hospedagem (grátis)
**GitHub Pages:**
1. Envie os arquivos da pasta `sistema-carreta` para um repositório
2. Settings → Pages → Source: `main` / pasta `/ (root)` → Save
3. Acesse o link gerado pelo GitHub

Ou abra o `index.html` diretamente no navegador para testar localmente.

---

## 📋 Funcionalidades por Módulo

| Módulo | Motorista | Administrador |
|--------|-----------|---------------|
| Nova Viagem (com valor do frete) | ✅ | ✅ |
| Minhas Viagens / Todas as Viagens | ✅ | ✅ |
| Aprovar/Rejeitar/Pagar viagens | ❌ | ✅ |
| Dashboard de Lucro (frota) | ❌ | ✅ |
| Cadastro de Veículos (placa/modelo) | ❌ | ✅ |
| Cadastro de Motoristas | ❌ | ✅ |
| Manutenção de Veículos (pneus etc.) | ✅ (próprio) | ✅ (frota) |
| Financeiro / Envio de NF | ✅ | ✅ (aprovar/rejeitar) |
| Exportar CSV | ❌ | ✅ |

---

## 💰 Tipos de Manutenção Suportados

- Pneu - Compra
- Pneu - Troca
- Pneu - Vulcanização
- Pneu - Colagem
- Outro

---

## 🔧 Tecnologias

- HTML5 + Tailwind CSS (via CDN)
- JavaScript puro (ES6 classes)
- Firebase Auth (login)
- Firebase Firestore (banco NoSQL na nuvem)
- Chart.js (gráficos)
- Font Awesome (ícones)

---

## 🔒 Segurança

O Firestore está em **modo de teste** para facilitar o início. Para produção, configure as regras no console do Firebase para restringir acesso por usuário.

---

## 👥 Primeiros Usuários

1. Abra o sistema e crie a primeira conta como **Administrador**
2. Faça login como admin e cadastre os motoristas (senha inicial: `Carreta@2024`)
3. O admin cadastra os veículos (placa, modelo)
4. Os motoristas fazem login e lançam viagens, NFs e manutenções

---

Desenvolvido com ❤️ para a **B2R Fretes**. Boas viagens! 🚛