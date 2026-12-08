// #278 (parent #238, docs/adr/0061): the wire formats the AI client speaks, normalised to one internal stream. Anthropic Messages is one; OpenAI Chat Completions is another, and OpenRouter, Ollama, LM Studio and custom endpoints all use it. #379 (docs/adr/0075): the OpenAI type talks to OpenAI's Responses API, the third, falling back to Chat Completions where an address doesn't offer it (the AI client decides which, see `requestFormat`).
//
// Everything here is pure: a request builder per format, an incremental Server-Sent-Events reader, and a
// stream parser per format. The unit tests run them against recorded streams, split at awkward places.
//
// The internal conversation, whichever AI Provider it goes to:
//   { role: 'user', text, images?: [{ mediaType, data }], documents?: [{ mediaType, filename, data }] }
//                                                                          `data` is base64; a document is a PDF (#292)
//   { role: 'assistant', text?, toolCalls?: [{ id, name, input }] }
//   { role: 'tool', toolCallId, name?, content, isError? }                 the result of one tool call
// The internal stream the parsers produce:
//   { type: 'text', text }                        a piece of the reply
//   { type: 'tool-start', id, name }              a tool call has begun (before its arguments are complete)
//   { type: 'tool-call', id, name, input }        a tool call is complete; `input` is null and `invalid` says why
//                                                 when the arguments were not valid JSON
//   { type: 'usage', inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens }
//                                                 #294: `inputTokens` is always ALL the input of the request, cached or not
//                                                 (OpenAI reports it that way; Anthropic reports the uncached part apart, so the
//                                                 parser adds the cache reads and writes back), so the share read from cache is
//                                                 `cacheReadTokens / inputTokens` whichever AI Provider answered
//   { type: 'done', stopReason }
import { classifyFailure, DEFAULT_MAX_TOKENS } from './aiProviders.js'

function trimSlash(address) {
  return address.trim().replace(/\/+$/, '')
}

function stripSuffix(address, ...suffixes) {
  let out = trimSlash(address)
  for (const suffix of suffixes) {
    if (out.toLowerCase().endsWith(suffix)) {
      out = out.slice(0, -suffix.length)
      break
    }
  }
  return out
}

/** Which wire family a type speaks: 'anthropic', or 'openai' for Chat Completions and everything OpenAI-style. */
export function wireFormat(type) {
  return type === 'anthropic' ? 'anthropic' : 'openai'
}

/**
 * #379, #380 (docs/adr/0075): the format a request goes in: 'anthropic', 'responses' (OpenAI's Responses API) or 'chat-completions'. The OpenAI type uses the Responses API, tools and all, unless `chatCompletions` says this model's address doesn't offer it.
 */
export function requestFormat(provider, { chatCompletions = false } = {}) {
  if (provider.type === 'anthropic') return 'anthropic'
  return provider.type === 'openai' && !chatCompletions ? 'responses' : 'chat-completions'
}

function set(body, key, value) {
  if (value !== null && value !== undefined && value !== '') body[key] = value
}

// ---------- requests ----------

function anthropicMessages(messages) {
  const wire = []
  const lastIsToolResults = () => {
    const last = wire[wire.length - 1]
    return last && last.role === 'user' && Array.isArray(last.content) && last.content.length > 0 && last.content.every((b) => b.type === 'tool_result')
  }
  for (const m of messages) {
    if (m.role === 'user') {
      const blocks = [
        ...(m.images ?? []).map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.mediaType, data: i.data } })),
        ...(m.documents ?? []).map((d) => ({ type: 'document', title: d.filename, source: { type: 'base64', media_type: d.mediaType, data: d.data } })),
        { type: 'text', text: m.text ?? '' },
      ]
      const content = blocks.length === 1 ? m.text ?? '' : blocks
      if (lastIsToolResults()) {
        // Tool results and the next thing the architect says are one user turn on this wire format.
        wire[wire.length - 1].content.push(...blocks)
      } else {
        wire.push({ role: 'user', content })
      }
    } else if (m.role === 'assistant') {
      const blocks = []
      if (m.text) blocks.push({ type: 'text', text: m.text })
      for (const call of m.toolCalls ?? []) blocks.push({ type: 'tool_use', id: call.id, name: call.name, input: call.input ?? {} })
      wire.push({ role: 'assistant', content: blocks.length ? blocks : [{ type: 'text', text: '…' }] })
    } else if (m.role === 'tool') {
      const block = { type: 'tool_result', tool_use_id: m.toolCallId, content: String(m.content ?? '') }
      if (m.isError) block.is_error = true
      if (lastIsToolResults()) wire[wire.length - 1].content.push(block)
      else wire.push({ role: 'user', content: [block] })
    }
  }
  return wire
}

// The originals attached to the first message (pictures and PDFs, #292) are as stable as the system text, so a second cache point sits
// after them: the one-hour cache then covers the documents however they reach the model.
function markAttachmentsCacheable(wire) {
  const first = wire[0]
  if (!first || first.role !== 'user' || !Array.isArray(first.content)) return
  if (!first.content.some((b) => b.type === 'image' || b.type === 'document')) return
  first.content[first.content.length - 1].cache_control = { ...CACHE_CONTROL }
}

// #328: the conversation itself is cached too. A moving cache point sits on the last block of the last message, so the next call reads
// everything up to there from the cache and pays in full only for what is new. With the system text and the originals that is three of the
// four cache points Anthropic allows. An empty text block cannot carry one, so it goes on the last block that has something in it.
const MAX_CACHE_POINTS = 4

// Anthropic finds an earlier cache entry by walking back from a cache point at most 20 positions. One AI reply that makes many tool calls at
// once adds a block per call and a block per result, so the previous call's moving point can end up further back than that, and then the
// call reads none of the conversation from the cache. (The Claude API itself counts a run of tool calls, or of results, as one position, but
// that is not promised wherever OpenRouter sends a request, so Gantry counts every block.) When the new part is longer than BRIDGE_AFTER
// blocks, a further cache point goes where the previous call's moving one was: that call wrote the cache there, so this one reads up to it
// and the moving point is within reach again. It is the fourth point at most; a read of an entry already written costs nothing extra.
const BRIDGE_AFTER = 15

function countCachePoints(blocks) {
  return blocks.filter((b) => b && typeof b === 'object' && b.cache_control).length
}

/** Puts a cache point on the last block of `message` that has something in it (Anthropic's or OpenAI's shape), unless `used` already fills the four. */
function markMessageCacheable(message, used) {
  if (!message || used >= MAX_CACHE_POINTS) return false
  if (typeof message.content === 'string') {
    if (!message.content) return false
    message.content = [{ type: 'text', text: message.content, cache_control: { ...CACHE_CONTROL } }]
    return true
  }
  if (!Array.isArray(message.content)) return false
  const block = message.content.findLast((b) => b.type !== 'text' || b.text)
  if (!block || block.cache_control) return false
  block.cache_control = { ...CACHE_CONTROL }
  return true
}

/** How many content blocks a wire message has, counting each tool call of an OpenAI-shaped assistant message as one. */
const blockCount = (m) => (Array.isArray(m.content) ? m.content.length : m.content ? 1 : 0) + (m.tool_calls?.length ?? 0)

/**
 * The previous call's moving cache point, when this call has moved too far past it (#328): `wire` is this call's messages and `previousLength`
 * how many of them the previous call sent (the conversation up to the AI's last reply; both wire formats only ever add to the end of it).
 * Returns that last message, or null when the new part is short enough to be found from the moving point.
 */
function bridgeMessage(wire, previousLength) {
  if (previousLength < 1 || previousLength >= wire.length) return null
  const added = wire.slice(previousLength).reduce((n, m) => n + blockCount(m), 0)
  return added > BRIDGE_AFTER ? wire[previousLength - 1] : null
}

/** How much of `messages` (the internal conversation) the previous call sent: everything before the AI's last reply. */
const sentBefore = (messages) => messages.findLastIndex((m) => m.role === 'assistant')

function openAiMessages(system, messages) {
  const wire = []
  if (system) wire.push({ role: 'system', content: system })
  for (const m of messages) {
    if (m.role === 'user') {
      if (m.images?.length || m.documents?.length) {
        wire.push({
          role: 'user',
          content: [
            { type: 'text', text: m.text ?? '' },
            ...(m.images ?? []).map((i) => ({ type: 'image_url', image_url: { url: `data:${i.mediaType};base64,${i.data}` } })),
            ...(m.documents ?? []).map((d) => ({ type: 'file', file: { filename: d.filename, file_data: `data:${d.mediaType};base64,${d.data}` } })),
          ],
        })
      } else {
        wire.push({ role: 'user', content: m.text ?? '' })
      }
      // Two user messages in a row (Gantry's opening and the architect's own, #331; a compacted conversation, #329) are one turn here:
      // some local models' chat templates refuse a conversation whose roles don't alternate.
      const [previous, added] = wire.slice(-2)
      if (wire.length > 1 && previous.role === 'user') {
        wire.pop()
        if (typeof previous.content === 'string' && typeof added.content === 'string') previous.content = [previous.content, added.content].filter(Boolean).join('\n\n')
        else previous.content = [previous.content, added.content].flatMap((c) => (typeof c === 'string' ? (c ? [{ type: 'text', text: c }] : []) : c))
      }
    } else if (m.role === 'assistant') {
      const entry = { role: 'assistant', content: m.text || (m.toolCalls?.length ? null : '') }
      if (m.toolCalls?.length) {
        entry.tool_calls = m.toolCalls.map((c) => ({ id: c.id, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.input ?? {}) } }))
      }
      wire.push(entry)
    } else if (m.role === 'tool') {
      wire.push({ role: 'tool', tool_call_id: m.toolCallId, content: String(m.content ?? '') })
    }
  }
  return wire
}

// #294: prompt caching is always on, for one hour, wherever the AI Provider takes a cache point. The interview brief's stable part
// (Gantry's rules, the skills, the Stage, the saved content and the Source documents) is the start of the system text and does not
// change from turn to turn, so the cache point goes right after it; everything that changes (the decisions log, the session note)
// follows. OpenAI caches a repeated prefix by itself, so for it (and the others) the order alone is the work.
export const CACHE_CONTROL = Object.freeze({ type: 'ephemeral', ttl: '1h' })

/** Splits `system` after `cachePrefix`: `[prefix, rest]` (`rest` may be ''), or null when the text does not start with it. */
function splitAtCachePoint(system, cachePrefix) {
  if (!cachePrefix || !system.startsWith(cachePrefix)) return null
  return [cachePrefix, system.slice(cachePrefix.length)]
}

/** A system message's text blocks, with the cache point on the first one. */
function cachedSystemBlocks(system, cachePrefix) {
  const [prefix, rest] = splitAtCachePoint(system, cachePrefix)
  const blocks = [{ type: 'text', text: prefix, cache_control: { ...CACHE_CONTROL } }]
  if (rest.trim()) blocks.push({ type: 'text', text: rest })
  return blocks
}

/** The Anthropic `system` value: the text, or its blocks with the cache point when there is a stable prefix. */
const anthropicSystem = (system, cachePrefix) => (splitAtCachePoint(system, cachePrefix) ? cachedSystemBlocks(system, cachePrefix) : system)

/** OpenRouter forwards `cache_control` on content parts to the Anthropic models it routes to. */
const cachesViaOpenRouter = (provider) => provider.type === 'openrouter' && /^anthropic\//i.test(provider.model ?? '')

/**
 * The streaming chat request for `provider`. `params`: `{ system, messages, tools, maxTokens }` (see the header
 * for the message shape; a tool is `{ name, description, parameters }`). The AI Provider's own settings
 * (temperature, max tokens, the Advanced set) are applied here. `cachePrefix` (#294) is the start of `system` that stays the same from turn
 * to turn; Anthropic gets a one-hour cache point after it (and after the originals attached to the first message, which are as stable),
 * and (#328) a moving one on the last message, so the conversation so far is read from the cache on the next call, with one more where the
 * previous call's moving point was when this call has added too many blocks for Anthropic to find it.
 * Returns `{ url, method, headers, body }`.
 */
export function buildChatRequest(provider, params = {}, format = requestFormat(provider)) {
  const { system = '', cachePrefix = '', messages = [], tools = [], maxTokens } = params
  if (format === 'responses') return buildResponsesRequest(provider, { system, messages, tools, maxTokens })
  const key = provider.key?.trim()
  const adv = provider.advanced ?? {}
  const address = provider.address.trim()
  const outputLimit = maxTokens ?? provider.maxTokens
  if (provider.type === 'anthropic') {
    const body = { model: provider.model, max_tokens: outputLimit ?? DEFAULT_MAX_TOKENS, messages: anthropicMessages(messages), stream: true }
    set(body, 'system', anthropicSystem(system, cachePrefix))
    if (cachePrefix) {
      markAttachmentsCacheable(body.messages)
      const used = () => countCachePoints(Array.isArray(body.system) ? body.system : []) + body.messages.reduce((n, m) => n + (Array.isArray(m.content) ? countCachePoints(m.content) : 0), 0)
      markMessageCacheable(body.messages.at(-1), used())
      const previous = sentBefore(messages)
      if (previous > 0) markMessageCacheable(bridgeMessage(body.messages, anthropicMessages(messages.slice(0, previous)).length), used())
    }
    if (tools.length) {
      body.tools = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.parameters }))
      body.tool_choice = { type: 'auto' }
    }
    set(body, 'temperature', provider.temperature)
    set(body, 'top_p', adv.topP)
    set(body, 'top_k', adv.topK)
    if (adv.stop?.length) body.stop_sequences = adv.stop
    return {
      url: `${stripSuffix(address, '/v1')}/v1/messages`,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': key ?? '', 'anthropic-version': '2023-06-01' },
      body,
    }
  }
  // OpenAI Chat Completions, and everything that speaks it.
  const body = { model: provider.model, messages: openAiMessages(system, messages), stream: true, stream_options: { include_usage: true } }
  if (cachesViaOpenRouter(provider) && splitAtCachePoint(system, cachePrefix)) {
    body.messages[0] = { role: 'system', content: cachedSystemBlocks(system, cachePrefix) }
    // #328: and the moving one on the last message, as for Anthropic itself. A message with no text (an assistant's tool calls only) has nowhere to carry it.
    // And the bridge back to the previous call's moving point, when this call has moved too far past it.
    if (body.messages.length > 1) {
      const used = markMessageCacheable(body.messages.at(-1), 1) ? 2 : 1
      const previous = sentBefore(messages)
      if (previous > 0) markMessageCacheable(bridgeMessage(body.messages, openAiMessages(system, messages.slice(0, previous)).length), used)
    }
  }
  if (tools.length) {
    body.tools = tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }))
    body.tool_choice = 'auto'
    // OpenRouter routes to whichever endpoint it likes; without this it can pick one that silently drops the tools.
    if (provider.type === 'openrouter') body.provider = { require_parameters: true }
  }
  // #292: a PDF through OpenRouter is read by whichever engine it picks unless told. `native` hands the PDF to the model itself,
  // so there is never a surprise OCR charge on the architect's OpenRouter account (the default fallback, mistral-ocr, is billed).
  if (provider.type === 'openrouter' && messages.some((m) => m.documents?.length)) body.plugins = [{ id: 'file-parser', pdf: { engine: 'native' } }]
  const isOpenAi = provider.type === 'openai'
  // OpenAI's reasoning models only accept their default temperature.
  if (!(isOpenAi && adv.reasoningEffort)) set(body, 'temperature', provider.temperature)
  // #346: Anthropic needs a number, so an AI Provider with no Max tokens falls back to DEFAULT_MAX_TOKENS there; the OpenAI-style ones
  // are sent none, and the server's own limit applies (a compatible server may refuse a figure above it).
  set(body, isOpenAi ? 'max_completion_tokens' : 'max_tokens', outputLimit)
  set(body, 'top_p', adv.topP)
  set(body, 'frequency_penalty', adv.frequencyPenalty)
  set(body, 'presence_penalty', adv.presencePenalty)
  if (adv.stop?.length) body.stop = adv.stop
  if (!isOpenAi) {
    // The official API rejects these; the others accept or ignore them.
    set(body, 'top_k', adv.topK)
    set(body, 'min_p', adv.minP)
  }
  if (adv.reasoningEffort) {
    if (provider.type === 'openrouter') body.reasoning = { effort: adv.reasoningEffort }
    else body.reasoning_effort = adv.reasoningEffort
  }
  // Ollama and LM Studio publish the OpenAI-style API under /v1; the others' addresses already include it.
  const base = provider.type === 'ollama' ? `${stripSuffix(address, '/v1', '/api')}/v1` : provider.type === 'lmstudio' ? `${stripSuffix(address, '/v1')}/v1` : trimSlash(address)
  return {
    url: `${base}/chat/completions`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body,
  }
}

// ---------- #379: OpenAI's Responses API ----------

function responsesInput(messages) {
  const input = []
  for (const m of messages) {
    if (m.role === 'user') {
      const attachments = [
        ...(m.images ?? []).map((i) => ({ type: 'input_image', image_url: `data:${i.mediaType};base64,${i.data}` })),
        ...(m.documents ?? []).map((d) => ({ type: 'input_file', filename: d.filename, file_data: `data:${d.mediaType};base64,${d.data}` })),
      ]
      input.push({ role: 'user', content: attachments.length ? [{ type: 'input_text', text: m.text ?? '' }, ...attachments] : (m.text ?? '') })
    } else if (m.role === 'assistant') {
      if (m.text) input.push({ role: 'assistant', content: m.text })
      for (const c of m.toolCalls ?? []) input.push({ type: 'function_call', call_id: c.id, name: c.name, arguments: JSON.stringify(c.input ?? {}) })
    } else if (m.role === 'tool') {
      input.push({ type: 'function_call_output', call_id: m.toolCallId, output: String(m.content ?? '') })
    }
  }
  return input
}

function buildResponsesRequest(provider, { system, messages, tools, maxTokens }) {
  const key = provider.key?.trim()
  const adv = provider.advanced ?? {}
  // `store: false`: the AI Provider keeps nothing between calls; each request carries the whole conversation, as on Chat Completions.
  const body = { model: provider.model, input: responsesInput(messages), stream: true, store: false }
  set(body, 'instructions', system)
  set(body, 'max_output_tokens', maxTokens ?? provider.maxTokens)
  if (tools.length) {
    // `strict: false`: the Responses API holds a function's arguments to its schema strictly unless told not to, and Gantry's schemas have optional properties, as on Chat Completions.
    body.tools = tools.map((t) => ({ type: 'function', name: t.name, description: t.description, parameters: t.parameters, strict: false }))
    body.tool_choice = 'auto'
  }
  // OpenAI's reasoning models only accept their default temperature. Frequency and presence penalties and stop sequences are not part of the Responses API.
  if (!adv.reasoningEffort) set(body, 'temperature', provider.temperature)
  set(body, 'top_p', adv.topP)
  if (adv.reasoningEffort) body.reasoning = { effort: adv.reasoningEffort }
  return {
    url: `${trimSlash(provider.address)}/responses`,
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body,
  }
}

// ---------- Server-Sent Events ----------

/**
 * An incremental SSE reader. `push(text)` takes whatever arrived (split anywhere, even mid-line) and returns the
 * complete events so far as `{ event, data }`; `end()` returns a final event left without its blank line.
 */
export function createSseReader() {
  let buffer = ''
  const take = (block) => {
    let event = ''
    const data = []
    for (const line of block.split('\n')) {
      if (!line || line.startsWith(':')) continue
      const colon = line.indexOf(':')
      const field = colon === -1 ? line : line.slice(0, colon)
      const value = colon === -1 ? '' : line.slice(colon + 1).replace(/^ /, '')
      if (field === 'event') event = value
      else if (field === 'data') data.push(value)
    }
    return data.length || event ? { event, data: data.join('\n') } : null
  }
  return {
    push(text) {
      buffer += text.replace(/\r\n?/g, '\n')
      const out = []
      let at
      while ((at = buffer.indexOf('\n\n')) !== -1) {
        const event = take(buffer.slice(0, at))
        buffer = buffer.slice(at + 2)
        if (event) out.push(event)
      }
      return out
    },
    end() {
      const event = buffer.trim() ? take(buffer) : null
      buffer = ''
      return event ? [event] : []
    },
  }
}

// ---------- stream parsers ----------

function parseToolInput(json) {
  if (json === '' || json === undefined) return { input: {} }
  try {
    return { input: JSON.parse(json) }
  } catch (err) {
    return { input: null, invalid: `The arguments were not valid JSON (${err.message}).` }
  }
}

const ANTHROPIC_ERROR_STATUS = { authentication_error: 401, permission_error: 403, rate_limit_error: 429, overloaded_error: 529, billing_error: 402 }

/**
 * Parser for the Anthropic Messages stream. `feed({ event, data })` takes each SSE event and returns the
 * internal events it yields; `finish()` returns what is left (the usage, and `done`). Throws an
 * `AiProviderError` for an `error` event in the stream.
 */
export function createAnthropicParser(provider) {
  const blocks = new Map() // content block index -> { id, name, json }
  const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 } // inputTokens here: the uncached part only
  let stopReason = null
  let finished = false
  return {
    /** The tool calls still being written, with their arguments so far (`{ id, name, json }`): lets a caller see which Field a draft is for before the call is complete. */
    partials: () => [...blocks.values()].map(({ id, name, json }) => ({ id, name, json })),
    feed({ data }) {
      if (!data || data === '[DONE]') return []
      let obj
      try {
        obj = JSON.parse(data)
      } catch {
        return []
      }
      const out = []
      switch (obj.type) {
        case 'message_start': {
          const u = obj.message?.usage ?? {}
          usage.inputTokens = u.input_tokens ?? 0
          usage.outputTokens = u.output_tokens ?? 0
          usage.cacheReadTokens = u.cache_read_input_tokens ?? 0
          usage.cacheWriteTokens = u.cache_creation_input_tokens ?? 0
          break
        }
        case 'content_block_start': {
          const block = obj.content_block ?? {}
          if (block.type === 'tool_use') {
            blocks.set(obj.index, { id: block.id, name: block.name, json: '' })
            out.push({ type: 'tool-start', id: block.id, name: block.name })
          }
          break
        }
        case 'content_block_delta': {
          const delta = obj.delta ?? {}
          if (delta.type === 'text_delta' && delta.text) out.push({ type: 'text', text: delta.text })
          else if (delta.type === 'input_json_delta' && blocks.has(obj.index)) blocks.get(obj.index).json += delta.partial_json ?? ''
          break
        }
        case 'content_block_stop': {
          const block = blocks.get(obj.index)
          if (block) {
            blocks.delete(obj.index)
            out.push({ type: 'tool-call', id: block.id, name: block.name, ...parseToolInput(block.json) })
          }
          break
        }
        case 'message_delta': {
          if (obj.delta?.stop_reason) stopReason = obj.delta.stop_reason
          const u = obj.usage ?? {}
          if (u.output_tokens !== undefined) usage.outputTokens = u.output_tokens
          if (u.input_tokens !== undefined && u.input_tokens > 0) usage.inputTokens = u.input_tokens
          if (u.cache_read_input_tokens !== undefined) usage.cacheReadTokens = u.cache_read_input_tokens
          if (u.cache_creation_input_tokens !== undefined) usage.cacheWriteTokens = u.cache_creation_input_tokens
          break
        }
        case 'error': {
          const type = obj.error?.type ?? ''
          throw classifyFailure(ANTHROPIC_ERROR_STATUS[type] ?? 0, { error: { type, message: obj.error?.message } }, provider)
        }
        default:
          break
      }
      return out
    },
    finish() {
      if (finished) return []
      finished = true
      // A tool call cut off before its block closed is not complete: it is dropped, never half-used.
      // #294: Anthropic reports the input it did not read from or write to the cache on its own; all of it is the input.
      return [{ type: 'usage', ...usage, inputTokens: usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens }, { type: 'done', stopReason }]
    },
  }
}

/**
 * Parser for the OpenAI Chat Completions stream, with the same interface as `createAnthropicParser`.
 */
export function createOpenAiParser(provider) {
  const calls = new Map() // index -> { id, name, args, started }
  let lastIndex = 0
  let anonymous = 0
  const usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
  let stopReason = null
  let finished = false

  const flush = () => {
    const out = []
    for (const index of [...calls.keys()].sort((a, b) => a - b)) {
      const call = calls.get(index)
      if (!call.name) continue
      out.push({ type: 'tool-call', id: call.id, name: call.name, ...parseToolInput(call.args) })
    }
    calls.clear()
    return out
  }

  return {
    partials: () => [...calls.values()].filter((c) => c.name).map(({ id, name, args }) => ({ id, name, json: args })),
    feed({ data }) {
      if (!data || data === '[DONE]') return []
      let obj
      try {
        obj = JSON.parse(data)
      } catch {
        return []
      }
      if (obj.error) {
        const status = Number(obj.error.code ?? obj.error.status)
        throw classifyFailure(Number.isInteger(status) ? status : 0, { error: obj.error }, provider)
      }
      const out = []
      if (obj.usage) {
        usage.inputTokens = obj.usage.prompt_tokens ?? obj.usage.input_tokens ?? usage.inputTokens
        usage.outputTokens = obj.usage.completion_tokens ?? obj.usage.output_tokens ?? usage.outputTokens
        usage.cacheReadTokens = obj.usage.prompt_tokens_details?.cached_tokens ?? usage.cacheReadTokens
        usage.cacheWriteTokens = obj.usage.prompt_tokens_details?.cache_write_tokens ?? usage.cacheWriteTokens
      }
      const choice = obj.choices?.[0]
      if (!choice) return out
      const delta = choice.delta ?? {}
      if (typeof delta.content === 'string' && delta.content) out.push({ type: 'text', text: delta.content })
      for (const fragment of delta.tool_calls ?? []) {
        let index = fragment.index
        if (index === undefined || index === null) index = fragment.id && calls.size ? lastIndex + 1 : lastIndex
        lastIndex = index
        let call = calls.get(index)
        if (!call) {
          call = { id: fragment.id || `call_${++anonymous}`, name: '', args: '', started: false }
          calls.set(index, call)
        }
        if (fragment.id && !call.started) call.id = fragment.id
        if (fragment.function?.name) call.name += fragment.function.name
        const args = fragment.function?.arguments
        if (typeof args === 'string') call.args += args
        else if (args && typeof args === 'object') call.args = JSON.stringify(args)
        if (call.name && !call.started) {
          call.started = true
          out.push({ type: 'tool-start', id: call.id, name: call.name })
        }
      }
      if (choice.finish_reason) {
        stopReason = choice.finish_reason
        out.push(...flush())
      }
      return out
    },
    finish() {
      if (finished) return []
      finished = true
      // A server that closes the stream without a finish_reason has still sent whole calls; complete ones are kept.
      return [...flush(), { type: 'usage', ...usage }, { type: 'done', stopReason }]
    },
  }
}

/** #379: the usage and stop reason of a Responses answer (`response`), as the other formats give them: a reply the output limit stopped is 'length' (#344). */
function responsesEnding(response, called) {
  const u = response?.usage ?? {}
  const reason = response?.incomplete_details?.reason
  return {
    usage: { inputTokens: u.input_tokens ?? 0, outputTokens: u.output_tokens ?? 0, cacheReadTokens: u.input_tokens_details?.cached_tokens ?? 0, cacheWriteTokens: 0 },
    stopReason: reason === 'max_output_tokens' ? 'length' : reason ?? (called ? 'tool_calls' : 'stop'),
  }
}

/** #379: a Responses `function_call` item's call id and arguments as JSON text. */
const responsesCall = (item, args = item.arguments) => ({ id: item.call_id || item.id, json: typeof args === 'string' ? args : JSON.stringify(args ?? {}) })

/** #379: parser for the Responses API stream, with the same interface as `createAnthropicParser`. Text comes as `response.output_text.delta`, a function call as an output item whose arguments stream in, and the usage and how it ended with `response.completed` (or `.incomplete`). */
export function createResponsesParser(provider) {
  const calls = new Map() // output index -> { id, name, args }
  let usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
  let stopReason = null
  let called = false
  let finished = false
  const ended = (response) => ({ usage, stopReason } = responsesEnding(response, called))
  const fail = (error) => {
    const status = Number(error?.status)
    throw classifyFailure(Number.isInteger(status) ? status : 0, { error: { message: error?.message, code: error?.code, type: error?.type } }, provider)
  }
  return {
    partials: () => [...calls.values()].map(({ id, name, args }) => ({ id, name, json: args })),
    feed({ data }) {
      if (!data || data === '[DONE]') return []
      let obj
      try {
        obj = JSON.parse(data)
      } catch {
        return []
      }
      const out = []
      switch (obj.type) {
        case 'response.output_text.delta':
        case 'response.refusal.delta':
          // A refusal is the model's own words, shown as its reply rather than an empty one.
          if (obj.delta) out.push({ type: 'text', text: obj.delta })
          break
        case 'response.output_item.added':
          if (obj.item?.type === 'function_call') {
            const call = { id: responsesCall(obj.item).id, name: obj.item.name, args: obj.item.arguments ?? '' }
            calls.set(obj.output_index, call)
            out.push({ type: 'tool-start', id: call.id, name: call.name })
          }
          break
        case 'response.function_call_arguments.delta':
          if (calls.has(obj.output_index)) calls.get(obj.output_index).args += obj.delta ?? ''
          break
        case 'response.function_call_arguments.done':
          if (calls.has(obj.output_index) && typeof obj.arguments === 'string') calls.get(obj.output_index).args = obj.arguments
          break
        case 'response.output_item.done': {
          const call = calls.get(obj.output_index)
          if (call && obj.item?.type === 'function_call') {
            calls.delete(obj.output_index)
            called = true
            out.push({ type: 'tool-call', id: call.id, name: call.name, ...parseToolInput(typeof obj.item.arguments === 'string' ? obj.item.arguments : call.args) })
          }
          break
        }
        case 'response.completed':
        case 'response.incomplete':
          ended(obj.response)
          break
        case 'response.failed':
          fail(obj.response?.error)
          break
        case 'error':
          fail(obj.error ?? obj)
          break
        default:
          break
      }
      return out
    },
    finish() {
      if (finished) return []
      finished = true
      // A call the stream stopped part-way is passed on with what arrived, so the AI client can say it was cut off (#344).
      const open = [...calls.entries()].sort(([a], [b]) => a - b).map(([, c]) => ({ type: 'tool-call', id: c.id, name: c.name, ...parseToolInput(c.args) }))
      calls.clear()
      return [...open, { type: 'usage', ...usage }, { type: 'done', stopReason }]
    },
  }
}

export function createParser(provider, format = requestFormat(provider)) {
  if (format === 'responses') return createResponsesParser(provider)
  return format === 'anthropic' ? createAnthropicParser(provider) : createOpenAiParser(provider)
}

/**
 * Turns a complete (non-streamed) answer into the same internal events, for an endpoint that ignores
 * `stream: true` and replies with one JSON body.
 */
export function eventsFromCompleteResponse(provider, body, format = requestFormat(provider)) {
  const out = []
  let usage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 }
  let stopReason = null
  if (format === 'responses') {
    let called = false
    for (const item of body?.output ?? []) {
      if (item.type === 'message') {
        for (const part of item.content ?? []) {
          const text = part.type === 'output_text' ? part.text : part.type === 'refusal' ? part.refusal : ''
          if (text) out.push({ type: 'text', text })
        }
      } else if (item.type === 'function_call') {
        called = true
        const { id, json } = responsesCall(item)
        out.push({ type: 'tool-start', id, name: item.name }, { type: 'tool-call', id, name: item.name, ...parseToolInput(json) })
      }
    }
    ;({ usage, stopReason } = responsesEnding(body, called))
  } else if (format === 'anthropic') {
    for (const block of body?.content ?? []) {
      if (block.type === 'text' && block.text) out.push({ type: 'text', text: block.text })
      if (block.type === 'tool_use') {
        out.push({ type: 'tool-start', id: block.id, name: block.name }, { type: 'tool-call', id: block.id, name: block.name, input: block.input ?? {} })
      }
    }
    usage.outputTokens = body?.usage?.output_tokens ?? 0
    usage.cacheReadTokens = body?.usage?.cache_read_input_tokens ?? 0
    usage.cacheWriteTokens = body?.usage?.cache_creation_input_tokens ?? 0
    usage.inputTokens = (body?.usage?.input_tokens ?? 0) + usage.cacheReadTokens + usage.cacheWriteTokens
    stopReason = body?.stop_reason ?? null
  } else {
    const choice = body?.choices?.[0]
    const message = choice?.message ?? {}
    if (typeof message.content === 'string' && message.content) out.push({ type: 'text', text: message.content })
    for (const [i, call] of (message.tool_calls ?? []).entries()) {
      const id = call.id || `call_${i + 1}`
      const args = call.function?.arguments
      out.push({ type: 'tool-start', id, name: call.function?.name }, { type: 'tool-call', id, name: call.function?.name, ...parseToolInput(typeof args === 'string' ? args : JSON.stringify(args ?? {})) })
    }
    usage.inputTokens = body?.usage?.prompt_tokens ?? 0
    usage.outputTokens = body?.usage?.completion_tokens ?? 0
    usage.cacheReadTokens = body?.usage?.prompt_tokens_details?.cached_tokens ?? 0
    usage.cacheWriteTokens = body?.usage?.prompt_tokens_details?.cache_write_tokens ?? 0
    stopReason = choice?.finish_reason ?? null
  }
  out.push({ type: 'usage', ...usage }, { type: 'done', stopReason })
  return out
}

