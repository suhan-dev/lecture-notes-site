# The question window

"질문" on every lecture page opens it. The question goes to a model together with the section being read, the sections it builds on and those the question names ("1.2절", "(1.3)", a title); never the whole lecture. Each answer shows its tokens and cost. Conversations belong to one account and nobody else can read them.

## Keys

| Who | Where the key is | Used by |
|---|---|---|
| owner | Cloudflare secret `ANTHROPIC_API_KEY` and/or `OPENAI_API_KEY` | the owner alone |
| guest | types it under 설정, 질문; stored encrypted, never shown again | that guest alone |
| guest without a key | the owner writes a number of questions a day beside the guest's name (설정, 초대) | that guest, up to the number |

Without any key everything else on the site works.

Owner's key, once. **The person types it; never ask for it in the chat, never read it, never write it into a file.**
1. They make a key at https://platform.claude.com/settings/keys (or https://platform.openai.com/api-keys) and set a monthly limit there. This is paid use, apart from a Claude or ChatGPT subscription.
2. Cloudflare, Workers & Pages, the project, Settings, Variables and Secrets, Production, Add: type **Secret**, name exactly as above, value pasted by the person, Save.
3. Deployments, newest one, Retry deployment (a secret counts from the next deployment).
4. 설정, 질문: choose the model. Ask one short question on a lecture page.

Guests' keys are locked with `KEYS_SECRET` if that secret exists, else with the owner's key: whoever changes that one makes guests enter their keys again.

## Models

`MODELS` in `engine/server/ai.js`: id, name, provider, price per million tokens. The first one with a key is the default. Before you change it look the ids and prices up at platform.claude.com/docs and developers.openai.com, not from memory.

## Errors the window shows

| Text | Do |
|---|---|
| 쓸 수 있는 API 키가 없습니다 | no key for this account, or no deployment since the secret was added |
| 이 키를 받지 않습니다 | key deleted or mistyped: enter it again |
| 잔액이나 한도가 부족합니다 | billing page of the provider |
| 서버의 위치 때문에 | the provider refuses some countries' data centres: ask again or take the other provider |
