# NovaBank · Internet Banking em Angular

Aplicação de **internet banking** feita com **Angular 22**, **Signals** e **TypeScript**. Simula a experiência de um banco digital: login com rota protegida, saldo com mostrar/ocultar, resumo do cartão de crédito, extrato com filtros, fluxo completo de **Pix** (com validação de chaves, confirmação e comprovante) e **pagamentos agendados**.

Não há back-end real: uma **API fake** responde às chamadas `HttpClient` com latência simulada, validando um token falso enviado por um interceptor HTTP. Nenhum dado é sensível e nenhuma chave de API é necessária.

![Tela inicial do NovaBank](docs/screenshot.png)

| Pix: confirmação | Mobile |
| --- | --- |
| ![Confirmação do Pix](docs/screenshot-pix.png) | ![Layout mobile](docs/screenshot-mobile.png) |

## Funcionalidades

- **Login (mock) com guarda de rota**: `authGuard` protege as páginas internas e preserva a URL de destino (`returnUrl`); `guestGuard` impede que quem já entrou volte ao login. A sessão expira em 30 minutos.
- **Início**: saldo da conta com botão **mostrar/ocultar** (preferência salva), resumo do **cartão de crédito** (fatura, vencimento, limite usado), **últimas movimentações** e próximos pagamentos.
- **Extrato completo**: filtros por **período** (7, 15, 30, 90 dias ou intervalo personalizado), **tipo** (entradas/saídas) e categoria; resumo de entradas, saídas e resultado; agrupamento por dia e paginação.
- **Pix**: formulário reativo com tipos de chave **CPF, e-mail, celular e chave aleatória** (validação de dígitos verificadores do CPF, formato do e-mail, DDD do celular e UUID), valor com limite de R$ 20.000 e validação de saldo, **etapa de confirmação** com dados do favorecido e **comprovante** com ID da transação.
- **Pagamentos agendados**: cadastro com descrição, beneficiário, valor, vencimento (não pode ser no passado) e código de barras opcional; **pagar agora** (debita o saldo) e **cancelar**; histórico.
- **API fake com latência simulada** e **interceptors HTTP**: `authInterceptor` anexa o token `Bearer` e encerra a sessão em respostas 401; `mockBackendInterceptor` responde às rotas `/api/*`.
- **Estado com Signals** (`BankStore`) usando `signal`, `computed`, `effect` e `toSignal`.
- **Formatação pt-BR**: locale `pt-BR` registrado (`registerLocaleData`), pipes `brl`, `cpf`, `phone` e `pixKey`.
- **Responsivo e acessível**: menu lateral no desktop e navegação inferior no mobile, rótulos e `aria-*`, mensagens de erro com `role="alert"`, foco visível.

## Conta de demonstração

| Campo | Valor |
| --- | --- |
| E-mail | `demo@novabank.com` |
| Senha | `123456` |

Dicas para testar o Pix: qualquer CPF válido funciona (ex.: `111.444.777-35`); o seu próprio CPF (`529.982.247-25`) é recusado; e-mails terminados em `@naoexiste.com` retornam "Chave Pix não encontrada". Os dados ficam no `localStorage` do navegador (chave `novabank:mock-db`); limpe-o para restaurar o estado inicial.

## Tecnologias

- [Angular 22](https://angular.dev) (componentes standalone, `@if`/`@for`/`@switch`, `OnPush`, `input()`, rotas com *lazy loading*)
- TypeScript (modo `strict`), RxJS, SCSS
- Reactive Forms com validadores customizados
- `HttpClient` com interceptores funcionais
- Testes com **Vitest** + jsdom (`@angular/build:unit-test`)
- ESLint com `angular-eslint` e GitHub Actions

## Estrutura de pastas

```
src/
├── app/
│   ├── core/
│   │   ├── config/        # tokens (latência simulada, chaves de storage)
│   │   ├── guards/        # authGuard, guestGuard
│   │   ├── interceptors/  # authInterceptor, mockBackendInterceptor
│   │   ├── models/        # tipos do domínio bancário
│   │   └── services/      # AuthService, MockApiService, BankApiService, BankStore (Signals)
│   ├── features/
│   │   ├── login/         # tela de login
│   │   ├── shell/         # layout (menu lateral, topo, navegação mobile)
│   │   ├── home/          # saldo, cartão e últimas movimentações
│   │   ├── statement/     # extrato com filtros
│   │   ├── pix/           # fluxo de Pix: dados → confirmação → comprovante
│   │   └── scheduled/     # pagamentos agendados
│   ├── shared/
│   │   ├── components/    # lista de transações
│   │   ├── pipes/         # brl, cpf, phone, pixKey
│   │   ├── utils/         # formatação e filtros do extrato
│   │   └── validators/    # validadores de chave Pix e de valor máximo
│   └── testing/           # utilitários de teste
└── styles.scss            # tema e componentes globais
```

## Como rodar

Requer **Node.js 22.22.3+** (ou 24.15+), exigência do Angular 22.

```bash
npm install
npm start          # ng serve em http://localhost:4200
```

Outros comandos:

```bash
npm test           # testes unitários (Vitest, uma execução)
npm run test:watch # testes em modo watch
npm run lint       # ESLint
npm run build      # build de produção em dist/
```

## Testes

Cobrem serviços (`AuthService`, `MockApiService`, `BankStore`), guardas de rota, interceptores HTTP, pipes, validadores, utilitários de extrato e os principais componentes (login, início com mostrar/ocultar saldo, extrato com filtros, fluxo de Pix até o comprovante e pagamentos agendados). Os testes usam a cadeia HTTP real com a API fake sem latência.

## Integração contínua

O workflow [`ci.yml`](.github/workflows/ci.yml) instala as dependências, roda lint, testes e build a cada push e pull request.
