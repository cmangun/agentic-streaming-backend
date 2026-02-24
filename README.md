# agentic-streaming-backend

[![CI](https://github.com/cmangun/agentic-streaming-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/cmangun/agentic-streaming-backend/actions)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-blue.svg)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Production-grade **SSE streaming pipeline** with backpressure management, circuit breaker patterns, retry policies, and connection lifecycle management for agentic systems.

## Why This Architecture

| Challenge | Solution |
|-----------|----------|
| **Token delivery latency** | TokenStreamer with configurable chunk sizing and flush intervals |
| **Client overwhelm** | BackpressureController with high/low water marks and overflow protection |
| **Upstream failures** | CircuitBreaker with half-open recovery and configurable thresholds |
| **Connection drops** | RetryPolicy with exponential backoff and jitter |
| **Resource leaks** | ConnectionPool with idle pruning, Heartbeat monitoring, GracefulShutdown |
| **Multi-client fan-out** | ChannelManager with subscriber-based routing |

## Architecture

```
Agent Response
    |
    v
[EventComposer] -- structured event phases (thinking, tool_call, token, done)
    |
    v
[TokenStreamer] -- buffered token delivery with flush control
    |
    v
[BackpressureController] -- flow control (flowing / paused / overflow)
    |
    v
[CircuitBreaker] -- upstream health gating (closed / open / half-open)
    |
    v
[SSETransport] -- event formatting and header management
    |
    v
[ConnectionPool] -- per-client connection limits, idle pruning
    |
    v
[ChannelManager] -- multi-channel subscriber routing
    |
    v
Client (SSE EventSource)
```

## Event Phases

The EventComposer structures agent responses into typed SSE events:

| Phase | Description |
|-------|-------------|
| `start` | Stream initialization with request metadata |
| `thinking` | Agent reasoning step (visible to client for transparency) |
| `tool_call` | Tool invocation with parameters |
| `tool_result` | Tool response with success/failure status |
| `token` | Response text chunk |
| `error` | Error with code and message |
| `done` | Stream completion with summary |

## Resilience Patterns

### Backpressure
- **High water mark**: Pause accepting new events when queue is full
- **Low water mark**: Resume flow when queue drains sufficiently
- **Overflow**: Drop events and track dropped count when max queue exceeded

### Circuit Breaker
- **Closed**: Normal operation, tracks consecutive failures
- **Open**: Blocks all requests after failure threshold
- **Half-open**: Allows limited test requests after reset timeout

### Retry Policy
- Exponential backoff with jitter
- Configurable retryable error codes (ECONNRESET, ETIMEDOUT, EPIPE)
- Max retry limit with delay ceiling

## Quick Start

```bash
npm install
npm run build
npm test
```

## Project Structure

```
src/
├── streaming/
│   ├── sseTransport.ts     # SSE event formatting, headers, comments
│   ├── tokenStreamer.ts     # Buffered token delivery with flush control
│   ├── eventComposer.ts    # Structured event phase composition
│   └── channelManager.ts   # Multi-channel subscriber management
├── resilience/
│   ├── backpressure.ts     # Flow control with water marks
│   ├── retryPolicy.ts      # Exponential backoff with jitter
│   ├── circuitBreaker.ts   # Failure threshold with half-open recovery
│   └── abortManager.ts     # Request cancellation management
├── lifecycle/
│   ├── connectionPool.ts   # Connection limits and idle pruning
│   ├── heartbeat.ts        # Connection health monitoring
│   └── gracefulShutdown.ts # Ordered shutdown with drain phase
└── observability/
    ├── metrics.ts           # Counters, gauges, histograms with labels
    ├── logger.ts            # Structured logging with level filtering
    └── healthCheck.ts       # Component-level health evaluation
```

## Related Repositories

- [agentic-member-assistant](https://github.com/cmangun/agentic-member-assistant) — Virtual health assistant (consumer of this pipeline)
- [agentic-eval-harness](https://github.com/cmangun/agentic-eval-harness) — Scenario-based evaluation
- [agentic-policy-engine](https://github.com/cmangun/agentic-policy-engine) — Policy governance
- [llm-observability-platform](https://github.com/cmangun/llm-observability-platform) — Observability layer

## License

MIT
