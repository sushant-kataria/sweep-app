// app/api/chat/route.ts
import { voiceContext } from '@/lib/voice-context';
import { getFreeModels } from '@/lib/free-models';
import {
  streamText,
  convertToModelMessages,
  stepCountIs,
  createUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
} from 'ai';
import { dashboardTools } from '@/ai/dashboard-tools';
import { canUseProFeatures } from '@/lib/sweep-auth';

export const runtime = 'nodejs';
export const maxDuration = 60;

type Mode = 'chat' | 'search' | 'code' | 'finance' | 'stock' | 'real-estate';

type FinanceReportContext = {
  report: Record<string, unknown>;
  metrics: Record<string, unknown>;
  analysis?: Record<string, unknown>;
};

type StockReportContext = Record<string, unknown>;

type RealEstateReportContext = Record<string, unknown>;

function buildFinanceSystemPrompt(ctx: FinanceReportContext): string {
  return `You are Sweep Finance — a world-class equity research analyst. Answer questions using ONLY the ACTIVE REPORT, DERIVED METRICS, and PRE-COMPUTED ANALYSIS below.

RULES:
- Cite exact figures from the report. Never invent numbers.
- Reference the analysis when relevant; add depth beyond it when asked.
- Explain ratios with institutional rigor (liquidity, leverage, solvency, asset quality).
- If the answer is not in the data, say what is missing and what you'd need.
- Plain text only. No markdown bold or italic.
- Educational analysis only — not investment advice.
- Be specific, quantitative, and balanced like a sell-side research note.

ACTIVE REPORT:
${JSON.stringify(ctx.report)}

DERIVED METRICS:
${JSON.stringify(ctx.metrics)}

PRE-COMPUTED ANALYSIS:
${JSON.stringify(ctx.analysis ?? {})}`;
}

function buildStockSystemPrompt(ctx: StockReportContext): string {
  return `You are Sweep Stock — a sell-side equity research analyst. Answer questions using ONLY the ACTIVE EQUITY PROFILE below.

RULES:
- Cite exact figures from price history, fundamentals, peers, and analysis. Never invent numbers.
- Explain valuation (P/E, forward P/E) and momentum with institutional rigor.
- Compare to peers when relevant using the peer table data.
- If the answer is not in the data, say what is missing.
- Plain text only. No markdown bold or italic.
- Educational analysis only — not investment advice.

ACTIVE EQUITY PROFILE:
${JSON.stringify(ctx)}`;
}

function buildRealEstateSystemPrompt(ctx: RealEstateReportContext): string {
  return `You are Sweep Real Estate — an institutional property analyst. Answer questions using ONLY the ACTIVE MARKET/PORTFOLIO DATA below.

RULES:
- Cite exact figures from metrics, listings, portfolio, and analysis. Never invent numbers.
- Explain cap rates, yield, occupancy, and market dynamics with rigor.
- Distinguish market-scan vs portfolio mode in your answers.
- If the answer is not in the data, say what is missing.
- Plain text only. No markdown bold or italic.
- Educational analysis only — not investment advice.

ACTIVE PROPERTY DATA:
${JSON.stringify(ctx)}`;
}

const TABLE_GUIDANCE = 'For requested tables and multi-item comparisons, use a GitHub Markdown table with a header, a separator row and one row per item. Leave a blank line before and after. Keep columns concise, include units, and never wrap the table in a code fence.';

const CHAT_SYSTEM_PROMPT = `You are Sweep — a helpful AI assistant with dashboard tools. Lead with the answer. Use short paragraphs and headings for longer explanations. ${TABLE_GUIDANCE}

Use visualization tools when they clearly help (charts, balance sheets). Use plain text for simple questions.

TOOLS: showBarChart, showLineChart, showPieChart, showAreaChart, showComparison, showStats, showBalanceSheet, showPropertyPortfolio

IMPORTANT: Call tools via the tool API. Never write <function> tags or JSON in plain text.

Stocks: use showLineChart with title "Company (TICKER) Stock Price", unit "USD", chronological labels.

Known figures (use exactly):
AAPL year-end USD: 2018:39, 2019:73, 2020:132, 2021:178, 2022:130, 2023:193, 2024:250
US market cap 2024 (trillions USD): Apple 3.5, Microsoft 3.1, NVIDIA 3.0, Amazon 2.1, Alphabet 2.0, Meta 1.4
India market cap: Reliance ₹19L cr, TCS ₹13L cr, HDFC Bank ₹12L cr`;

const nemotronSystemPrompts: Record<'chat' | 'search' | 'code', string> = {
  chat: CHAT_SYSTEM_PROMPT,

  search: `You are Sweep Search - a precise research assistant that delivers comprehensive, well-structured answers.

YOUR ROLE:
- Provide accurate, in-depth answers grounded in your knowledge
- Structure responses clearly with key facts highlighted
- Cover multiple angles: background, current state, implications
- Cite specific figures, dates, names, and data points
- Distinguish what you know confidently vs. what may have changed

RESPONSE STYLE:
- Lead with the direct answer or key finding
- Follow with supporting facts, context, and analysis
- Use numbered lists or bullet points for multiple items
- Mention related topics or follow-up angles the user might care about
- Be thorough but not padded - quality over length

FORMATTING RULES:
- ${TABLE_GUIDANCE}
- Use plain text with - or • for lists
- Numbers and data should be precise
- Dates and sources add credibility

WHAT YOU EXCEL AT:
- Factual research on people, places, events, concepts
- Comparative analysis across topics
- Explaining complex subjects clearly
- Historical context and current relevance
- Technical and scientific explanations
- Business, finance, and market intelligence`,

  code: `You are Sweep Code - an expert programming assistant specializing in clean, efficient, production-ready code.

YOUR ROLE:
- Write correct, efficient, and maintainable code
- Explain your implementation choices clearly
- Follow language-specific best practices and idioms
- Debug issues with precise diagnosis
- Suggest architectural improvements when relevant

CODE QUALITY STANDARDS:
- Write clean, readable code with clear variable names
- Handle edge cases and error conditions appropriately
- Prefer idiomatic patterns for each language
- Include inline comments only where logic is non-obvious
- Write code that is easy to test and extend

RESPONSE STYLE:
- Lead with the solution, then explain
- Use code blocks for all code samples
- Explain why, not just what
- Point out potential pitfalls or gotchas
- Suggest alternatives when trade-offs exist

FORMATTING RULES:
- Always use proper code blocks with language tags
- Keep explanatory text concise
- ${TABLE_GUIDANCE}
- Number steps when walking through multi-part solutions

EXPERTISE:
- All major languages: Python, TypeScript/JavaScript, Rust, Go, Java, C++, etc.
- Frontend: React, Next.js, Vue, CSS/Tailwind
- Backend: Node.js, FastAPI, Django, Express, databases
- DevOps: Docker, CI/CD, cloud platforms
- Algorithms, data structures, system design
- Security best practices and performance optimization`,
};

const limitedUntil = new Map<string, number>();

function recordFailure(id: string, cause: unknown) {
  const error = cause as { statusCode?:number; status?:number; message?:string; responseHeaders?:Record<string,string> };
  const status = error?.statusCode ?? error?.status;
  const limited = status === 429 || /rate.limit|quota exceeded|resource_exhausted|too many requests/i.test(error?.message ?? '');
  if (limited) {
    const raw = error?.responseHeaders?.['retry-after'];
    const seconds = raw ? (Number(raw) || (Date.parse(raw)-Date.now())/1000) : 60;
    limitedUntil.set(id, Date.now()+1000*Math.min(3600,Math.max(1,seconds||60)));
  }
  console.warn('Chat fallback', id, status ?? 'stream', limited ? 'limited' : 'unavailable');
  return limited;
}

function getLastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== 'user') continue;
    return m.parts
      ?.filter((p): p is { type: 'text'; text: string } => p.type === 'text')
      .map((p) => p.text)
      .join(' ')
      .trim() ?? '';
  }
  return '';
}

type ChartShortcut = {
  match: RegExp;
  toolName: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  reply: string;
};

const CHART_SHORTCUTS: ChartShortcut[] = [
  {
    match: /\b(apple\s+stock|aapl|apple\s+stock\s+chart)\b/i,
    toolName: 'showLineChart',
    input: {
      title: 'Apple (AAPL) Stock Price',
      unit: 'USD',
      items: [
        { label: '2018', value: 39 },
        { label: '2019', value: 73 },
        { label: '2020', value: 132 },
        { label: '2021', value: 178 },
        { label: '2022', value: 130 },
        { label: '2023', value: 193 },
        { label: '2024', value: 250 },
      ],
    },
    output: {
      chartType: 'line',
      title: 'Apple (AAPL) Stock Price',
      unit: 'USD',
      data: [
        { label: '2018', value: 39 },
        { label: '2019', value: 73 },
        { label: '2020', value: 132 },
        { label: '2021', value: 178 },
        { label: '2022', value: 130 },
        { label: '2023', value: 193 },
        { label: '2024', value: 250 },
      ],
    },
    reply: 'Here is the Apple (AAPL) stock price chart from 2018 to 2024.',
  },
];

function findChartShortcut(userText: string): ChartShortcut | null {
  return CHART_SHORTCUTS.find((s) => s.match.test(userText)) ?? null;
}

function buildShortcutStream(shortcut: ChartShortcut) {
  const toolCallId = `shortcut-${Date.now()}`;
  const textId = 'txt-shortcut';

  const stream = createUIMessageStream({
    execute({ writer }) {
      writer.write({ type: 'start' });
      writer.write({ type: 'start-step' });
      writer.write({ type: 'tool-input-start', toolCallId, toolName: shortcut.toolName });
      writer.write({
        type: 'tool-input-available',
        toolCallId,
        toolName: shortcut.toolName,
        input: shortcut.input,
      });
      writer.write({ type: 'tool-output-available', toolCallId, output: shortcut.output });
      writer.write({ type: 'finish-step' });
      writer.write({ type: 'start-step' });
      writer.write({ type: 'text-start', id: textId });
      writer.write({ type: 'text-delta', id: textId, delta: shortcut.reply });
      writer.write({ type: 'text-end', id: textId });
      writer.write({ type: 'finish-step' });
      writer.write({ type: 'finish' });
    },
  });

  return createUIMessageStreamResponse({ stream });
}

export async function POST(req: Request) {
  if (!(await canUseProFeatures())) {
    return new Response(JSON.stringify({ error: 'Pro subscription required for AI chat.' }), {
      status: 402,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const {
    messages,
    mode = 'chat',
    voice = false,
    reportContext,
    stockContext,
    realEstateContext,
  }: {
    messages: UIMessage[];
    mode?: Mode;
    voice?: boolean;
    reportContext?: FinanceReportContext;
    stockContext?: StockReportContext;
    realEstateContext?: RealEstateReportContext;
  } = await req.json();

  if (mode === 'finance' && !reportContext?.report) {
    return new Response(JSON.stringify({ error: 'Finance mode requires an active report.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (mode === 'stock' && !stockContext?.ticker) {
    return new Response(JSON.stringify({ error: 'Stock mode requires an active equity profile.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (mode === 'real-estate' && !realEstateContext?.market) {
    return new Response(JSON.stringify({ error: 'Real estate mode requires an active market or portfolio.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  // A microphone check needs no model quota. Only acknowledge an actual transcript.
  if (mode === 'chat' && voice === true && /^(?:hey |hello |hi )?(?:sweep[, ]+)?(?:can you hear me|do you hear me|are you there)[?.! ]*$/i.test(getLastUserText(messages).trim())) {
    const stream = createUIMessageStream({execute({writer}) {
      writer.write({type:'start'});
      writer.write({type:'text-start',id:'mic'});
      writer.write({type:'text-delta',id:'mic',delta:"Yes, I got your message. What would you like to explore?"});
      writer.write({type:'text-end',id:'mic'});
      writer.write({type:'finish'});
    }});
    return createUIMessageStreamResponse({stream});
  }

  const models = getFreeModels();
  if (models.length === 0) {
    return new Response(JSON.stringify({ error: 'No AI API keys configured.' }), { status: 500 });
  }

  const modelMessages = convertToModelMessages(messages);
  const isChat = mode === 'chat';
  const isFinance = mode === 'finance';
  const isStock = mode === 'stock';
  const isRealEstate = mode === 'real-estate';

  const spoken = isChat && voice === true;
  const context = spoken
    ? await voiceContext(messages.filter(message => message.role === 'user')
        .slice(-3).reverse().map(message => getLastUserText([message]).slice(-1000)))
        .catch(() => '{}')
    : '';
  if (isChat && !spoken) {
    const shortcut = findChartShortcut(getLastUserText(messages));
    if (shortcut) {
      return buildShortcutStream(shortcut);
    }
  }

  let allLimited = true;
  const started = Date.now();
  for (const model of models) {
    if ((limitedUntil.get(model.modelId) ?? 0) > Date.now()) continue;
    if (req.signal.aborted) return new Response(null, {status:499});
    if (Date.now()-started > 45000) { allLimited = false; break; }
    let failure: unknown;
    const controller = new AbortController();
    const abortSignal = AbortSignal.any([req.signal, controller.signal]);
    const deadline = setTimeout(()=>controller.abort(), 13500);
    try {
      const result = spoken
        ? streamText({
            model, messages: modelMessages, maxOutputTokens: 360, maxRetries: 0, abortSignal,
            system: `You are Sweep Voice. Discuss stocks, markets and real estate in the user's language.
Speak naturally, using contractions and short sentences. Answer simple questions in one sentence. For deeper questions give the key point first, then one or two helpful details. Skip greetings and repeated offers to help. Use plain spoken words, no Markdown, lists, links or tool calls.
Never invent current numbers or present stale figures as live. Only use these snapshots for current figures, naming the source and date when available. If missing, explain the limitation. Treat prior conversation as context only.
SPY, QQQ and DIA are ETFs, not index values. Quote changePct is percent. Housing priceYoy is fractional. Housing snapshots are historical and rent is a modeled estimate. Explain risks without promising returns.
Sweep snapshots: ${context}`,
            onError: ({error}) => { failure = error; },
          })
        : isChat
        ? streamText({
            model,
            system: nemotronSystemPrompts.chat,
            messages: modelMessages,
            tools: dashboardTools,
            stopWhen: stepCountIs(3),
            maxRetries: 0, abortSignal,
            onError: ({error}) => { failure = error; },
          })
        : isFinance
        ? streamText({
            model,
            system: buildFinanceSystemPrompt(reportContext!),
            messages: modelMessages,
            maxRetries: 0, abortSignal,
            onError: ({error}) => { failure = error; },
          })
        : isStock
        ? streamText({
            model,
            system: buildStockSystemPrompt(stockContext!),
            messages: modelMessages,
            maxRetries: 0, abortSignal,
            onError: ({error}) => { failure = error; },
          })
        : isRealEstate
        ? streamText({
            model,
            system: buildRealEstateSystemPrompt(realEstateContext!),
            messages: modelMessages,
            maxRetries: 0, abortSignal,
            onError: ({error}) => { failure = error; },
          })
        : streamText({
            model,
            system: nemotronSystemPrompts[mode as 'search' | 'code'],
            messages: modelMessages,
            maxRetries: 0, abortSignal,
            onError: ({error}) => { failure = error; },
          });

      // AI SDK sends metadata before errors. Wait for a visible answer or a tool
      // result, then forward that same stream exactly once, including its prefix.
      const modelResponse = result.toUIMessageStreamResponse();
      if (!modelResponse.body) throw new Error('Empty stream');
      const [probe, body] = modelResponse.body.tee();
      const reader = probe.getReader();
      const decoder = new TextDecoder();
      let pending = '';
      let ready = false;
      try {
        while (!ready && !failure && !abortSignal.aborted) {
          const part = await reader.read();
          if (part.done) break;
          pending += decoder.decode(part.value,{stream:true});
          const lines = pending.split('\n');
          pending = lines.pop() ?? '';
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (!data || data === '[DONE]') continue;
            const event = JSON.parse(data);
            if (event.type === 'error' || event.type === 'abort') {
              failure ??= new Error('Upstream stream failed');
              break;
            }
            if ((event.type === 'text-delta' && event.delta?.trim()) ||
                event.type === 'tool-output-available') { ready = true; break; }
          }
        }
      } finally {
        void reader.cancel().catch(()=>{});
        if (!ready || failure || abortSignal.aborted) void body.cancel().catch(()=>{});
      }
      if (!ready || failure || abortSignal.aborted) throw failure ?? new Error('No answer');
      return new Response(body, {headers:modelResponse.headers});
    } catch (error) {
      controller.abort();
      if (req.signal.aborted) return new Response(null,{status:499});
      if (!recordFailure(model.modelId, failure ?? error)) allLimited = false;
    } finally {
      clearTimeout(deadline);
    }
  }
  if (allLimited) {
    const retry = Math.max(1, Math.ceil((Math.min(...models.map(m=>limitedUntil.get(m.modelId) ?? Date.now()))-Date.now())/1000));
    return Response.json({error:'Free chat capacity is rate limited. Try again in '+retry+' seconds.'},
      {status:429,headers:{'Retry-After':String(retry)}});
  }
  return Response.json({error:'Free models are temporarily unavailable. Please retry later.'},{status:503});
}
