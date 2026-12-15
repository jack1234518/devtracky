
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import {
  apiRequest,
  ApiError,
  type Project,
  type ProjectProgress,
  type ProjectStatus,
  type Task,
  type UserProfile,
} from "@/lib/api";

type TaskWithOverdue = Task & { is_overdue?: boolean };

type TaskListResponse = {
  items: TaskWithOverdue[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
};

type ProjectView = Project & {
  progress: ProjectProgress;
  tasks: TaskWithOverdue[];
};

type DashboardTask = TaskWithOverdue & { projectName: string };

const navItems = [
  { label: "Overview", icon: "◈" },
  { label: "Projects", icon: "▦" },
  { label: "My Tasks", icon: "✓" },
];

const statusNames: Record<ProjectStatus, string> = {
  planned: "Planned",
  in_progress: "In progress",
  completed: "Completed",
};

function formatStatus(status: Task["status"]) {
  if (status === "completed") return "Completed";
  if (status === "in_progress") return "In progress";
  return "To do";
}

function greeting(hour: number) {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function Home() {
  const router = useRouter();

  const [greetingText, setGreetingText] = useState("Welcome back");
  const [activeNav, setActiveNav] = useState("Overview");
  const [projects, setProjects] = useState<ProjectView[]>([]);
  const [search, setSearch] = useState("");
  const [taskFilter, setTaskFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [apiStatus, setApiStatus] = useState<"checking" | "connected" | "offline">("checking");
  const [accountLabel, setAccountLabel] = useState("My account");
  const [accountInitials, setAccountInitials] = useState("D");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [projectName, setProjectName] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectStatus, setProjectStatus] =
    useState<ProjectStatus>("planned");
  const [creating, setCreating] = useState(false);

  // Task creation form state
  const [taskProjectId, setTaskProjectId] = useState<number | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskStatus, setTaskStatus] = useState<Task["status"]>("todo");
  const [taskPriority, setTaskPriority] =
    useState<Task["priority"]>("medium");
  const [taskDueDate, setTaskDueDate] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);

  const [updatingTaskIds, setUpdatingTaskIds] = useState<number[]>([]);
  const [editingTask, setEditingTask] = useState<DashboardTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<Task["status"]>("todo");
  const [editPriority, setEditPriority] = useState<Task["priority"]>("medium");
  const [editDueDate, setEditDueDate] = useState("");
  const [savingTask, setSavingTask] = useState(false);
  const [deletingTaskIds, setDeletingTaskIds] = useState<number[]>([]);

  const loadDashboard = useCallback(async () => {
    const token = sessionStorage.getItem("devtrack_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    setGreetingText(greeting(new Date().getHours()));

    try {
      const projectData = await apiRequest<Project[]>("/projects", { token });

      const projectViews = await Promise.all(
        projectData.map(async (project) => {
          const [progress, taskList] = await Promise.all([
            apiRequest<ProjectProgress>(
              `/projects/${project.id}/progress`,
              { token },
            ),
            apiRequest<TaskListResponse>(
              `/projects/${project.id}/tasks?page=1&page_size=100`,
              { token },
            ),
          ]);

          return {
            ...project,
            progress,
            tasks: taskList.items,
          };
        }),
      );

      setProjects(projectViews);
      setError("");
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        sessionStorage.removeItem("devtrack_token");
        router.replace("/login");
        return;
      }

      setError(
        err instanceof Error
          ? err.message
          : "Unable to load your workspace.",
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    const token = sessionStorage.getItem("devtrack_token");
    if (token) {
      apiRequest<UserProfile>("/users/me", { token })
        .then((profile) => {
          if (!active) return;
          const label = profile.full_name || profile.email;
          setAccountLabel(label);
          const initials = label.split(/[\s@._-]+/).filter(Boolean).slice(0, 2)
            .map((part) => part[0].toUpperCase()).join("");
          setAccountInitials(initials || "D");
        })
        .catch(() => undefined);
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let cancelled = false;

    apiRequest<{ status?: string }>("/health")
      .then(() => { if (!cancelled) setApiStatus("connected"); })
      .catch(() => { if (!cancelled) setApiStatus("offline"); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialDashboard() {
      if (cancelled) return;
      await loadDashboard();
    }

    void loadInitialDashboard();

    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  const allTasks = useMemo<DashboardTask[]>(
    () =>
      projects.flatMap((project) =>
        project.tasks.map((task) => ({
          ...task,
          projectName: project.name,
        })),
      ),
    [projects],
  );

  const completedTasks = allTasks.filter(
    (task) => task.status === "completed",
  ).length;

  const remainingTasks = allTasks.length - completedTasks;

  const activeProjects = projects.filter(
    (project) => project.status === "in_progress",
  ).length;

  const overallProgress = allTasks.length
    ? Math.round((completedTasks / allTasks.length) * 100)
    : 0;

  const visibleProjects = projects.filter((project) =>
    `${project.name} ${project.description ?? ""}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );

  const focusTasks = [...allTasks]
    .filter((task) => task.status !== "completed")
    .sort((a, b) => {
      const priorityOrder = { high: 0, medium: 1, low: 2 };
      return priorityOrder[a.priority] - priorityOrder[b.priority];
    })
    .slice(0, 5);

  const displayedTasks = useMemo(() => {
    if (taskFilter === "completed") {
      return allTasks.filter((task) => task.status === "completed");
    }

    if (taskFilter === "active") {
      return allTasks.filter((task) => task.status !== "completed");
    }

    return allTasks;
  }, [allTasks, taskFilter]);

  async function handleCreateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError("");

    const token = sessionStorage.getItem("devtrack_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    setCreating(true);

    try {
      await apiRequest<Project>("/projects", {
        method: "POST",
        token,
        body: {
          name: projectName.trim(),
          description: projectDescription.trim() || null,
          status: projectStatus,
        },
      });

      setProjectName("");
      setProjectDescription("");
      setProjectStatus("planned");
      setShowCreateForm(false);

      setLoading(true);
      await loadDashboard();
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        sessionStorage.removeItem("devtrack_token");
        router.replace("/login");
        return;
      }

      setActionError(
        err instanceof Error ? err.message : "Could not create the project.",
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionError("");

    const token = sessionStorage.getItem("devtrack_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    if (taskProjectId === null) {
      setActionError("Please select a project for this task.");
      return;
    }

    if (!taskTitle.trim()) {
      setActionError("Please enter a task title.");
      return;
    }

    setCreatingTask(true);

    try {
      await apiRequest<string | Task>(
        `/projects/${taskProjectId}/tasks`,
        {
          method: "POST",
          token,
          body: {
            title: taskTitle.trim(),
            description: taskDescription.trim(),
            status: taskStatus,
            priority: taskPriority,
            due_date: taskDueDate || null,
          },
        },
      );

      setTaskTitle("");
      setTaskDescription("");
      setTaskStatus("todo");
      setTaskPriority("medium");
      setTaskDueDate("");
      setTaskProjectId(null);
      setActionError("");

      setLoading(true);
      await loadDashboard();
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        sessionStorage.removeItem("devtrack_token");
        router.replace("/login");
        return;
      }

      setActionError(
        err instanceof Error ? err.message : "Could not create the task.",
      );
    } finally {
      setCreatingTask(false);
    }
  }

  async function toggleTask(task: DashboardTask) {
    if (updatingTaskIds.includes(task.id)) return;

    const token = sessionStorage.getItem("devtrack_token");

    if (!token) {
      router.replace("/login");
      return;
    }

    const nextStatus =
      task.status === "completed" ? "todo" : "completed";

    setActionError("");
    setUpdatingTaskIds((current) => [...current, task.id]);

    try {
      await apiRequest<TaskWithOverdue>(
        `/projects/${task.project_id}/tasks/${task.id}`,
        {
          method: "PATCH",
          token,
          body: { status: nextStatus },
        },
      );

      setLoading(true);
      await loadDashboard();
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        sessionStorage.removeItem("devtrack_token");
        router.replace("/login");
        return;
      }

      setActionError(
        err instanceof Error ? err.message : "Could not update this task.",
      );
    } finally {
      setUpdatingTaskIds((current) =>
        current.filter((id) => id !== task.id),
      );
    }
  }

  function openEditTask(task: DashboardTask) {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditStatus(task.status);
    setEditPriority(task.priority);
    setEditDueDate(task.due_date ?? "");
    setActionError("");
  }

  async function handleUpdateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTask) return;
    const token = sessionStorage.getItem("devtrack_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    if (!editTitle.trim()) {
      setActionError("Please enter a task title.");
      return;
    }
    setSavingTask(true);
    setActionError("");
    try {
      await apiRequest<TaskWithOverdue>(
        `/projects/${editingTask.project_id}/tasks/${editingTask.id}`,
        {
          method: "PATCH",
          token,
          body: {
            title: editTitle.trim(),
            description: editDescription.trim() || null,
            status: editStatus,
            priority: editPriority,
            due_date: editDueDate || null,
          },
        },
      );
      setEditingTask(null);
      setLoading(true);
      await loadDashboard();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        sessionStorage.removeItem("devtrack_token");
        router.replace("/login");
        return;
      }
      setActionError(err instanceof Error ? err.message : "Could not update this task.");
    } finally {
      setSavingTask(false);
    }
  }

  async function handleDeleteTask(task: DashboardTask) {
    if (!window.confirm(`Delete the task "${task.title}"? This cannot be undone.`)) return;
    const token = sessionStorage.getItem("devtrack_token");
    if (!token) {
      router.replace("/login");
      return;
    }
    setActionError("");
    setDeletingTaskIds((current) => [...current, task.id]);
    try {
      await apiRequest<void>(`/projects/${task.project_id}/tasks/${task.id}`, {
        method: "DELETE",
        token,
      });
      if (editingTask?.id === task.id) setEditingTask(null);
      setLoading(true);
      await loadDashboard();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        sessionStorage.removeItem("devtrack_token");
        router.replace("/login");
        return;
      }
      setActionError(err instanceof Error ? err.message : "Could not delete this task.");
    } finally {
      setDeletingTaskIds((current) => current.filter((id) => id !== task.id));
    }
  }

  function retryDashboard() {
    setError("");
    setLoading(true);
    void loadDashboard();
  }


  return (
    <main className="dt-shell">
      <style jsx global>{`
        .dt-task-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
        .dt-task-actions button { cursor: pointer; }
        .dt-task-actions button:disabled { opacity: .55; cursor: not-allowed; }
        .dt-modal-backdrop { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 24px; background: rgba(15, 23, 42, .58); overflow-y: auto; }
        .dt-edit-task-modal { width: min(100%, 560px); max-height: calc(100vh - 48px); overflow-y: auto; background: var(--background, #fff); border-radius: 18px; box-shadow: 0 24px 80px rgba(0,0,0,.25); }
      `}</style>
      <aside className="dt-sidebar">
        <Link className="dt-brand" href="/">
          <span className="dt-brand-mark">D</span>
          <span>
            devtrack<span className="dt-brand-dot">.</span>
          </span>
        </Link>

        <Link className="dt-workspace" href="/dashboard/profile" aria-label="Open your profile">
          <span className="dt-workspace-avatar">{accountInitials.slice(0, 1)}</span>
          <span className="dt-workspace-copy"><strong>DevTrack</strong><span>Project workspace</span></span>
        </Link>

        <div className="dt-nav-label">WORKSPACE</div>

        <nav className="dt-nav">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              className={`dt-nav-item ${
                activeNav === item.label ? "is-active" : ""
              }`}
              onClick={() => {
                setActiveNav(item.label);
                setActionError("");
              }}
            >
              <span className="dt-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
              {item.label === "My Tasks" && (
                <span className="dt-nav-count">{remainingTasks}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="dt-sidebar-bottom">
          <div className="dt-help-card">
            <div className="dt-help-symbol">✦</div>
            <strong>Small steps. Big wins.</strong>
            <p>Every task completed is progress worth celebrating.</p>
            <div className="dt-help-decoration">✳</div>
          </div>

          <Link className="dt-profile" href="/dashboard/profile">
            <span className="dt-profile-avatar">{accountInitials}</span>
            <span className="dt-profile-copy"><strong>My account</strong><span>{accountLabel}</span></span>
            <span className="dt-signout">↗</span>
          </Link>
          </div>
      </aside>

      <section className="dt-main">
        <header className="dt-topbar">
          <div className="dt-breadcrumb">
            Workspace <span>/</span> <strong>{activeNav}</strong>
          </div>
          <div className="dt-topbar-right">
            <span className={`dt-live-dot ${apiStatus}`} />
            <span className="dt-connection-label">{apiStatus === "connected" ? "API connected" : apiStatus === "offline" ? "API offline" : "Checking connection"}</span>
            <Link className="dt-top-avatar" href="/dashboard/profile" aria-label="Open your profile">{accountInitials}</Link>
          </div>
        </header>

        <div className="dt-content">
          {activeNav === "Overview" && (
            <section className="dt-hero">
              <div className="dt-hero-orb dt-orb-one" />
              <div className="dt-hero-orb dt-orb-two" />

              <div className="dt-hero-copy">
                <div className="dt-hero-eyebrow">
                  <span>✦</span> YOUR PERSONAL WORKSPACE
                </div>
                <h1>{greetingText}, builder.</h1>
                <p>
                  Big things happen when you keep showing up.
                  Let&apos;s make today count.
                </p>
                <button
                  className="dt-hero-button"
                  type="button"
                  onClick={() => setShowCreateForm((current) => !current)}
                >
                  <span>＋</span> Create a project
                </button>
              </div>

              <div className="dt-hero-art" aria-hidden="true">
                <div className="dt-art-ring dt-ring-one" />
                <div className="dt-art-ring dt-ring-two" />
                <div className="dt-art-card">
                  <div className="dt-art-card-top">
                    <span className="dt-art-sparkle">✦</span>
                    <span>YOUR MOMENTUM</span>
                  </div>
                  <div className="dt-art-number">{overallProgress}%</div>
                  <div className="dt-art-track">
                    <span style={{ width: `${overallProgress}%` }} />
                  </div>
                  <div className="dt-art-footer">
                    <span>✓ {completedTasks} completed</span>
                    <span>↗ Keep going</span>
                  </div>
                </div>
                <div className="dt-floating-star">✳</div>
                <div className="dt-floating-check">✓</div>
              </div>
            </section>
          )}

          {activeNav !== "Overview" && (
            <section className="dt-page-heading">
              <div className="dt-heading-icon">
                {activeNav === "Projects" ? "▦" : "✓"}
              </div>
              <div>
                <div className="dt-kicker">YOUR WORKSPACE</div>
                <h1>{activeNav}</h1>
                <p>
                  {activeNav === "Projects"
                    ? "Your ideas, your projects, your progress."
                    : "Everything on your plate, all in one place."}
                </p>
              </div>
              {activeNav === "Projects" && (
                <button
                  className="dt-primary-button"
                  type="button"
                  onClick={() => setShowCreateForm((current) => !current)}
                >
                  ＋ New project
                </button>
              )}
            </section>
          )}

          {showCreateForm && activeNav !== "My Tasks" && (
            <section className="dt-create-panel">
              <div className="dt-create-heading">
                <div>
                  <span className="dt-kicker">MAKE IT HAPPEN</span>
                  <h2>Create something great</h2>
                  <p>Your new project will be saved to your workspace.</p>
                </div>
                <button
                  className="dt-close-button"
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  aria-label="Close form"
                >
                  ×
                </button>
              </div>

              <form className="dt-form" onSubmit={handleCreateProject}>
                <label htmlFor="dt-project-name">Project name</label>
                <input
                  id="dt-project-name"
                  value={projectName}
                  onChange={(event) => setProjectName(event.target.value)}
                  maxLength={150}
                  placeholder="e.g. My next big idea"
                  required
                />

                <label htmlFor="dt-project-description">Description</label>
                <textarea
                  id="dt-project-description"
                  value={projectDescription}
                  onChange={(event) =>
                    setProjectDescription(event.target.value)
                  }
                  placeholder="What are you building?"
                  rows={3}
                />

                <label htmlFor="dt-project-status">Starting status</label>
                <select
                  id="dt-project-status"
                  value={projectStatus}
                  onChange={(event) =>
                    setProjectStatus(event.target.value as ProjectStatus)
                  }
                >
                  <option value="planned">Planned</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>

                {actionError && (
                  <p className="dt-error" role="alert">
                    {actionError}
                  </p>
                )}

                <button
                  className="dt-primary-button"
                  disabled={creating}
                  type="submit"
                >
                  {creating ? "Creating..." : "Create project →"}
                </button>
              </form>
            </section>
          )}

          {actionError && !showCreateForm && (
            <p className="dt-error" role="alert">
              {actionError}
            </p>
          )}

          {error && (
            <div className="dt-error-panel">
              <p>{error}</p>
              <button
                className="dt-primary-button"
                type="button"
                onClick={retryDashboard}
              >
                Try again
              </button>
            </div>
          )}

          {loading ? (
            <div className="dt-loading">
              <span className="dt-spinner" />
              <p>Getting your workspace ready...</p>
            </div>
          ) : (
            <>
              {activeNav !== "My Tasks" && (
                <section className="dt-stats-grid">
                  <article className="dt-stat-card stat-violet">
                    <div className="dt-stat-top">
                      <span>Projects</span>
                      <span className="dt-stat-icon">▦</span>
                    </div>
                    <div className="dt-stat-number">{projects.length}</div>
                    <div className="dt-stat-bottom">
                      <span>All your ideas in one place</span>
                      <span className="dt-stat-badge">TOTAL</span>
                    </div>
                  </article>

                  <article className="dt-stat-card stat-blue">
                    <div className="dt-stat-top">
                      <span>In progress</span>
                      <span className="dt-stat-icon">↗</span>
                    </div>
                    <div className="dt-stat-number">{activeProjects}</div>
                    <div className="dt-stat-bottom">
                      <span>Projects in motion</span>
                      <span className="dt-stat-badge">ACTIVE</span>
                    </div>
                  </article>

                  <article className="dt-stat-card stat-green">
                    <div className="dt-stat-top">
                      <span>Tasks completed</span>
                      <span className="dt-stat-icon">✓</span>
                    </div>
                    <div className="dt-stat-number">
                      {completedTasks}
                      <span className="dt-stat-total"> / {allTasks.length}</span>
                    </div>
                    <div className="dt-stat-bottom">
                      <span>Every win counts</span>
                      <span className="dt-stat-badge">DONE</span>
                    </div>
                  </article>

                  <article className="dt-stat-card stat-orange">
                    <div className="dt-stat-top">
                      <span>Overall progress</span>
                      <span className="dt-stat-icon">✳</span>
                    </div>
                    <div className="dt-stat-number">
                      {overallProgress}
                      <span className="dt-percent">%</span>
                    </div>
                    <div className="dt-stat-progress">
                      <span style={{ width: `${overallProgress}%` }} />
                    </div>
                    <div className="dt-stat-bottom">
                      <span>Your momentum so far</span>
                    </div>
                  </article>
                </section>
              )}

              {activeNav !== "My Tasks" && (
                <section className="dt-section">
                  <div className="dt-section-heading">
                    <div>
                      <div className="dt-kicker">
                        {activeNav === "Overview"
                          ? "YOUR CREATIONS"
                          : "PROJECT HUB"}
                      </div>
                      <h2>
                        {activeNav === "Overview"
                          ? "Projects in your orbit"
                          : "All projects"}
                      </h2>
                      <p>Everything you&apos;re building, moving forward.</p>
                    </div>
                    {activeNav === "Overview" && (
                      <button
                        className="dt-text-button"
                        type="button"
                        onClick={() => setActiveNav("Projects")}
                      >
                        Explore projects <span>→</span>
                      </button>
                    )}
                  </div>

                  <div className="dt-search">
                    <span>⌕</span>
                    <input
                      aria-label="Search projects"
                      placeholder="Find a project..."
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                    <kbd>SEARCH</kbd>
                  </div>

                  <div className="dt-project-grid">
                    {visibleProjects.map((project, index) => {
                      const progress = Math.max(
                        0,
                        Math.min(
                          100,
                          project.progress.completion_percentage,
                        ),
                      );
                      const color = ["violet", "blue", "pink", "orange"][
                        index % 4
                      ];

                      return (
                        <article
                          className="dt-project-card"
                          key={project.id}
                        >
                          <div className={`dt-project-art art-${color}`}>
                            <div className="dt-project-art-circle" />
                            <div className="dt-project-art-icon">
                              {project.name.slice(0, 1).toUpperCase()}
                            </div>
                            <span className="dt-project-art-label">
                              PROJECT {String(index + 1).padStart(2, "0")}
                            </span>
                            <span className="dt-project-art-sparkle">✳</span>
                          </div>

                          <div className="dt-project-body">
                            <div className="dt-project-title-row">
                              <h3>{project.name}</h3>
                              <span
                                className={`dt-status-pill status-${project.status}`}
                              >
                                <span /> {statusNames[project.status]}
                              </span>
                            </div>

                            <p className="dt-project-description">
                              {project.description ||
                                "A new idea taking shape. Add a description to tell its story."}
                            </p>

                            <div className="dt-project-metrics">
                              <div>
                                <span className="dt-metric-icon">✓</span>
                                <strong>
                                  {project.progress.completed_tasks}
                                </strong>
                                <span>done</span>
                              </div>
                              <div>
                                <span className="dt-metric-icon">◷</span>
                                <strong>
                                  {project.progress.total_tasks -
                                    project.progress.completed_tasks}
                                </strong>
                                <span>left</span>
                              </div>
                              <div>
                                <span className="dt-metric-icon">☷</span>
                                <strong>{project.progress.total_tasks}</strong>
                                <span>tasks</span>
                              </div>
                            </div>

                            <div className="dt-project-progress-heading">
                              <span>Project progress</span>
                              <strong>{progress}%</strong>
                            </div>
                            <div className="dt-project-progress-track">
                              <span
                                className={`progress-${color}`}
                                style={{ width: `${progress}%` }}
                              />
                            </div>

                            {project.progress.overdue_tasks > 0 && (
                              <div className="dt-overdue-note">
                                ⚠ {project.progress.overdue_tasks} overdue
                                task(s)
                              </div>
                            )}

                            <button
                              className="dt-project-open"
                              type="button"
                              onClick={() => {
                                setActiveNav("My Tasks");
                                setSearch("");
                                setTaskFilter("all");
                              }}
                            >
                              View tasks <span>→</span>
                            </button>

                            <button
                              className="dt-primary-button"
                              type="button"
                              onClick={() => {
                                setActionError("");
                                setTaskProjectId(
                                  taskProjectId === project.id
                                    ? null
                                    : project.id,
                                );
                              }}
                            >
                              {taskProjectId === project.id
                                ? "Close task form"
                                : "＋ Add task"}
                            </button>

                            {taskProjectId === project.id && (
                              <form
                                className="dt-form"
                                onSubmit={handleCreateTask}
                              >
                                <h4>Create a task for {project.name}</h4>

                                <label htmlFor={`task-title-${project.id}`}>
                                  Task title
                                </label>
                                <input
                                  id={`task-title-${project.id}`}
                                  value={taskTitle}
                                  onChange={(event) =>
                                    setTaskTitle(event.target.value)
                                  }
                                  maxLength={200}
                                  placeholder="e.g. Set up the API"
                                  required
                                />

                                <label
                                  htmlFor={`task-description-${project.id}`}
                                >
                                  Description
                                </label>
                                <textarea
                                  id={`task-description-${project.id}`}
                                  value={taskDescription}
                                  onChange={(event) =>
                                    setTaskDescription(event.target.value)
                                  }
                                  rows={3}
                                  placeholder="What needs to be done?"
                                />

                                <label htmlFor={`task-status-${project.id}`}>
                                  Status
                                </label>
                                <select
                                  id={`task-status-${project.id}`}
                                  value={taskStatus}
                                  onChange={(event) =>
                                    setTaskStatus(
                                      event.target.value as Task["status"],
                                    )
                                  }
                                >
                                  <option value="todo">To do</option>
                                  <option value="in_progress">In progress</option>
                                  <option value="completed">Completed</option>
                                </select>

                                <label htmlFor={`task-priority-${project.id}`}>
                                  Priority
                                </label>
                                <select
                                  id={`task-priority-${project.id}`}
                                  value={taskPriority}
                                  onChange={(event) =>
                                    setTaskPriority(
                                      event.target.value as Task["priority"],
                                    )
                                  }
                                >
                                  <option value="low">Low</option>
                                  <option value="medium">Medium</option>
                                  <option value="high">High</option>
                                </select>

                                <label htmlFor={`task-due-date-${project.id}`}>
                                  Due date (optional)
                                </label>
                                <input
                                  id={`task-due-date-${project.id}`}
                                  type="date"
                                  value={taskDueDate}
                                  onChange={(event) =>
                                    setTaskDueDate(event.target.value)
                                  }
                                />

                                {actionError && (
                                  <p className="dt-error" role="alert">
                                    {actionError}
                                  </p>
                                )}

                                <button
                                  className="dt-primary-button"
                                  type="submit"
                                  disabled={creatingTask}
                                >
                                  {creatingTask
                                    ? "Creating task..."
                                    : "Create task →"}
                                </button>
                              </form>
                            )}

                            {project.tasks.length > 0 && (
                              <div className="dt-project-task-preview">
                                <h4>Tasks in this project</h4>
                                <div className="dt-project-task-list">
                                  {project.tasks.slice(0, 3).map((task) => (
                                    <div
                                      className="dt-project-task"
                                      key={task.id}
                                    >
                                      <span
                                        className={`dt-project-task-dot ${
                                          task.status === "completed"
                                            ? "is-done"
                                            : ""
                                        }`}
                                      />
                                      <span>{task.title}</span>
                                      <span
                                        className={`dt-project-task-status task-${task.status}`}
                                      >
                                        {formatStatus(task.status)}
                                      </span>
                                    </div>
                                  ))}
                                  {project.tasks.length > 3 && (
                                    <p className="dt-project-more">
                                      +{project.tasks.length - 3} more tasks
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        </article>
                      );
                    })}

                    <button
                      className="dt-add-project-card"
                      type="button"
                      onClick={() => setShowCreateForm(true)}
                    >
                      <span className="dt-add-project-icon">＋</span>
                      <strong>Start something new</strong>
                      <span>Every great project starts somewhere.</span>
                    </button>

                    {visibleProjects.length === 0 && (
                      <div className="dt-empty">
                        <span>✧</span>
                        <h3>No projects found</h3>
                        <p>
                          {search
                            ? "Try another search term."
                            : "Create your first project and bring your ideas to life."}
                        </p>
                      </div>
                    )}
                  </div>
                </section>
              )}

              <section className="dt-section dt-tasks-section">
                <div className="dt-section-heading">
                  <div>
                    <div className="dt-kicker">
                      {activeNav === "My Tasks"
                        ? "YOUR PERSONAL TASK LIST"
                        : "ONE STEP AT A TIME"}
                    </div>
                    <h2>
                      {activeNav === "My Tasks"
                        ? "All your tasks"
                        : "Tasks to focus on"}
                    </h2>
                    <p>
                      {activeNav === "My Tasks"
                        ? "Completed, in progress, and waiting to begin."
                        : "Make a little progress today."}
                    </p>
                  </div>
                  <span className="dt-remaining-pill">
                    <span /> {remainingTasks} remaining
                  </span>
                </div>

                {activeNav === "My Tasks" && (
                  <div className="dt-task-filters">
                    {[
                      {
                        label: "All tasks",
                        value: "all",
                        count: allTasks.length,
                      },
                      {
                        label: "To do",
                        value: "active",
                        count: remainingTasks,
                      },
                      {
                        label: "Completed",
                        value: "completed",
                        count: completedTasks,
                      },
                    ].map((filter) => (
                      <button
                        key={filter.value}
                        type="button"
                        className={`dt-filter-button ${
                          taskFilter === filter.value ? "selected" : ""
                        }`}
                        onClick={() => setTaskFilter(filter.value)}
                      >
                        {filter.label}
                        <span>{filter.count}</span>
                      </button>
                    ))}
                  </div>
                )}

                {activeNav === "My Tasks" ? (
                  displayedTasks.length === 0 ? (
                    <div className="dt-empty dt-task-empty">
                      <span>{taskFilter === "completed" ? "✦" : "✓"}</span>
                      <h3>
                        {allTasks.length === 0
                          ? "Your task list is ready"
                          : taskFilter === "completed"
                            ? "No completed tasks yet"
                            : taskFilter === "active"
                              ? "Nothing waiting on you"
                              : "No tasks to show"}
                      </h3>
                      <p>
                        {allTasks.length === 0
                          ? "Create a task through your project workflow and it will appear here."
                          : taskFilter === "active"
                            ? "Enjoy the breathing room. You're all caught up!"
                            : "Try another filter to see your tasks."}
                      </p>
                    </div>
                  ) : (
                    <div className="dt-task-list">
                      {displayedTasks.map((task) => (
                        <div
                          className={`dt-task-row ${
                            task.status === "completed" ? "is-completed" : ""
                          }`}
                          key={task.id}
                        >
                          <input
                            type="checkbox"
                            checked={task.status === "completed"}
                            disabled={updatingTaskIds.includes(task.id)}
                            onChange={() => void toggleTask(task)}
                          />
                          <span className="dt-task-check">
                            {task.status === "completed" ? "✓" : ""}
                          </span>
                          <span className="dt-task-copy">
                            <strong>{task.title}</strong>
                            <span>
                              <span className="dt-task-project">
                                {task.projectName}
                              </span>
                              <span className="dt-task-separator">·</span>
                              {formatStatus(task.status)}
                              {task.due_date ? ` · Due ${task.due_date}` : ""}
                              {task.is_overdue ? " · OVERDUE" : ""}
                            </span>
                          </span>
                          <span
                            className={`dt-priority priority-${task.priority}`}
                          >
                            <span />
                            {task.priority}
                          </span>
                          <div className="dt-task-actions">
                            <button type="button" className="dt-text-button" onClick={() => openEditTask(task)}>Edit</button>
                            <button type="button" className="dt-text-button" disabled={deletingTaskIds.includes(task.id)} onClick={() => void handleDeleteTask(task)}>{deletingTaskIds.includes(task.id) ? "Deleting..." : "Delete"}</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                ) : focusTasks.length === 0 ? (
                  <div className="dt-empty dt-focus-empty">
                    <span>{allTasks.length === 0 ? "✧" : "✓"}</span>
                    <h3>
                      {allTasks.length === 0
                        ? "Your next big thing starts here"
                        : "All caught up. Beautiful work!"}
                    </h3>
                    <p>
                      {allTasks.length === 0
                        ? "Create a task for one of your projects to get started."
                        : "You have no unfinished tasks. Enjoy the momentum."}
                    </p>
                  </div>
                ) : (
                  <div className="dt-task-list">
                    {focusTasks.map((task) => (
                      <div className="dt-task-row" key={task.id}>
                        <input
                          type="checkbox"
                          checked={false}
                          disabled={updatingTaskIds.includes(task.id)}
                          onChange={() => void toggleTask(task)}
                        />
                        <span className="dt-task-check" />
                        <span className="dt-task-copy">
                          <strong>{task.title}</strong>
                          <span>
                            <span className="dt-task-project">
                              {task.projectName}
                            </span>
                            <span className="dt-task-separator">·</span>
                            {formatStatus(task.status)}
                            {task.due_date ? ` · Due ${task.due_date}` : ""}
                            {task.is_overdue ? " · OVERDUE" : ""}
                          </span>
                        </span>
                        <span
                          className={`dt-priority priority-${task.priority}`}
                        >
                          <span />
                          {task.priority}
                        </span>
                        <div className="dt-task-actions">
                          <button type="button" className="dt-text-button" onClick={() => openEditTask(task)}>Edit</button>
                          <button type="button" className="dt-text-button" disabled={deletingTaskIds.includes(task.id)} onClick={() => void handleDeleteTask(task)}>{deletingTaskIds.includes(task.id) ? "Deleting..." : "Delete"}</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {editingTask && (
            <div className="dt-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !savingTask) setEditingTask(null); }}>
              <section className="dt-create-panel dt-edit-task-modal" role="dialog" aria-modal="true" aria-labelledby="dt-edit-task-heading">
                <div className="dt-create-heading">
                  <div>
                    <span className="dt-kicker">UPDATE YOUR WORK</span>
                    <h2 id="dt-edit-task-heading">Edit task</h2>
                    <p>Changes will be saved to your DevTrack workspace.</p>
                  </div>
                  <button className="dt-close-button" type="button" disabled={savingTask} onClick={() => setEditingTask(null)} aria-label="Close edit form">×</button>
                </div>
                <form className="dt-form" onSubmit={handleUpdateTask}>
                  <label htmlFor="dt-edit-task-title">Task title</label>
                  <input id="dt-edit-task-title" value={editTitle} onChange={(event) => setEditTitle(event.target.value)} maxLength={200} required />
                  <label htmlFor="dt-edit-task-description">Description</label>
                  <textarea id="dt-edit-task-description" value={editDescription} onChange={(event) => setEditDescription(event.target.value)} rows={3} />
                  <label htmlFor="dt-edit-task-status">Status</label>
                  <select id="dt-edit-task-status" value={editStatus} onChange={(event) => setEditStatus(event.target.value as Task["status"])}>
                    <option value="todo">To do</option><option value="in_progress">In progress</option><option value="completed">Completed</option>
                  </select>
                  <label htmlFor="dt-edit-task-priority">Priority</label>
                  <select id="dt-edit-task-priority" value={editPriority} onChange={(event) => setEditPriority(event.target.value as Task["priority"])}>
                    <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
                  </select>
                  <label htmlFor="dt-edit-task-due-date">Due date (optional)</label>
                  <input id="dt-edit-task-due-date" type="date" value={editDueDate} onChange={(event) => setEditDueDate(event.target.value)} />
                  {actionError && <p className="dt-error" role="alert">{actionError}</p>}
                  <div className="dt-task-actions">
                    <button className="dt-primary-button" type="submit" disabled={savingTask}>{savingTask ? "Saving..." : "Save changes →"}</button>
                    <button className="dt-text-button" type="button" disabled={savingTask} onClick={() => setEditingTask(null)}>Cancel</button>
                  </div>
                </form>
              </section>
            </div>
          )}

          <footer className="dt-footer">
            <span>© 2026 DevTrack</span>
            <span>
              <span className="dt-footer-heart">✦</span> Build consistently.
              Make progress.
            </span>
          </footer>
        </div>
      </section>
    </main>
  );
}
