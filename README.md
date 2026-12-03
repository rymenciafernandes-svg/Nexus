# NEXUS V1 — Base inicial navegável

Esta é uma **base inicial**, não a migração completa dos sistemas. Não contém as credenciais ou as rotinas inseguras do login antigo do SunMaker.

## Instalar
1. `npm install`
2. Copie `.env.example` para `.env.local` e preencha apenas URL e chave publicável/anon do **novo Supabase Nexus**. Nunca coloque service_role no navegador.
3. `npm run dev` e abra http://localhost:3000.
4. No Supabase Auth do Nexus, crie um usuário de teste e vincule-o a uma empresa com `nexus_members` usando o fluxo de cadastro seguro já preparado na etapa anterior.

## Entregue agora
- Estrutura Next.js, design escuro/verde com menu lateral no estilo SunMaker.
- Login por Supabase Auth e seleção de empresas autorizadas em `nexus_members`.
- Tela de importação XPERT, busca, contagem e leitura por câmera quando `BarcodeDetector` for suportado, exportação CSV.
- Navegação para módulos futuros claramente sinalizados como pendentes.

## Não implementado ainda
- Persistência das importações/contagens no Supabase.
- Migração de Uniformes, Validades, NF, Clientes Faturamento, gestão e demais módulos do estoque.
- Migração das análises comerciais e motor Nexus Studio: dependem de adaptação de SQL/RLS ao novo banco.
- Gerador de Ordens de Compra: adiado conforme combinado.
- Câmera com fallback html5-qrcode: ainda pendente.

## Segurança
Não reutilize o login legado do SunMaker: a versão enviada contém autenticação por senha em tabela e uma credencial mestre embutida no código. O Nexus usa Supabase Auth e não deve importar essa lógica. Revise RLS antes de permitir dados operacionais.

O componente de importação desta versão é **local e demonstrativo**: não envia o CSV para o banco nem altera estoque.
