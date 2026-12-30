import { describe, expect, test } from "bun:test";

import {
  DEFAULT_LETTER_TEMPLATE,
  lmsLetterTakesPdf,
  lmsRecipientFromLetter,
  lmsSubjectFromLetter,
} from "../src/letter-template";

describe("lmsRecipientFromLetter", () => {
  test("drops the leading ለ", () => {
    expect(lmsRecipientFromLetter("ለ ጉሙሩክ ኮሚሽን አዲስ አበባ ኤርፖርት ቅርንጫፍ ጽ/ቤት")).toBe(
      "ጉሙሩክ ኮሚሽን አዲስ አበባ ኤርፖርት ቅርንጫፍ ጽ/ቤት",
    );
    expect(lmsRecipientFromLetter("  ለ   ጉምሩክ ኮሚሽን")).toBe("ጉምሩክ ኮሚሽን");
  });

  test("keeps a word that only starts with ለ", () => {
    expect(lmsRecipientFromLetter("ለገሃር ቅርንጫፍ")).toBe("ለገሃር ቅርንጫፍ");
  });

  test("leaves a recipient without the lead-in as it is", () => {
    expect(lmsRecipientFromLetter("ጉምሩክ ኮሚሽን")).toBe("ጉምሩክ ኮሚሽን");
    expect(lmsRecipientFromLetter("")).toBe("");
  });

  test("works on the default letter's recipient", () => {
    const recipient = `${DEFAULT_LETTER_TEMPLATE.recipientPrefix} አዳማ ${DEFAULT_LETTER_TEMPLATE.recipientSuffix}`;
    expect(lmsRecipientFromLetter(recipient)).toBe("ጉሙሩክ ኮሚሽን አዳማ ቅርንጫፍ ጽ/ቤት");
  });
});

describe("lmsSubjectFromLetter", () => {
  test("drops ጉዳዩ with any of the usual marks after it", () => {
    for (const subject of [
      "ጉዳዩ፦ የጨረታ ሰነድ ሽያጭን ይመለከታል",
      "ጉዳዩ፡- የጨረታ ሰነድ ሽያጭን ይመለከታል",
      "ጉዳዩ:- የጨረታ ሰነድ ሽያጭን ይመለከታል",
      "ጉዳዩ : የጨረታ ሰነድ ሽያጭን ይመለከታል",
      "ጉዳዩ፡የጨረታ ሰነድ ሽያጭን ይመለከታል",
      "  ጉዳዩ፦   የጨረታ ሰነድ ሽያጭን ይመለከታል ",
    ]) {
      expect(lmsSubjectFromLetter(subject)).toBe("የጨረታ ሰነድ ሽያጭን ይመለከታል");
    }
  });

  test("works on the default letter's subject", () => {
    expect(lmsSubjectFromLetter(DEFAULT_LETTER_TEMPLATE.subject)).toBe("የጨረታ ሰነድ ሽያጭን ይመለከታል");
  });

  test("leaves ጉዳዩ alone when it is part of the subject itself", () => {
    expect(lmsSubjectFromLetter("የጨረታ ሰነድ ጉዳዩ")).toBe("የጨረታ ሰነድ ጉዳዩ");
    expect(lmsSubjectFromLetter("ጉዳዩ የጨረታ ሰነድ")).toBe("ጉዳዩ የጨረታ ሰነድ");
  });
});

describe("lmsLetterTakesPdf", () => {
  test("digital letters take a PDF", () => {
    expect(lmsLetterTakesPdf("DIGITAL")).toBe(true);
    expect(lmsLetterTakesPdf(" digital ")).toBe(true);
  });

  test("hard-copy and unknown letter types don't", () => {
    expect(lmsLetterTakesPdf("HARDCOPY")).toBe(false);
    expect(lmsLetterTakesPdf("")).toBe(false);
  });
});
