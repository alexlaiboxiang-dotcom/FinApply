# FinApply

FinApply is a job application automation platform for finance recruiting. It combines a React web app for managing your profile, tracking applications, and discovering jobs, with a Chrome extension that auto-fills application forms on any website using your stored profile data.

## Repository Structure

```
finapply/
├── extension/          # Chrome Extension (v2.7.0)
└── web/                # React/Vite Web App (Base44)
```

## extension/

A Manifest V3 Chrome extension that auto-fills job application forms using your FinApply profile data. It scrapes form structure, sends it to the FinApply backend API, and applies the returned fill instructions. All intelligence lives on the server.

**Key features:**
- Works on any website with form fields
- Multi-page auto-advance (fills, clicks Next, repeats)
- Enhanced scrapers for Workday, Greenhouse, and other major ATS platforms
- Resume and cover letter auto-attachment
- "Add Another" entry detection for multi-entry sections
- Stop button for graceful abort mid-fill

See [`extension/README.md`](extension/README.md) for full documentation, installation, and usage instructions.

## web/

A React + Vite single-page application built on the [Base44](https://base44.com) platform. It provides the user-facing dashboard and the backend serverless functions that power the extension's API.

**Pages:**
- **Dashboard** — Application stats, deadlines, onboarding checklist
- **Jobs** — Browse and filter job listings
- **Applications** — Track application status and activity
- **Boutique Internships** — Manage boutique firm outreach and email campaigns
- **Proprietary Tracker** — Track proprietary deal flow companies
- **Agent** — AI agent apply tasks
- **Profile** — Manage profile data used for auto-fill (education, experience, visa, etc.)
- **Get Started** — Onboarding flow

**Backend functions** (`base44/functions/`):
- `getApplicationData` — Core auto-fill API used by the extension
- `validateApiKey` — API key validation
- `fastFillFields` — Fast field-filling logic
- `scrapeCompanyCareers` — Scrape job listings from company career pages
- `scanSingleSource` / `scanTrackrJobs` — Job scanning and aggregation
- `autoScrapeLinkedin` / `bulkScrapeLinkedin` / `scrapeCompanyLinkedin` — LinkedIn scrapers
- `draftOutreachEmail` — AI-generated outreach emails
- `learnFromApplications` / `learnFromSingleApplication` — Learn user preferences from past applications
- `saveAgentApplyResult` — Save AI agent apply results
- `deduplicateJobs` — Job deduplication
- `generateApiKey` — API key generation

### Local Development

```bash
cd web
npm install
```

Create a `.env.local` file:
```
VITE_BASE44_APP_ID=your_app_id
VITE_BASE44_APP_BASE_URL=your_backend_url
```

```bash
npm run dev
```

See [`web/README.md`](web/README.md) for more details.
