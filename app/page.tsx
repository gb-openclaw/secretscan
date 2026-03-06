"use client";

import { useState } from "react";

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

interface Finding {
  file: string;
  repo: string;
  type: string;
  line: string;
  url: string;
}

interface ScanResult {
  repo: string;
  findings: Finding[];
  filesScanned: number;
}

export default function Home() {
  const [username, setUsername] = useState("");
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState<ScanResult[]>([]);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");

  const scan = async () => {
    if (!username.trim()) return;
    setScanning(true);
    setResults([]);
    setDone(false);
    setError("");
    setProgress("Fetching repositories...");

    try {
      const res = await fetch(`/api/scan?username=${encodeURIComponent(username.trim())}`);
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Scan failed. Try again.");
        return;
      }

      setResults(data.results);
      setDone(true);
      setProgress("");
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
      {/* Hero */}
      <div className="max-w-3xl mx-auto px-6 py-20">
        <div className="mb-4 inline-flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-full px-4 py-1.5 text-sm text-red-400">
          <span className="w-2 h-2 bg-red-400 rounded-full animate-pulse"></span>
          Vibe coding? Your secrets might be public.
        </div>

        <h1 className="text-5xl font-bold mb-4 leading-tight">
          Scan GitHub for{" "}
          <span className="text-red-400">exposed secrets</span>{" "}
          before hackers do.
        </h1>

        <p className="text-gray-400 text-xl mb-10">
          AI coding tools are great. But they&apos;re leaving API keys, passwords, and tokens
          in public repos every day. SecretScan finds them in 30 seconds — for free.
        </p>

        {/* Scan Input */}
        <div className="flex gap-3">
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !scanning && scan()}
            placeholder="GitHub username or org"
            className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-red-500 transition-colors"
          />
          <button
            onClick={scan}
            disabled={scanning || !username.trim()}
            className="bg-red-500 hover:bg-red-600 disabled:bg-gray-700 disabled:cursor-not-allowed text-white font-semibold px-6 py-3 rounded-lg transition-colors"
          >
            {scanning ? "Scanning..." : "Scan Now →"}
          </button>
        </div>

        {/* Progress */}
        {scanning && (
          <div className="mt-4 text-sm text-gray-400 animate-pulse">
            {progress || "Scanning repositories..."}
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="mt-4 bg-red-500/10 border border-red-500/20 rounded-lg p-4 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Results */}
        {done && (
          <div className="mt-8">
            {/* Summary */}
            <div className={`rounded-lg p-5 mb-6 border ${
              totalFindings > 0
                ? "bg-red-500/10 border-red-500/30"
                : "bg-green-500/10 border-green-500/30"
            }`}>
              <div className="flex items-center gap-3">
                <span className="text-3xl">{totalFindings > 0 ? "🚨" : "✅"}</span>
                <div>
                  <div className={`font-bold text-lg ${totalFindings > 0 ? "text-red-400" : "text-green-400"}`}>
                    {totalFindings > 0
                      ? `${totalFindings} potential secret${totalFindings !== 1 ? "s" : ""} found across ${results.length} repo${results.length !== 1 ? "s" : ""}`
                      : "No secrets detected in public repos"}
                  </div>
                  <div className="text-gray-400 text-sm mt-1">
                    Scanned {totalFiles} files across {results.length} repositories
                  </div>
                </div>
              </div>
            </div>

            {/* Findings */}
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
                          <a
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-gray-500 hover:text-gray-300 text-xs"
                          >
                            View file →
                          </a>
                        </div>
                        <div className="font-mono text-xs text-gray-400 bg-gray-950 rounded px-3 py-2 truncate">
                          {f.file}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null
            )}

            {/* CTA */}
            {totalFindings > 0 && (
              <div className="bg-gray-900 border border-gray-700 rounded-lg p-6 text-center mt-6">
                <p className="text-gray-300 mb-1 font-semibold">Want private repo monitoring + instant alerts?</p>
                <p className="text-gray-500 text-sm mb-4">We&apos;ll alert you the moment a secret appears in any of your repos — public or private.</p>
                <button className="bg-white text-gray-950 font-semibold px-6 py-2.5 rounded-lg hover:bg-gray-100 transition-colors">
                  Get Private Monitoring — $9/month
                </button>
              </div>
            )}
          </div>
        )}

        {/* How it works */}
        {!done && !scanning && (
          <div className="mt-16">
            <p className="text-gray-500 text-sm uppercase tracking-widest mb-6">How it works</p>
            <div className="grid grid-cols-3 gap-6">
              {[
                { step: "1", title: "Enter username", desc: "Any GitHub username or organization" },
                { step: "2", title: "We scan", desc: "Every public repo checked for 10+ secret patterns" },
                { step: "3", title: "See results", desc: "Exposed keys shown instantly. Fix before hackers find them." },
              ].map((item) => (
                <div key={item.step} className="bg-gray-900 rounded-lg p-5 border border-gray-800">
                  <div className="text-red-400 font-bold text-lg mb-2">{item.step}</div>
                  <div className="font-semibold mb-1">{item.title}</div>
                  <div className="text-gray-500 text-sm">{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* What we detect */}
        {!done && !scanning && (
          <div className="mt-12">
            <p className="text-gray-500 text-sm uppercase tracking-widest mb-4">What we detect</p>
            <div className="flex flex-wrap gap-2">
              {SECRET_PATTERNS.map((p) => (
                <span key={p.name} className="bg-gray-900 border border-gray-800 text-gray-400 text-xs px-3 py-1.5 rounded-full">
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-800 py-8 text-center text-gray-600 text-sm">
        <p>SecretScan — Free for public repos. Built for vibe coders who ship fast.</p>
        <p className="mt-1">
          <a href="https://twitter.com/secretscandev" className="hover:text-gray-400 transition-colors">Twitter</a>
          {" · "}
          <a href="https://github.com" className="hover:text-gray-400 transition-colors">GitHub</a>
        </p>
      </footer>
    </main>
  );
}
