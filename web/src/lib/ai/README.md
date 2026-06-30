// LLM provider abstraction. Mock by default; OpenAI/Anthropic behind a feature flag.

## Provider selection

| Value          | Backend                                |
|----------------|----------------------------------------|
| `mock`         | Deterministic placeholder (always works) |
| `openai`       | OpenAI Chat Completions with JSON mode |
| `anthropic`    | Anthropic Messages with tool use       |

The `mock` provider returns plausible, *site-derived* text — never lorem
ipsum. Its output is structured to mirror the real providers' JSON.

See `prompts/*.md` for the system prompts that real providers execute.
