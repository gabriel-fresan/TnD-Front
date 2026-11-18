# T&D — Lista de endpoints (entrada → saída)

Complementa o [BACKEND.md](BACKEND.md), onde estão as regras de cada caso.
Convenções: JSON em `camelCase`; ids gerados pelo cliente; datas em ms (epoch). Salvo onde indicado, toda rota exige `Authorization: Bearer <accessToken>`.
Tipos (`User`, `Table`, `Character`…) estão em `packages/core/src/types.ts`.
Erro padrão em qualquer rota: `{ "error": { "code", "message", "details?" } }` com 401 `unauthenticated`, 403 `forbidden`, 404 `not_found`, 409 `conflict`, 413 `payload_too_large`, 422 `validation`, 429 `rate_limited`.

## 1. Autenticação e conta

| Endpoint | Entrada | Saída |
|---|---|---|
| `POST /auth/register` (público) | `{ name, email, password, handle? }` | 201 `{ user, accessToken, refreshToken }`; 409 `email_taken`/`handle_taken`; 422 `weak_password`/`invalid_handle` |
| `POST /auth/login` (público) | `{ email, password }` | 200 `{ user, accessToken, refreshToken }`; 401 `invalid_credentials`; 429 |
| `POST /auth/refresh` (público) | `{ refreshToken }` | 200 `{ accessToken, refreshToken }`; 401 |
| `POST /auth/logout` | `{ refreshToken }` | 204 |
| `GET /me` | — | 200 `User` (sem credencial) |
| `PATCH /me` | `{ name?, displayName?, pronouns?, bio?, timezone?, avatarColor?, avatarUri? }` | 200 `User` |
| `PUT /me/email` | `{ email, password }` | 200 `User`; 409 `email_taken` |
| `PUT /me/password` | `{ current, next }` | 204; 401 `wrong_password`; 422 `weak_password` (mín. 8) |
| `PUT /me/handle` | `{ handle }` | 200 `{ handle }`; 409 `taken`; 422 `invalid` (mín. 3) |
| `GET /me/export` | — | 200 `{ app, version, exportedAt, profile, tables, characters, notes, systems, events }` |
| `DELETE /me` | `{ password }` | 204 (apaga mesas em que é mestre, DMs, sai das demais) |

## 2. Sincronização

| Endpoint | Entrada | Saída |
|---|---|---|
| `POST /sync/push` | `{ ops: [{ opId, entity, entityId, op: 'upsert'\|'delete', at, baseVersion?, data? }] }` | 200 `{ results: [{ opId, status: 'applied'\|'rejected'\|'conflict', version?, code?, message?, server? }], serverTime }` |
| `GET /sync/pull?since=&cursor=` | query | 200 `{ changes: [{ entity, entityId, op, version, data }], serverTime, hasMore, cursor? }` |
| `POST /import/local` | JSON persistido do app offline | 200 `{ idMap: { [oldId]: newId }, counts }` |

## 3. Mesas, membros e cargos

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /tables` | — | 200 `{ tables: Table[], invites: [{ tableId, tableName, from }] }` |
| `POST /tables` | `{ id?, name, description, systemId }` | 201 `Table` |
| `GET /tables/:id` | — | 200 `Table`; 404 se não for membro |
| `PATCH /tables/:id` | `{ name?, description?, color?, banner? }` (`table.manage`) | 200 `Table` |
| `PUT /tables/:id/system` | `{ systemId }` (`table.manage`) | 200 `Table` |
| `POST /tables/join` | `{ code }` | 200 `Table`; 404 `invalid_code` |
| `POST /tables/:id/invites` | `{ userId }` (`members.invite`) | 204 |
| `POST /tables/:id/invites/respond` | `{ accept }` | 200 `Table` (aceitou) ou 204 |
| `DELETE /tables/:id/members/:userId` | — (`members.manage`, ou o próprio usuário) | 204; o mestre não sai |
| `PUT /tables/:id/members/:userId/roles` | `{ roleIds }` (`members.manage`) | 200 `Member` |
| `POST /tables/:id/roles` | `{ name }` (`members.manage`) | 201 `RoleDef` |
| `PATCH /tables/:id/roles/:roleId` | `{ name?, color?, permissions? }` | 200 `RoleDef`; cargo `locked` não muda |
| `DELETE /tables/:id/roles/:roleId` | — | 204; membros sem cargo viram Jogador |
| `PUT /tables/:id/roles/order` | `{ ids }` | 200 `RoleDef[]` |
| `POST /tables/:id/pin` | `{ pinned }` | 204 |

## 4. Canais e categorias

| Endpoint | Entrada | Saída |
|---|---|---|
| `POST /tables/:id/categories` | `{ id?, name }` (`channels.manage`) | 201 `Category` |
| `PATCH /tables/:id/categories/:cid` | `{ name?, hidden?, hiddenFrom? }` | 200 `Category` |
| `DELETE /tables/:id/categories/:cid` | — | 204; canais migram para a 1ª categoria |
| `PUT /tables/:id/categories/order` | `{ ids }` | 200 `Category[]` |
| `POST /tables/:id/channels` | `{ id?, categoryId, kind, name }` | 201 `Channel` |
| `PATCH /tables/:id/channels/:chId` | `{ name?, description?, hidden?, hiddenFrom?, access?, categoryId? }` | 200 `Channel` |
| `DELETE /tables/:id/channels/:chId` | — | 204 |
| `PUT /tables/:id/channels/order` | `{ items: [{ id, categoryId }] }` | 200 `Channel[]` |

## 5. Sistemas e fichas

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /systems?q=&tags=&author=` | query | 200 `System[]` (publicados + meus) |
| `POST /systems` | `{ id?, name, summary }` | 201 `System` |
| `PATCH /systems/:id` | `{ name?, summary?, published?, tags? }` (autor) | 200 `System` |
| `PUT /systems/:id/template` | `SheetTemplate` | 200 `System`; 422 se inválido |
| `POST /systems/:id/sheets` | `{ name, kind: 'type'\|'expansion', fromSheetId? }` | 201 `SystemSheet` |
| `PATCH /systems/:id/sheets/:sid` | `{ name?, kind?, description?, template? }` | 200 `SystemSheet` |
| `DELETE /systems/:id/sheets/:sid` | — | 204 |
| `POST /systems/:id/assets` · `DELETE …/assets/:aid` | `AssetPreset` sem id · — | 201 `AssetPreset` · 204 |
| `POST /systems/:id/library` · `PATCH/DELETE …/library/:iid` | `{ kind, name, code?, uri, glyph?, volume? }` · `{ name?, code?, volume?, characterId? }` · — | 201 `LibItem` · 200 `LibItem` · 204 |
| `GET /sheets` | — | 200 `SavedSheet[]` (minhas) |
| `POST /sheets` | `{ id?, name, fromSystemId? }` | 201 `SavedSheet` |
| `PATCH /sheets/:id` | `{ name?, template?, published?, summary?, tags? }` | 200 `SavedSheet` |
| `DELETE /sheets/:id` | — | 204; personagens ficam com `sheetId: null` |
| `POST /sheets/:id/import` | — | 201 `SavedSheet` (cópia); 404 se não publicada |

## 6. Personagens

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /characters?tableId=` | query | 200 `Character[]` |
| `POST /characters` | `{ id?, name, kind: 'pc'\|'npc'\|'monster', tableId, systemId, channelId?, sheetId?, variantId? }` | 201 `Character` (com `values` pré-preenchidos); 403 sem `chars.create`/`npcs.manage` |
| `PATCH /characters/:id` | `{ name?, channelId?, sheetId?, variantId?, expansionIds? }` | 200 `Character` |
| `PUT /characters/:id/values/:key` | `{ value: string\|number\|boolean }` | 200 `Character`; 403 campo `locked`; 422 campo com fórmula |
| `PUT /characters/:id/texts/:itemId` | `{ text }` | 200 `Character` |
| `DELETE /characters/:id` | — | 204 |

## 7. Notas

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /notes?tableId=` | query | 200 `Note[]` (só do dono) |
| `POST /notes` | `{ id?, tableId, channelId?, title, body, folder?, tags?, color? }` | 201 `Note` |
| `PATCH /notes/:id` | `{ title?, body?, folder?, tags?, color?, pinned? }` | 200 `Note` |
| `PUT /notes/order` | `{ ids }` | 200 `Note[]` |
| `DELETE /notes/:id` | — | 204 |

## 8. Wiki

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /wiki/pages?scopeKind=&scopeId=&ch=` | query | 200 `WikiPage[]` (publicadas + minhas; `pending` só com `wiki.review`) |
| `POST /wiki/pages` | `{ id?, scope: { kind, id, ch? }, title, body, folder? }` | 201/200 `WikiPage` com `status: 'published'` ou `'pending'`; 403 sem permissão |
| `POST /wiki/pages/:id/review` | `{ approve }` (`wiki.review`) | 200 `WikiPage` |
| `DELETE /wiki/pages/:id` | — | 204 |

## 9. Calendário

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /tables/:id/events` | — | 200 `CalEvent[]` (só os do meu público) |
| `POST /tables/:id/events` | `{ id?, channelId, title, description, where?, start, durationMin, audience, recurrence?, reminderMin }` (`sessions.schedule`) | 201 `CalEvent` |
| `PATCH /events/:id` | mesmos campos | 200 `CalEvent` |
| `DELETE /events/:id` | — | 204 |
| `PUT /events/:id/rsvp` | `{ occurrence, rsvp: 'yes'\|'no'\|'maybe'\|null }` | 200 `CalEvent` |

## 10. Mapas

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /maps` | — | 200 `SavedMap[]` (minha biblioteca) |
| `POST /maps` | `{ id?, name, systemId, fromKey? }` | 201 `SavedMap` |
| `PATCH /maps/:id` | `{ name?, systemId?, published?, summary?, tags? }` | 200 `SavedMap` |
| `DELETE /maps/:id` | — | 204 |
| `GET /maps/:id/data` · `PUT /maps/:id/data` | — · `MapData` | 200 `MapData` · 200 `MapData` (≤ 5 MB) |
| `POST /maps/:id/import` | — | 201 `SavedMap` (cópia); 404 se não publicado |
| `GET /tables/:id/channels/:chId/map` | — | 200 `{ data: MapData, rev }` |
| `PUT /tables/:id/channels/:chId/map` | `MapData` (`map.edit`) | 200 `{ rev }` |
| `POST /tables/:id/channels/:chId/map/copy` | `{ fromMapId }` | 200 `{ rev }` |

## 11. Conversas, mensagens e amigos

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /conversations` | — | 200 `Conversation[]` |
| `POST /conversations/dm` | `{ userId }` | 200 `Conversation` (existente ou nova); 403 sem amizade/mesa em comum |
| `POST /conversations/groups` | `{ id?, name, memberIds, tableId? }` | 201 `Conversation` |
| `POST /conversations/:id/leave` | — | 204 (grupo vazio é apagado) |
| `GET /conversations/:id/messages?before=&limit=50` | query | 200 `{ messages: Message[], hasMore }` |
| `POST /conversations/:id/messages` | `{ id, text }` (≤ 4000) | 201 `Message` com `at` do servidor; 204 se vazio; 403 sem `chat.send`/escrita no canal |
| `GET /friends` | — | 200 `{ friends, incoming, outgoing }` |
| `POST /friends` | `{ handleOrId }` | 200 `{ result: 'ok'\|'accepted'\|'exists'\|'self'\|'unknown' }` |
| `POST /friends/:id/respond` | `{ accept }` | 204 |
| `DELETE /friends/:userId` | — | 204 |
| `GET /users/search?q=` | query | 200 `[{ id, name, handle, avatarUri, avatarColor }]` |

## 12. Biblioteca da mesa, recursos e música

| Endpoint | Entrada | Saída |
|---|---|---|
| `POST /tables/:id/library` | `{ kind, name, code?, uri, glyph?, volume? }` (`library.manage`) | 201 `LibItem` (`code` único, com sufixo se colidir) |
| `PATCH /tables/:id/library/:iid` · `DELETE` | `{ name?, code?, volume?, characterId? }` · — | 200 `LibItem` · 204 |
| `POST /me/library` · `PATCH/DELETE /me/library/:iid` | igual | igual (itens pessoais) |
| `POST /tables/:id/assets` · `DELETE …/assets/:aid` | `AssetPreset` sem id · — | 201 · 204 |
| `POST /tables/:id/tracks` | `{ id?, name, artist?, album?, cover?, src, playlistId? }` (`music.control`) | 201 `Track` |
| `PATCH /tables/:id/tracks/:tid` · `DELETE` | `{ name?, artist?, album? }` · — | 200 `Track` · 204 (sai das playlists) |
| `POST /tables/:id/playlists` | `{ id?, name, trackIds? }` | 201 `Playlist` (ignora ids estranhos) |
| `PATCH /tables/:id/playlists/:pid` · `DELETE` | `{ name? }` · — | 200 `Playlist` · 204 (faixas ficam) |
| `PUT /tables/:id/playlists/:pid/tracks` | `{ trackIds }` ordenada | 200 `Playlist` |
| `PUT /tables/:id/playlists/order` | `{ ids }` | 200 `Playlist[]` |

## 13. Dados e mídia

| Endpoint | Entrada | Saída |
|---|---|---|
| `POST /tables/:id/rolls` | `{ notation: '2d6+3', hidden? }` | 201 `DiceRoll`; 422 notação inválida |
| `POST /media` | multipart `file` | 201 `{ id, url, kind, size, mime, width?, height?, duration? }`; 413; 415 |
| `GET /media/:id` | — | 200 binário com `Content-Type` e cache |
| `DELETE /media/:id` | — | 204 |

## 14. Voz e chamadas

| Endpoint | Entrada | Saída |
|---|---|---|
| `POST /voice/join` | `{ tableId, channelId }` ou `{ conversationId }` | 200 `{ url, token, iceServers, participants, canSpeak }` |
| `POST /voice/leave` | `{ room }` | 204 |
| `POST /voice/:room/mute` · `/kick` | `{ userId }` (`members.manage`) | 204 |
| `POST /calls` | `{ conversationId }` | 201 `{ callId, room }`; evento `call.incoming` ao outro lado |
| `POST /calls/:id/respond` | `{ accept }` | 200 `{ room }` ou 204 |

## 15. Marketplace

| Endpoint | Entrada | Saída |
|---|---|---|
| `GET /market/sheets` · `/maps` · `/systems` | `?q=&tags=&systemId=&author=&sort=recent\|name\|popular&page=&limit=24` | 200 `{ items: [{ id, name, summary, tags, authorId, authorName, updatedAt, fieldCount, imports, mine }], total, nextPage }` |
| `POST /market/:entity/:id/report` | `{ reason }` | 204 |

## 16. Tempo real (WebSocket `wss://…/realtime?token=`)

| Mensagem | Direção | Conteúdo |
|---|---|---|
| `subscribe` | cliente → servidor | `{ type, topics: ['table:<id>', 'conv:<id>', 'map:<tableId>/<chId>', 'voice:<tableId>/<chId>'] }` |
| `subscribed` / `error` | servidor → cliente | `{ topics }` / `{ code, topic }` |
| `entity.changed` | servidor → cliente | `{ entity, entityId, op, version, data }` |
| `message.new` | servidor → cliente | `Message` |
| `presence` | servidor → cliente | `{ topic, users: [{ userId, status }] }` |
| `dice.rolled` | servidor → cliente | `DiceRoll & { userId, tableId, hidden? }` |
| `map.patch` | cliente ⇄ servidor | `{ key, ops, by, rev }` (`token.add/move/update/remove`, `wall.add/remove`, `image.*`, `stroke.*`, `bg.set`) |
| `music.set` → `music.state` | cliente → servidor → todos | `{ trackId?, playlistId?, queue?, playing, position }` → mesmo + `{ by, at }` (`music.control`) |
| `voice.state` | servidor → cliente | `{ userId, muted, deafened, camera, screen, speaking }` |
| `call.incoming` | servidor → cliente | `{ callId, conversationId, from }` |
