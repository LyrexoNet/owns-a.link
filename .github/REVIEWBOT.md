# owns-a-link-reviewbot

The reviewbot runs only in `owns-a-link/register`. It welcomes new pull requests, reports merged pull requests, explains denial labels, detects changes to NS records, and answers `/count` with the total pull-request count.

## Review behavior

- New pull requests receive a greeting with the expected 1–3 day review window.
- A pull request labeled `status: denied` receives or updates a comment explaining each `reason: ...` label. Reasons cover abuse, policy, AI-generated submissions, commercial use, authorization, incomplete templates, conflicts, and other registration concerns.
- NS record changes are labeled `ns records`. Nameservers for configured DNS-management providers also get `status: awaiting owner approval` and a request for the domain owner to approve. Recognized DNS managers are listed in `scripts/reviewbot.cjs`.
- A SaaS nameserver exception is configured for Aternos. Review the provider lists in `scripts/reviewbot.cjs` before changing them.
- Recognized DNS-management requests are assigned to LyrexoNet when that account is eligible to review.
- The AI policy uses the repository's explicit `(dns-preflight)` title canary; it does not guess whether arbitrary text was AI-written. A matching new PR is labeled `ai-generated` and denied with an explanation.
- Comment `/count` on a pull request or issue to get the total number of pull requests, including closed and merged ones.

## Bot account identity

The workflow uses `GITHUB_TOKEN` by default and therefore posts as `github-actions[bot]`. To post as `owns-a-link-reviewbot`, create a fine-grained token for that account, restrict it to the `owns-a-link/register` repository, and add it as the repository Actions secret `REVIEWBOT_TOKEN`. Grant only Contents: read, Issues: read/write, and Pull requests: read/write. Do not commit the token.
