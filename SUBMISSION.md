# Bangkok 3D Feasibility Tool — Generalist Assignment Submission

## 1. Live link

[Open the Bangkok feasibility tool](https://vishal814.github.io/bangkok-feasibility-3d/). On the default site, switch between the two condo concepts, then select a different frontage and watch the floor areas change.

## 2. Repo

[Source code and tests](https://github.com/vishal814/bangkok-feasibility-3d)

## 3. One-pager

### What you understood

A developer needs two answers before paying for design work. Where on this plot could a building stand, and how much floor area could a particular design deliver? A setback changes the space available for each floor. FAR gives the whole project an area budget. A design has to satisfy both.

### What you did, and why

I modeled zone ย.6-27 using an illustrative five-sided plot along Soi Bang Waek 54. On the assumed 6 m road, the four-floor condo yields about 2,104 m² and leaves 443 m² uncovered. The five-floor option yields about 3,180 m² and leaves 320 m² uncovered. That gives the developer a concrete trade-off on the same land. The tool also supports commercial and office uses, a new drawn boundary, and a choice of frontage.

### Technical decisions, and why

I compute setbacks in local metres and use the same floor polygons for MapLibre's 3D view and the floor-area totals. A setback can split a narrow-necked site into two buildable pieces, so the engine retains multiple polygons. A local OpenStreetMap extract supplies surrounding buildings, roads, and canals. One test uses a 1,000 m² residential plot and four 600 m² floors. The zoning open-space calculation gives 156 m², while the residential ordinance requires 300 m². The checklist uses the larger requirement. [Zoning rule, page 26](https://download.asa.or.th/03media/04law/cpa/mr56-bma.pdf#page=26) · [Building ordinance, clause 52](https://download.asa.or.th/03media/04law/cba/bb/bb44-03.pdf#page=15)

### What's still wrong, and what you'd do next

The site outline is illustrative, and the public-road status and right-of-way width are assumptions. Drawing another polygon does not establish its zoning. The use checks screen by road width and use gross floor area to estimate office and commercial activity area. Both default condo concepts exceed 2,000 m². My next step would be to verify the frontage and test whether parking and fire access can fit alongside each footprint. That could change which concept I would take to an architect.

## 4. Transcripts

I asked the agent to drop the Phra Khanong assumption, check the four written boundaries on page 146 against a street map, and find an illustrative plot in the correct zone. That led to the Bang Waek site west of Ratchaphruek Road. [Gazetted boundary description, PDF page 146](https://download.asa.or.th/03media/04law/cpa/mr56-bma-full.pdf#page=146)

- [Timer-start session (redacted)](https://github.com/vishal814/bangkok-feasibility-3d/blob/main/docs/transcripts/timer-start-session-redacted.md) — initial Antigravity session connecting to `general-machines-hiring` and starting the 48-hour clock (access key and personal PDF link redacted).
- [Research and planning excerpt, steps 0–64 (redacted)](https://github.com/vishal814/bangkok-feasibility-3d/blob/main/docs/transcripts/research-and-planning-steps-0-64-redacted.md) — full research, zoning boundary verification, and 1,000 m² calculation audit prior to the first build request.

## 5. Your setup

1. **Daily tools, models, agents, and what I use each for:** I used Antigravity for coding and bug fixing and Codex to check implementation details and review the submission. I use Gemini 4 and GPT 6.2 for coding and reviewing.
2. **How I run them:** I started the clock through the hiring MCP, then used a research session to check the zoning documents, worked example, and demo site. I began building once I had a site and could state which inputs were assumptions.
3. **Approximate monthly token use or spend:** I have a Codex subscription and a Gemini Pro subscription that cost around 2,000 INR per month.
4. **Most ambitious project built mostly with AI:** I built a browser tool that lets users test how setbacks and floor-area limits affect what can fit on a Bangkok plot, then inspect the result in 3D. The AI’s first setback implementation assumed a convex outline and gave incorrect results for concave plots. [Live demo](https://vishal814.github.io/bangkok-feasibility-3d/)
5. **How I learn a new codebase or domain:** I learned to use the zoning plan’s written boundaries to check a proposed site. Comparing those boundaries with a street map led me to change the demo location from Phra Khanong to Bang Waek. [Boundary description, PDF page 146](https://download.asa.or.th/03media/04law/cpa/mr56-bma-full.pdf#page=146)
6. **Experience with 3D, vision, diffusion, or local/open-source models:** For the Bangkok tool, I used a pitched MapLibre view, OpenStreetMap building footprints for context, and extruded floor polygons to show the proposed building. I used the same floor polygons for the 3D view and the floor-area totals so the visual and the calculations used the same geometry.

## 6. Your best project

[vishal814/llm-graph-query-system](https://github.com/vishal814/llm-graph-query-system) — I personally built a Next.js app that turns plain-English supply-chain questions into Cypher queries and validates that they’re read-only before running them against Neo4j.

## 7. About you

Hi, I’m Vishal Bhojwani. I’m a backend engineer currently focused on applied AI and how to test whether LLM outputs are reliable. At Airdawgs Lab, I built test harnesses for coding agents and debugged cases where the verifier incorrectly marked a correct solution as a failure.

- **Résumé:** [Google Drive (public link)](https://drive.google.com/file/d/1ZdRRqju-I_3XsQ5mU21fDPoX1X1j8y1O/view?usp=sharing)
- **LinkedIn:** [Vishal Bhojwani](https://www.linkedin.com/in/vishal-bhojwani-8b80b9205/)
- **GitHub:** [vishal814](https://github.com/vishal814)
