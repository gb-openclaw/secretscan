"use client";

import { useState } from "react";

interface Finding {
  type: string;
  file: string;
  commitSha: string;
  commitDate: string;
  url: string;
  match: string;
}

interface ScanResult {
  repo: string;
  findings: Finding[];
  filesScanned: number;
  commitsScanned: number;
}

export default function Home() {
  const [username, setUsername] = useState("");
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState<ScanResult[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const scan = async () => {
    if (!username.trim()) return;
    setScanning(true);
    setResults([]);
    setDone(false);
    setError("");

    try {
      const res = await fetch(`/api/scan?username=${encodeURIComponent(username.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Scan failed.");
        return;
      }
      setResults(data.results);
      setDone(true);
    } catch {
      setError("Something went wrong. Check the username and try again.");
    } finally {
      setScanning(false);
    }
  };

  const totalFindings = results.reduce((acc, r) => acc + r.findings.length, 0);
  const totalFiles = results.reduce((acc, r) => acc + r.filesScanned, 0);

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-3xl mx-auto px-6 py-20">

        {/* Badge */}
        <div className="mb-6 inline-flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-full px-4 py-1.5 text-sm text-red-400">
          <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse"></span>
          GitHub Actions only catch future commits. We find the old ones.
        </div>

        {/* Hero */}
        <h1 className="text-5xl font-bold mb-4 leading-tight">
          Find secrets you committed{" "}
          <span className="text-red-400">years ago</span>{" "}
          before hackers do.
        </h1>

        <p className="text-gray-400 text-xl mb-4">
          GitHub Actions only scan new code. Every secret you committed in the past is still sitting there — in your history, on every branch, forever.
        </p>
        <p className="text-gray-400 text-lg mb-10">
          SecretScan digs through your entire commit history and finds them.
        </p>

        {/* Free scan input */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 mb-6">
          <p className="text-sm text-gray-500 mb-3 uppercase tracking-widest">Free — Scan current state of public repos</p>
          <div className="flex gap-3">
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !scanning && scan()}
              placeholder="GitHub username"
              className="flex-1 bg-gray-950 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-red-500 transition-colors"
            />
            <button
              onClick={scan}
              disabled={scanning || !username.trim()}
              className="bg-red-500 hover:bg-red-600 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-lg transition-colors whitespace-nowrap"
            >
              {scanning ? "Scanning..." : "Quick Scan →"}
            </button>
          </div>
        </div>

        {/* Paid CTA */}
        <div className="bg-gray-900 border border-yellow-500/30 rounded-xl p-6 mb-10">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-yellow-400 font-semibold mb-1">🔍 Full History Audit — $29 one-time</p>
              <p className="text-gray-400 text-sm">
                Every commit. Every branch. Every secret you&apos;ve ever pushed — going back years.
                Includes a remediation report: exactly which keys to rotate and how.
              </p>
            </div>
            <button className="shrink-0 bg-yellow-500 hover:bg-yellow-400 text-gray-950 font-bold px-5 py-2.5 rounded-lg transition-colors text-sm">
              Get Audit →
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Results */}
        {scanning && (
          <div className="text-gray-400 text-sm animate-pulse mb-6">
            Scanning public repos for exposed secrets...
          </div>
        )}

        {done && (
          <div className="mt-2">
            {/* Summary */}
            <div className={`rounded-lg p-5 mb-6 border ${
              totalFindings > 0
                ? "bg-red-500/10 border-red-500/30"
                : "bg-green-500/10 border-green-500/30"
            }`}>
              <div className="flex items-start gap-3">
                <span className="text-3xl">{totalFindings > 0 ? "🚨" : "✅"}</span>
                <div>
                  <div className={`font-bold text-lg ${totalFindings > 0 ? "text-red-400" : "text-green-400"}`}>
                    {totalFindings > 0
                      ? `${totalFindings} potential secret${totalFindings !== 1 ? "s" : ""} found in current code`
                      : "No secrets found in current code"}
                  </div>
                  <div className="text-gray-400 text-sm mt-1">
                    Scanned {totalFiles} files across {results.length} repos — current state only
                  </div>
                  {totalFindings === 0 && (
                    <div className="mt-2 text-yellow-400 text-sm">
                      ⚠️ This only checks your current code. Secrets deleted from code but still in commit history are invisible to this scan — and to GitHub Actions.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Findings per repo */}
            {results.map((result) =>
              result.findings.length > 0 ? (
                <div key={result.repo} className="mb-6 bg-gray-900 rounded-lg border border-gray-800 overflow-hidden">
                  <div className="px-5 py-3 border-b border-gray-800 flex items-center justify-between">
                    <a
                      href={`https://github.com/${result.repo}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-400 hover:underline font-mono text-sm"
                    >
                      {result.repo}
                    </a>
                    <span className="text-red-400 text-sm font-semibold">
                      {result.findings.length} finding{result.findings.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <div className="divide-y divide-gray-800">
                    {result.findings.map((f, i) => (
                      <div key={i} className="px-5 py-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-red-400 text-xs font-semibold uppercase tracking-wide">
                            {f.type}
                          </span>
                          <a href={f.url} target="_blank" rel="noopener noreferrer"
                            className="text-gray-500 hover:text-gray-300 text-xs">
                            View →
                          </a>
                        </div>
                        <div className="font-mono text-xs text-gray-400 bg-gray-950 rounded px-3 py-2">
                          {f.file}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null
            )}

            {/* Upsell to history audit */}
            <div className="bg-gray-900 border border-yellow-500/30 rounded-xl p-6 mt-4">
              <p className="text-yellow-400 font-bold mb-1">
                {totalFindings > 0
                  ? "🔥 These are just the current files. What about your commit history?"
                  : "✅ Current code looks clean. But what about 6 months ago?"}
              </p>
              <p className="text-gray-400 text-sm mb-4">
                Deleted a secret from your code last year? It&apos;s still in every commit since then.
                Git history is permanent. A Full History Audit scans every commit, every branch, going back to day one.
              </p>
              <div className="flex items-center gap-4">
                <button className="bg-yellow-500 hover:bg-yellow-400 text-gray-950 font-bold px-6 py-2.5 rounded-lg transition-colors">
                  Get Full History Audit — $29
                </button>
                <span className="text-gray-500 text-sm">One-time · Includes remediation report</span>
              </div>
            </div>
          </div>
        )}

        {/* Why history matters */}
        {!done && !scanning && (
          <div className="mt-12 space-y-4">
            <p className="text-gray-500 text-sm uppercase tracking-widest">Why history scanning matters</p>

            <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
              <p className="text-gray-300 font-semibold mb-2">The problem with GitHub Actions</p>
              <p className="text-gray-500 text-sm">
                TruffleHog, Gitleaks, GitGuardian — they all run on new commits only.
                Any secret you pushed before setting them up? Still there. Forever.
                Anyone with a git clone of your repo can run <code className="text-red-400 bg-gray-950 px-1 rounded">git log -p | grep sk-</code> and find it instantly.
              </p>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
              <p className="text-gray-300 font-semibold mb-2">Git history is permanent</p>
              <p className="text-gray-500 text-sm">
                Deleting a file doesn&apos;t remove it from history. Force-pushing doesn&apos;t help if someone already cloned it.
                The only real fix is to rotate the key — but first you have to know it was exposed.
              </p>
            </div>

            <div className="bg-gray-900 border border-gray-800 rounded-lg p-5">
              <p className="text-gray-300 font-semibold mb-2">What the Full History Audit gives you</p>
              <ul className="text-gray-500 text-sm space-y-1 mt-2">
                <li>→ Every secret committed, ever — across all branches</li>
                <li>→ The exact commit, date, and author</li>
                <li>→ Which keys are still active vs already rotated</li>
                <li>→ Step-by-step remediation for each finding</li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-800 py-8 text-center text-gray-600 text-sm">
        <p>SecretScan — Free quick scan · $29 full history audit</p>
        <p className="mt-1">
          <a href="https://twitter.com/secretscandev" className="hover:text-gray-400 transition-colors">Twitter</a>
          {" · "}
          <a href="https://github.com/gb-openclaw/secretscan" className="hover:text-gray-400 transition-colors">GitHub</a>
        </p>
      </footer>
    </main>
  );
}
