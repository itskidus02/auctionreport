import { describe, expect, test } from "bun:test";

import {
  birrTextToAmharicWords,
  birrToAmharicWords,
  integerToAmharicWords,
  isBirrCurrency,
  wordsAfterAmountChange,
} from "../src/amharic-amount";

describe("integerToAmharicWords", () => {
  const cases: Array<[number, string]> = [
    [0, "ዜሮ"],
    [1, "አንድ"],
    [10, "አስር"],
    [11, "አስራ አንድ"],
    [15, "አስራ አምስት"],
    [20, "ሃያ"],
    [25, "ሃያ አምስት"],
    [99, "ዘጠና ዘጠኝ"],
    [100, "አንድ መቶ"],
    [105, "አንድ መቶ አምስት"],
    [110, "አንድ መቶ አስር"],
    [999, "ዘጠኝ መቶ ዘጠና ዘጠኝ"],
    [1000, "አንድ ሺህ"],
    [2000, "ሁለት ሺህ"],
    [6100, "ስድስት ሺህ አንድ መቶ"],
    [10015, "አስር ሺህ አስራ አምስት"],
    [250000, "ሁለት መቶ ሃምሳ ሺህ"],
    [1000000, "አንድ ሚሊዮን"],
    [1250000, "አንድ ሚሊዮን ሁለት መቶ ሃምሳ ሺህ"],
    [3000005, "ሦስት ሚሊዮን አምስት"],
    [2000000000, "ሁለት ቢሊዮን"],
  ];
  for (const [value, words] of cases) {
    test(`${value}`, () => {
      expect(integerToAmharicWords(value)).toBe(words);
    });
  }

  test("refuses what it can't write", () => {
    expect(integerToAmharicWords(-1)).toBe("");
    expect(integerToAmharicWords(1.5)).toBe("");
    expect(integerToAmharicWords(1e12)).toBe("");
  });
});

describe("birrToAmharicWords", () => {
  test("whole birr", () => {
    expect(birrToAmharicWords(6100)).toBe("ስድስት ሺህ አንድ መቶ ብር");
    expect(birrToAmharicWords(0)).toBe("ዜሮ ብር");
  });

  test("birr and santim", () => {
    expect(birrToAmharicWords(25.5)).toBe("ሃያ አምስት ብር ከሃምሳ ሳንቲም");
    expect(birrToAmharicWords(1250000.75)).toBe(
      "አንድ ሚሊዮን ሁለት መቶ ሃምሳ ሺህ ብር ከሰባ አምስት ሳንቲም",
    );
    expect(birrToAmharicWords(0.05)).toBe("አምስት ሳንቲም");
  });

  test("rounds to the santim", () => {
    expect(birrToAmharicWords(10.999)).toBe("አስራ አንድ ብር");
    expect(birrToAmharicWords(10.004)).toBe("አስር ብር");
  });

  test("refuses negative and non-numbers", () => {
    expect(birrToAmharicWords(-5)).toBe("");
    expect(birrToAmharicWords(Number.NaN)).toBe("");
  });
});

describe("birrTextToAmharicWords", () => {
  test("reads amounts as they are typed on the letter", () => {
    expect(birrTextToAmharicWords("6,100")).toBe("ስድስት ሺህ አንድ መቶ ብር");
    expect(birrTextToAmharicWords(" 1 250 000.50 ")).toBe(
      "አንድ ሚሊዮን ሁለት መቶ ሃምሳ ሺህ ብር ከሃምሳ ሳንቲም",
    );
    expect(birrTextToAmharicWords("6,100 ብር")).toBe("ስድስት ሺህ አንድ መቶ ብር");
  });

  test("gives nothing for text that isn't an amount", () => {
    expect(birrTextToAmharicWords("")).toBe("");
    expect(birrTextToAmharicWords("about 6000")).toBe("");
    expect(birrTextToAmharicWords("6.123")).toBe("");
  });
});

describe("wordsAfterAmountChange", () => {
  test("filled-in words follow the new amount", () => {
    expect(wordsAfterAmountChange("6,100", "ስድስት ሺህ አንድ መቶ ብር", "6,200")).toBe(
      "ስድስት ሺህ ሁለት መቶ ብር",
    );
  });

  test("words someone typed stay as typed", () => {
    expect(wordsAfterAmountChange("6,100", "ስድስት ሺህ መቶ ብር ብቻ", "6,200")).toBe(
      "ስድስት ሺህ መቶ ብር ብቻ",
    );
  });

  test("an amount that isn't a number leaves the words empty until it is", () => {
    expect(wordsAfterAmountChange("6,100", "ስድስት ሺህ አንድ መቶ ብር", "6,1x")).toBe("");
    expect(wordsAfterAmountChange("6,1x", "", "6,150")).toBe("ስድስት ሺህ አንድ መቶ ሃምሳ ብር");
  });
});

describe("isBirrCurrency", () => {
  test("birr in any of its usual spellings", () => {
    for (const currency of ["ብር", " ብር ", "ETB", "etb", "Birr", ""]) {
      expect(isBirrCurrency(currency)).toBe(true);
    }
  });

  test("other currencies", () => {
    for (const currency of ["USD", "ዶላር", "EUR"]) {
      expect(isBirrCurrency(currency)).toBe(false);
    }
  });
});
