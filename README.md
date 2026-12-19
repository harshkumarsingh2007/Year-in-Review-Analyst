# Year-in-Review Analyst
 
A GenAI-powered assistant that turns a person's or team's year into an honest, evidence-backed reflection, built with the Gemini API.
 
**Live demo:** <add-your-deployed-link-here>
 
## Features
 
1. **Data ingestion and demo data**
   - Upload multiple TXT, CSV, MD or JSON files, or paste raw text.
   - One-click demo datasets: *Personal Year* and *Startup Team*.
   - Source sidebar shows item count and date range.
   - Per-item **Private / Exclude** toggle. Private items are redacted and kept out of the shareable story.
 
2. **AI analyst dashboard**
   - Three tabs: **Patterns**, **Turning Points**, **Blind Spots**.
   - Every insight has an **Evidence Badge** with the source, date and snippet it came from.
   - A **Thin Evidence** warning appears when the data cannot support a claim.
 
3. **Q&A and challenge**
   - Chat panel to ask anything about your year.
   - **Challenge this Insight** lets you add context or push back, and the AI re-evaluates its conclusion with evidence.
 
4. **Next-year plan**
   - Keep Doing, Stop / Reduce, Start / Experiment, and Q1-Q4 milestones.
   - Every goal can be edited or removed.
 
5. **Privacy-safe shareable story**
   - Editorial, Wrapped-style summary with key stats, highlights and lessons.
   - Anything marked Private is excluded.
   - Green privacy banner showing how many private items were excluded.
   - Copy and Print / Markdown export.
 
## Tech stack
 
- React
- Google Gemini API
- Built and deployed with Google AI Studio
 
## Try it in 1 minute
 
1. Open the live demo.
2. Click **Load Demo Data (Personal Year)**.
3. Open an Evidence Badge on any insight.
4. Challenge an insight and watch it update.
5. Mark an entry as Private, then open the Story tab and check the privacy banner.
 
## Privacy
 
- Entries marked Private are redacted in the interface.
- Private entries are excluded from the shareable story.
- Your data is used only to generate your own analysis. Do not commit real personal data or API keys to this repository.
 
## Run locally
 
```bash
git clone https://github.com/<your-username>/year-in-review-analyst.git
cd year-in-review-analyst
npm install
# add your Gemini API key in a .env file (never commit it)
echo "GEMINI_API_KEY=your_key_here" > .env
npm run dev
```
 
## Screenshots
 
Add 2-3 screenshots in a `screenshots/` folder and link them here:
 
- Dashboard
- Evidence Badge expanded
- Story with privacy banner
 
## License
 
MIT
 
