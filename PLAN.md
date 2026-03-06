# SecretScan — PLAN.md

## The Business
**Idea:** GitHub repo scanner that finds exposed API keys, passwords, and secrets before hackers do.
**Domain:** secretscan.dev
**Price:** Free for public repos / $9/month for private repo monitoring

## Why This
- r/webdev: "Vibe code IRL: left Stripe API keys public" — 1,947 upvotes
- AI coding tools (Cursor, Copilot, Claude) are causing developers to accidentally commit secrets
- Existing tools (GitGuardian, Gitleaks) target enterprises — nobody is talking to indie hackers / vibe coders
- Perfect timing: "vibe coding" is the hottest trend in dev Twitter right now

## Target Buyer
Indie hackers, solo developers, vibe coders who use AI to build fast and sometimes ship too fast.

## Revenue Model
- **Free:** Scan any public GitHub username — up to 5 repos, 50 files each
- **$9/month:** Private repo monitoring, unlimited repos, instant alerts on new commits

## Stack
- Next.js 14 (App Router) + Tailwind CSS
- Vercel (hosting + serverless API)
- GitHub API (free, no key needed for public repos)
- Stripe (payments)
- Resend (email alerts for paid tier)

## Brand
- **Handle:** @secretscandev
- **Voice:** Direct, security-aware, no corporate BS. Talks to developers as equals.
- **Bio:** "Find exposed API keys in your GitHub repos before hackers do. Free. Built for vibe coders."
- **Content pillars:** vibe coding, security, build in public, developer tools

## Phases
- [x] Phase 1: Build core scanner + landing page
- [ ] Phase 2: Deploy to Vercel
- [ ] Phase 3: Connect Stripe for paid tier
- [ ] Phase 4: Launch on Twitter + Reddit
- [ ] Phase 5: Monitor + iterate

## Tweet Content (ready to post)

### Tweet 1 — Pinned/Launch
```
I built a tool that scans your GitHub repos for exposed API keys.

Free. Takes 30 seconds.

Vibe coding is amazing. Accidentally shipping your Stripe keys is not.

→ secretscan.dev
```

### Tweet 2 — Problem tweet
```
Someone vibe-coded a startup, pushed to GitHub, and left their Stripe API keys public.

It was the #2 post on r/webdev this month. 2,000 upvotes.

This is happening every day. AI writes code fast. Secrets slip through.

Quick check: when did you last audit your repos?
```

### Tweet 3 — Build in public
```
Built SecretScan in one day.

Stack:
- Next.js on Vercel (free)
- GitHub API (free)  
- Tailwind for the UI
- $0 to ship

The product: scan any GitHub username for exposed API keys, tokens, passwords.

Not fancy. But it works. → secretscan.dev
```

### Tweet 4 — Value tweet
```
10 secrets vibe coders accidentally push to GitHub:

1. OpenAI API keys (sk-...)
2. Stripe secret keys (sk_live_...)
3. GitHub tokens (ghp_...)
4. AWS access keys (AKIA...)
5. Database URLs (postgres://...)
6. Passwords hardcoded in config
7. Private SSH keys
8. Bearer tokens
9. Anthropic keys (sk-ant-...)
10. .env files committed by accident

Scan yours free: secretscan.dev
```

### Reddit Post (r/webdev)
```
Title: I built a free GitHub secret scanner for vibe coders [Show r/webdev]

After that viral post about someone leaving their Stripe keys public while vibe coding,
I spent a day building SecretScan.

Paste any GitHub username → scans public repos → shows exposed secrets in 30 seconds.
Free. No signup.

Detects: OpenAI keys, Stripe keys, GitHub tokens, AWS keys, DB URLs, passwords, and more.

→ secretscan.dev

Built with Next.js + GitHub API. Deployed on Vercel. Took about 8 hours.
Happy to answer questions about how the scanning works.
```
