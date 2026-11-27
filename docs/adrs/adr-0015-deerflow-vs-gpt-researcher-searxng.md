# ADR-0015: Integrate GPT-Researcher with SearXNG; Defer DeerFlow

## Status
Accepted

## Context
Issue #39 asked whether to stand up an autonomous deep-research agent consuming our
self-hosted SearXNG (`searxng-http.searxng.svc.cluster.local:8080`, namespace `searxng`,
JSON format enabled per `searxng/settings.yml` — `formats: [html, json, csv, rss]`), and
if so which candidate: **DeerFlow** (`bytedance/deer-flow`) or **GPT-Researcher**
(`assafelovic/gpt-researcher`).

Two constraints drove the decision (from user intake):
1. **Stay on our free SearXNG** — no paid search API (Tavily / serper / DeepSeek paid tiers).
2. **Want to try both** a lightweight search+synthesize path and a deep multi-agent path.

Our stack: Python backend (FastAPI) with a Kubernetes/Helm (Flux GitOps) deploy model;
local Ollama models and paid LLM APIs (OpenAI/Claude/Gemini). SearXNG plumbing already
exists — the backend reads `SEARXNG_URL` (`backend/app/core/config.py`) delivered via the
chart's `envFrom` Secret (ADR-0014).

## Decision
**Adopt GPT-Researcher as the primary integration. Defer DeerFlow** (kept as a conditional
future re-evaluation, not dropped).

The decisive fact: GPT-Researcher ships a **native, source-verified SearXNG retriever**
(`gpt_researcher/retrievers/searx/searx.py` → `SearxSearch` reads `os.environ["SEARX_URL"]`
and calls `GET /search?q=<query>&format=json`), and our instance already has JSON enabled —
so it works **out-of-the-box, zero paid APIs, zero workarounds**. DeerFlow has **no native
SearXNG** (native search is Tavily / DeepSeek, both paid); SearXNG is reachable only via a
custom MCP-server workaround that we would have to maintain, guarding it behind DeerFlow's
guardrail allowlists. That directly conflicts with the "stay on free SearXNG" constraint.

Applying the preference rule *lighter-weight unless DeerFlow's capability justifies its
footprint/privilege*: DeerFlow's extra capability (subagents, sandbox code-execution,
memory, RBAC) is **not yet justified** — GPT-Researcher itself spans the lightweight→deep
range (single-agent search/synthesize **and** recursive/multi-agent "deep research"), all on
our free SearXNG, at a fraction of the footprint (no 16 vCPU/32 GB, no sandbox privilege).

**Operational consequence:** we are **not** adopting DeerFlow as our research backend, so the
currently-deployed DeerFlow in fleet-infra (namespace `deerflow`) should be **undeployed**.
Its chart is preserved on a dedicated branch for future exploration (see Implementation Notes).

## Comparison (primary-source verified)
| Dimension | GPT-Researcher | DeerFlow |
|---|---|---|
| Native SearXNG | ✅ Native `searx` retriever; reads `SEARX_URL`; `format=json` | ❌ None — Tavily/DeepSeek (paid); SearXNG only via custom MCP workaround |
| Deployment footprint | Lightweight — pip/`uvicorn` pod or container (`gptresearcher/gpt-researcher`) | Heavy — long-running server 8 vCPU/16 GB, **16 vCPU/32 GB recommended** |
| Security / privilege surface | Small — search + fetch + report | Large — sandbox (bash/code exec), subagents, memory, skills, RBAC |
| LLM flexibility | Explicit Ollama (fast/smart/strategic + embedding) + paid APIs; `OPENAI_BASE_URL` | Any LangChain-compatible provider incl. Ollama, but indirect/less documented |
| Outputs / MCP | Reports + citations; MCP integration for custom data | Rich — MCP servers, skills, sandbox, memory, observability, reports |
| Community / maintenance | 30,931★; v3.8.0 active (~weekly releases) | 85,850★; v2.0 (Feb 2026); very active |
| Stack fit | Python / FastAPI → clean HelmRelease | Python/Helm, but heavy + no native SearXNG |

## Phased Rollout (GPT-Researcher first)
- **Phase 0 — Validate (no code):** This ADR. Confirm the SearXNG JSON endpoint is reachable
  from the deploy namespace and that Ollama / paid LLM keys are available for the agent.
- **Phase 1 — Lightweight search+synthesize (on-demand job):** Deploy GPT-Researcher as a
  `uvicorn` pod wired to `SEARX_URL`; integrate into the enrichment pipeline to fetch
  candidate URLs and synthesize. Smallest footprint, SearXNG-native.
- **Phase 2 — Deep research (conditional):** If genuine multi-agent/sandbox depth is needed,
  enable GPT-Researcher's recursive/multi-agent "deep research" mode — still SearXNG-native,
  no new footprint.
- **Phase 3 — Re-evaluate DeerFlow ONLY IF:** deep multi-agent capability proves essential AND
  the footprint/privilege is accepted. Then wire SearXNG via the custom-MCP workaround
  (feasible but maintained) OR reconsider the no-paid-API stance. Until then, defer.

## Env-var wiring (carryover from ADR-0014)
GPT-Researcher reads `SEARX_URL`; our backend reads `SEARXNG_URL`. GPT-Researcher is a
**separate component**, so it simply needs `SEARX_URL` set — **no conflict** with the
backend. Wire it via a chart `values:` key + `envFrom` Secret (ADR-0014 pattern). Watch the
ADR-0014 underscore/hyphen rendering pitfall when chart-rendering env names.

## Consequences
**Positive:**
- Native SearXNG integration out-of-the-box — no paid search API, no maintained workaround.
- Lightweight footprint; smallest privilege surface vs. DeerFlow.
- Covers the "try both" desire (lightweight + recursive/multi-agent deep) within one component.
- Clean HelmRelease fit mirroring the existing `envFrom` Secret pattern.

**Negative:**
- No official GPT-Researcher Helm chart exists — deployment needs a custom HelmRelease.
- SearXNG JSON reliability under a persistent agent workload must be confirmed (our instance
  is `limiter: false` with a dev secret); rate limits / secret / health need K8s attention.
- Both tools consume paid APIs unless configured Ollama-only; cost tracking differs
  (GPT-Researcher tracks per-run).

## Implementation Notes
- **fleet-infra:** undeploy the existing `flux/ai/deerflow/` chart (remove from
  `flux/ai/kustomization.yaml`, delete the chart dir, namespace, secrets, PVC, ingress).
  Preserve the chart on a dedicated branch (`explore-deerflow`) for future exploration, per
  the user's direction. This is the operational consequence of deferring DeerFlow.
- **stipendariet (this file):** greenfield — no existing HelmRelease for either tool yet;
  adding GPT-Researcher is greenfield.
- **Unverified / open items:** no official GPT-Researcher K8s/Helm packaging (custom HelmRelease
  required); DeerFlow local-Ollama support level is indirect via LangChain (not directly
  confirmed in docs). Both remain open until Phase 1.
- **No build/integration work** is authorized by this ADR — Phases 1–3 are future, decision-gated.

## Cited Primary Sources
- GPT-Researcher `searx/searx.py`: `raw.githubusercontent.com/assafelovic/gpt-researcher/master/gpt_researcher/retrievers/searx/searx.py` — verified `SEARX_URL` + `format=json`.
- GPT-Researcher retrievers dir via GitHub API: `api.github.com/repos/assafelovic/gpt-researcher/contents/gpt_researcher/retrievers` — confirms `searx` retriever exists.
- GPT-Researcher `config/config.py`: `raw.githubusercontent.com/assafelovic/gpt-researcher/main/gpt_researcher/config/config.py` — LLM providers + Ollama embedding.
- GPT-Researcher README + latest release: `raw.githubusercontent.com/assafelovic/gpt-researcher/main/README.md`; `api.github.com/repos/assafelovic/gpt-researcher/releases/latest` — v3.8.0.
- DeerFlow README: `raw.githubusercontent.com/bytedance/deer-flow/main/README.md` — DeepSeek Web Search emphasis; v2.0; 85,850★.
- DeerFlow `backend/docs/CONFIGURATION.md`: Tavily `web_search_tool`; no SearXNG provider.
- DeerFlow `docs/guide/deployment.md`: 16 vCPU/32 GB footprint.
- DeerFlow `docs/guide/mcp.md`: MCP servers → SearXNG-only path.
- Our `searxng/settings.yml`: `formats: [html, json, csv, rss]` (JSON enabled — verified compatible with the gptr retriever).
- Our `docker-compose.yml` + `backend/app/core/config.py`: `SEARXNG_URL` plumbing; ADR-0014.
