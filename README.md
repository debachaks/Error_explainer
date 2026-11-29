# Error Explainer

**Can AI predict what developers want?** A developer pastes an error and AI helps fix it. Flagsmith Experimentation decides *how* it helps: **Just the fix** (the corrected code straight away) or **Explain why** (the cause, then the fix). Before any ratings come in, three AI personas predict which version their kind of developer will prefer. Then real developers decide.

Built for Toggle Wars (Flagsmith Experimentation Hackathon), Track 01 (A/B test) and Track 02 ("Ship the winner" agent).

> Work in progress. Full setup, pre-registration and results are added before submission.

## Quick start

```bash
pnpm install
cp .env.example .env.local   # fill in Flagsmith + AI Gateway keys
pnpm agent setup             # creates segments, metrics, flags, experiments (asks for approval)
pnpm predict                 # persona predictions -> commit before sharing the app
pnpm agent start             # starts the experiments (asks for approval)
pnpm dev
```

Agent commands: `pnpm agent status | brief | ship`.
