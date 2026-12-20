import { createOpenAI } from '@ai-sdk/openai';

const ids = ['openrouter/free', 'google/gemma-4-26b-a4b-it:free', 'nvidia/nemotron-3.5-lightning:free', 'liquid/lfm-3-1.7b:free'];
const baseURL = 'https://openrouter.ai/api/v1';

// Enforce zero pricing at the transport boundary, including SDK retries and tool steps.
export const freeFetch: typeof fetch = async (input, init) => {
  if (String(input) !== baseURL + '/chat/completions' || typeof init?.body !== 'string')
    throw new Error('Unsupported inference request');
  const body = JSON.parse(init.body);
  if (!ids.includes(body.model) || body.models || body.plugins || body.web_search_options ||
      body.messages?.some((m: {content:unknown})=>Array.isArray(m.content) &&
        m.content.some((part:{type:string})=>part.type !== 'text')))
    throw new Error('Only free text models and local tools are available');
  body.provider = { max_price: { prompt: 0, completion: 0, request: 0, image: 0 } };
  body.plugins = [];
  return fetch(input, {...init, redirect:'error', body: JSON.stringify(body)});
};

const router = createOpenAI({
  baseURL, apiKey: process.env.OPENROUTER_API_KEY, fetch: freeFetch,
  headers: { 'HTTP-Referer': 'https://sweep.inferas.in', 'X-Title':'Sweep' },
});

export function getFreeModels() {
  return process.env.OPENROUTER_API_KEY ? ids.map(id=>router.chat(id)) : [];
}
