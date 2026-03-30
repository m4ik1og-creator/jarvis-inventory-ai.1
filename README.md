# Jarvis Inventory AI - Standalone Setup

Este projeto é um sistema de gerenciamento de inventário inteligente com assistente de IA (Jarvis). Ele foi projetado para ser executado de forma independente, fora do ambiente do Google AI Studio.

## 🚀 Como Executar Localmente

### 1. Pré-requisitos
- Node.js (v18 ou superior)
- NPM (v9 ou superior)
- Uma conta no Firebase (para o banco de dados)
- Uma chave de API do Google Gemini

### 2. Configuração do Ambiente
Crie um arquivo `.env` na raiz do projeto com as seguintes variáveis:

```env
GEMINI_API_KEY=sua_chave_aqui
VITE_ADMIN_EMAIL=seu_email_admin@gmail.com
```

### 3. Configuração do Firebase
Certifique-se de que o arquivo `firebase-applet-config.json` contém as credenciais do seu projeto Firebase. Se você estiver usando o projeto criado pelo AI Studio, as credenciais já estão lá.

### 4. Instalação e Execução
Abra o terminal na pasta do projeto e execute:

```bash
# Instalar dependências
npm install

# Gerar o build de produção
npm run build

# Iniciar o servidor
npm start
```

O aplicativo estará disponível em `http://localhost:3000`.

## 🐳 Executando com Docker

Se você preferir usar Docker, pode construir e rodar a imagem:

```bash
# Construir a imagem
docker build -t jarvis-inventory .

# Rodar o container
docker run -p 3000:3000 --env-file .env jarvis-inventory
```

## 🛠️ Funcionalidades
- **Dashboard Inteligente**: Estatísticas em tempo real.
- **Jarvis AI**: Assistente que entende seu estoque e logística.
- **Logística Integrada**: Consulta de CEP e rastreio de encomendas.
- **Importação de Excel**: Carregue seu inventário em massa.
- **Segurança**: Autenticação via Google e controle de acesso para administradores.

---
Desenvolvido para ser seu braço direito na logística e inventário.
