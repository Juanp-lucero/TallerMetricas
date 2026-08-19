"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { onINP } from "web-vitals";

type MissionStatus = "Monitoring" | "Ready" | "Assigned" | "Completed";
type EventKind = "Task" | "Microtask" | "Render" | "Input";

type Mission = {
  id: string;
  zone: string;
  signal: string;
  severity: "Critical" | "High" | "Moderate";
  status: MissionStatus;
  updatedAt: string;
};

type TimelineEvent = {
  id: number;
  kind: EventKind;
  label: string;
  detail: string;
  time: string;
};

const INITIAL_MISSIONS: Mission[] = [
  {
    id: "PP-204",
    zone: "Laguna Verde ridge",
    signal: "Soil moisture below threshold",
    severity: "Critical",
    status: "Ready",
    updatedAt: "Now",
  },
  {
    id: "PP-187",
    zone: "Alto de la Cruz",
    signal: "Seedling canopy scan complete",
    severity: "High",
    status: "Monitoring",
    updatedAt: "2 min ago",
  },
  {
    id: "PP-191",
    zone: "La Cuchilla corridor",
    signal: "Wind speed increased",
    severity: "Moderate",
    status: "Monitoring",
    updatedAt: "7 min ago",
  },
];

const INITIAL_EVENTS: TimelineEvent[] = [
  {
    id: 1,
    kind: "Task",
    label: "Telemetry polling task",
    detail: "The browser received a sensor update.",
    time: "09:41:02.180",
  },
  {
    id: 2,
    kind: "Microtask",
    label: "Priority recalculation",
    detail: "A Promise callback updates the urgency score before the next task.",
    time: "09:41:02.181",
  },
  {
    id: 3,
    kind: "Render",
    label: "Dashboard paint",
    detail: "The mission board is ready to present a new frame.",
    time: "09:41:02.196",
  },
];

function formatTimestamp() {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
    hour12: false,
  }).format(new Date());
}

function busyWait(duration: number) {
  const start = performance.now();
  while (performance.now() - start < duration) {
    Math.sqrt(Math.random() * 1_000);
  }
  return Math.round(performance.now() - start);
}

function getInpTone(value: number | null) {
  if (value === null) return "neutral";
  if (value <= 200) return "good";
  if (value <= 500) return "warning";
  return "critical";
}

export default function Home() {
  const [missions, setMissions] = useState(INITIAL_MISSIONS);
  const [selectedMissionId, setSelectedMissionId] = useState("PP-204");
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [workload, setWorkload] = useState(0);
  const [stackState, setStackState] = useState("Idle — waiting for an interaction");
  const [pendingTasks, setPendingTasks] = useState(0);
  const [pendingMicrotasks, setPendingMicrotasks] = useState(0);
  const [lastWorkDuration, setLastWorkDuration] = useState(0);
  const [paintLatency, setPaintLatency] = useState<number | null>(null);
  const [inpValue, setInpValue] = useState<number | null>(null);
  const [eventTimingValue, setEventTimingValue] = useState<number | null>(null);
  const eventId = useRef(4);

  const selectedMission = useMemo(
    () => missions.find((mission) => mission.id === selectedMissionId) ?? missions[0],
    [missions, selectedMissionId],
  );

  const addEvent = useCallback((kind: EventKind, label: string, detail: string) => {
    setEvents((current) => [
      ...current.slice(-7),
      { id: eventId.current++, kind, label, detail, time: formatTimestamp() },
    ]);
  }, []);

  useEffect(() => {
    onINP(
      (metric) => {
        setInpValue(Math.round(metric.value));
      },
      { reportAllChanges: true },
    );

    if (!("PerformanceObserver" in window)) return;

    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const longestEntry = entries.reduce((longest, entry) =>
        entry.duration > longest.duration ? entry : longest,
      );
      setEventTimingValue(Math.round(longestEntry.duration));
    });

    try {
      observer.observe({ type: "event", buffered: true, durationThreshold: 16 });
    } catch {
      // Event Timing is not implemented in every browser. The app still works without it.
    }

    return () => observer.disconnect();
  }, []);

  const measureNextPaint = useCallback(() => {
    const interactionStart = performance.now();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const elapsed = Math.round(performance.now() - interactionStart);
        setPaintLatency(elapsed);
        addEvent("Render", "Next frame presented", `Local paint estimate: ${elapsed} ms.`);
      });
    });
  }, [addEvent]);

  const dispatchMission = () => {
    if (!selectedMission) return;

    setStackState("Click handler — dispatchMission()");
    addEvent("Input", "Operator clicked Assign drone", `Interaction started for ${selectedMission.id}.`);

    if (workload > 0) {
      const duration = busyWait(workload);
      setLastWorkDuration(duration);
      addEvent(
        "Task",
        "Long task blocked the main thread",
        `Synchronous radio-noise analysis occupied the thread for ${duration} ms.`,
      );
    }

    setPendingMicrotasks((value) => value + 1);
    queueMicrotask(() => {
      setMissions((current) =>
        current.map((mission) =>
          mission.id === selectedMission.id
            ? { ...mission, status: "Assigned", updatedAt: "Just now" }
            : mission,
        ),
      );
      setPendingMicrotasks((value) => Math.max(0, value - 1));
      addEvent(
        "Microtask",
        "Mission priority committed",
        `${selectedMission.id} became assigned before the browser handles another task.`,
      );
    });

    setPendingTasks((value) => value + 1);
    window.setTimeout(() => {
      setPendingTasks((value) => Math.max(0, value - 1));
      setStackState("Timer task — drone acknowledgement");
      addEvent(
        "Task",
        "Drone acknowledgement received",
        `A queued timer task confirmed the route for ${selectedMission.id}.`,
      );
      window.setTimeout(() => setStackState("Idle — waiting for an interaction"), 350);
    }, 0);

    measureNextPaint();
  };

  const createTelemetryBurst = () => {
    setStackState("Telemetry task — parsing incoming signal");
    addEvent("Task", "Telemetry burst received", "A new soil sensor alert entered the task queue.");

    const newMission: Mission = {
      id: `PP-${Math.floor(220 + Math.random() * 70)}`,
      zone: ["El Roble valley", "Chingaza edge", "La Esperanza slope"][Math.floor(Math.random() * 3)],
      signal: "Seed capsule inventory requires review",
      severity: "High",
      status: "Ready",
      updatedAt: "Just now",
    };

    queueMicrotask(() => {
      setMissions((current) => [newMission, ...current]);
      setSelectedMissionId(newMission.id);
      addEvent(
        "Microtask",
        "Alert sorted by severity",
        "The new mission was inserted before the browser advanced to another task.",
      );
    });

    measureNextPaint();
    window.setTimeout(() => setStackState("Idle — waiting for an interaction"), 350);
  };

  const inpTone = getInpTone(inpValue);

  return (
    <main className="shell">
      <section className="hero" aria-labelledby="page-title">
        <div>
          <p className="eyebrow"><span className="pulse-dot" /> PARAMO ECOLOGICAL NETWORK</p>
          <h1 id="page-title">Páramo <em>Pulse</em></h1>
          <p className="hero-copy">
            An interactive performance laboratory for the drone network restoring frailejón habitats.
          </p>
        </div>
        <div className="connection-status" aria-label="Network connection status">
          <span className="status-indicator" /> Live telemetry
          <strong>3 drones connected</strong>
        </div>
      </section>

      <section className="metric-grid" aria-label="Performance metrics">
        <article className="metric-card">
          <p>Session INP</p>
          <strong className={`metric-value ${inpTone}`}>{inpValue === null ? "—" : `${inpValue} ms`}</strong>
          <span>{inpValue === null ? "Interact with the lab to collect data" : "Provisional field measurement"}</span>
        </article>
        <article className="metric-card">
          <p>Last paint estimate</p>
          <strong className="metric-value">{paintLatency === null ? "—" : `${paintLatency} ms`}</strong>
          <span>Measured from action to a rendered frame</span>
        </article>
        <article className="metric-card">
          <p>Longest simulated task</p>
          <strong className="metric-value">{lastWorkDuration ? `${lastWorkDuration} ms` : "0 ms"}</strong>
          <span>Blocks the main thread when enabled</span>
        </article>
        <article className="metric-card">
          <p>Event Timing sample</p>
          <strong className="metric-value">{eventTimingValue === null ? "—" : `${eventTimingValue} ms`}</strong>
          <span>Available in supported browsers</span>
        </article>
      </section>

      <section className="workspace">
        <div className="mission-panel panel">
          <div className="panel-heading">
            <div>
              <p className="section-label">Operations board</p>
              <h2>Restoration missions</h2>
            </div>
            <button className="quiet-button" type="button" onClick={createTelemetryBurst}>
              + Simulate alert
            </button>
          </div>

          <div className="mission-list" role="list" aria-label="Available restoration missions">
            {missions.map((mission) => (
              <button
                className={`mission ${selectedMissionId === mission.id ? "selected" : ""}`}
                key={mission.id}
                type="button"
                onClick={() => setSelectedMissionId(mission.id)}
              >
                <span className={`severity ${mission.severity.toLowerCase()}`}>{mission.severity}</span>
                <span className="mission-main">
                  <strong>{mission.zone}</strong>
                  <small>{mission.signal}</small>
                </span>
                <span className="mission-meta">
                  <b>{mission.id}</b>
                  <small>{mission.updatedAt}</small>
                </span>
              </button>
            ))}
          </div>

          <div className="dispatch-card">
            <div>
              <p className="section-label">Selected mission</p>
              <h3>{selectedMission?.id} · {selectedMission?.zone}</h3>
              <p>{selectedMission?.status === "Assigned" ? "Drone route assigned and awaiting flight." : "Ready for drone route assignment."}</p>
            </div>
            <button className="primary-button" type="button" onClick={dispatchMission}>
              Assign drone <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>

        <aside className="lab-panel panel" aria-labelledby="event-loop-title">
          <div className="panel-heading compact">
            <div>
              <p className="section-label">Browser runtime</p>
              <h2 id="event-loop-title">Event loop monitor</h2>
            </div>
            <span className="live-chip"><i /> live</span>
          </div>

          <div className="loop-diagram" aria-live="polite">
            <div className="stack-node active-node">
              <span>Call stack</span>
              <strong>{stackState}</strong>
            </div>
            <div className="loop-connector"><span>drain before next task</span></div>
            <div className="queue-row">
              <div className="stack-node micro-node">
                <span>Microtask queue</span>
                <strong>{pendingMicrotasks} pending</strong>
                <small>Promise · queueMicrotask</small>
              </div>
              <div className="stack-node task-node">
                <span>Task queue</span>
                <strong>{pendingTasks} pending</strong>
                <small>Timer · input · telemetry</small>
              </div>
            </div>
          </div>

          <label className="workload-control" htmlFor="workload">
            <span>Simulated radio noise</span>
            <select id="workload" value={workload} onChange={(event) => setWorkload(Number(event.target.value))}>
              <option value={0}>No main-thread blocking</option>
              <option value={80}>80 ms — noticeable task</option>
              <option value={180}>180 ms — slow interaction</option>
              <option value={420}>420 ms — severe interaction</option>
            </select>
          </label>
          <p className="helper-text">Choose a workload, then assign a drone and compare the metrics above.</p>
        </aside>
      </section>

      <section className="timeline-section panel" aria-labelledby="timeline-title">
        <div className="timeline-header">
          <div>
            <p className="section-label">Execution trace</p>
            <h2 id="timeline-title">What the browser processed</h2>
          </div>
          <p>Microtasks always drain before the browser begins the next task.</p>
        </div>
        <ol className="timeline">
          {events.map((event) => (
            <li key={event.id} className={`timeline-event ${event.kind.toLowerCase()}`}>
              <span className="event-kind">{event.kind}</span>
              <div>
                <strong>{event.label}</strong>
                <p>{event.detail}</p>
              </div>
              <time>{event.time}</time>
            </li>
          ))}
        </ol>
      </section>

      <section className="study-note" aria-label="Study note">
        <span>Field note</span>
        <p>
          INP reflects the slowest meaningful interaction during a visit. A long task delays input handling and the next visual response, so keeping the main thread free protects drone operators under pressure.
        </p>
      </section>
    </main>
  );
}
