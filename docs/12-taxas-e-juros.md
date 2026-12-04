# Taxas e juros por venda
- Configurações → Taxas e juros: cadastro de nome, percentual (pontos-base) e parcela fixa (centavos).
- Fechamento: escolha um ou mais cadastros. Repassar ao cliente soma a taxa ao total; somente registrar preserva o total da cobrança.
- A base de todas as taxas é o valor dos produtos após descontos e promoções; não há incidência em cascata nem gross-up automático.
- Os valores calculados são confirmados no backend, persistidos com nome e configuração histórica na venda, e não modificados ao editar/remover um cadastro.
- Taxas são custos gerenciais estimados: não geram sangria, conta a pagar, integração externa nem alteração fictícia de formas de pagamento. Receita após taxas = total cobrado menos taxas registradas.
- Cancelamentos e treinamento não compõem os totais reais; pagamentos por item incluem o rateio do acréscimo repassado, separado do líquido de mercadorias.
- Apenas acréscimos repassados aparecem no comprovante do cliente. O histórico e os relatórios gerenciais incluem ambos.
- Migração v13 aditiva; SQLite local, LAN e backup existentes. Sem novos serviços ou dependências pagas.
