
const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/+$/, "");

type ApiOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  token?: string | null;
};

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiOptions = {},
): Promise<T> {
  const { token, headers, body, ...requestOptions } = options;

  const requestHeaders = new Headers(headers);
  requestHeaders.set("Accept", "application/json");

  if (body !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
  }

  if (token) {
    requestHeaders.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...requestOptions,
      headers: requestHeaders,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "Cannot reach the DevTrack API. Check that the backend is running.",
    );
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    let details: unknown;

    try {
      details = await response.json();

      if (
        typeof details === "object" &&
        details !== null &&
        "detail" in details
      ) {
        const detail = (details as { detail: unknown }).detail;

        if (typeof detail === "string") {
          message = detail;
        } else {
          message = JSON.stringify(detail);
        }
      }
    } catch {
      // Keep the fallback message if the response is not JSON.
    }

    throw new ApiError(response.status, message, details);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export type ProjectStatus = "planned" | "in_progress" | "completed";

export interface Project {
  id: number;
  name: string;
  description: string | null;
  status: ProjectStatus;
  user_id: number;
  created_at?: string;
  updated_at?: string;
}

export interface Task {
  id: number;
  project_id: number;
  title: string;
  description?: string | null;
  status: "todo" | "in_progress" | "completed";
  priority: "low" | "medium" | "high";
  due_date?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface ProjectProgress {
  project_id: number;
  total_tasks: number;
  completed_tasks: number;
  in_progress_tasks: number;
  todo_tasks: number;
  overdue_tasks: number;
  completion_percentage: number;
}


export interface UserProfile {
  id: number;
  full_name: string | null;
  email: string;
  created_at?: string;
}
