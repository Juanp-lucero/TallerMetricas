# Páramo Pulse

Páramo Pulse is an interactive browser-performance laboratory designed around an uncommon case study: a drone network that monitors and restores frailejón habitats in the Colombian páramo.

It turns performance concepts into observable behavior instead of presenting them as isolated definitions. An operator assigns restoration drones while the app shows the browser runtime activity and interaction responsiveness.

## Learning objectives

- Explain how the **event loop** coordinates the call stack, task queue, microtask queue, rendering, and user input.
- Contrast a **task** (`setTimeout`, telemetry arrival, user input) with a **microtask** (`queueMicrotask`, Promise callback).
- Observe how a long synchronous task blocks the main thread.
- Measure and interpret **Interaction to Next Paint (INP)** with real browser interaction data.

## Main interactions

| Interaction | What it demonstrates |
| --- | --- |
| **Assign drone** | Starts an input task, commits a mission update with a microtask, schedules a timer task, and estimates the next paint. |
| **Simulate alert** | Adds a telemetry task and sorts the new mission in a microtask. |
| **Simulated radio noise** | Deliberately runs synchronous work for 80, 180, or 420 ms so its effect on responsiveness can be compared. |

## INP implementation notes

The dashboard uses `web-vitals` to observe browser INP and `PerformanceObserver` to display an Event Timing sample when the browser supports it. The live INP value is labelled *provisional* because the final page-level metric is established as the visit ends. The app also includes a separate, clearly labelled local next-paint estimate; it is useful for the workshop but is not a replacement for the official INP metric.

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Useful validation commands:

```bash
npm run typecheck
npm run build
```

## Workshop script

1. Start with **No main-thread blocking** and assign mission `PP-204`.
2. Read the execution trace: the input task starts first, the priority microtask drains before the timer task, and then the dashboard paints.
3. Select **180 ms — slow interaction** and assign another drone.
4. Compare the last paint estimate, Event Timing sample, and session INP against the first run.
5. Repeat with **420 ms — severe interaction**. Explain that the busy synchronous work prevents the browser from processing input and rendering promptly.
6. Click **Simulate alert** to show that telemetry is a task and that the sort/update can be scheduled as a microtask.

## Deploy to Vercel

1. Commit and push this project to your existing Git repository.
2. In [Vercel](https://vercel.com/new), choose **Add New → Project** and import the repository.
3. Vercel detects Next.js automatically. Keep the default build settings and select **Deploy**.
4. Every push to the production branch creates a new deployment; pull requests receive preview deployments.

No environment variables, database, or backend service are required for this first version.

## Project structure

```text
app/
  globals.css     # Responsive visual system
  layout.tsx      # Application metadata and root layout
  page.tsx        # Dashboard, event-loop simulation, and INP observation
```

## References

- [Interaction to Next Paint (INP) — web.dev](https://web.dev/articles/inp)
- [Optimize INP — web.dev](https://web.dev/articles/optimize-inp)
- [Next.js deployment documentation](https://nextjs.org/docs/app/getting-started/deploying)
