# Erick Eventos

Plataforma de fotografia para publicação de galerias de eventos, seleção de imagens e compra de fotos em alta resolução.

## Primeira versão
- Página institucional responsiva.
- API inicial para listar e consultar eventos.
- Endpoint de saúde em `/api/health`.

## Executar localmente
```bash
npm install
npm start
```
A aplicação inicia na porta 8080 (ou na variável `PORT`).

## Próximas etapas antes de vender de verdade
1. Autenticação segura para o fotógrafo e painel administrativo.
2. Banco de dados persistente para eventos, fotos, clientes e pedidos.
3. Armazenamento privado para originais e geração de prévias com marca d'água.
4. Integração com gateway PIX e validação de webhook.
5. Links de download temporários, autorizados somente após pagamento confirmado.

**Importante:** esta versão inicial é uma vitrine demonstrativa. Ainda não recebe pagamentos, não vende arquivos e não protege originais de fotos. Não publique fotos reais de clientes até concluir as etapas de armazenamento, autorização e privacidade.
