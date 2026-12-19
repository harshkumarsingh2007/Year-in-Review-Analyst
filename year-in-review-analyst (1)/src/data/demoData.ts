import { SourceItem } from '../types';
import { buildPreview, countLines, countWords } from '../utils/parser';

function makeDemoItem(
  item: Omit<SourceItem, 'preview' | 'wordCount' | 'lineCount'>
): SourceItem {
  return {
    ...item,
    preview: buildPreview(item.rawContent),
    wordCount: countWords(item.rawContent),
    lineCount: countLines(item.rawContent),
  };
}

export const PERSONAL_DEMO_NAME = 'Maya Lin — Personal Year (2026)';

export const PERSONAL_DEMO_ITEMS: SourceItem[] = [
  makeDemoItem({
    id: 'p-jan-journal',
    title: 'January Kickoff Journal',
    fileName: '2026-01-kickoff.md',
    fileType: 'md',
    date: '2026-01-12',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `# January 12, 2026 — Starting the Year
I feel stretched thin before January is even half over. Alongside my full-time product design role, I kept two freelance retainers from last autumn ("Harbor Health" and "Kite Docs") because I felt guilty saying no.
Goals I scribbled down:
- Ship the onboarding redesign at work without burning evenings
- Run 3x per week (currently at 1x)
- Read 18 non-fiction books instead of scrolling
Note to self: Tuesday and Thursday nights vanish completely into Slack messages for freelance clients.`,
  }),
  makeDemoItem({
    id: 'p-calendar-csv',
    title: '2026 Calendar Export Summary',
    fileName: 'calendar-summary-2026.csv',
    fileType: 'csv',
    date: '2026-12-01',
    entryType: '10 rows CSV',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `Month | Meeting_Hours | Deep_Work_Hours | Evening_Client_Hours | Weekend_Work_Days
2026-01 | 74 | 42 | 22 | 3
2026-02 | 79 | 38 | 26 | 4
2026-03 | 86 | 31 | 28 | 5
2026-04 | 82 | 34 | 19 | 3
2026-05 | 64 | 58 | 6 | 1
2026-06 | 56 | 66 | 0 | 0
2026-09 | 51 | 78 | 0 | 0
2026-10 | 49 | 82 | 0 | 0
2026-11 | 54 | 74 | 0 | 0
2026-12 | 38 | 61 | 0 | 0`,
  }),
  makeDemoItem({
    id: 'p-mar-private',
    title: 'Therapy & Family Check-in',
    fileName: 'therapy-notes-mar-2026.md',
    fileType: 'md',
    date: '2026-03-18',
    entryType: 'Markdown note',
    isPrivate: true,
    datasetTag: 'personal',
    rawContent: `# March 18, 2026 — Private Session Reflection
Woke up at 3am twice this week with chest tightness before design critique. Discussed my dad's outpatient cardiology follow-up and how much mental load I have been hiding from coworkers.
My therapist asked why I treat saying "no" to extra projects as a personal failure.
Confidential reminder: do NOT include family health details or therapy notes in any shared wrap-up.`,
  }),
  makeDemoItem({
    id: 'p-apr-burnout',
    title: 'April Reset Weekend Notes',
    fileName: '2026-04-reset.txt',
    fileType: 'txt',
    date: '2026-04-21',
    entryType: 'Text note',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `April 21, 2026
Took Friday off and spent three days on the coast without laptop access.
Honestly, April hit a wall: I forgot two design review deadlines, snapped at a teammate during standup, and stopped opening my journal for 19 days.
Realization on the drive back: freelance retainers earn about 14% of my total income while consuming almost all of my remaining recovery evenings. I am drafting two polite offboarding emails tonight.`,
  }),
  makeDemoItem({
    id: 'p-may-turning',
    title: 'Closing Freelance Retainers',
    fileName: '2026-05-boundary.md',
    fileType: 'md',
    date: '2026-05-14',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `# May 14, 2026 — Biggest Decision of the Year
Offboarded both Harbor Health and Kite Docs cleanly. Gave 3 weeks of handoff documentation and felt zero anger from either client — both actually thanked me for honesty.
For the first time since November 2025, I closed my laptop at 5:30 PM on a Wednesday and cooked dinner from scratch.`,
  }),
  makeDemoItem({
    id: 'p-expenses-csv',
    title: 'Personal Expenses & Learning CSV',
    fileName: 'expenses-highlights-2026.csv',
    fileType: 'csv',
    date: '2026-11-30',
    entryType: '8 rows CSV',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `Date | Category | Amount_USD | Note
2026-01-20 | Subscriptions | 184 | Unused AI tools & 3 newsletters
2026-02-11 | Takeout_LateNight | 412 | Spike during evening freelance crunches
2026-03-09 | Takeout_LateNight | 485 | Peak exhaustion month
2026-05-28 | Running_Shoes | 165 | Restarted morning jogs after quitting retainers
2026-06-15 | Pottery_Class | 290 | First offline hobby class in 4 years
2026-09-04 | Subscriptions | 62 | Audited and canceled 6 unused apps
2026-10-12 | Books | 94 | 4 books ordered on systems thinking & craft
2026-11-18 | Ceramics_Studio | 290 | Renewed for winter session`,
  }),
  makeDemoItem({
    id: 'p-salary-private',
    title: 'Salary Negotiation Scratchpad',
    fileName: 'comp-negotiation-jun.txt',
    fileType: 'txt',
    date: '2026-06-22',
    entryType: 'Text note',
    isPrivate: true,
    datasetTag: 'personal',
    rawContent: `Confidential Compensation Notes — June 22, 2026
Current base: $148,000. Asked VP of Design for $168,000 after leading onboarding redesign.
Agreed counter: $162,000 base effective Aug 1 plus 15% target bonus.
Do not share exact salary or negotiation memo publicly.`,
  }),
  makeDemoItem({
    id: 'p-summer-note',
    title: 'Quick Postcard Note (Summer Gap)',
    fileName: '2026-08-brief.txt',
    fileType: 'txt',
    date: '2026-08-19',
    entryType: 'Text note',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `Aug 19, 2026 — Quick catch-up
Noticeably skipped journaling through almost all of July and early August. Felt mostly calm and visited Portland, though I don't have detailed logs or calendar rows for those two months. Note to self: no fitness or sleep data tracked anywhere in 2026 either.`,
  }),
  makeDemoItem({
    id: 'p-sep-deepwork',
    title: 'Morning Deep Work Protocol',
    fileName: '2026-09-deepwork.md',
    fileType: 'md',
    date: '2026-09-16',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `# September 16, 2026 — Reclaiming Mornings
Blocked 8:30–11:30 AM daily on my work calendar for focused design work and moved Slack to batch checks at noon and 4 PM.
Outcome after 3 weeks:
- Shipped the new billing flow prototype in 9 days (normally drags across 3 weeks)
- Zero late-night takeout orders in September
- Finished ceramics mug set #2 on Thursday nights`,
  }),
  makeDemoItem({
    id: 'p-reading-json',
    title: 'Reading & Projects Log',
    fileName: 'reading-and-shipping.json',
    fileType: 'json',
    date: '2026-11-28',
    entryType: '6 items JSON',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `[1] title: "Onboarding Redesign v2" | month: 2026-06 | status: Shipped | impact: "Self-serve activation rose from 34% to 47%"
[2] title: "Billing Flow Simplification" | month: 2026-09 | status: Shipped | impact: "Cut checkout steps from 6 to 3"
[3] title: "Design System Audit" | month: 2026-11 | status: Stalled | impact: "Deprioritized twice due to ad-hoc stakeholder requests"
[4] title: "Books Finished" | count: 11 | target: 18 | note: "Fell short of 18-book goal, mostly read essays and 2 novels in autumn"
[5] title: "Pottery Wheel Sessions" | count: 16 | status: Consistent | note: "Missed only 2 sessions since June"
[6] title: "Personal Portfolio Refresh" | month: 2026-10 | status: Not started | note: "Kept pushing to next weekend"`,
  }),
  makeDemoItem({
    id: 'p-dec-retro',
    title: 'December Year-End Reflection',
    fileName: '2026-12-retro.md',
    fileType: 'md',
    date: '2026-12-12',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'personal',
    rawContent: `# December 12, 2026 — Honest Look Back
The second half of the year felt like a different person's life. Stopping freelance retainers in May unlocked focus, pottery, and the two strongest product launches of my career.
Where I still fool myself: I say "yes" too fast to internal ad-hoc requests (which killed the design system audit in November) and I keep postponing my own portfolio update while perfecting everyone else's slides.
Still proud that evening takeout and weekend work vanished after June.`,
  }),
];

export const STARTUP_DEMO_NAME = 'Northstar Ops — Startup Team (2026)';

export const STARTUP_DEMO_ITEMS: SourceItem[] = [
  makeDemoItem({
    id: 's-q1-okr',
    title: 'Q1–Q4 OKR Tracker',
    fileName: 'okrs-2026.json',
    fileType: 'json',
    date: '2026-12-10',
    entryType: '6 items JSON',
    isPrivate: false,
    datasetTag: 'startup',
    rawContent: `[1] quarter: Q1 | goal: "Launch v2 Alerting Engine" | status: Completed | note: "Shipped 3 weeks late; 2 regressions in week 1"
[2] quarter: Q2 | goal: "Grow Self-Serve MRR from $38k to $55k" | status: Missed ($44k) | note: "High trial signups but 61% dropped before connecting first integration"
[3] quarter: Q2 | goal: "Hire 2 Senior Engineers" | status: Partial (1 hired) | note: "Candidate pipeline lacked outbound sourcing"
[4] quarter: Q3 | goal: "Cut Weekly Recurring Meetings by 40%" | status: Exceeded (-46%) | note: "Replaced daily standups with async Slack check-in"
[5] quarter: Q3 | goal: "Reach $58k MRR" | status: Exceeded ($63k) | note: "Driven by simplified 2-tier pricing & guided setup"
[6] quarter: Q4 | goal: "Close 4 Enterprise Pilots" | status: Partial (2 closed) | note: "No attribution tracking on inbound demo source"`,
  }),
  makeDemoItem({
    id: 's-support-csv',
    title: 'Support Tickets & Churn CSV',
    fileName: 'support-churn-2026.csv',
    fileType: 'csv',
    date: '2026-11-30',
    entryType: '9 rows CSV',
    isPrivate: false,
    datasetTag: 'startup',
    rawContent: `Month | Tickets | Top_Ticket_Reason | Churned_Accounts | MRR_USD
2026-01 | 142 | Alert fatigue / noisy defaults | 4 | 34200
2026-02 | 168 | Pricing tier confusion | 5 | 36500
2026-03 | 214 | Integration OAuth errors | 6 | 38100
2026-04 | 238 | Pricing tier confusion | 7 | 40400
2026-05 | 195 | Setup drop-off & permissions | 5 | 42800
2026-06 | 176 | Billing invoice questions | 3 | 44600
2026-08 | 109 | Custom webhook requests | 2 | 55200
2026-09 | 88 | Feature requests (SSO/SAML) | 1 | 63100
2026-11 | 96 | Enterprise security questionnaires | 2 | 68900`,
  }),
  makeDemoItem({
    id: 's-q1-retro',
    title: 'Q1 Engineering Sprint Retro',
    fileName: 'q1-sprint-retro.md',
    fileType: 'md',
    date: '2026-03-29',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'startup',
    rawContent: `# Q1 Sprint Retro — March 29, 2026
Team morale took a hit in March. Engineers averaged 19 hours/week in meetings (daily standup, mid-week sync, roadmap council, design triage, customer escalation review).
Quotes from retro board:
- "I only write deep code after 6pm or on Saturdays."
- "OAuth integration docs are stale so support keeps pinging backend directly."
Action proposed: audit recurring meetings before Q2 starts (spoiler: pushed back to July).`,
  }),
  makeDemoItem({
    id: 's-board-private',
    title: 'Confidential Board Runway Memo',
    fileName: 'board-runway-memo-apr.txt',
    fileType: 'txt',
    date: '2026-04-14',
    entryType: 'Text note',
    isPrivate: true,
    datasetTag: 'startup',
    rawContent: `CONFIDENTIAL — BOARD EYES ONLY (April 14, 2026)
Cash in bank: $1.42M. Net monthly burn: $94,000 (~15 months runway at Q1 revenue slope).
Founder note: if MRR stalls under $50k through Q3, we must freeze hiring and prepare a bridge round with Seed lead.
Do NOT include cash balance, burn rate, or bridge financing notes in external team stories.`,
  }),
  makeDemoItem({
    id: 's-customer-calls',
    title: 'Customer Churn Call Notes',
    fileName: 'customer-calls-may.txt',
    fileType: 'txt',
    date: '2026-05-19',
    entryType: 'Text note',
    isPrivate: false,
    datasetTag: 'startup',
    rawContent: `May 19, 2026 — Summary of 5 churn & lost-trial calls
1. OpsLab: "We couldn't tell if we needed Growth ($79) or Scale ($249). Our team didn't want to guess and get surprised."
2. FleetMint: "OAuth setup failed twice with no useful error message, so our lead abandoned the trial."
3. Cinder Bio: "Alerts fired 40 times in an hour on default settings; we muted the channel and forgot the product."
4. Kestrel Logistics: "Loved the dashboard once connected, actually stayed after a founder walked us through setup in 12 min."
5. Harbor Grid: "Canceled because invoice billing required a card instead of ACH."`,
  }),
  makeDemoItem({
    id: 's-pricing-turn',
    title: 'Pricing Simplification & Async Launch',
    fileName: 'july-reset-memo.md',
    fileType: 'md',
    date: '2026-07-11',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'startup',
    rawContent: `# July 11, 2026 — Two Changes That Shifted Everything
1. Collapsed 4 confusing pricing tiers down to 2 clear plans: Team ($99/mo) and Business ($299/mo), with transparent seat limits.
2. Killed daily standups and Thursday roadmap council. Replaced them with a Tuesday 20-min demo session and written async updates.
Immediate shift in the first 3 weeks: PRs merged per week rose from 14 to 29, and pricing-related support tickets fell by more than half.`,
  }),
  makeDemoItem({
    id: 's-hr-private',
    title: 'Confidential Performance Review (HR)',
    fileName: 'hr-pip-review-aug.md',
    fileType: 'md',
    date: '2026-08-22',
    entryType: 'Markdown note',
    isPrivate: true,
    datasetTag: 'startup',
    rawContent: `# CONFIDENTIAL HR RECORD — August 22, 2026
Placed Account Exec #2 on a 60-day performance improvement plan due to missed discovery logs and 3 unreturned prospect follow-ups.
Strictly private HR matter; must never appear in team-wide Year-in-Review story.`,
  }),
  makeDemoItem({
    id: 's-incident-postmortem',
    title: 'October Webhook Incident Postmortem',
    fileName: 'postmortem-oct-2026.md',
    fileType: 'md',
    date: '2026-10-08',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'startup',
    rawContent: `# Incident #14 — Webhook Queue Stall (Oct 8, 2026)
Duration: 2h 18m affecting 19 customers.
Root cause: single unindexed retry table overwhelmed database CPU after a partner API outage.
Good news: on-call engineer spotted it within 11 minutes and status page stayed honest throughout.
Blind spot surfaced: we had zero automated load tests on retry queues and no written customer escalation template.`,
  }),
  makeDemoItem({
    id: 's-q4-retro',
    title: 'Q4 Leadership Reflection',
    fileName: 'q4-team-retro.md',
    fileType: 'md',
    date: '2026-12-09',
    entryType: 'Markdown note',
    isPrivate: false,
    datasetTag: 'startup',
    rawContent: `# Q4 Reflection — Northstar Ops
Ended the year near $69k MRR, nearly double January ($34.2k). Cutting recurring meetings and simplifying pricing drove the biggest lift.
Where our data is still blind: we have almost no attribution tracking telling us whether inbound enterprise demos came from SEO, founder posts, or referrals — and we still haven't measured exact enterprise onboarding time in hours.`,
  }),
];
