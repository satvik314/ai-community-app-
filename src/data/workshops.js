// SAMPLE DATA. Replace with the real workshop calendar (or load it from the backend).
// Dates are set relative to the first time the app is opened, so every stage of the journey can be seen:
// one workshop is over (recording, build, certificate), the others are still to come.
const DAY = 24 * 60 * 60 * 1000;

function base() {
  let b = Number(localStorage.getItem('bfwai.demoBase'));
  if (!b) {
    const d = new Date();
    d.setHours(19, 30, 0, 0);
    b = d.getTime();
    localStorage.setItem('bfwai.demoBase', String(b));
  }
  return b;
}

const SAMPLE = [
  {
    id: 'first-agent',
    offset: -2,
    title: 'Build your first AI agent',
    about: 'Start from one LLM call and end with an agent that uses tools. Taught live by Satvik.',
    plate: 'console',
    kit: ['Slides', 'Starter notebook', 'Prompts used in the session'],
    build: {
      title: 'A support agent that answers from your own docs',
      time: '30 to 60 minutes',
      steps: [
        'Pick 3 to 5 pages of docs you know well.',
        'Give the agent one tool that searches those pages.',
        'Ask it 5 real questions and note where it gets things wrong.',
        'Record a one minute video of it answering, and post it.',
      ],
    },
  },
  {
    id: 'tool-calling-mcp',
    offset: 3,
    title: 'Tool calling and MCP from scratch',
    about: 'Write a tool, call it from a model, then serve the same tool over MCP. Taught live by Satvik.',
    plate: 'console',
    kit: ['Slides', 'Starter notebook', 'Prompts used in the session'],
    build: {
      title: 'One MCP server with a tool you would use every day',
      time: '30 to 60 minutes',
      steps: [
        'Choose one task you repeat every day.',
        'Write it as a single tool with a clear description.',
        'Serve it over MCP and call it from a chat client.',
        'Record a one minute video of the tool being called, and post it.',
      ],
    },
  },
  {
    id: 'rag-your-docs',
    offset: 10,
    title: 'RAG on your own documents',
    about: 'Chunk, embed, retrieve and answer with sources, on files you bring. Taught live by Satvik.',
    plate: 'console',
    kit: ['Slides', 'Starter notebook', 'Prompts used in the session'],
    build: {
      title: 'A question answering tool over one folder of your files',
      time: '30 to 60 minutes',
      steps: [
        'Pick one folder of documents.',
        'Index it and answer questions with the source shown.',
        'Find one question it gets wrong and fix the retrieval.',
        'Record a one minute video of it answering, and post it.',
      ],
    },
  },
];

const b = base();
export const WORKSHOPS = SAMPLE.map((w) => ({
  ...w,
  start: b + w.offset * DAY,
  end: b + w.offset * DAY + 2 * 60 * 60 * 1000,
  joinUrl: '', // [JOINING LINK]
  recordingUrl: '', // [RECORDING LINK]
  kitUrl: '', // [WORKSHOP KIT LINK]
}));

export const workshop = (id) => WORKSHOPS.find((w) => w.id === id);

// 'before' | 'live' | 'after'. The session opens ten minutes early.
export function stageOf(w, preview, now = Date.now()) {
  if (preview) return preview;
  if (now < w.start - 10 * 60 * 1000) return 'before';
  return now <= w.end ? 'live' : 'after';
}

export function whenText(w) {
  const d = new Date(w.start);
  const day = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `${day} · ${time}`;
}

export function countdown(w, now = Date.now()) {
  const ms = w.start - now;
  if (ms <= 0) return '';
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / (60 * 60 * 1000));
  const mins = Math.floor((ms % (60 * 60 * 1000)) / 60000);
  if (days >= 1) return `In ${days} day${days === 1 ? '' : 's'}`;
  if (hours >= 1) return `In ${hours} hour${hours === 1 ? '' : 's'}`;
  return `In ${Math.max(mins, 1)} minutes`;
}

export const NEWS_TOPICS = [
  {
    id: 'model-releases',
    label: 'Model releases',
    topic:
      'new AI model releases and model updates: frontier labs (OpenAI, Anthropic, Google DeepMind, Meta, xAI, Mistral, DeepSeek, Alibaba Qwen and others), open-weights models, API availability, pricing changes and notable benchmark results',
  },
  {
    id: 'agentic-frameworks',
    label: 'Agentic frameworks',
    topic:
      'agentic AI frameworks and SDKs: LangGraph and LangChain, CrewAI, AutoGen, OpenAI Agents SDK, Claude Agent SDK, Google ADK, Mastra, Pydantic AI, LlamaIndex, smolagents, the Model Context Protocol (MCP) ecosystem, agent protocols, and notable new open-source agent repositories. Cover releases, new features and breaking changes',
  },
  {
    id: 'ai-coding-tools',
    label: 'Coding tools',
    topic:
      'AI coding tools and coding agents: Claude Code, Cursor, OpenAI Codex, Gemini CLI, GitHub Copilot, Windsurf, Replit, Lovable, v0 and similar. Cover releases, new features, pricing changes and notable workflows',
  },
];
