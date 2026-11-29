# Pre-registered predictions

Generated 2026-11-29T09:36:37.467Z with `gpt-oss-120b`, before any real ratings. The git commit that adds this file is the timestamp that matters.

**Hypothesis:** Juniors are helped more by explanations; seniors by the fix.

**Main metric:** "This solved it" (`error_solved`), occurrence per rater.

**Decision rule:** A version wins a user type only when Flagsmith's chance to win on "Error solved" is at least 95% (or at most 5%, meaning the other version wins). Anything in between is "too close to call". Below Flagsmith's floor of 50 identities and 5 conversions per version there is no verdict.

| User type | Persona predicts | Confidence | Reason |
|---|---|---|---|
| Junior developer | Explain why | 68% | Juniors usually need a brief rationale to trust the change, so the version that explains the error before giving the fix gets more “solved” clicks. |
| Senior developer in a hurry | Just the fix | 78% | Most senior developers in a hurry just want the minimal change that works and skip the extra explanation. |
| Student learning to code | Explain why | 78% | Students learning to code usually need a brief explanation to understand why the fix works, so they’re more likely to click “solved” when both why and how are given. |

Prompt fingerprints (sha256, first 16 hex): Just the fix `95aa0c0e9ce2f22c`, Explain why `7332f31cb8232d5f`.
