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

async function githubFetch(url: string, token?: string) {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "SecretScan/1.0",
  };
  if (token) headers["Authorization"] = `token ${token}`;
  const res = await fetch(url, { headers });
  return res;
}

async function scanFile(
  downloadUrl: string,
  filePath: string,
  repoName: string,
  htmlUrl: string,
  token?: string
): Promise<{ type: string; file: string; repo: string; line: string; url: string }[]> {
  try {
    const res = await githubFetch(downloadUrl, token);
    if (!res.ok) return [];
    const content = await res.text();
    const findings: { type: string; file: string; repo: string; line: string; url: string }[] = [];

    for (const { name, pattern } of SECRET_PATTERNS) {
      pattern.lastIndex = 0;
      const matches = content.match(pattern);
      if (matches && matches.length > 0) {
        findings.push({
          type: name,
          file: filePath,
          repo: repoName,
          line: matches[0].substring(0, 60) + (matches[0].length > 60 ? "..." : ""),
          url: htmlUrl,
        });
      }
    }

    return findings;
  } catch {
    return [];
  }
}

async function scanTree(
  owner: string,
  repo: string,
  token?: string
): Promise<{ findings: { type: string; file: string; repo: string; line: string; url: string }[]; filesScanned: number }> {
  try {
    const repoRes = await githubFetch(
      `https://api.github.com/repos/${owner}/${repo}/git/trees/HEAD?recursive=1`,
      token
    );
    if (!repoRes.ok) return { findings: [], filesScanned: 0 };

    const treeData = await repoRes.json();
    const files = (treeData.tree || []).filter(
      (item: { type: string; path: string }) =>
        item.type === "blob" && !shouldSkip(item.path)
    );

    // Limit to 50 files per repo to avoid rate limits
    const filesToScan = files.slice(0, 50);
    let filesScanned = 0;
    const allFindings: { type: string; file: string; repo: string; line: string; url: string }[] = [];

    // Scan files with concurrency limit of 5
    const chunks = [];
    for (let i = 0; i < filesToScan.length; i += 5) {
      chunks.push(filesToScan.slice(i, i + 5));
    }

    for (const chunk of chunks) {
      const results = await Promise.all(
        chunk.map(async (file: { path: string; sha: string }) => {
          filesScanned++;
          const downloadUrl = `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/${file.path}`;
          const htmlUrl = `https://github.com/${owner}/${repo}/blob/HEAD/${file.path}`;
          return scanFile(downloadUrl, file.path, `${owner}/${repo}`, htmlUrl, token);
        })
      );
      allFindings.push(...results.flat());
    }

    return { findings: allFindings, filesScanned };
  } catch {
    return { findings: [], filesScanned: 0 };
  }
}

export async function GET(req: NextRequest) {
  const username = req.nextUrl.searchParams.get("username");
  if (!username) {
    return NextResponse.json({ error: "Username is required" }, { status: 400 });
  }

  const token = process.env.GITHUB_TOKEN;

  try {
    // Fetch user repos (public only, up to 10)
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
      return NextResponse.json({ results: [], totalRepos: 0 });
    }

    // Scan up to 5 most recently updated repos
    const reposToScan = repos.slice(0, 5);

    const results = await Promise.all(
      reposToScan.map(async (repo: { name: string; full_name: string }) => {
        const { findings, filesScanned } = await scanTree(username, repo.name, token);
        return {
          repo: repo.full_name,
          findings,
          filesScanned,
        };
      })
    );

    return NextResponse.json({ results });
  } catch {
    return NextResponse.json({ error: "Scan failed. Please try again." }, { status: 500 });
  }
}
