import { describe, expect, test } from "bun:test";

import {
  bidLetterExternalId,
  getLmsConfig,
  getLmsOptions,
  LmsError,
  listLmsPeople,
  registerLmsOutgoingLetter,
} from "../src/lms";

const config = { baseUrl: "https://lms.example.com", apiKey: "lms_test-key" };

type Call = { url: string; init: RequestInit };

function fakeFetch(status: number, body: unknown, calls: Call[] = []) {
  return (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }) as unknown as typeof fetch;
}

describe("getLmsConfig", () => {
  test("is null until both settings are present", () => {
    expect(getLmsConfig({})).toBeNull();
    expect(getLmsConfig({ LMS_API_URL: "https://lms.example.com" })).toBeNull();
    expect(getLmsConfig({ LMS_API_KEY: "lms_x" })).toBeNull();
  });

  test("trims the trailing slash", () => {
    expect(
      getLmsConfig({ LMS_API_URL: "https://lms.example.com/ ", LMS_API_KEY: " lms_x " }),
    ).toEqual({ baseUrl: "https://lms.example.com", apiKey: "lms_x" });
  });
});

describe("bidLetterExternalId", () => {
  test("is the same for the same batches in any order", () => {
    expect(bidLetterExternalId(["b", "a", "a"])).toBe(bidLetterExternalId(["a", "b"]));
  });

  test("differs for different batches and fits the LMS limit", () => {
    const id = bidLetterExternalId(["a", "b"]);
    expect(id).not.toBe(bidLetterExternalId(["a", "c"]));
    expect(id.startsWith("bid-letter:")).toBe(true);
    expect(id.length).toBeLessThanOrEqual(100);
  });
});

describe("listLmsPeople", () => {
  test("sends the key as a bearer token and maps people", async () => {
    const calls: Call[] = [];
    const result = await listLmsPeople(
      config,
      fakeFetch(
        200,
        {
          department: { name: "Finance", code: "FIN" },
          people: [{ id: 3, name: "Alice Abebe", username: "alice" }, { bad: true }],
        },
        calls,
      ),
    );
    expect(result).toEqual({
      departmentName: "Finance",
      people: [{ id: 3, name: "Alice Abebe", username: "alice" }],
    });
    expect(calls[0]?.url).toBe("https://lms.example.com/api/v1/people/");
    expect((calls[0]?.init.headers as Record<string, string>).Authorization).toBe(
      "Bearer lms_test-key",
    );
  });

  test("a rejected key is reported as rejected", async () => {
    const promise = listLmsPeople(config, fakeFetch(401, { error: "Invalid or missing API key" }));
    await expect(promise).rejects.toBeInstanceOf(LmsError);
    await expect(promise).rejects.toMatchObject({ kind: "rejected" });
  });

  test("a network failure is reported as unavailable", async () => {
    const failing = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    await expect(listLmsPeople(config, failing)).rejects.toMatchObject({ kind: "unavailable" });
  });

  test("a server error page is reported as unavailable", async () => {
    await expect(listLmsPeople(config, fakeFetch(500, "<html>"))).rejects.toMatchObject({
      kind: "unavailable",
    });
  });
});

describe("getLmsOptions", () => {
  test("maps LMS's lists and defaults", async () => {
    const calls: Call[] = [];
    const options = await getLmsOptions(
      config,
      fakeFetch(
        200,
        {
          department: { name: "Finance", code: "FIN" },
          priorities: [
            { value: "NORMAL", label: "Normal" },
            { value: "URGENT", label: "Urgent" },
            { value: 5 },
          ],
          default_priority: "NORMAL",
          letter_types: [
            { value: "HARDCOPY", label: "Hardcopy" },
            { value: "DIGITAL", label: "Digital" },
          ],
          default_letter_type: "DIGITAL",
        },
        calls,
      ),
    );
    expect(calls[0]?.url).toBe("https://lms.example.com/api/v1/options/");
    expect(options).toEqual({
      departmentName: "Finance",
      priorities: [
        { value: "NORMAL", label: "Normal" },
        { value: "URGENT", label: "Urgent" },
      ],
      defaultPriority: "NORMAL",
      letterTypes: [
        { value: "HARDCOPY", label: "Hardcopy" },
        { value: "DIGITAL", label: "Digital" },
      ],
      defaultLetterType: "DIGITAL",
    });
  });

  test("falls back to the first choice when the default is missing", async () => {
    const options = await getLmsOptions(
      config,
      fakeFetch(200, {
        priorities: [{ value: "URGENT", label: "Urgent" }],
        default_priority: "NORMAL",
        letter_types: [],
      }),
    );
    expect(options.defaultPriority).toBe("URGENT");
    expect(options.defaultLetterType).toBe("");
  });
});

describe("registerLmsOutgoingLetter", () => {
  const letter = {
    recipient: "ለ ጉሙሩክ ኮሚሽን አዳማ ቅርንጫፍ ጽ/ቤት",
    subject: "ጉዳዩ፦ የጨረታ ሰነድ ሽያጭን ይመለከታል",
    assignedPersonId: 3,
    externalId: "bid-letter:abc",
  };

  test("posts the letter and returns the reference number", async () => {
    const calls: Call[] = [];
    const result = await registerLmsOutgoingLetter(
      config,
      letter,
      fakeFetch(201, { id: 9, reference_no: "AE/FIN/0001/26", created: true }, calls),
    );
    expect(result).toEqual({ id: 9, referenceNo: "AE/FIN/0001/26", created: true });
    expect(calls[0]?.url).toBe("https://lms.example.com/api/v1/letters/outgoing/");
    expect(calls[0]?.init.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      recipient: letter.recipient,
      attention_to: "",
      subject: letter.subject,
      assigned_person_id: 3,
      external_id: "bid-letter:abc",
    });
  });

  test("sends attention, priority and letter type", async () => {
    const calls: Call[] = [];
    await registerLmsOutgoingLetter(
      config,
      { ...letter, attentionTo: "Branch manager", priority: "URGENT", letterType: "HARDCOPY" },
      fakeFetch(201, { id: 9, reference_no: "AE/FIN/0001/26", created: true }, calls),
    );
    expect(JSON.parse(String(calls[0]?.init.body))).toEqual({
      recipient: letter.recipient,
      attention_to: "Branch manager",
      subject: letter.subject,
      assigned_person_id: 3,
      priority: "URGENT",
      letter_type: "HARDCOPY",
      external_id: "bid-letter:abc",
    });
  });

  test("passes on the LMS's own validation message", async () => {
    const promise = registerLmsOutgoingLetter(
      config,
      letter,
      fakeFetch(400, { error: "That person is not in this department", field: "assigned_person_id" }),
    );
    await expect(promise).rejects.toMatchObject({
      kind: "rejected",
      message: "That person is not in this department",
    });
  });

  test("an answer without a reference number is an error", async () => {
    await expect(
      registerLmsOutgoingLetter(config, letter, fakeFetch(201, { id: 9 })),
    ).rejects.toMatchObject({ kind: "unavailable" });
  });
});
