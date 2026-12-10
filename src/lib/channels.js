// Channel list. kind: 'news' gets a grounded digest once a day; 'ai' answers every message;
// 'chat' answers only when a message mentions @ai.
export const CHANNELS = [
  {
    id: 'model-releases',
    kind: 'news',
    group: 'Daily news',
    about: 'New models, updates, pricing and benchmarks.',
    topic:
      'new AI model releases and model updates: frontier labs (OpenAI, Anthropic, Google DeepMind, Meta, xAI, Mistral, DeepSeek, Alibaba Qwen and others), open-weights models, API availability, pricing changes and notable benchmark results',
  },
  {
    id: 'agentic-frameworks',
    kind: 'news',
    group: 'Daily news',
    about: 'Agent frameworks, SDKs and the MCP ecosystem.',
    topic:
      'agentic AI frameworks and SDKs: LangGraph and LangChain, CrewAI, AutoGen, OpenAI Agents SDK, Claude Agent SDK, Google ADK, Mastra, Pydantic AI, LlamaIndex, smolagents, the Model Context Protocol (MCP) ecosystem, agent protocols, and notable new open-source agent repositories. Cover releases, new features and breaking changes',
  },
  {
    id: 'ai-coding-tools',
    kind: 'news',
    group: 'Daily news',
    about: 'Coding agents and tools for building with AI.',
    topic:
      'AI coding tools and coding agents: Claude Code, Cursor, OpenAI Codex, Gemini CLI, GitHub Copilot, Windsurf, Replit, Lovable, v0 and similar. Cover releases, new features, pricing changes and notable workflows',
  },
  { id: 'general', kind: 'chat', group: 'Community', about: 'Talk about what you are building. Mention @ai for an answer with web search.' },
  { id: 'show-and-tell', kind: 'chat', group: 'Community', about: 'Share what you built. Mention @ai for feedback.' },
  { id: 'ask-ai', kind: 'ai', group: 'Community', about: 'Every message gets an answer, grounded with Google Search.' },
];

export const GROUPS = ['Daily news', 'Community'];
export const byId = (id) => CHANNELS.find((c) => c.id === id) || CHANNELS[0];
