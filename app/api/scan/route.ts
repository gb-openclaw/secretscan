import { NextRequest, NextResponse } from "next/server";

const SECRET_PATTERNS = [
  { name: "OpenAI API Key", pattern: /sk-[a-zA-Z0-9]{32,}/g },
  { name: "Stripe Secret Key", pattern: /sk_(live|test)_[a-zA-Z0-9]{24,}/g },
  { name: "GitHub Token", pattern: /ghp_[a-zA-Z0-9]{36}/g },
  { name: "AWS Access Key", pattern: /AKIA[0-9A-Z]{16}/g },
  { name: "Generic API Key", pattern: /api[_-]?key[s]?\s*[:=]\s*['"]?[a-zA-Z0-9_\-]{20,}['"]?/gi },
  { name: "Private Key Header", pattern: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/g },
  { name: "Password in Code", pattern: /password\s*[:=]\s*['"][^'"]{6,}['"]/gi },
  { name: "Database URL", pattern: /(mongodb|postgres|mysql|redis):\/\/[^\s'"]+/gi },
  { name: "Bearer Token", pattern: /Bearer\s+[a-zA-Z0-9\-_.]{20,}/g },
  { name: "Anthropic API Key", pattern: /sk-ant-[a-zA-Z0-9_\-]{40,}/g },
];

const SKIP_EXTENSIONS = [
  ".png", ".jpg", ".jpeg", ".gif", ".svg", ".ico", ".webp",
  ".mp4", ".mp3", ".wav", ".zip", ".tar", ".gz", ".pdf",
  ".woff", ".woff2", ".ttf", ".eot", ".lock",
];

const SKIP_FILES = [
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml",
  "Gemfile.lock", "composer.lock",
];

function shouldSkip(filename: string): boolean {
  const lower = filename.toLowerCase();
  if (SKIP_FILES.some((f) => lower.endsWith(f))) return true;
  if (SKIP_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  return false;
}

function scanContent(content: string): { type: string; match: string }[] {
  const findings: { type: string; match: string }[] = [];
  for (const { name, pattern } of SECRET_PATTERNS) {
    pattern.lastIndex = 0;
    const matches = content.match(pattern);
    if (matches) {
      findings.push({
        type: name,
        match: matches[0].substring(0, 60) + (matches[0].length > 60 ? "..." : ""),
      });
    }
  }
  return findings;
}

async function githubFetch(url: string, token?: string) {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "SecretScan/1.0",
  };
  if (token) headers["Authorization"] = `token ${token}`;
  return fetch(url, { headers });
}

// Scan HEAD of a repo (free tier)
async function scanHead(owner: string, repo: string, token?: string) {
  const findings: { type: string; file: string; commitSha: string; commitDate: string; url: string; match: string }[] = [];
  let filesScanned = 0;

  const treeRes = await githubFetch(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`,
    token
  );
  if (!treeRes.ok) return { findings, filesScanned };
  const tree = await treeRes.json();
  const files = (tree.tree || [])
    .filter((f: { type: string; path: string }) => f.type === "blob" && !shouldSkip(f.path))
    .slice(0, 30);

  for (const file of files) {
    try {
      const raw = await fetch(
        `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${file.path}`
      );
      if (!raw.ok) continue;
      const content = await raw.text();
      filesScanned++;
      const matches = scanContent(content);
      for (const m of matches) {
        findings.push({
          type: m.type,
          file: file.path,
          commitSha: "HEAD",
          commitDate: "current",
          url: `https://github.com/${owner}/${repo}/blob/HEAD/${file.path}`,
          match: m.match,
        });
      }
    } catch { /* skip */ }
  }

  return { findings, filesScanned };
}

// Scan full commit history (paid tier)
async function scanHistory(owner: string, repo: string, token?: string) {
  const findings: { type: string; file: string; commitSha: string; commitDate: string; url: string; match: string }[] = [];
  let commitsScanned = 0;
  let filesScanned = 0;
  const seenSecrets = new Set<string>();

  // Get all commits (up to 100)
  const commitsRes = await githubFetch(
    `https://api.github.com/repos/${owner}/${repo}/commits?per_page=100`,
    token
  );
  if (!commitsRes.ok) return { findings, commitsScanned, filesScanned };
  const commits = await commitsRes.json();
  if (!Array.isArray(commits)) return { findings, commitsScanned, filesScanned };

  // Scan each commit's patch (diff)
  for (const commit of commits.slice(0, 50)) {
    try {
      const commitRes = await githubFetch(
        `https://api.github.com/repos/${owner}/${repo}/commits/${commit.sha}`,
        token
      );
      if (!commitRes.ok) continue;
      const commitData = await commitRes.json();
      commitsScanned++;

      const files = commitData.files || [];
      for (const file of files) {
        if (shouldSkip(file.filename)) continue;
        if (!file.patch) continue;
        filesScanned++;

        // Only scan added lines (lines starting with +)
        const addedLines = file.patch
          .split("\n")
          .filter((line: string) => line.startsWith("+") && !line.startsWith("+++"))
          .join("\n");

        const matches = scanContent(addedLines);
        for (const m of matches) {
          // Deduplicate: same secret type in same file across commits
          const key = `${m.type}:${file.filename}:${m.match}`;
          if (seenSecrets.has(key)) continue;
          seenSecrets.add(key);

          findings.push({
            type: m.type,
            file: file.filename,
            commitSha: commit.sha.substring(0, 7),
            commitDate: commit.commit?.committer?.date
              ? new Date(commit.commit.committer.date).toLocaleDateString()
              : "unknown",
            url: `https://github.com/${owner}/${repo}/commit/${commit.sha}`,
            match: m.match,
          });
        }
      }
    } catch { /* skip */ }
  }

  return { findings, commitsScanned, filesScanned };
}

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username");
  const repo = req.nextUrl.searchParams.get("repo");
  const mode = req.nextUrl.searchParams.get("mode") || "head"; // "head" | "history"
  const token = process.env.GITHUB_TOKEN;

  if (!username) {
    return NextResponse.json({ error: "Username is required" }, { status: 400 });
  }

  try {
    // If scanning a single repo in history mode
    if (repo && mode === "history") {
      const result = await scanHistory(username, repo, token);
      return NextResponse.json({
        results: [{ repo: `${username}/${repo}`, ...result }],
      });
    }

    // Fetch public repos
    const reposRes = await githubFetch(
      `https://api.github.com/users/${username}/repos?per_page=10&sort=updated&type=public`,
      token
    );
    if (!reposRes.ok) {
      if (reposRes.status === 404) {
        return NextResponse.json({ error: `GitHub user "${username}" not found` }, { status: 404 });
      }
      return NextResponse.json({ error: "GitHub API error. Try again." }, { status: 500 });
    }

    const repos = await reposRes.json();
    if (!Array.isArray(repos) || repos.length === 0) {
      return NextResponse.json({ results: [] });
    }

    const reposToScan = repos.slice(0, 5);
    const results = await Promise.all(
      reposToScan.map(async (r: { name: string; full_name: string }) => {
        const { findings, filesScanned } = await scanHead(username, r.name, token);
        return { repo: r.full_name, findings, filesScanned, commitsScanned: 1 };
      })
    );

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Scan failed. Please try again." }, { status: 500 });
  }
}
