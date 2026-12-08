import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { buildChatRequest, createParser, createSseReader, eventsFromCompleteResponse } from '../web/lib/aiAdapters.js'
import { normaliseAiProvider } from '../web/lib/aiProviders.js'

// #278 (ADR-0061): the two wire-format adapters, tested against recorded streams: plain text, a complete tool
// call split across chunks, and token usage. Each recorded stream is also replayed split at awkward places
// (one byte at a time, and 7 bytes at a time) to prove the reader doesn't depend on where a network read ends.
const fixture = (name) => readFileSync(new URL(`./fixtures/ai-streams/${name}`, import.meta.url), 'utf8')

function parse(providerType, stream, chunkSize = Infinity, format) {
  const provider = normaliseAiProvider({ type: providerType, name: 'P' })
  const parser = createParser(provider, format)
  const sse = createSseReader()
  const events = []
  const bytes = Buffer.from(stream, 'utf8')
  const decoder = new TextDecoder()
  for (let at = 0; at < bytes.length; at += chunkSize) {
    for (const event of sse.push(decoder.decode(bytes.subarray(at, at + chunkSize), { stream: true }))) events.push(...parser.feed(event))
  }
  for (const event of sse.end()) events.push(...parser.feed(event))
  events.push(...parser.finish())
  return events
}

const CARD_INPUT = {
  questions: [
    {
      header: 'Problem',
      question: 'Which driver leads the problem statement?',
      options: [
        { label: 'Cost', description: 'Reduce running cost' },
        { label: 'Speed', description: 'Faster claims' },
      ],
      recommended: 'Cost',
      why: 'The business case leads with it.',
      source: { document: 'src-1', location: 'p. 4' },
    },
  ],
}

const text = (events) => events.filter((e) => e.type === 'text').map((e) => e.text).join('')

for (const chunkSize of [Infinity, 7, 1]) {
  const split = chunkSize === Infinity ? 'whole' : `${chunkSize}-byte chunks`

  test(`Anthropic: text and token usage from a recorded stream (${split})`, () => {
    const events = parse('anthropic', fixture('anthropic-text.sse'), chunkSize)
    assert.equal(text(events), 'Hello, architect.')
    assert.deepEqual(events.find((e) => e.type === 'usage'), { type: 'usage', inputTokens: 40, outputTokens: 15, cacheReadTokens: 10, cacheWriteTokens: 5 }) // #294: all the input, 25 uncached + 10 read + 5 written
    assert.deepEqual(events.at(-1), { type: 'done', stopReason: 'end_turn' })
    assert.equal(events.filter((e) => e.type === 'tool-call').length, 0)
  })

  test(`Anthropic: a tool call split across chunks arrives whole, after a tool-start (${split})`, () => {
    const events = parse('anthropic', fixture('anthropic-tool-call.sse'), chunkSize)
    assert.equal(text(events), 'Three things to settle.')
    const types = events.map((e) => e.type)
    assert.ok(types.indexOf('tool-start') < types.indexOf('tool-call'))
    assert.deepEqual(events.filter((e) => e.type === 'tool-start'), [{ type: 'tool-start', id: 'toolu_01X', name: 'ask_architect' }])
    assert.deepEqual(events.filter((e) => e.type === 'tool-call'), [{ type: 'tool-call', id: 'toolu_01X', name: 'ask_architect', input: CARD_INPUT }])
    assert.deepEqual(events.find((e) => e.type === 'usage'), { type: 'usage', inputTokens: 120, outputTokens: 88, cacheReadTokens: 0, cacheWriteTokens: 0 })
    assert.deepEqual(events.at(-1), { type: 'done', stopReason: 'tool_use' })
  })

  test(`OpenAI Chat Completions: text and token usage from a recorded stream (${split})`, () => {
    const events = parse('openai', fixture('openai-text.sse'), chunkSize, 'chat-completions')
    assert.equal(text(events), 'Hello, architect.')
    assert.deepEqual(events.find((e) => e.type === 'usage'), { type: 'usage', inputTokens: 31, outputTokens: 6, cacheReadTokens: 8, cacheWriteTokens: 0 })
    assert.deepEqual(events.at(-1), { type: 'done', stopReason: 'stop' })
  })

  test(`OpenAI Chat Completions: a tool call split across chunks arrives whole (${split})`, () => {
    for (const type of ['openai', 'openrouter', 'custom']) {
      const events = parse(type, fixture('openai-tool-call.sse'), chunkSize, 'chat-completions')
      const types = events.map((e) => e.type)
      assert.ok(types.indexOf('tool-start') < types.indexOf('tool-call'), type)
      assert.deepEqual(events.filter((e) => e.type === 'tool-call'), [{ type: 'tool-call', id: 'call_abc', name: 'ask_architect', input: CARD_INPUT }], type)
      assert.deepEqual(events.find((e) => e.type === 'usage'), { type: 'usage', inputTokens: 140, outputTokens: 90, cacheReadTokens: 0, cacheWriteTokens: 0 }, type)
      assert.deepEqual(events.at(-1), { type: 'done', stopReason: 'tool_calls' }, type)
    }
  })

  test(`Ollama sends a whole tool call in one chunk, and it is the same internal call (${split})`, () => {
    const events = parse('ollama', fixture('ollama-tool-call.sse'), chunkSize)
    const calls = events.filter((e) => e.type === 'tool-call')
    assert.equal(calls.length, 1)
    assert.equal(calls[0].name, 'ask_architect')
    assert.equal(calls[0].input.questions[0].recommended, 'Red')
  })
}

test('a tool call is announced as soon as it starts, before its arguments are complete', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', name: 'P' })
  const parser = createParser(provider)
  const sse = createSseReader()
  const stream = fixture('anthropic-tool-call.sse')
  const cutAt = stream.indexOf('"partial_json":"{\\"questions')
  const early = []
  for (const event of sse.push(stream.slice(0, cutAt))) early.push(...parser.feed(event))
  assert.deepEqual(early.filter((e) => e.type === 'tool-start').map((e) => e.name), ['ask_architect'])
  assert.equal(early.filter((e) => e.type === 'tool-call').length, 0, 'no card until the call is complete')
})

test('a stream cut off in the middle of a tool call drops it rather than half-using it', () => {
  const stream = fixture('anthropic-tool-call.sse')
  const cut = stream.slice(0, stream.indexOf('event: content_block_stop\ndata: {"type":"content_block_stop","index":1}'))
  const events = parse('anthropic', cut)
  assert.equal(events.filter((e) => e.type === 'tool-call').length, 0)
  assert.equal(events.filter((e) => e.type === 'tool-start').length, 1)
})

test('arguments that are not JSON come through as a call with no input and the reason', () => {
  const stream =
    'data: {"choices":[{"index":0,"delta":{"tool_calls":[{"index":0,"id":"c1","function":{"name":"ask_architect","arguments":"{\\"questions\\": [oops"}}]},"finish_reason":"tool_calls"}]}\n\ndata: [DONE]\n\n'
  const call = parse('openai', stream, Infinity, 'chat-completions').find((e) => e.type === 'tool-call')
  assert.equal(call.input, null)
  assert.match(call.invalid, /not valid JSON/)
})

test('two tool calls in one OpenAI turn stay apart by index', () => {
  const stream = [
    { choices: [{ delta: { tool_calls: [{ index: 0, id: 'a', function: { name: 'one', arguments: '{"x":' } }, { index: 1, id: 'b', function: { name: 'two', arguments: '{}' } }] } }] },
    { choices: [{ delta: { tool_calls: [{ index: 0, function: { arguments: '1}' } }] }, finish_reason: 'tool_calls' }] },
  ]
    .map((o) => `data: ${JSON.stringify(o)}\n\n`)
    .join('')
  const calls = parse('openai', stream, Infinity, 'chat-completions').filter((e) => e.type === 'tool-call')
  assert.deepEqual(calls.map((c) => [c.id, c.name, c.input]), [['a', 'one', { x: 1 }], ['b', 'two', {}]])
})

test('an error inside a stream is thrown as the failure it stands for', () => {
  assert.throws(() => parse('anthropic', fixture('anthropic-error.sse')), (e) => e.code === 'rate-limited' && /Overloaded/.test(e.message))
  const quota = 'data: {"error":{"message":"You exceeded your current quota, please check your plan and billing details.","type":"insufficient_quota","code":"insufficient_quota"}}\n\n'
  assert.throws(() => parse('openai', quota, Infinity, 'chat-completions'), (e) => e.code === 'out-of-credit')
  const badKey = 'event: error\ndata: {"type":"error","error":{"type":"authentication_error","message":"invalid x-api-key"}}\n\n'
  assert.throws(() => parse('anthropic', badKey), (e) => e.code === 'key-rejected')
  // #329: a request too long for the model, refused part-way through the stream.
  const tooLong = 'event: error\ndata: {"type":"error","error":{"type":"invalid_request_error","message":"prompt is too long: 215000 tokens > 200000 maximum"}}\n\n'
  assert.throws(() => parse('anthropic', tooLong), (e) => e.code === 'too-long')
  const contextLength = 'data: {"error":{"message":"This model\'s maximum context length is 8192 tokens.","type":"invalid_request_error","code":"context_length_exceeded"}}\n\n'
  assert.throws(() => parse('openai', contextLength, Infinity, 'chat-completions'), (e) => e.code === 'too-long')
})

test('the SSE reader handles CRLF, comments, multi-line data and a final event with no blank line', () => {
  const sse = createSseReader()
  assert.deepEqual(sse.push(': keepalive\r\n\r\nevent: a\r\ndata: one\r\ndata: two\r\n\r\ndata: tail'), [{ event: 'a', data: 'one\ntwo' }])
  assert.deepEqual(sse.end(), [{ event: '', data: 'tail' }])
})

test('an endpoint that ignores streaming and sends one JSON answer is read as the same events', () => {
  const anthropic = normaliseAiProvider({ type: 'anthropic' })
  const a = eventsFromCompleteResponse(anthropic, {
    content: [{ type: 'text', text: 'Hi' }, { type: 'tool_use', id: 't1', name: 'ask_architect', input: CARD_INPUT }],
    usage: { input_tokens: 5, output_tokens: 7 },
    stop_reason: 'tool_use',
  })
  assert.equal(text(a), 'Hi')
  assert.deepEqual(a.find((e) => e.type === 'tool-call').input, CARD_INPUT)
  assert.equal(a.find((e) => e.type === 'usage').outputTokens, 7)
  const openai = normaliseAiProvider({ type: 'custom' })
  const o = eventsFromCompleteResponse(openai, {
    choices: [{ message: { content: 'Hi', tool_calls: [{ id: 'c1', function: { name: 'ask_architect', arguments: JSON.stringify(CARD_INPUT) } }] }, finish_reason: 'tool_calls' }],
    usage: { prompt_tokens: 3, completion_tokens: 4 },
  })
  assert.deepEqual(o.find((e) => e.type === 'tool-call').input, CARD_INPUT)
  assert.equal(o.find((e) => e.type === 'usage').inputTokens, 3)
})

// ---------- requests ----------

const TOOL = { name: 'ask_architect', description: 'Ask.', parameters: { type: 'object', properties: {} } }
const HISTORY = [
  { role: 'user', text: 'Start', images: [{ mediaType: 'image/png', data: 'AAAA' }] },
  { role: 'assistant', text: 'Asking.', toolCalls: [{ id: 'c1', name: 'ask_architect', input: { questions: [] } }] },
  { role: 'tool', toolCallId: 'c1', name: 'ask_architect', content: 'Cost', isError: false },
  { role: 'user', text: 'And one more thing' },
]

test('Anthropic request: Messages API, the tool offered with tool_choice auto, tool results folded into the user turn', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com/v1/', key: 'k', model: 'claude-x', temperature: 0.2, maxTokens: 999, advanced: { topK: 5, stop: ['END'] } })
  const req = buildChatRequest(provider, { system: 'Be brief.', messages: HISTORY, tools: [TOOL] })
  assert.equal(req.url, 'https://api.anthropic.com/v1/messages')
  assert.deepEqual(req.headers, { 'Content-Type': 'application/json', 'x-api-key': 'k', 'anthropic-version': '2023-06-01' })
  assert.equal(req.body.stream, true)
  assert.equal(req.body.model, 'claude-x')
  assert.equal(req.body.max_tokens, 999)
  assert.equal(req.body.system, 'Be brief.')
  assert.deepEqual(req.body.tool_choice, { type: 'auto' })
  assert.deepEqual(req.body.tools, [{ name: 'ask_architect', description: 'Ask.', input_schema: TOOL.parameters }])
  assert.equal(req.body.temperature, 0.2)
  assert.equal(req.body.top_k, 5)
  assert.deepEqual(req.body.stop_sequences, ['END'])
  assert.deepEqual(req.body.messages[0].content[0], { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } })
  assert.deepEqual(req.body.messages[1].content.map((b) => b.type), ['text', 'tool_use'])
  assert.deepEqual(req.body.messages.map((m) => m.role), ['user', 'assistant', 'user'])
  assert.deepEqual(req.body.messages[2].content.map((b) => b.type), ['tool_result', 'text'], 'the result and the next message share one user turn')
  assert.equal(req.body.messages[2].content[0].tool_use_id, 'c1')
})

test('Anthropic request: an error result is marked as one, and no tools means no tool_choice', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'm' })
  const req = buildChatRequest(provider, { messages: [{ role: 'user', text: 'x' }, { role: 'assistant', toolCalls: [{ id: 'c', name: 't', input: {} }] }, { role: 'tool', toolCallId: 'c', content: 'bad', isError: true }] })
  assert.equal(req.body.tool_choice, undefined)
  assert.equal(req.body.tools, undefined)
  assert.equal(req.body.messages[2].content[0].is_error, true)
  assert.equal(req.body.max_tokens, 16000, 'Anthropic needs a max_tokens, so a default applies (#346: room for several Fields in one reply)')
})

test('#346: an AI Provider saved with a Max tokens sends it; one saved without leaves an OpenAI-style server to its own limit', () => {
  const saved = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'm', maxTokens: 4096 })
  assert.equal(buildChatRequest(saved, { messages: [{ role: 'user', text: 'x' }] }).body.max_tokens, 4096, 'a saved 4,096 is still 4,096')
  // A small fixed-size call sets its own limit, whatever the AI Provider's.
  assert.equal(buildChatRequest(saved, { messages: [{ role: 'user', text: 'x' }], maxTokens: 2048 }).body.max_tokens, 2048)
  for (const type of ['openai', 'openrouter', 'ollama', 'lmstudio', 'custom']) {
    const blank = normaliseAiProvider({ type, address: 'http://localhost:1/v1', key: 'k', model: 'm' })
    const body = buildChatRequest(blank, { messages: [{ role: 'user', text: 'x' }] }).body
    assert.equal(body.max_tokens, undefined, type)
    assert.equal(body.max_completion_tokens, undefined, type)
  }
})

test('OpenAI request on Chat Completions (its fallback, #379): tool_choice auto, streamed usage and tool results as tool messages', () => {
  const provider = normaliseAiProvider({ type: 'openai', address: 'https://api.openai.com/v1', key: 'sk-1', model: 'gpt-x', temperature: 0.3, maxTokens: 500, advanced: { topP: 0.9, topK: 40, minP: 0.1, stop: ['END'] } })
  const req = buildChatRequest(provider, { system: 'Be brief.', messages: HISTORY, tools: [TOOL] }, 'chat-completions')
  assert.equal(req.url, 'https://api.openai.com/v1/chat/completions')
  assert.deepEqual(req.headers, { 'Content-Type': 'application/json', Authorization: 'Bearer sk-1' })
  assert.equal(req.body.stream, true)
  assert.deepEqual(req.body.stream_options, { include_usage: true })
  assert.equal(req.body.tool_choice, 'auto')
  assert.deepEqual(req.body.tools, [{ type: 'function', function: { name: 'ask_architect', description: 'Ask.', parameters: TOOL.parameters } }])
  assert.equal(req.body.max_completion_tokens, 500)
  assert.equal(req.body.max_tokens, undefined)
  assert.equal(req.body.top_k, undefined, 'the official API rejects top_k and min_p')
  assert.equal(req.body.min_p, undefined)
  assert.equal(req.body.provider, undefined)
  assert.deepEqual(req.body.messages.map((m) => m.role), ['system', 'user', 'assistant', 'tool', 'user'])
  assert.equal(req.body.messages[1].content[1].image_url.url, 'data:image/png;base64,AAAA')
  assert.equal(req.body.messages[2].tool_calls[0].function.arguments, '{"questions":[]}')
  assert.deepEqual(req.body.messages[3], { role: 'tool', tool_call_id: 'c1', content: 'Cost' })
})

test('OpenAI request: two user messages in a row (an opening message, a compacted conversation) go as one turn, so roles alternate', () => {
  const provider = normaliseAiProvider({ type: 'ollama', model: 'm' })
  const plain = buildChatRequest(provider, { system: 'S', messages: [{ role: 'user', text: 'Gantry opens.' }, { role: 'user', text: 'Focus on hosting.' }, { role: 'assistant', text: 'OK' }, { role: 'user', text: 'Next.' }] })
  assert.deepEqual(plain.body.messages.map((m) => m.role), ['system', 'user', 'assistant', 'user'])
  assert.equal(plain.body.messages[1].content, 'Gantry opens.\n\nFocus on hosting.')
  const withPicture = buildChatRequest(provider, { messages: [{ role: 'user', text: 'Gantry opens.', images: [{ mediaType: 'image/png', data: 'AAAA' }] }, { role: 'user', text: 'Focus on hosting.' }] })
  assert.deepEqual(withPicture.body.messages.map((m) => m.role), ['user'])
  assert.deepEqual(withPicture.body.messages[0].content.map((b) => b.type), ['text', 'image_url', 'text'])
  assert.equal(withPicture.body.messages[0].content[2].text, 'Focus on hosting.')
})

test('OpenRouter is sent require_parameters so tools are not silently dropped', () => {
  const provider = normaliseAiProvider({ type: 'openrouter', address: 'https://openrouter.ai/api/v1', key: 'k', model: 'x/y', advanced: { topK: 40, reasoningEffort: 'high' } })
  const withTools = buildChatRequest(provider, { messages: [{ role: 'user', text: 'x' }], tools: [TOOL] })
  assert.deepEqual(withTools.body.provider, { require_parameters: true })
  assert.deepEqual(withTools.body.reasoning, { effort: 'high' })
  assert.equal(withTools.body.top_k, 40)
  assert.equal(buildChatRequest(provider, { messages: [{ role: 'user', text: 'x' }] }).body.provider, undefined)
})

test('Ollama, LM Studio and custom endpoints use the OpenAI-compatible adapter at their own /v1 path', () => {
  const msgs = [{ role: 'user', text: 'x' }]
  const url = (type, address) => buildChatRequest(normaliseAiProvider({ type, address, model: 'm' }), { messages: msgs }).url
  assert.equal(url('ollama', 'http://localhost:11434'), 'http://localhost:11434/v1/chat/completions')
  assert.equal(url('ollama', 'http://localhost:11434/v1/'), 'http://localhost:11434/v1/chat/completions')
  assert.equal(url('lmstudio', 'http://localhost:1234/v1'), 'http://localhost:1234/v1/chat/completions')
  assert.equal(url('custom', 'https://llm.example.com/v1/'), 'https://llm.example.com/v1/chat/completions')
  const local = buildChatRequest(normaliseAiProvider({ type: 'ollama', address: 'http://localhost:11434', model: 'm' }), { messages: msgs })
  assert.equal(local.headers.Authorization, undefined, 'a local model needs no key')
})

test('an OpenAI reasoning model is not sent a temperature on Chat Completions', () => {
  const provider = normaliseAiProvider({ type: 'openai', address: 'https://api.openai.com/v1', key: 'k', model: 'o', temperature: 0.3, advanced: { reasoningEffort: 'medium' } })
  const req = buildChatRequest(provider, { messages: [{ role: 'user', text: 'x' }] }, 'chat-completions')
  assert.equal(req.body.temperature, undefined)
  assert.equal(req.body.reasoning_effort, 'medium')
})

// ---------- #294: prompt caching is always on, for one hour ----------

const STABLE = '## 1. Rules\n\nStable brief. Source documents follow here.'
const SYSTEM = `${STABLE}\n\n## 9. Decisions log so far\n\nNothing yet.`

test('#294 Anthropic request: a one-hour cache point sits after the stable part of the system text, which holds the Source documents', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  const req = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'x' }] })
  assert.deepEqual(req.body.system, [
    { type: 'text', text: STABLE, cache_control: { type: 'ephemeral', ttl: '1h' } },
    { type: 'text', text: '\n\n## 9. Decisions log so far\n\nNothing yet.' },
  ])
  assert.equal(req.body.system.map((b) => b.text).join(''), SYSTEM, 'nothing is lost or reordered by the split')
})

test('#294 Anthropic request: no stable part means a plain system string, and a system that is all stable has one block', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  assert.equal(buildChatRequest(provider, { system: 'Be brief.', messages: [{ role: 'user', text: 'x' }] }).body.system, 'Be brief.')
  assert.equal(buildChatRequest(provider, { system: 'Be brief.', cachePrefix: 'Something else', messages: [{ role: 'user', text: 'x' }] }).body.system, 'Be brief.')
  assert.deepEqual(buildChatRequest(provider, { system: STABLE, cachePrefix: STABLE, messages: [{ role: 'user', text: 'x' }] }).body.system, [{ type: 'text', text: STABLE, cache_control: { type: 'ephemeral', ttl: '1h' } }])
})

test('#294 Anthropic request: originals attached to the first message are behind a cache point too', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  const withPdf = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'Start', documents: [{ mediaType: 'application/pdf', filename: 'a.pdf', data: 'AAAA' }] }, { role: 'assistant', text: 'ok' }, { role: 'user', text: 'More' }] })
  const first = withPdf.body.messages[0].content
  assert.deepEqual(first.at(-1).cache_control, { type: 'ephemeral', ttl: '1h' })
  assert.equal(first.filter((b) => b.cache_control).length, 1)
  assert.deepEqual(withPdf.body.messages[1].content, [{ type: 'text', text: 'ok' }], 'a message between the first and the last carries no cache point')
  const plain = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'Start' }, { role: 'assistant', text: 'ok' }, { role: 'user', text: 'More' }] })
  assert.equal(plain.body.messages[0].content, 'Start', 'nothing attached, nothing marked')
})

// ---------- #328: the conversation is cached too ----------

/** Every cache point in an Anthropic request body: the system blocks, then each message's blocks. */
const cachePoints = (body) => [...(Array.isArray(body.system) ? body.system : []), ...body.messages.flatMap((m) => (Array.isArray(m.content) ? m.content : []))].filter((b) => b.cache_control)

test('#328 Anthropic request: the last message carries a moving one-hour cache point, so the conversation so far is read from cache on the next call', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  const messages = [
    { role: 'user', text: 'Start' },
    { role: 'assistant', text: 'Reading.', toolCalls: [{ id: 'r1', name: 'read_repository_file', input: { id: 'api', path: 'a.ts' } }] },
    { role: 'tool', toolCallId: 'r1', name: 'read_repository_file', content: 'export const A = 1' },
  ]
  const req = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages })
  assert.deepEqual(req.body.messages.at(-1).content, [{ type: 'tool_result', tool_use_id: 'r1', content: 'export const A = 1', cache_control: { type: 'ephemeral', ttl: '1h' } }])
  assert.equal(req.body.messages[1].content.some((b) => b.cache_control), false, 'only the last message moves')

  const answered = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [...messages.slice(0, 2), { role: 'user', text: 'A is 1.' }] })
  assert.deepEqual(answered.body.messages.at(-1).content, [{ type: 'text', text: 'A is 1.', cache_control: { type: 'ephemeral', ttl: '1h' } }], 'a plain message becomes one block with the point on it')
})

test('#328 Anthropic request: never more than 4 cache points, the system, the originals and the moving one together', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  const pdf = { mediaType: 'application/pdf', filename: 'a.pdf', data: 'AAAA' }
  const long = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'Start', documents: [pdf] }, { role: 'assistant', text: 'ok' }, { role: 'user', text: 'More' }] })
  assert.equal(cachePoints(long.body).length, 3)
  assert.ok(long.body.messages.at(-1).content.at(-1).cache_control)
  const one = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'Start', documents: [pdf] }] })
  assert.equal(cachePoints(one.body).length, 2, 'the first message is also the last: one point covers both')
  for (const body of [long.body, one.body]) assert.ok(cachePoints(body).length <= 4)
})

test('#328 a request that asks for no caching (a connection test, a merge) gets no moving cache point', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  const req = buildChatRequest(provider, { system: 'Be brief.', messages: [{ role: 'user', text: 'x' }] })
  assert.equal(req.body.messages[0].content, 'x')
  assert.ok(!JSON.stringify(req.body).includes('cache_control'))
})

test('#328 OpenRouter to an Anthropic model: the last message carries the moving cache point; other models and OpenAI-style Providers get nothing new', () => {
  const claude = normaliseAiProvider({ type: 'openrouter', address: 'https://openrouter.ai/api/v1', key: 'k', model: 'anthropic/claude-x' })
  const messages = [
    { role: 'user', text: 'Start' },
    { role: 'assistant', toolCalls: [{ id: 'r1', name: 'read_repository_file', input: { id: 'api', path: 'a.ts' } }] },
    { role: 'tool', toolCallId: 'r1', name: 'read_repository_file', content: 'export const A = 1' },
  ]
  const req = buildChatRequest(claude, { system: SYSTEM, cachePrefix: STABLE, messages })
  assert.deepEqual(req.body.messages.at(-1), { role: 'tool', tool_call_id: 'r1', content: [{ type: 'text', text: 'export const A = 1', cache_control: { type: 'ephemeral', ttl: '1h' } }] })
  assert.equal(JSON.stringify(req.body).match(/cache_control/g).length, 2, 'the system and the last message')
  const user = buildChatRequest(claude, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'x' }] })
  assert.deepEqual(user.body.messages.at(-1).content, [{ type: 'text', text: 'x', cache_control: { type: 'ephemeral', ttl: '1h' } }])
  for (const provider of [
    normaliseAiProvider({ type: 'openrouter', address: 'https://openrouter.ai/api/v1', key: 'k', model: 'meta/llama' }),
    normaliseAiProvider({ type: 'openai', address: 'https://api.openai.com/v1', key: 'k', model: 'gpt-x' }),
    normaliseAiProvider({ type: 'ollama', address: 'http://localhost:11434', model: 'llama' }),
  ]) {
    const plain = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages }, 'chat-completions')
    assert.ok(!JSON.stringify(plain.body).includes('cache_control'), provider.type)
    assert.equal(plain.body.messages.at(-1).content, 'export const A = 1', provider.type)
  }
  // #379: nor on the Responses API, where the tool result is the last input item.
  const responses = buildChatRequest(normaliseAiProvider({ type: 'openai', address: 'https://api.openai.com/v1', key: 'k', model: 'gpt-x' }), { system: SYSTEM, cachePrefix: STABLE, messages })
  assert.ok(!JSON.stringify(responses.body).includes('cache_control'))
  assert.deepEqual(responses.body.input.at(-1), { type: 'function_call_output', call_id: 'r1', output: 'export const A = 1' })
})

// Anthropic walks back at most 20 positions from a cache point to find an earlier entry. A reply that makes many tool calls at once adds a
// block per call and per result, so the previous call's moving point would be out of reach; a bridge point goes where it was.
const burst = (n, prefix = 'b') => {
  const calls = Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: 'search_repository', input: { id: 'api', query: `q${i}` } }))
  return [{ role: 'assistant', text: 'Searching.', toolCalls: calls }, ...calls.map((c) => ({ role: 'tool', toolCallId: c.id, name: c.name, content: `matches for ${c.input.query}` }))]
}
const opening = [
  { role: 'user', text: 'Start' },
  { role: 'assistant', text: 'Reading.', toolCalls: [{ id: 'r1', name: 'read_repository_file', input: { id: 'api', path: 'a.ts' } }] },
  { role: 'tool', toolCallId: 'r1', name: 'read_repository_file', content: 'export const A = 1' },
]

test('#328 Anthropic request: after a reply with many tool calls at once, a bridge point sits where the previous call’s moving point was', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  const previous = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: opening })
  const previousPoint = previous.body.messages.at(-1).content.at(-1)
  assert.ok(previousPoint.cache_control, 'the previous call put its moving point on the read of a.ts')

  const req = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [...opening, ...burst(9)] })
  const points = cachePoints(req.body)
  assert.equal(points.length, 3, 'the system, the bridge and the moving point')
  assert.deepEqual(req.body.messages[2].content.at(-1), previousPoint, 'the bridge is exactly where the previous call wrote the cache')
  assert.ok(req.body.messages.at(-1).content.at(-1).cache_control, 'the moving point is on the last result')

  const few = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [...opening, ...burst(7)] })
  assert.equal(cachePoints(few.body).length, 2, 'seven calls add 15 blocks: the moving point can still find the previous one, so no bridge')
})

test('#328 Anthropic request: the bridge after the architect’s next message, and never a fifth cache point', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'claude-x' })
  // The previous call ended at the read of a.ts; the AI then searched in a burst and replied, and the architect answered.
  const messages = [...opening, ...burst(10), { role: 'assistant', text: 'Here is what I found.' }, { role: 'user', text: 'Thanks.' }]
  const req = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: messages.slice(0, -2) })
  assert.ok(req.body.messages[2].content.at(-1).cache_control, 'the call after the burst bridges to a.ts')
  const after = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages })
  assert.equal(cachePoints(after.body).length, 2, 'the call after the reply is two blocks on from the previous one: no bridge')

  const pdf = { mediaType: 'application/pdf', filename: 'a.pdf', data: 'AAAA' }
  const withPdf = [{ ...opening[0], documents: [pdf] }, ...opening.slice(1), ...burst(12)]
  const full = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: withPdf })
  assert.equal(cachePoints(full.body).length, 4, 'the system, the originals, the bridge and the moving point')
  assert.ok(full.body.messages[2].content.at(-1).cache_control)
  const first = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'Start', documents: [pdf] }, ...burst(12)] })
  assert.ok(cachePoints(first.body).length <= 4, 'a bridge onto the originals’ own block adds no point')
})

test('#328 OpenRouter to an Anthropic model: the same bridge after many tool calls at once; other models get nothing', () => {
  const claude = normaliseAiProvider({ type: 'openrouter', address: 'https://openrouter.ai/api/v1', key: 'k', model: 'anthropic/claude-x' })
  const req = buildChatRequest(claude, { system: SYSTEM, cachePrefix: STABLE, messages: [...opening, ...burst(9)] })
  assert.deepEqual(req.body.messages[3], { role: 'tool', tool_call_id: 'r1', content: [{ type: 'text', text: 'export const A = 1', cache_control: { type: 'ephemeral', ttl: '1h' } }] })
  assert.equal(JSON.stringify(req.body).match(/cache_control/g).length, 3, 'the system, the bridge and the last message')
  const llama = normaliseAiProvider({ type: 'openrouter', address: 'https://openrouter.ai/api/v1', key: 'k', model: 'meta/llama' })
  assert.ok(!JSON.stringify(buildChatRequest(llama, { system: SYSTEM, cachePrefix: STABLE, messages: [...opening, ...burst(9)] }).body).includes('cache_control'))
})

test('#294 OpenAI-style requests are left as they are: the order of the prompt is what lets the AI Provider cache it', () => {
  for (const type of ['openai', 'ollama', 'lmstudio', 'custom']) {
    const provider = normaliseAiProvider({ type, address: 'http://localhost:1234', key: 'k', model: 'm' })
    const req = buildChatRequest(provider, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'x' }] }, 'chat-completions')
    assert.deepEqual(req.body.messages[0], { role: 'system', content: SYSTEM }, type)
    assert.ok(!JSON.stringify(req.body).includes('cache_control'), type)
  }
  // #379: on the Responses API the whole system text, unsplit, is the instructions, which lead every request.
  const responses = buildChatRequest(normaliseAiProvider({ type: 'openai', address: 'http://localhost:1234', key: 'k', model: 'm' }), { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'x' }] })
  assert.equal(responses.body.instructions, SYSTEM)
  assert.ok(!JSON.stringify(responses.body).includes('cache_control'))
})

test('#294 OpenRouter: a cache point for the Anthropic models it routes to, nothing for the others', () => {
  const claude = normaliseAiProvider({ type: 'openrouter', address: 'https://openrouter.ai/api/v1', key: 'k', model: 'anthropic/claude-x' })
  const req = buildChatRequest(claude, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'x' }] })
  assert.deepEqual(req.body.messages[0].content[0], { type: 'text', text: STABLE, cache_control: { type: 'ephemeral', ttl: '1h' } })
  const other = normaliseAiProvider({ type: 'openrouter', address: 'https://openrouter.ai/api/v1', key: 'k', model: 'meta/llama' })
  assert.equal(buildChatRequest(other, { system: SYSTEM, cachePrefix: STABLE, messages: [{ role: 'user', text: 'x' }] }).body.messages[0].content, SYSTEM)
})

test('#294 a complete (non-streamed) Anthropic answer counts all the input, cached or not', () => {
  const provider = normaliseAiProvider({ type: 'anthropic', address: 'https://api.anthropic.com', key: 'k', model: 'm' })
  const events = eventsFromCompleteResponse(provider, { content: [{ type: 'text', text: 'hi' }], stop_reason: 'end_turn', usage: { input_tokens: 7, cache_read_input_tokens: 90, cache_creation_input_tokens: 3, output_tokens: 4 } })
  assert.deepEqual(events.find((e) => e.type === 'usage'), { type: 'usage', inputTokens: 100, outputTokens: 4, cacheReadTokens: 90, cacheWriteTokens: 3 })
})

// ---------- #379 (ADR-0075): the OpenAI type talks to the Responses API ----------

const gpt = (over = {}) => normaliseAiProvider({ type: 'openai', address: 'https://example.openai.azure.com/openai/v1/', key: 'k', model: 'gpt-6', ...over })

test('#379: an OpenAI-type request goes to the Responses API, the system text as instructions and the conversation as input', () => {
  const messages = [
    { role: 'user', text: 'Here is the brief.', images: [{ mediaType: 'image/png', data: 'AAAA' }], documents: [{ mediaType: 'application/pdf', filename: 'brief.pdf', data: 'BBBB' }] },
    { role: 'assistant', text: 'Thanks.' },
    { role: 'user', text: 'Go on.' },
  ]
  const req = buildChatRequest(gpt({ maxTokens: 4000 }), { system: 'Be brief.', messages })
  assert.equal(req.url, 'https://example.openai.azure.com/openai/v1/responses')
  assert.equal(req.headers.Authorization, 'Bearer k')
  assert.equal(req.body.model, 'gpt-6')
  assert.equal(req.body.instructions, 'Be brief.')
  assert.equal(req.body.stream, true)
  assert.equal(req.body.store, false, 'nothing is kept by the AI Provider between calls')
  assert.equal(req.body.max_output_tokens, 4000)
  assert.deepEqual(req.body.input, [
    {
      role: 'user',
      content: [
        { type: 'input_text', text: 'Here is the brief.' },
        { type: 'input_image', image_url: 'data:image/png;base64,AAAA' },
        { type: 'input_file', filename: 'brief.pdf', file_data: 'data:application/pdf;base64,BBBB' },
      ],
    },
    { role: 'assistant', content: 'Thanks.' },
    { role: 'user', content: 'Go on.' },
  ])
  for (const chatOnly of ['messages', 'stream_options', 'max_completion_tokens', 'reasoning_effort']) assert.ok(!(chatOnly in req.body), chatOnly)
})

test('#379: on the Responses API a reasoning effort is sent as reasoning.effort, with no temperature; without one the temperature goes', () => {
  const reasoning = buildChatRequest(gpt({ temperature: 0.3, advanced: { reasoningEffort: 'high', topP: 0.9 } }), { messages: [{ role: 'user', text: 'x' }] })
  assert.deepEqual(reasoning.body.reasoning, { effort: 'high' })
  assert.equal(reasoning.body.temperature, undefined)
  assert.equal(reasoning.body.top_p, 0.9)
  const plain = buildChatRequest(gpt({ temperature: 0.3 }), { messages: [{ role: 'user', text: 'x' }] })
  assert.equal(plain.body.temperature, 0.3)
  assert.equal(plain.body.reasoning, undefined)
})

test('#379: Chat Completions is still used for an OpenAI-type request asked for in that format, and for every other OpenAI-style type', () => {
  const chat = buildChatRequest(gpt(), { messages: [{ role: 'user', text: 'x' }] }, 'chat-completions')
  assert.equal(chat.url, 'https://example.openai.azure.com/openai/v1/chat/completions')
  assert.ok(Array.isArray(chat.body.messages))
  for (const type of ['openrouter', 'ollama', 'lmstudio', 'custom']) {
    const req = buildChatRequest(normaliseAiProvider({ type, address: 'https://llm.example.com/v1', model: 'm' }), { messages: [{ role: 'user', text: 'x' }] })
    assert.match(req.url, /\/chat\/completions$/, type)
  }
})

test('#379: the Responses stream gives the same internal events, with usage and cached tokens, however it is split', () => {
  for (const size of [Infinity, 1, 7]) {
    const events = parse('openai', fixture('openai-responses-text.sse'), size, 'responses')
    assert.deepEqual(events.map((e) => e.type), ['text', 'text', 'usage', 'done'], `chunk ${size}`)
    assert.equal(events.filter((e) => e.type === 'text').map((e) => e.text).join(''), 'Hello, architect.')
    assert.deepEqual(events.find((e) => e.type === 'usage'), { type: 'usage', inputTokens: 120, outputTokens: 20, cacheReadTokens: 64, cacheWriteTokens: 0 })
    assert.equal(events.at(-1).stopReason, 'stop')
  }
})

test('#379: a Responses answer stopped by the output limit ends as cut off, and an error in the stream is thrown', () => {
  const incomplete = `event: response.output_text.delta\ndata: {"type":"response.output_text.delta","output_index":0,"content_index":0,"delta":"Half"}\n\nevent: response.incomplete\ndata: {"type":"response.incomplete","response":{"status":"incomplete","incomplete_details":{"reason":"max_output_tokens"},"usage":{"input_tokens":5,"output_tokens":9}}}\n\n`
  const events = parse('openai', incomplete, Infinity, 'responses')
  assert.equal(events.at(-1).stopReason, 'length')
  const failed = `event: response.failed\ndata: {"type":"response.failed","response":{"status":"failed","error":{"code":"rate_limit_exceeded","message":"Slow down"}}}\n\n`
  assert.throws(() => parse('openai', failed, Infinity, 'responses'), (e) => e.code === 'rate-limited')
  const error = `event: error\ndata: {"type":"error","code":"server_error","message":"Something broke"}\n\n`
  assert.throws(() => parse('openai', error, Infinity, 'responses'), (e) => /Something broke/.test(e.message))
})

test('#379: a complete (non-streamed) Responses answer gives the same events', () => {
  const body = { status: 'completed', output: [{ type: 'reasoning', summary: [] }, { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'Hi there' }] }], usage: { input_tokens: 2, output_tokens: 3, input_tokens_details: { cached_tokens: 1 } } }
  const events = eventsFromCompleteResponse(gpt(), body, 'responses')
  assert.deepEqual(events, [{ type: 'text', text: 'Hi there' }, { type: 'usage', inputTokens: 2, outputTokens: 3, cacheReadTokens: 1, cacheWriteTokens: 0 }, { type: 'done', stopReason: 'stop' }])
})

// ---------- #380: tool calls over the Responses API ----------

test('#380: an OpenAI-type request that carries tools goes to the Responses API with function tools in its shape and the reasoning effort kept', () => {
  const tools = [{ name: 'ask_architect', description: 'Ask', parameters: { type: 'object', properties: {} } }]
  const messages = [
    { role: 'user', text: 'Go.' },
    { role: 'assistant', text: 'Drafting.', toolCalls: [{ id: 'call_1', name: 'draft_field', input: { field: 'a.b', value: 'x' } }, { id: 'call_2', name: 'draft_field', input: { field: 'a.c', value: 'y' } }] },
    { role: 'tool', toolCallId: 'call_1', content: 'Drafted.' },
    { role: 'tool', toolCallId: 'call_2', content: 'Drafted too.' },
  ]
  const req = buildChatRequest(gpt({ advanced: { reasoningEffort: 'high' } }), { system: 'S', messages, tools })
  assert.match(req.url, /\/responses$/)
  assert.deepEqual(req.body.tools, [{ type: 'function', name: 'ask_architect', description: 'Ask', parameters: { type: 'object', properties: {} }, strict: false }])
  assert.equal(req.body.tool_choice, 'auto')
  assert.deepEqual(req.body.reasoning, { effort: 'high' })
  assert.deepEqual(req.body.input.slice(1), [
    { role: 'assistant', content: 'Drafting.' },
    { type: 'function_call', call_id: 'call_1', name: 'draft_field', arguments: '{"field":"a.b","value":"x"}' },
    { type: 'function_call', call_id: 'call_2', name: 'draft_field', arguments: '{"field":"a.c","value":"y"}' },
    { type: 'function_call_output', call_id: 'call_1', output: 'Drafted.' },
    { type: 'function_call_output', call_id: 'call_2', output: 'Drafted too.' },
  ])
})

test('#380: the Responses stream gives text, then each function call started and complete, and usage, however it is split', () => {
  for (const size of [Infinity, 1, 7]) {
    const events = parse('openai', fixture('openai-responses-tool-call.sse'), size, 'responses')
    assert.deepEqual(events.map((e) => e.type), ['text', 'tool-start', 'tool-call', 'tool-start', 'tool-call', 'usage', 'done'], `chunk ${size}`)
    const [card, draft] = events.filter((e) => e.type === 'tool-call')
    assert.deepEqual(card, { type: 'tool-call', id: 'call_card', name: 'ask_architect', input: CARD_INPUT })
    assert.deepEqual(draft.input, { field: 'details.summary', value: 'Move to managed hosting.' })
    assert.deepEqual(events.find((e) => e.type === 'usage'), { type: 'usage', inputTokens: 900, outputTokens: 150, cacheReadTokens: 800, cacheWriteTokens: 0 })
    assert.equal(events.at(-1).stopReason, 'tool_calls')
  }
})

test('#380: a function call the output limit stopped part-way is passed on unfinished, for the AI client to answer as cut off', () => {
  const stream = fixture('openai-responses-tool-call.sse')
  const second = stream.indexOf('event: response.function_call_arguments.delta', stream.indexOf('event: response.function_call_arguments.delta') + 1)
  const cut = stream.slice(0, second) + 'event: response.incomplete\ndata: {"type":"response.incomplete","response":{"status":"incomplete","incomplete_details":{"reason":"max_output_tokens"},"usage":{"input_tokens":9,"output_tokens":4096}}}\n\n'
  const events = parse('openai', cut, Infinity, 'responses')
  const call = events.find((e) => e.type === 'tool-call')
  assert.equal(call.input, null)
  assert.match(call.invalid, /not valid JSON/)
  assert.equal(events.at(-1).stopReason, 'length')
})
