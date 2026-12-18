# Site de design e bots

Site com login Google, pedidos em forma de ticket, avaliações depois da entrega e painel só para o Gmail contadono0010@gmail.com.

## 1. Criar o projeto no Firebase
1. Acesse console.firebase.google.com e clique em "Adicionar projeto".
2. Em Authentication → Métodos de login, ative o provedor Google e escolha seu e-mail como e-mail de suporte.
3. Em Firestore Database, clique em "Criar banco de dados" (modo de produção).
4. Em Configurações do projeto → Seus apps, clique no ícone Web (</>). Copie o objeto `firebaseConfig` e cole em `public/js/config.js`.
5. Em `.firebaserc`, troque `SEU-PROJETO-ID` pelo ID do seu projeto.

## 2. Publicar
    npm install -g firebase-tools
    firebase login
    firebase deploy

O site fica em `https://SEU-PROJETO-ID.web.app` e o painel em `/painel`.

## 3. Como usar
- Cliente: entra com Google, escolhe o serviço, envia o pedido e avalia quando o pedido estiver entregue.
- Você: entra com contadono0010@gmail.com e abre `/painel`. Lá ficam os pedidos (tickets), as avaliações, os serviços e os trabalhos.
- Em Pedidos use Iniciar, Marcar entregue, Anotar ou Cancelar. Ao marcar como entregue, o cliente já vê o botão Avaliar.
- Em Avaliações você pode ocultar ou mostrar cada uma no site.
- Imagens dos trabalhos: cole um link `https://` de uma imagem (por exemplo, do Imgur).

## Segurança
As regras em `firestore.rules` protegem os dados. Só o Gmail do painel consegue ler ou alterar pedidos, serviços e avaliações, mesmo que alguém mexa no código. O `config.js` pode ficar público, porque sozinho ele não dá acesso a nada.
