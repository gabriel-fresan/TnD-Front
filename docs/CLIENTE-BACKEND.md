# Contrato do backend para o cliente

Resumo do que o app (web, celular e desktop) consome do backend Go (`T&D_Back_go`), informado pela sessão do backend em 24/11/2026 a partir do código. A referência completa continua em `API.md` e `BACKEND.md`.

## Rodar localmente
- `docker compose up --build` na pasta `T&D_Back_go` (Postgres + servidor; o schema é aplicado sozinho com `AUTO_MIGRATE=true`). API em `http://localhost:8443`, WebSocket em `ws://localhost:8443/realtime`.
- O `JWT_SECRET` de desenvolvimento já vem no compose (sobrescreva pela variável `JWT_SECRET`).
- Voz (opcional): `docker compose --profile voice up --build` sobe um LiveKit de desenvolvimento; suba o app com `LIVEKIT_URL=ws://localhost:7880`, `LIVEKIT_API_KEY=devkey`, `LIVEKIT_API_SECRET=secret`. Sem isso, `/voice/join` responde 503.
- O compose já publica o catálogo oficial do Explorar (`SEED_MARKET`). Fora dele: `go run ./cmd/seed`.
- O `docker compose up` ainda não foi executado de verdade (o Docker estava parado); o servidor foi validado direto contra um Postgres vazio.
- Fora do Docker: `make run` (precisa de `DATABASE_URL` e `JWT_SECRET`).

## Autenticação (JSON, sem cookie)
| Rota | Corpo | Resposta |
|---|---|---|
| `POST /auth/register` | `{name, email, password, handle?}` | 201 `{user, accessToken, refreshToken}` |
| `POST /auth/login` | `{email, password}` | 200 `{user, accessToken, refreshToken}` |
| `POST /auth/refresh` | `{refreshToken}` | 200 `{accessToken, refreshToken}` (rotativo: guardar o novo) |
| `POST /auth/logout` | `{refreshToken}` | — |

- Access vale 15 min; refresh, 30 dias. `meId` = `user.id` (também é o `sub` do JWT). `GET /me` devolve o perfil.
- Cabeçalhos: `Authorization: Bearer <accessToken>` e `X-Client-Schema: <versão persistida>` (mínimo 16; abaixo disso escritas dão 426).
- Erros: `{error: {code, message, details?}}` com `unauthenticated`, `forbidden`, `not_found`, `conflict`, `validation` (422), `rate_limited`, `payload_too_large`, `upgrade_required` (426).

## Sincronização
**Push** `POST /sync/push {ops: [{opId, entity, entityId, op: "upsert"|"delete", at, baseVersion?, data?}]}` (até 100) → `{results, serverTime}`, na mesma ordem.
- `applied {version}`: gravado; guardar a versão.
- `rejected {code, message}`: desfazer a mudança local. Códigos: `validation`, `forbidden`, `too_large`, `not_supported`, `rate_limited`, `unknown_entity`, `use_rest`, `server_error` (transitório: reenviar o mesmo `opId`).
- `conflict {version, server}`: mesclar com `server` e reenviar com `baseVersion = version`. Sem `server`: a entidade foi apagada em outro aparelho.
- Por push: `note`, `character`, `event`, `page`, `sheet`, `map`, `message` (`data` = snapshot completo; `delete` sem `data`). Mensagens: id do cliente, idempotente; o servidor carimba `at`; marcar `synced` só as `applied`.
- Só por REST (respondem `use_rest`): `table`, `system`, `user`, `credential`, `conversation`, `friendship`.

**Pull** `GET /sync/pull?since=<serverTime>&cursor=<cursor>` → `{changes: [{entity, entityId, op, version, data?}], serverTime, hasMore, cursor?}`. Cobre `note`, `character`, `event`, `page`, `sheet`, `map`.

## Tempo real
- `ws://host/realtime?token=<accessToken>&peerId=<opcional>`.
- `{type: "subscribe", topics: ["table:<id>", "conv:<id>", "map:<mesa>/<canal>", "voice:<mesa>/<canal>", "dm:<id>"]}` → `{type: "subscribed", topics}`; recusas: `{type: "error", code: "forbidden"|"invalid_topic"|"too_many_topics", topic}`; perda de acesso: `access_revoked`. Também `unsubscribe`.
- `entity.changed {eventId, entity, entityId, op, version, data?}`: guardar o maior `eventId`; ao reconectar enviar `{type: "resume", lastEventId}` (o servidor reenvia até 200 ou manda `resync` → fazer pull). Aplicar sem gerar item na outbox.
- Outros: `message.new`, `presence`, `typing`, `dice.rolled`, `map.patch`/`map.replaced`, `music.state`, `voice.*`, `call.incoming`, `call.state`.

## Itens combinados (24/11)
O backend é autocontido (sem dependências novas, roda só com Docker Compose).
1. **Sair ou ser removido de uma mesa:** o pull (e o `entity.changed` dos aparelhos conectados) traz `{entity, entityId, op: "delete", version}` para cada personagem, evento e página daquela mesa. Remover localmente sem gerar outbox; apagar um id desconhecido é inofensivo. As notas da pessoa ficam.
2. **Multi-instância sem Redis:** pelo Postgres. Sem mudança de contrato. Se uma instância cair, quem estava numa sala de voz dela recebe `voice.left` com `reason: "timeout"` após ~45 s.
3. **`event.reminder`:** chega por pessoa (sem subscribe), em todos os aparelhos conectados, no início da ocorrência menos `reminderMin`: `{type: "event.reminder", eventId, tableId, title, start, occurrence, reminderMin}`. `occurrence` é a mesma chave do RSVP; quem respondeu "não" não recebe; `reminderMin: 0` avisa no início; sem `reminderMin` não há aviso. Não há reenvio para quem estava offline: para avisar com o app fechado, agendar notificação local no cliente.
4. **S3:** cortado. Mídia fica em disco; `/media` e as URLs assinadas não mudam.
