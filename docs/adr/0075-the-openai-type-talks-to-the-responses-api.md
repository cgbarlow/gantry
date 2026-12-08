# The OpenAI type talks to the Responses API, falling back to Chat Completions

Tickets #379 and #380, from #376. Supersedes item 9 of the #244 decisions ("OpenAI type uses Chat Completions only"), which answered the question #241 raised. Amends ADR-0061 (AI Providers belong to the browser) only in which endpoint an OpenAI-type AI Provider is called at. Decided by the product owner on 2026-12-08.

#244 chose Chat Completions for every OpenAI-style AI Provider, the OpenAI type included, so Gantry had two wire formats (Anthropic Messages and Chat Completions) rather than three. #241's research had already noted that OpenAI's newer models want the Responses API, and #244 accepted the cost: "GPT-6 and later use the text fallback for question cards."

User testing (#376) found that cost was larger than a fallback. On Azure AI Foundry, gpt-6.1-sol refuses Chat Completions requests that carry function tools together with a reasoning effort, and says to use `/v1/responses` or set the effort to `none`. With a reasoning effort set, Test connection chose the text fallback, which is less reliable for every tool the interview uses (drafts, the decisions log, catalogue and repository reads), not only for question cards. An AI Provider tested before the effort was set failed every turn. #378 fixed both by sending such a request again with reasoning effort `none`: the interview works, but without the reasoning the architect asked for.

**The OpenAI type talks to the Responses API.** Every request from an AI Provider of type OpenAI goes to `<address>/responses`: the system text as `instructions`, the conversation as `input` items (user and assistant messages, `function_call` and `function_call_output` items for tool calls and their results, `input_image` and `input_file` for pictures and PDFs), function tools in the Responses shape, the reasoning effort as `reasoning: { effort }`, and the output limit as `max_output_tokens`. The stream is parsed from the Responses events into the same internal events as the other two formats, so nothing above the adapter changes. GPT-6 and later get native tool calls and reasoning together.

**`store: false`.** The Responses API can keep a conversation on the AI Provider's side and continue it by id. Gantry doesn't use that: every request carries the whole conversation, as it does on Chat Completions and on Anthropic, and asks the AI Provider to keep nothing. This keeps the interview's history in the browser, where ADR-0061 put the key, and keeps compaction (ADR-0073) and resuming a session working the same way on every format. Reasoning items are not sent back between turns, which costs the model its earlier reasoning but not its earlier answers.

**Function tools are not strict.** The Responses API holds a function's arguments to its schema strictly unless `strict: false` is sent; Gantry's tool schemas have optional properties, so it sends `strict: false`, matching Chat Completions. A model's refusal (`refusal` content) is shown as its reply, not dropped.

**What the Responses API doesn't take.** Frequency and presence penalties and stop sequences are not part of it, so an OpenAI-type AI Provider no longer sends them. Temperature is still left out when a reasoning effort is set, as before.

**Falling back to Chat Completions.** An address set up with the OpenAI type might not offer the Responses API: an older OpenAI-compatible gateway, or an Azure deployment on an older API version. A 404, 405 or 501 from `/responses`, or a 400 that names the operation as unsupported (Azure AI Foundry's answer for a model or deployment without it), sends the same request to Chat Completions. Once Chat Completions answers, the model is remembered in this browser (type, address and model, never the key), the same way refused sampling settings are (#341), so later requests go straight there. A 404 from both is the model's, not the API's, and is reported and not remembered. On that path #378's retry still applies, and only there: a model remembered by #378 as refusing tools with a reasoning effort on Chat Completions keeps its reasoning on the Responses API.

**Only the OpenAI type.** OpenRouter, Ollama, LM Studio and custom endpoints keep Chat Completions, which is what they speak. Anthropic keeps Messages.

## Considered options

- **Keep Chat Completions, with #378's retry.** Smallest change, and it keeps the interview working, but a model that refuses tools with a reasoning effort runs every tool call without the reasoning the architect chose. Kept as the fallback path only.
- **Never send a reasoning effort with tools.** Simpler still, but it takes reasoning away from every model that handles both, to fix the ones that don't.
- **The Responses API with `store: true` and `previous_response_id`.** Sends less per request, but keeps the conversation on the AI Provider's side, outside the browser, and ties a session to one AI Provider's stored state, which breaks switching AI Provider mid-session, compaction and resuming. Rejected.
- **The Responses API, `store: false`, with a fallback (chosen).** Reasoning and tools together for GPT-6 and later, the same history model as the other formats, and no setting for the architect.

## Consequences

- Three wire formats instead of two, each with its own request builder and stream parser behind one interface in `web/lib/aiAdapters.js`, chosen per request by `requestFormat`: `anthropic`, `chat-completions` or `responses`.
- An architect whose OpenAI-type AI Provider used frequency or presence penalties or stop sequences loses them. They were rarely set and the Responses API has no equivalent.
- A model tested as text fallback because of #376 moves to native question cards once Test connection is pressed again.
