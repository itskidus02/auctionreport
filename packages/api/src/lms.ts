/**
 * Server-only client for the company Letter Management System (LMS).
 *
 * The LMS API key is bound to one LMS department and must never reach the
 * browser: it is read from process.env here and only used inside tRPC
 * procedures. Do not import this module from client components.
 */
import { createHash } from "node:crypto";

export type LmsPerson = {
  id: number;
  name: string;
  username: string;
};

export type LmsChoice = {
  value: string;
  label: string;
};

export type LmsOptions = {
  departmentName: string;
  priorities: LmsChoice[];
  defaultPriority: string;
  letterTypes: LmsChoice[];
  defaultLetterType: string;
};

export type LmsLetter = {
  id: number;
  referenceNo: string;
  created: boolean;
};

export class LmsError extends Error {
  constructor(
    message: string,
    readonly kind: "not_configured" | "rejected" | "unavailable",
  ) {
    super(message);
    this.name = "LmsError";
  }
}

type LmsConfig = { baseUrl: string; apiKey: string };

const TIMEOUT_MS = 10_000;

export function getLmsConfig(env: NodeJS.ProcessEnv = process.env): LmsConfig | null {
  const baseUrl = env.LMS_API_URL?.trim().replace(/\/+$/, "");
  const apiKey = env.LMS_API_KEY?.trim();
  if (!baseUrl || !apiKey) {
    return null;
  }
  return { baseUrl, apiKey };
}

/**
 * A stable id for "this set of batches", so asking again for the same letter
 * returns the same LMS number instead of using up a new one.
 */
export function bidLetterExternalId(batchIds: string[]): string {
  const sorted = [...new Set(batchIds)].sort();
  const digest = createHash("sha256").update(sorted.join(",")).digest("hex");
  return `bid-letter:${digest.slice(0, 40)}`;
}

/**
 * A stable id for "this set of forfeited CPOs", so asking again for the same
 * letter returns the same LMS number instead of using up a new one.
 */
export function cpoLetterExternalId(cpoIds: string[]): string {
  const sorted = [...new Set(cpoIds)].sort();
  const digest = createHash("sha256").update(sorted.join(",")).digest("hex");
  return `cpo-letter:${digest.slice(0, 40)}`;
}

async function lmsFetch(
  config: LmsConfig,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
  fetchImpl: typeof fetch,
): Promise<{ status: number; body: Record<string, unknown> }> {
  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}${path}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        Accept: "application/json",
        ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch {
    throw new LmsError("Could not reach the LMS", "unavailable");
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed: unknown = await response.json();
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    // Non-JSON error pages fall through to the status checks below.
  }

  if (response.status === 401) {
    throw new LmsError("The LMS rejected the API key", "rejected");
  }
  if (response.status >= 400 && response.status < 500) {
    const message = typeof body.error === "string" ? body.error : "The LMS rejected the request";
    throw new LmsError(message, "rejected");
  }
  if (!response.ok) {
    throw new LmsError("The LMS had an error", "unavailable");
  }
  return { status: response.status, body };
}

export async function listLmsPeople(
  config: LmsConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<{ departmentName: string; people: LmsPerson[] }> {
  const { body } = await lmsFetch(config, "/api/v1/people/", { method: "GET" }, fetchImpl);
  const department = (body.department ?? {}) as { name?: unknown };
  const people = Array.isArray(body.people) ? body.people : [];
  return {
    departmentName: typeof department.name === "string" ? department.name : "",
    people: people.flatMap((entry) => {
      const person = entry as Partial<LmsPerson>;
      return typeof person.id === "number" && typeof person.name === "string"
        ? [{ id: person.id, name: person.name, username: String(person.username ?? "") }]
        : [];
    }),
  };
}

function toChoices(value: unknown): LmsChoice[] {
  return (Array.isArray(value) ? value : []).flatMap((entry) => {
    const choice = entry as Partial<LmsChoice>;
    return typeof choice.value === "string" && typeof choice.label === "string"
      ? [{ value: choice.value, label: choice.label }]
      : [];
  });
}

/** The priority and letter type lists LMS uses, so both apps stay in step. */
export async function getLmsOptions(
  config: LmsConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<LmsOptions> {
  const { body } = await lmsFetch(config, "/api/v1/options/", { method: "GET" }, fetchImpl);
  const department = (body.department ?? {}) as { name?: unknown };
  const priorities = toChoices(body.priorities);
  const letterTypes = toChoices(body.letter_types);
  const pickDefault = (choices: LmsChoice[], wanted: unknown) =>
    choices.find((choice) => choice.value === wanted)?.value ?? choices[0]?.value ?? "";
  return {
    departmentName: typeof department.name === "string" ? department.name : "",
    priorities,
    defaultPriority: pickDefault(priorities, body.default_priority),
    letterTypes,
    defaultLetterType: pickDefault(letterTypes, body.default_letter_type),
  };
}

export async function registerLmsOutgoingLetter(
  config: LmsConfig,
  letter: {
    recipient: string;
    attentionTo?: string;
    subject: string;
    assignedPersonId: number;
    priority?: string;
    letterType?: string;
    externalId: string;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<LmsLetter> {
  const { body } = await lmsFetch(
    config,
    "/api/v1/letters/outgoing/",
    {
      method: "POST",
      body: {
        recipient: letter.recipient,
        attention_to: letter.attentionTo ?? "",
        subject: letter.subject,
        assigned_person_id: letter.assignedPersonId,
        ...(letter.priority ? { priority: letter.priority } : {}),
        ...(letter.letterType ? { letter_type: letter.letterType } : {}),
        external_id: letter.externalId,
      },
    },
    fetchImpl,
  );

  if (typeof body.reference_no !== "string" || typeof body.id !== "number") {
    throw new LmsError("The LMS gave no reference number", "unavailable");
  }
  return { id: body.id, referenceNo: body.reference_no, created: body.created === true };
}
