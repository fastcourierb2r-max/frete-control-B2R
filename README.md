# 🚛 B2R Frete Controle - Gestão de Viagens de Carreta/Caminhão

Sistema **100% online, gratuito e sem servidor próprio**, com visual moderno, tema escuro neon verde e identidade visual **B2R**.

Usa o **Firebase** (Google) como backend gratuito: autenticação e banco de dados ficam na nuvem. Você só hospeda os arquivos estáticos (GitHub Pages, Firebase Hosting ou abre o `index.html` direto).

---

## 🎨 Visual & Identidade

- Tema escuro (dark mode) com gradientes e efeitos de vidro (glassmorphism)
- Acento **neon verde/ciano** (`#06b6d4`) e esmeralda
- Logo **B2R** com brilho animado
- Cartões com efeito de brilho ao passar o mouse
- Tabelas responsivas com cabeçalho fixo
- Gráficos interativos (Chart.js)
- Notificações toast modernas

---

## 👥 Perfis de Usuário

| Perfil | O que faz |
|--------|-----------|
| **Motorista** | Lança viagens com origem, destino, distância, diesel, arla/pedágio, alimentação, outras despesas e observações. Acompanha suas próprias viagens e totais (gasto, distância, consumo médio km/L). |
| **Administrador** | Vê todas as viagens da frota, aprova/rejeita/marca como paga, acompanha totais de diesel, arla, distância e gastos. Cadastra veículos e motoristas. Relatórios com gráficos por mês e por motorista. Exportação CSV. |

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

## 📋 Funcionalidades

### Motorista
- [x] Login/Cadastro
- [x] Lançar nova viagem (veículo, data, origem, destino, distância, diesel litros/valor, arla, alimentação, outras, observações)
- [x] Cálculo automático do total e consumo médio (km/L)
- [x] Minhas viagens em tabela
- [x] Resumo: total de viagens, distância, gasto, consumo médio

### Administrador
- [x] Visão geral de toda a frota
- [x] Cards de resumo (viagens, gasto total, diesel litros, arla)
- [x] Filtros: motorista, status, período
- [x] Tabela com todas as viagens
- [x] Ações: aprovar, rejeitar, marcar como paga, voltar a pendente
- [x] Cadastro rápido de veículos (placa, modelo, motorista responsável)
- [x] Cadastro rápido de motoristas (senha inicial: `Carreta@2024`)
- [x] Gráficos: gastos por mês e gasto por motorista
- [x] Exportar CSV de todas as viagens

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

Desenvolvido com ❤️ para a **B2R Fretes**. Boas viagens! 🚛