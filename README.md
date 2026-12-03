# MarketMate AI

**A goal- and budget-aware digital marketing analytics and recommendation system for IT companies and startups.**

Capstone project, MDM Digital Marketing, Pimpri Chinchwad College of Engineering (PCCOE), Pune, 2026-27.
**Made by Vaishnavi Jadhav.**

> Plan smarter. Spend wisely. Learn from data.

---

## Table of Contents

- [About the Project](#about-the-project)
- [Problem Statement](#problem-statement)
- [What the System Consists Of](#what-the-system-consists-of)
- [How the Smart Marketing Advisor Works](#how-the-smart-marketing-advisor-works)
- [Metrics and Formulas](#metrics-and-formulas)
- [Tech Stack](#tech-stack)
- [How to Use the System](#how-to-use-the-system)
- [Getting Started (Setup)](#getting-started-setup)
- [Data Honesty Rules](#data-honesty-rules)
- [Project Structure](#project-structure)
- [Limitations](#limitations)
- [Roadmap](#roadmap)
- [Author](#author)

---

## About the Project

IT startups and small IT companies depend on social media to build awareness, bring visitors to their websites and generate leads. Their marketing teams are small, budgets are limited and results are scattered across platform pages and spreadsheets. Likes and reach alone do not show whether a campaign supports a business goal.

MarketMate AI puts planning, analytics, budget control, feedback monitoring and recommendations in one company-wise workspace. A user logs in with a company account, sees a dashboard, plans content, records campaign results and receives recommendations that explain **why** they are suggested.

## Problem Statement

How can small and medium IT companies and startups make informed, goal-oriented digital marketing decisions on limited budgets, when their data is scattered and basic engagement metrics do not show results such as leads and conversions?

## What the System Consists Of

The system has a secure company login and seven modules.

| Module | What it does |
| --- | --- |
| **Company Login** | Sign-in for corporate and startup IT companies. After login a company sees only its own data. |
| **Dashboard** | The home screen. Shows KPIs (posts planned and published, reach, engagement rate, CTR, leads, spend, revenue, ROI) and charts of performance over time. |
| **Content Planner** | A weekly and monthly calendar. Each post stores platform, topic, format, caption, hashtags, date and time, and a status: Draft, Planned, Published or Needs Review. |
| **Social Media Analytics** | Enter data by hand or import a CSV/XLSX file. Compares platforms, content formats and posts, and shows the best and weakest posts. |
| **Smart Marketing Advisor** | The main feature. Suggests marketing actions from the business goal, the budget and past results, with a plain-language explanation and a data sufficiency indicator. |
| **Budget and Campaign Tracker** | Records planned and actual spending, clicks, leads, conversions and revenue per campaign, and calculates CPC, cost per conversion, conversion rate and ROI. |
| **Customer Feedback Analyzer** | Classifies customer comments as Positive, Neutral or Negative and highlights common concerns. |
| **Reports** | Weekly and monthly performance summaries that can be exported as CSV, Excel or PDF. |

## How the Smart Marketing Advisor Works

1. **Input:** the business goal (Awareness, Traffic, Leads or Conversions), the budget and the historical results.
2. **Data sufficiency check:** if there is not enough history, the advisor gives a *general suggestion* and labels it as general.
3. **Ranking:** with enough history, options (platform and content format) that fit the budget are ranked by the metrics linked to the goal.

| Goal | Primary metrics |
| --- | --- |
| Awareness | Reach, engagement rate |
| Traffic | Clicks, CTR, CPC |
| Leads | Conversion rate, cost per conversion |
| Conversions | Conversions, ROI |

4. **Output:** a suggested action, an explanation that quotes the numbers used, and a data sufficiency badge.

The advisor gives guidance only. It cannot guarantee higher engagement, leads or sales.

## Metrics and Formulas

| Metric | Formula |
| --- | --- |
| Engagement Rate | (Likes + Comments + Shares + Saves) / Reach x 100 |
| Engagement Rate by followers (public data only) | (Likes + Comments) / Followers x 100 |
| CTR | Clicks / Impressions x 100 |
| Conversion Rate | Conversions / Clicks x 100 |
| CPC | Ad Spend / Clicks |
| Cost per Conversion | Ad Spend / Conversions |
| ROI | (Revenue - Ad Spend) / Ad Spend x 100 |

If a denominator is zero or missing, the value is shown as **N/A**, never as zero.

## Tech Stack

Built by Vaishnavi Jadhav with the following technologies.

| Layer | Technology |
| --- | --- |
| Frontend | React |
| Styling | Tailwind CSS |
| Charts | Recharts |
| Authentication and database | Firebase Authentication, Firebase Firestore |
| Data import | CSV/XLSX processing |
| Machine learning (optional) | Python, scikit-learn |
| Reporting | CSV, Excel or PDF export |

## How to Use the System

1. **Register or log in** with your company account.
2. **Set up your company profile:** industry, target audience, main goal and monthly budget.
3. **Add your data:** enter posts manually, or import a CSV/XLSX file exported from your social media account insights.
4. **Open the Dashboard** to see your KPIs and trends in one place.
5. **Plan your content** in the Content Planner calendar and update the status of each post as you work.
6. **Record your campaigns** in the Budget and Campaign Tracker to see CPC, cost per conversion and ROI.
7. **Ask the Smart Marketing Advisor:** choose a goal and budget, then read the recommendation, the reason behind it and the data sufficiency badge.
8. **Check customer feedback** in the Feedback Analyzer to spot common concerns.
9. **Generate a report** from the Reports page and export it to share with your team or management.

## Getting Started (Setup)

### Prerequisites

- Node.js 18 or later
- npm or yarn
- A Firebase project

### Installation

```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd <your-repo>
npm install
```

### Environment variables

Create a `.env` file in the project root (never commit it):

```env
VITE_FIREBASE_API_KEY=your_key
VITE_FIREBASE_AUTH_DOMAIN=your_domain
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_bucket
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### Run

```bash
npm run dev
```

Open the local address shown in the terminal.

## Data Honesty Rules

- No numbers are invented. Data is entered by the user or imported from files.
- Missing data is shown as **N/A**.
- Sample or demo data is clearly labelled as sample data.
- Social media platforms are not scraped; analysis uses data the user provides or exports from their own account insights.

## Project Structure

```text
.
├── src/
│   ├── components/      # UI components
│   ├── pages/           # Login, Dashboard, Planner, Analytics, Advisor, Budget, Feedback, Reports
│   ├── lib/             # Metric calculations, advisor logic, Firebase setup
│   └── main.jsx
├── docs/
│   └── sample-data/     # CSV templates and sample data
├── .env.example
├── package.json
└── README.md
```

## Limitations

- Recommendation quality depends on the quality and amount of data; new companies may have little history.
- Live social media integration needs supported APIs and permissions and is not part of the current version.
- Sentiment classification can be wrong; read important feedback yourself.
- The advantage of the advisor over an engagement-only baseline is a research hypothesis and has not been proven.
- Security rules must be configured correctly so each company can access only its own data.

## Roadmap

- [ ] Integrate supported social media APIs
- [ ] Improve prediction models with more real-world data
- [ ] Multilingual content suggestions
- [ ] SEO and email marketing support
- [ ] Evaluate recommendations with more companies

## Author

**Vaishnavi Jadhav**
