import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const CONFIG_PATH = path.join(ROOT, "profile", "config.json");
const DATA_DIR = path.join(ROOT, "profile", "data");
const OUT_PATH = path.join(DATA_DIR, "github.json");

const config = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
const username = config.username;
const token = process.env.GITHUB_TOKEN || "";

if (!token) {
  console.log("[profile:fetch] No GITHUB_TOKEN found; skipping GitHub GraphQL fetch (Sample data mode).");
  process.exit(0);
}

const QUERY = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  let longest = { count: 0, start: "", end: "" };
  let curRun = { count: 0, start: "", end: "" };

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (curRun.count === 0) curRun.start = d.date;
      curRun.end = d.date;
      curRun.count++;
      if (curRun.count >= longest.count) {
        longest = { ...curRun };
      }
    } else {
      curRun = { count: 0, start: "", end: "" };
    }
  }

  let current = { count: 0, start: "", end: "" };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx--;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (current.count === 0) current.end = days[idx].date;
    current.start = days[idx].date;
    current.count++;
    idx--;
  }

  return { current, longest };
}

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
    "User-Agent": `${username}-profile-cards`,
  },
  body: JSON.stringify({ query: QUERY, variables: { login: username } }),
});

if (!res.ok) {
  console.error(`[profile:fetch] GitHub GraphQL HTTP ${res.status}`);
  process.exit(1);
}

const json = await res.json();
if (json.errors) {
  console.error("[profile:fetch] GraphQL errors:", JSON.stringify(json.errors));
  process.exit(1);
}

const u = json.data?.user;
if (!u) {
  console.error("[profile:fetch] User not found:", username);
  process.exit(1);
}

const cc = u.contributionsCollection;
const cal = cc.contributionCalendar;
const allDays = cal.weeks.flatMap((w) => w.contributionDays);
const streaks = computeStreaks(allDays);

const langMap = new Map();
let totalStars = 0;
for (const repo of u.repositories.nodes || []) {
  totalStars += repo.stargazerCount || 0;
  for (const edge of repo.languages?.edges || []) {
    const prev = langMap.get(edge.node.name) || {
      name: edge.node.name,
      color: edge.node.color || "#8b949e",
      size: 0,
    };
    prev.size += edge.size || 0;
    langMap.set(edge.node.name, prev);
  }
}

const totalLangBytes = Array.from(langMap.values()).reduce((a, b) => a + b.size, 0) || 1;
const languages = Array.from(langMap.values())
  .sort((a, b) => b.size - a.size)
  .slice(0, 6)
  .map((l) => ({
    name: l.name,
    color: l.color,
    bytes: l.size,
    pct: Math.round((l.size / totalLangBytes) * 1000) / 10,
  }));

const payload = {
  fetchedAt: new Date().toISOString(),
  isSample: false,
  followers: u.followers.totalCount,
  stats: {
    commits: (cc.totalCommitContributions || 0) + (cc.restrictedContributionsCount || 0),
    prs: cc.totalPullRequestContributions || 0,
    issues: cc.totalIssueContributions || 0,
    stars: totalStars,
    repos: u.repositories.totalCount || 0,
  },
  calendar: {
    totalContributions: cal.totalContributions || 0,
    weeks: cal.weeks || [],
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
  },
  languages,
};

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2));
console.log(`[profile:fetch] Saved real stats to ${OUT_PATH}`);
