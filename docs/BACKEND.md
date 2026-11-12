# T&D — Especificação do back end

Este documento descreve o que o back end precisa fazer para substituir o estado local do app (zustand + persist, fila `outbox`) sem mudar o comportamento que o usuário vê. Foi escrito a partir do código atual (`packages/core`), então cada regra aqui já existe no cliente.

> **Ponto de partida do cliente.** Hoje tudo roda offline em `useApp` (`app-store.ts`). Cada ação grava no estado local e acrescenta um `OutboxItem { id, entity, entityId, op, at }`. O único contrato com o servidor é `SyncAdapter.push(items)` (`sync.ts`), e o item **não leva o conteúdo**, só entidade, id e operação. Para ligar um servidor há duas opções (seção 3); recomendo a B.

---

## 1. Princípios

1. **Offline-first.** O cliente continua funcionando sem rede e sincroniza depois. O servidor é a fonte da verdade quando houver conflito.
2. **O servidor reaplica as permissões.** O cliente já checa `can()` e `channelCan()`, mas isso é só conforto de interface. Toda escrita tem que ser autorizada de novo no servidor (seção 5).
3. **Mesmas formas de dados.** Os tipos de `packages/core/src/types.ts` são o contrato. A API devolve e recebe esses objetos em JSON, em `camelCase`, com IDs string e datas em milissegundos (epoch).
4. **IDs gerados no cliente.** O cliente cria o ID (`uid()`) antes de sincronizar. O servidor aceita IDs do cliente (alfanuméricos, 8 a 24 caracteres) e rejeita duplicados com `409`.
5. **Idempotência.** Reenviar a mesma operação (mesmo `opId`) não pode duplicar nada.

---

## 2. Visão geral das responsabilidades

| Área | O que o servidor faz |
|---|---|
| Conta | Cadastro, login, sessão, e-mail, senha (hash forte), @handle único, exclusão e exportação de dados |
| Social | Amizades, mensagens diretas, grupos |
| Mesas | Mesas, membros, cargos, convites por código ou usuário, canais, categorias |
| Conteúdo | Sistemas, fichas (modelos), personagens, notas, wiki, calendário, mapas |
| Marketplace | Publicar e importar (copiar) fichas e mapas; sistemas publicados |
| Biblioteca | Emojis, sons, presets de recursos (tokens/imagens), músicas e playlists da mesa |
| Tempo real | Chat, presença, mapa ao vivo, dados rolados, voz e vídeo, música da chamada |
| Mídia | Upload e entrega de imagens, áudio e capas |

---

## 3. Sincronização (outbox)

### 3.1 Situação atual
```ts
interface OutboxItem { id: ID; entity: string; entityId: ID; op: 'upsert' | 'delete'; at: number }
interface SyncAdapter { push(items: OutboxItem[]): Promise<void> }
```
`flushOutbox()` envia a fila inteira; se `push` não lançar erro, os itens são removidos e **todas** as mensagens passam a `synced: true`.

Entidades que aparecem hoje no `entity`: `system`, `table`, `page`, `character`, `note`, `event`, `user`, `credential`, `friendship`, `map`, `sheet`, `conversation`, `message`, e também `table`/`system` com `kind` de biblioteca (`addLibItem` registra `system`, `table` ou `user`).

### 3.2 Opção A (mínima): o servidor consulta o cliente — não recomendada
O item não leva dados, então o servidor teria que pedir o estado de volta. Evite.

### 3.3 Opção B (recomendada): enviar o snapshot da entidade
Mudar o adapter para:
```ts
interface SyncAdapter {
  push(ops: SyncOp[]): Promise<SyncResult>;
  pull(since: number): Promise<SyncDelta>;
}
interface SyncOp { opId: ID; entity: string; entityId: ID; op: 'upsert'|'delete'; at: number; baseVersion?: number; data?: unknown }
```
O cliente, ao esvaziar a fila, lê o estado atual da entidade e o inclui em `data` (o `outbox` continua só dizendo **o que** mudou; o adapter monta o conteúdo).

**`POST /sync/push`**
```json
{ "ops": [ { "opId": "a1b2c3", "entity": "character", "entityId": "x9", "op": "upsert", "at": 1731300000000, "baseVersion": 3, "data": { "...": "Character completo" } } ] }
```
Resposta `200`:
```json
{
  "results": [ { "opId": "a1b2c3", "status": "applied", "version": 4 },
               { "opId": "d4e5f6", "status": "rejected", "code": "forbidden", "message": "Sem permissão map.edit" },
               { "opId": "g7h8i9", "status": "conflict", "server": { "...": "versão atual da entidade" }, "version": 7 } ],
  "serverTime": 1731300001234
}
```
- `applied`: gravado; `version` é a nova versão da entidade.
- `rejected`: o cliente deve **desfazer** a mudança local e avisar o usuário.
- `conflict`: `baseVersion` ficou para trás. Regras na seção 3.4.
- O servidor processa a lista **em ordem** e uma operação rejeitada não interrompe as seguintes.

**`GET /sync/pull?since=<serverTime>`** devolve tudo o que mudou e é visível ao usuário:
```json
{ "changes": [ { "entity": "table", "entityId": "t1", "op": "upsert", "version": 12, "data": { } } ], "serverTime": 1731300009999, "hasMore": false }
```
Paginação por `cursor` quando `hasMore` for `true`. Entidades que o usuário deixou de poder ver chegam como `op: "delete"`.

### 3.4 Conflitos
- **Padrão:** *last write wins* por entidade, comparando `version`.
- **Mensagens de chat:** só acrescentam. Nunca há conflito (ID único).
- **Valores de ficha** (`Character.values`, `texts`): mesclar **por chave**. Dois jogadores editando campos diferentes não se sobrescrevem. Para o mesmo campo, vale o `at` mais recente.
- **Listas com ordem** (playlists, canais, cargos): o servidor aceita a lista inteira como veio e rejeita se faltar ou sobrar ID.
- **RSVP** (`CalEvent.rsvp`): mesclar por `[ocorrência][userId]`.
- **Mapa:** ver seção 7.3 (tempo real). Offline, o mapa usa *last write wins* do objeto inteiro.

### 3.5 Quando sincronizar
Ao abrir o app, ao voltar a ter rede, após cada ação (com *debounce* de 1 s) e a cada 30 s com o app em primeiro plano. Tempo real (seção 7) dispensa o `pull` para o que estiver aberto.

---

## 4. Autenticação e conta

Hoje o app tem usuários de demonstração, `switchUser`, e uma "credencial" local (`salt` + SHA-256) só para simular a troca de senha. O servidor assume tudo isso.

| Endpoint | Corpo | Resposta de sucesso | Erros |
|---|---|---|---|
| `POST /auth/register` | `{ name, email, password, handle? }` | `201 { user, accessToken, refreshToken }` | `409 email_taken`, `409 handle_taken`, `422 weak_password`, `422 invalid_handle` |
| `POST /auth/login` | `{ email, password }` | `200 { user, accessToken, refreshToken }` | `401 invalid_credentials`, `429 too_many_attempts` |
| `POST /auth/refresh` | `{ refreshToken }` | `200 { accessToken, refreshToken }` | `401 invalid_token` |
| `POST /auth/logout` | `{ refreshToken }` | `204` | — |
| `GET /me` | — | `200 User` (sem `credential`) | `401` |
| `PATCH /me` | `Partial<Pick<User,'name'|'displayName'|'pronouns'|'bio'|'timezone'|'avatarColor'|'avatarUri'>>` | `200 User` | `422` |
| `PUT /me/email` | `{ email, password }` | `200 User` | `409 email_taken`, `401` |
| `PUT /me/password` | `{ current, next }` | `204` | `401 wrong_password`, `422 weak_password` |
| `PUT /me/handle` | `{ handle }` | `200 { handle }` | `409 taken`, `422 invalid` |
| `GET /me/export` | — | `200` JSON igual a `exportMyData()` | — |
| `DELETE /me` | `{ password }` | `204` | `401` |

**Regras que o cliente já aplica e o servidor deve manter**
- **Senha:** mínimo de 8 caracteres (`weak` abaixo disso). Guardar com *argon2id* ou *bcrypt*; o SHA-256 do cliente é só simulação e **nunca** deve ser enviado nem aceito. Trocar a senha exige a atual, exceto se a conta ainda não tiver senha.
- **Handle:** normalizado (`normHandle`: minúsculas, sem `@`, só letras/números/`_`), mínimo de 3 caracteres, único. Geração automática a partir do nome (`uniqueHandle`) quando não informado.
- **Exportação:** devolve perfil (sem credencial), mesas das quais participa (com papel `mestre`/`membro` e sistema), seus personagens, notas, sistemas e eventos.
- **Exclusão de conta:** remove o usuário; apaga as mesas em que ele é mestre (com personagens, notas, wiki da mesa e eventos dessas mesas); tira o usuário das demais mesas e convites; apaga DMs dele e remove-o dos grupos. Mensagens em grupos permanecem. Exige confirmação por senha e é irreversível. Uma conta sozinha no sistema não pode ser excluída em modo demonstração; em produção não há essa restrição.
- **Tokens:** JWT de acesso curto (15 min) + *refresh token* rotativo. O cliente web guarda em memória/`httpOnly`; o mobile no armazenamento seguro.

Envelope de erro padrão (todas as rotas):
```json
{ "error": { "code": "forbidden", "message": "Sem permissão para editar o mapa.", "details": { } } }
```
Códigos: `unauthenticated` 401, `forbidden` 403, `not_found` 404, `conflict` 409, `validation` 422, `rate_limited` 429, `payload_too_large` 413, `server_error` 500.

---

## 5. Mesas, cargos e permissões

### 5.1 Modelo
`Table` guarda `gmId`, `systemId`, `members[{userId, roleIds}]`, `roles[]`, `categories[]`, `channels[]`, `invites[]`, `inviteCode` (6 caracteres de `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`), `library`, `tracks`, `playlists`, `assets`. No banco, normalize em tabelas separadas (mesa, membro, cargo, canal, categoria, convite), mas devolva o objeto composto na API.

### 5.2 Endpoints
| Endpoint | Efeito / resposta |
|---|---|
| `GET /tables` | Mesas em que sou membro (`Table[]`) + convites pendentes para mim |
| `POST /tables` `{id?, name, description, systemId}` | Cria a mesa, me torna `gmId` e membro com cargo `r-gm`, gera os cargos padrão e os canais/categorias padrão, cria a conversa `table:<id>`, gera `inviteCode`, fixa a mesa no meu perfil. `201 Table` |
| `GET /tables/:id` | `Table` (só membro; senão `404`, para não revelar que existe) |
| `PATCH /tables/:id` | `name, description, color, banner`. Exige `table.manage` |
| `PUT /tables/:id/system` `{systemId}` | Exige `table.manage` |
| `POST /tables/join` `{code}` | Código em maiúsculas, sem espaços. Se já for membro, devolve a mesa sem mudar nada. Senão entra com o cargo `r-player`, remove convite pendente meu e fixa a mesa. `200 Table`; `404 invalid_code` |
| `POST /tables/:id/invites` `{userId}` | Exige `members.invite`. Ignora se já é membro ou já tem convite. `204` |
| `POST /tables/:id/invites/respond` `{accept}` | Aceitar: vira membro `r-player`, apaga o convite e fixa a mesa. Recusar: convite fica `declined` |
| `DELETE /tables/:id/members/:userId` | Exige `members.manage`. O mestre (`gmId`) nunca é removido. Sair da mesa: o próprio usuário pode se remover, exceto o mestre |
| `PUT /tables/:id/members/:userId/roles` `{roleIds}` | Exige `members.manage`. Lista vazia vira `[r-player]`. Não altera o mestre |
| `POST /tables/:id/roles` `{name}` | Exige `members.manage`. Cria cargo com cor `#006A6A` e permissão `chat.send`. `201 RoleDef` |
| `PATCH /tables/:id/roles/:roleId` | `name, color, permissions`. Cargo com `locked` (mestre) não muda |
| `DELETE /tables/:id/roles/:roleId` | Cargo `locked` não apaga. Quem ficaria sem cargo volta para `r-player` |
| `PUT /tables/:id/roles/order` `{ids}` | A ordem é a hierarquia. O cargo do mestre fica sempre no topo |

### 5.3 Permissões
Lista fechada (`Permission` em `types.ts`):
`table.manage`, `channels.manage`, `members.invite`, `members.manage`, `wiki.edit`, `wiki.propose`, `wiki.review`, `map.edit`, `map.tokens`, `sessions.schedule`, `npcs.view`, `npcs.manage`, `chars.create`, `voice.speak`, `chat.send`, `music.control`, `emoji.use`, `sounds.use`, `emoji.personal`, `sounds.personal`, `library.manage`.

**Regra `can(table, user, perm)`:**
1. A mesa não existe → `false`.
2. O usuário é o `gmId` → `true` para tudo.
3. Não é membro → `false`.
4. Senão: `true` se algum cargo do membro contém a permissão (união de cargos).

**Cargos padrão** (`defaultRoles`): Mestre (todas, `locked`), Co-mestre (todas menos `table.manage`), Jogador (`wiki.propose, map.tokens, chars.create, voice.speak, chat.send, emoji.use, sounds.use, emoji.personal, sounds.personal`), Observador (`chat.send, emoji.use`).

### 5.4 Canais e categorias
- Tipos de canal: `session, voice, chat, wiki, notes, calendar, characters, npcs`.
- Criar, renomear, mover, apagar e dar acesso: exige `channels.manage`.
- **Visibilidade:** `hidden: true` esconde de todos (menos o mestre e quem tem `channels.manage`). `hiddenFrom: { roles, users }` esconde de cargos ou pessoas específicas. Categoria oculta esconde os canais dentro dela. O servidor **não deve nem incluir** canais ocultos na resposta para quem não pode vê-los, e o acesso direto a eles responde `404`.
- **Acesso:** `access.view` / `access.write` listam cargos. Lista vazia ou ausente = herda das permissões. O mestre sempre passa (`channelCan`).
- Apagar categoria: os canais dela migram para a primeira categoria restante; se não restar nenhuma, cria "Geral".
- Cada canal de chat tem uma conversa (`chatConvId`): `table:<tableId>` para o padrão, `ch:<tableId>:<channelId>` para os demais, ou o `convId` explícito.

---

## 6. Conteúdo

### 6.1 Sistemas e fichas
| Endpoint | Regras |
|---|---|
| `GET /systems` | Publicados + os meus (autor). Filtros: `q`, `tags`, `author` |
| `POST /systems` `{id?, name, summary}` | Cria com ficha mínima (título "Ficha" + campo "Nome"). Autor = eu |
| `PATCH /systems/:id` | `name, summary, published, tags`. Só o autor |
| `PUT /systems/:id/template` | Substitui o `SheetTemplate`. Só o autor |
| `POST /systems/:id/sheets` | Adiciona `SystemSheet` (`kind: 'type'` substitui a principal; `'expansion'` soma-se). Pode partir de outra ficha |
| `PATCH/DELETE /systems/:id/sheets/:sid` | Ao apagar, personagens que usavam como `variantId`/`expansionIds` perdem a referência |
| `PUT/DELETE /systems/:id/assets/:aid`, `…/library/:iid` | Só o autor |

**Fichas avulsas** (`SavedSheet`): `POST/PATCH/DELETE /sheets`, só o dono edita. Ao apagar, personagens que a usavam ficam com `sheetId = null`. `POST /sheets/:id/import` copia uma ficha **publicada** para as minhas (cópia profunda, novo ID, sem `published`); `404` se não estiver publicada.

**Validação do `SheetTemplate`** (o servidor deve validar, porque o cliente confia no JSON):
- Itens `heading|text|field|shape|image|group|table|html`; `group` pode aninhar com profundidade máxima de 6.
- Campos: `key` único dentro da ficha, só `[a-z0-9_]`, até 40 caracteres.
- `formula`: só referências a chaves existentes e o conjunto fechado de funções do `formula.ts`. **Nunca executar com `eval`**; se o servidor avaliar, usar o mesmo parser.
- `html` e `template.css`: tamanho máximo 200 KB. O cliente sanitiza na exibição, mas o servidor deve **sanitizar também** (remover `<script>`, `on*=`, `javascript:`, `@import`, `@font-face`, `url()` externos) para não servir conteúdo perigoso a clientes não oficiais.
- Imagens (`uri`, `bgImage`) devem apontar para a mídia do próprio servidor (seção 8) ou `data:image/*` pequeno.

### 6.2 Personagens
| Endpoint | Regras |
|---|---|
| `GET /characters` | Os meus (avulsos e de mesa) + os que posso ver nas mesas (ver abaixo) |
| `POST /characters` `{id?, name, kind, tableId, systemId, channelId?, sheetId?, variantId?}` | Em mesa: exige `chars.create` (kind `pc`) ou `npcs.manage` (kind `npc`/`monster`). Dono = eu. Pré-preenche `values` com os `default` dos campos da ficha. A ficha efetiva é: variante (se `variantId` e o sistema a tem) → ficha do sistema → ficha avulsa (`sheetId`) |
| `PATCH /characters/:id` | `name`, `channelId`, `sheetId` (zera `values`), `variantId`, `expansionIds` |
| `PUT /characters/:id/values/:key` `{value}` | Valor `string\|number\|boolean`. Campos `locked` só pelo mestre/autor da ficha. Campos com `formula` **não** aceitam valor |
| `PUT /characters/:id/texts/:itemId` `{text}` | Só para itens `editable` |
| `DELETE /characters/:id` | Dono ou mestre da mesa |

**Quem vê o quê:** PCs de uma mesa ficam visíveis a todos os membros que passam em `channelCan(view)` do canal de personagens; NPCs e monstros exigem `npcs.view`. Edita: dono do personagem ou mestre da mesa.

### 6.3 Notas
`GET/POST/PATCH/DELETE /notes`. Notas são **privadas do dono** (`ownerId`); em mesa, ficam atreladas a `tableId`/`channelId`, mas ninguém mais as lê. Campos: `title, body, folder, tags, color, pinned, order`. `PUT /notes/order` `{ids}` reordena (`order` sequencial). `togglePin` é `PATCH {pinned}`.

### 6.4 Wiki
- Escopo: `{ kind: 'system' | 'table', id, ch? }`. `ch` identifica uma wiki específica quando a mesa tem várias.
- `POST /wiki/pages` (criar/editar): se o escopo é **sistema**, publica direto (só o autor do sistema); se é **mesa**, publica direto com `wiki.edit`, vai para `pending` com `wiki.propose`, e sem nenhuma das duas é `403`.
- `POST /wiki/pages/:id/review` `{approve}`: exige `wiki.review`. Resultado `published` ou `rejected`.
- `GET /wiki/pages?scope=…`: usuários comuns só veem `published` + as próprias propostas; quem tem `wiki.review` vê também as `pending`.
- Campos: `title, body (Markdown), folder, status, authorId, updatedAt`. Ao editar uma página, ela volta a seguir a regra acima (editar por quem só propõe devolve `pending`).

### 6.5 Calendário
`CalEvent`: `title, description, where, start, durationMin, audience, recurrence, reminderMin, rsvp, createdBy`.
- Criar, editar, apagar: exige `sessions.schedule`.
- `audience`: `all`, `roles` (por `roleIds`) ou `members` (por `memberIds`). O servidor só entrega o evento a quem está no público.
- `recurrence`: `weekly | biweekly | monthly`, com `until` opcional. O servidor guarda a **regra**, não as ocorrências; a ocorrência é identificada pelo início em ms (chave de `rsvp`).
- `PUT /events/:id/rsvp` `{occurrence, rsvp: 'yes'|'no'|'maybe'|null}`: grava a resposta do usuário logado (`null` remove). Qualquer membro do público pode responder, sem `sessions.schedule`.
- `reminderMin` (minutos antes): se o servidor enviar notificações push, deve disparar para quem não respondeu `no`.

### 6.6 Mapas
- **Biblioteca pessoal** (`SavedMap`): `GET/POST/PATCH/DELETE /maps`. O conteúdo (`MapData`) vai em `GET/PUT /maps/:id/data`.
- `POST /maps/:id/import` copia um mapa **publicado** para a minha biblioteca (cópia profunda).
- **Mapa de um canal** (chave `<tableId>/<channelId>`): `GET/PUT /tables/:id/channels/:cid/map`. Ler exige ser membro com `view`; escrever depende da ação (7.3).
- `MapData`: `{ tokens[], walls[], images[], strokes[], bg: { color, grid: 'dots'|'lines'|'none', size, snap, image } }`. Preencher campos ausentes com os padrões (`normMap`): `grid: 'dots'`, `size: 24`, listas vazias.
- Tamanho máximo do JSON de um mapa: 5 MB; imagens ficam em mídia (seção 8), não embutidas.

### 6.7 Mensagens e conversas
`Conversation { id, kind: 'dm'|'group'|'table', name, memberIds, tableId }`, `Message { id, conversationId, authorId, text, at }`.
- `POST /conversations/dm` `{userId}`: devolve a DM existente ou cria. Exige amizade **ou** mesa em comum.
- `POST /conversations/groups` `{name, memberIds, tableId?}`: o criador entra sempre; sem duplicados.
- `POST /conversations/:id/leave`: só grupos. Se ninguém sobrar, apaga a conversa e as mensagens.
- `GET /conversations/:id/messages?before=<ms>&limit=50` (mais novas primeiro, paginado).
- `POST /conversations/:id/messages` `{id, text}`: `text` aparado e não vazio (vazio é ignorado com `204`), até 4000 caracteres. `201 Message`. Em conversa de mesa exige `chat.send` e `channelCan(write)` no canal. Resposta inclui `at` carimbado pelo **servidor** (o do cliente é só otimista).
- O cliente marca `synced: false` até o servidor confirmar; no sucesso vira `true`. Se o servidor rejeitar, a mensagem deve aparecer como "não enviada" com opção de reenviar.

### 6.8 Amizades
`Friendship { id, from, to, status: 'pending'|'accepted', at }`.
`POST /friends` `{handleOrId}` devolve um destes resultados (HTTP 200, campo `result`):
- `ok`: pedido criado.
- `accepted`: o outro já tinha me pedido; vira amizade.
- `exists`: já somos amigos ou eu já pedi.
- `self`: era eu mesmo.
- `unknown`: ninguém com esse @handle ou ID.

`POST /friends/:id/respond` `{accept}` (aceitar muda para `accepted`; recusar apaga). `DELETE /friends/:userId` remove a amizade nos dois sentidos.
Busca por `handle` ignora `@` e caixa.

### 6.9 Biblioteca de emojis, sons e recursos
`LibItem { id, kind: 'emoji'|'sound', name, code, uri, glyph, volume, characterId }`, em três donos: **sistema** (autor), **mesa** (`library.manage`), **usuário** (o próprio).
- `code` é o atalho `:code:`, normalizado (`normCode`) e **único dentro da lista do dono**; colisões ganham sufixo (`uniqueCode`).
- Usar (digitar o atalho, tocar o som) exige `emoji.use`/`sounds.use` para itens da mesa e do sistema, e `emoji.personal`/`sounds.personal` para os pessoais. O servidor valida isso ao receber uma mensagem com `:atalho:` ou o evento de som.
- `characterId` limita o emoji ou som aos personagens da mesa.
- `AssetPreset` (token/imagem/objeto de mapa): `POST/DELETE` no sistema (autor) ou na mesa (`table.manage`).

### 6.10 Música da mesa
`tracks[]` e `playlists[]` ficam na mesa; **tudo exige `music.control`**.
- `Track { id, name, artist, album, cover, src: { kind: 'file' } | { kind: 'ambient', preset } }`. Arquivos de áudio vão para mídia (seção 8); hoje ficam no IndexedDB do dispositivo, então o back end passa a hospedá-los. `ambient` (`rain|wind|fire|drone`) é gerada no cliente, sem arquivo.
- Playlist = lista **ordenada** de IDs de faixas da própria mesa. Faixa sem playlist continua na biblioteca; apagar playlist não apaga faixas; apagar faixa a remove de todas as playlists. Ao criar ou adicionar, IDs que não pertencem à mesa e repetidos são ignorados.
- Endpoints: `POST/PATCH/DELETE /tables/:id/tracks`, `POST/PATCH/DELETE /tables/:id/playlists`, `PUT /tables/:id/playlists/:pid/tracks` (lista ordenada), `PUT /tables/:id/playlists/order`.
- Mesas novas ganham as faixas ambientes padrão (`ambientMusic`).

---

## 7. Tempo real

Um WebSocket por sessão: `wss://…/realtime?token=<accessToken>`. Mensagens JSON `{ type, ... }`. Após conectar o cliente envia `subscribe` com os assuntos abertos.

```json
→ { "type": "subscribe", "topics": ["table:t1", "conv:table:t1", "map:t1/c-session", "voice:t1/c-voice"] }
← { "type": "subscribed", "topics": [ ... ] }
```
O servidor só aceita assuntos que o usuário pode ver; os demais retornam `{ "type": "error", "code": "forbidden", "topic": "..." }`. Reconexão com *backoff* exponencial e `resume` por `lastEventId`.

### 7.1 Eventos principais (servidor → cliente)
| Evento | Corpo | Quando |
|---|---|---|
| `entity.changed` | `{ entity, entityId, op, version, data }` | Qualquer entidade visível mudou (equivale a uma linha do `pull`) |
| `message.new` | `Message` | Nova mensagem na conversa |
| `presence` | `{ topic, users: [{ userId, status }] }` | Entrou, saiu, ficou ausente |
| `typing` | `{ conversationId, userId }` | Opcional |
| `dice.rolled` | `DiceRoll + { userId, tableId, hidden? }` | Rolagem compartilhada na sessão |
| `map.patch` | `{ key, ops: [...] , by, rev }` | Alteração do mapa (7.3) |
| `music.state` | `{ tableId, trackId, playlistId, queue, position, playing, by, at }` | Controle da música da chamada |
| `voice.*` | ver seção 9 | Sinalização da chamada |

### 7.2 Dados
Hoje `DiceRoll { id, notation, rolls, modifier, total, at }` fica só no dispositivo. Na mesa, a rolagem deve ser **feita no servidor** (para ser confiável) ou conferida: o cliente manda `{ notation }` e recebe o resultado.
- `POST /tables/:id/rolls` `{ notation, hidden? }` com notação `NdS±M` (`2d6+3`; dados `d4,d6,d8,d10,d12,d20,d100`; até 100 dados por rolagem e `S` até 1000). Resposta `201 DiceRoll`. `422` se inválida.

### 7.3 Mapa ao vivo
Para ver tokens se movendo, o mapa precisa de atualização incremental, não de reenviar o JSON inteiro.
- `ops` possíveis: `token.add|move|update|remove`, `wall.add|remove`, `image.add|update|remove`, `stroke.add|remove`, `bg.set`.
- **Permissões por operação:** `bg.set`, paredes, imagens e desenhos exigem `map.edit`; tokens exigem `map.tokens`. Op sem permissão é rejeitada com `forbidden` e não é transmitida.
- O servidor numera as mudanças (`rev`). O cliente que recebe um `rev` com buraco pede `GET …/map` de novo.
- **Snap em grade** (`bg.snap`) é do cliente; o servidor só guarda o booleano e as coordenadas finais.

### 7.4 Música da chamada
Quem tem `music.control` envia `music.set` `{ trackId?, playlistId?, queue?, playing, position }`; o servidor retransmite `music.state` para todos na sala, com horário do servidor (`at`) para os clientes alinharem a posição. Cada cliente toca localmente (o áudio **não** passa pela chamada).

---

## 8. Mídia (imagens, áudio, capas)

Hoje: imagens vão como `uri` (muitas vezes `data:`), áudio e capas ficam no IndexedDB. No servidor:

- `POST /media` (multipart, campo `file`) → `201 { id, url, kind, size, mime, width?, height?, duration? }`.
- `GET /media/:id` entrega com `Cache-Control` longo e `Content-Type` correto. URLs podem ser assinadas e temporárias para conteúdo de mesa.
- **Limites sugeridos:** imagem 8 MB (`png, jpeg, webp, gif`), áudio 50 MB (`mp3, ogg, wav, m4a, flac`), capa 2 MB. Rejeitar outros tipos com `415 unsupported_media`.
- **Metadados de áudio** (título, artista, álbum, capa) já são lidos no cliente (`music-metadata`). O servidor pode confirmá-los ou extrair de novo e devolver em `Track`.
- Conteúdo de mesa só é servido a membros dessa mesa. Avatares e mídia de itens publicados no marketplace são públicos.
- Apagar a entidade dona (faixa, personagem, mapa) deve liberar o arquivo depois de um período de carência.
- Varredura de vírus e remoção de EXIF em imagens enviadas.

---

## 9. Voz e vídeo

O cliente usa uma interface `VoiceAdapter { join(key), leave(), setMuted, setCamera?, setScreen? }` e uma chave `mesa/canal`. Sem servidor, só funciona em modo local.

Recomendação: **SFU** (LiveKit, mediasoup ou similar) com WebRTC.
- `POST /voice/join` `{ tableId, channelId }` → `200 { url, token, iceServers, participants }`. Exige ser membro com `channelCan(view)` no canal de voz. Falar, abrir câmera e compartilhar tela exigem `voice.speak`; sem isso o token é emitido **somente para escuta**.
- Eventos de sala: `voice.joined`, `voice.left`, `voice.state` `{ userId, muted, deafened, camera, screen, speaking }`. A interface mostra ícone de mudo/ensurdecido/câmera por pessoa, então esse estado tem de chegar a todos.
- Mudo e ensurdecer são locais (`deafened` também silencia você). Ensurdecer implica mudo.
- Moderação (opcional): quem tem `members.manage` pode silenciar ou expulsar da sala (`POST /voice/:room/mute|kick`).
- Cancelamento de ruído é do cliente (restrições do navegador); o servidor **não** processa áudio.
- Efeitos sonoros da chamada (entrar, sair, mudo etc.) são sintetizados no cliente, sem arquivos nem tráfego.
- Chamadas em DM e grupo usam o mesmo mecanismo com sala `dm:<conversationId>`; o convite aparece como evento `call.incoming` `{ conversationId, from }` com estados `ringing → accepted|declined|missed`.

---

## 10. Marketplace

Aba "Explorar". Duas coleções públicas: fichas (`SavedSheet.published`) e mapas (`SavedMap.published`); sistemas também têm `published`.

- `GET /market/sheets`, `GET /market/maps`, `GET /market/systems`.
  - Filtros: `q` (nome, resumo, tags), `tags` (lista), `systemId`, `author`, `sort` (`recent | name | popular`), `page`, `limit` (padrão 24).
  - Resposta: `{ items: [{ id, name, summary, tags, authorId, authorName, updatedAt, fieldCount, imports }], total, nextPage }`. `fieldCount` é `countFields(template)`; `imports` conta importações.
  - Itens do próprio usuário aparecem normalmente, marcados `mine: true`.
- Publicar: `PATCH` com `published: true` e `summary`/`tags`. Despublicar não afeta cópias já importadas.
- Importar: `POST /sheets/:id/import` e `POST /maps/:id/import`. A cópia é **independente**: nome igual, dono novo, `published` desligado, sem `summary`/`tags`, template/dados copiados em profundidade.
- Moderação: `POST /market/:entity/:id/report` `{reason}`; painel interno para remover itens.

---

## 11. Limites e segurança

| Item | Limite sugerido |
|---|---|
| Mensagem de chat | 4000 caracteres, 20 mensagens / 10 s por usuário |
| Nome de mesa / sistema / personagem | 80 caracteres |
| Descrição / resumo / bio | 2000 caracteres |
| Nota | 200 KB |
| Página de wiki | 500 KB |
| Ficha (`template`) | 1 MB, 500 itens |
| Mapa | 5 MB, 5000 objetos |
| Mesas por usuário | 100; membros por mesa: 100 |
| Tentativas de login | 5 / 15 min por conta e IP |

- HTTPS obrigatório; CORS restrito às origens do web e do app desktop (`app://`).
- Rate limit por IP e por usuário em todas as rotas de escrita.
- Registro de auditoria para ações de mestre (remover membro, trocar cargos, apagar mesa).
- Nunca registrar senha, token ou conteúdo de nota em logs.
- Autorização **por recurso** em todas as leituras: não vazar existência de mesas, canais ocultos, NPCs ou rascunhos de wiki.

---

## 12. Dados e migração

- O cliente persiste com `version: 15` e uma função `migrate` encadeada. O servidor deve ter o próprio versionamento de esquema; ao receber dados antigos de clientes defasados (`POST /sync/push` com `clientSchema` no cabeçalho `X-Client-Schema`), responder `426 upgrade_required` se for incompatível.
- **Importação inicial:** um endpoint `POST /import/local` recebe o JSON persistido de um usuário que já usava o app offline (suas mesas como mestre, personagens, notas, fichas, mapas, sistemas) e cria tudo em lote, remapeando IDs que colidirem e devolvendo o mapa `{ oldId: newId }`.
- Dados de demonstração (`seed.ts`, `resetDemo`, `switchUser`) não vão para produção. Os modelos da comunidade (ficha "D&D ilustrada", mapas de exemplo) viram **dados iniciais do marketplace** com autor "T&D".
- Deve ser possível `GET /me/export` completo e `DELETE /me` com remoção real dos dados e da mídia (LGPD).

---

## 13. Sugestão de stack e ordem de entrega

**Stack:** Node + TypeScript (Fastify ou NestJS), PostgreSQL (JSONB para `template`, `MapData` e `values`), Redis (presença, pub/sub do WebSocket, rate limit), S3 compatível (mídia), LiveKit (voz), tipos compartilhados importando `@td/core`.

**Ordem:**
1. Auth + `/me` + sync push/pull de usuário, mesas, membros, cargos.
2. Permissões no servidor + canais/categorias + convites.
3. Sistemas, fichas, personagens, notas, wiki, calendário.
4. Chat (REST + WebSocket), amizades, DMs e grupos.
5. Mídia + marketplace + biblioteca de emojis/sons + música.
6. Mapa ao vivo + rolagem de dados no servidor.
7. Voz e vídeo, chamadas em DM/grupo.
8. Importação do estado local, exportação e exclusão de conta.

---

## 14. Mudanças necessárias no cliente (para quem for ligar o servidor)

1. `SyncAdapter.push` passa a receber o conteúdo (`SyncOp.data`) e devolver resultados por operação; tratar `rejected` desfazendo a mudança local.
2. Implementar `pull`/`entity.changed` aplicando no `useApp` sem gerar novo item na fila.
3. `flushOutbox` hoje marca **todas** as mensagens como `synced: true`; deve marcar só as confirmadas.
4. Trocar `switchUser`/`createUser`/`resetDemo` pelo fluxo de login real; `meId` vem do token.
5. Armazenar mídia no servidor em vez de `data:` e IndexedDB (mantendo cache local para o modo offline).
6. `setVoiceAdapter` com a implementação do SFU; `setSyncAdapter` com a do HTTP.
