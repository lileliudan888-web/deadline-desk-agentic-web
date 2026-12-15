# Deadline Desk — an open agentic website

A competition deadline tracker operated by a portable agent network that runs
entirely in the visitor's browser. Built for the Open Agentic Web Challenge
(Cognizant / MIT NANDA / Mozilla Otari / AWS).

## What is published

- `agent-manifest.json` — public index of the site's agent networks
  (name, front agent, network definition location, peer policy).
- `deadline_desk.network.json` — resolved, data-only agent network
  (Neuro SAN HOCON data model serialized as JSON): front agent
  `deadline_concierge` delegating to `eligibility_scout`,
  `schedule_planner`, and `checklist_builder`, with declared site actions
  and execution limits.
- `runtime.js` — browser runtime: loads and validates the manifest and
  network, runs the agent loop with delegation, dispatches registered site
  actions (writes require visitor confirmation), optionally consults a
  visitor-configured OpenAI-compatible router (bring your own key; the key
  stays in the browser and is sent only to that router), and can load a
  peer agentic site's manifest after per-origin consent (fail-closed on
  name mismatch; the visitor key is never sent to the peer).
- `index.html` — interface for users and agents.
- `links.json` — peer-network link map (empty by default).

No server and no API key are required: agents answer deterministically from
page data through site actions. Sample rows are labelled; verify every
deadline, prize, and eligibility rule on the official page before entering.

## Run locally

```sh
python3 -m http.server 8080
# open http://127.0.0.1:8080/
```

## License

MIT
