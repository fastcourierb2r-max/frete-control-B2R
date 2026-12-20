# 🚛 Frota Controle - Sistema de Viagens de Carreta/Caminhão

Sistema **100% online, gratuito e sem servidor próprio**.  
Usa o **Firebase** (Google) como backend: autenticação e banco de dados ficam na nuvem gratuita deles. Você só hospeda esses arquivos estáticos (ex: GitHub Pages, Firebase Hosting ou até abre o `index.html` direto no navegador).

## Quem usa

| Perfil | O que faz |
|--------|-----------|
| **Motorista** | Lança viagens com origem, destino, distância, diesel, pedágio (arla), outras despesas e acompanha suas próprias viagens. |
| **Administrador** | Vê todas as viagens da frota, aprova/rejeita, acompanha totais de diesel, arla, distância e gastos, emite relatórios com gráficos e cadastra veículos/motoristas. |

## 🚀 Como colocar no ar (passo a passo)

### 1. Crie o projeto no Firebase
1. Acesse https://console.firebase.google.com
2. Clique em **"Adicionar projeto"**, dê um nome (ex: `frota-controle`) e continue.
3. Desative o Google Analytics (opcional) e crie o projeto.

### 2. Habilite Autenticação
No menu lateral do Firebase:
- **Build → Authentication** → **Começar**
- Em **Método de sign-in**, ative **E-mail/Senha** e salve.

### 3. Crie o banco de dados
- **Build → Firestore Database** → **Criar banco de dados**
- Escolha **Modo de teste** (permitido para começar) e uma região próxima (ex: `southamerica-east1`).
- Habilite.

### 4. Pegue as credenciais
- No painel do Firebase, clique no ícone de engrenagem ⚙️ → **Configurações do projeto**.
- Em **Seus apps**, clique em `</i>` (adicionar app da Web).
- Registre o app e copie o objeto `firebaseConfig`.

### 5. Configure o arquivo local
Abra `sistema-carreta/firebase-config.js` e cole os valores:

```js
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "seu-projeto.firebaseapp.com",
  projectId: "seu-projeto-id",
  storageBucket: "seu-projeto.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

### 6. Hospede (gratuito)
Escolha uma opção:

**Opção A - GitHub Pages (recomendado)**
1. Crie um repositório no GitHub e envie os arquivos desta pasta.
2. No repo: Settings → Pages → Branch: `main` / pasta: `/ (root)` → Salvar.
3. Seu site fica online em `https://seu-usuario.github.io/seu-repo/`.

**Opção B - Firebase Hosting**
1. Instale: `npm install -g firebase-tools`
2. `firebase login` → `firebase init hosting` → `firebase deploy`

**Opção C - Sem hospedagem**
Você pode abrir o `index.html` diretamente no navegador para testar localmente (funciona, pois tudo roda via Firebase).

## 👥 Primeiros usuários

1. Abra o sistema e crie uma conta com a função **Administrador** (esse será o admin).
2. Faça login como admin e cadastre os motoristas (cadastro rápido no painel admin).
   - Senha inicial dos motoristas: `Carreta@2024` (eles podem alterar depois).
3. O admin cadastra os veículos (placa/modelo).
4. Os motoristas fazem login e lançam as viagens.

## 📋 O que o sistema controla

- Viagens: origem, destino, data, distância (km)
- Diesel: litros e valor gasto
- Arla / Pedágio: valor
- Outras despesas
- Valor total da viagem
- Status: Pendente → Aprovada / Rejeitada (apenas admin)
- Observações
- Relatórios admin: totais gerais, por motorista, por mês, distância média, gráficos

## 🛠 Tecnologias

- HTML + Tailwind CSS (interface)
- JavaScript puro (lógica)
- Firebase Auth (login)
- Firebase Firestore (banco de dados NoSQL na nuvem)
- Chart.js (gráficos para o admin)

## 🔒 Observação de segurança

Este exemplo usa o Firestore em **modo de teste** para facilitar o início. Para produção, ajuste as regras do Firestore no console do Firebase para que usuários só acessem seus próprios dados (ou todo o banco, no caso do admin).

---

Desenvolvido para rodar sem custo de servidor. Boas viagens! 🚛