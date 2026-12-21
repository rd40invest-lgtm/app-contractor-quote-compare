import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const APP = "/tools/contractor-quote-compare/";
const DISCLAIMER =
  "This tool is a planning aid for comparing written contractor proposals. It is not legal advice, financial advice, an engineering evaluation, or a certification.";

async function openApp(page: import("@playwright/test").Page) {
  await page.goto(APP);
}

async function noHorizontalScroll(page: import("@playwright/test").Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra).toBeLessThanOrEqual(1);
}

test("start, sample, flags, and disclaimer", async ({ page }, info) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await openApp(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Compare contractor quotes side by side");
  await expect(page.getByRole("button", { name: "Start comparing" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try a sample comparison" })).toBeVisible();
  await expect(page.locator("footer").getByText(DISCLAIMER)).toBeVisible();
  await page.getByRole("button", { name: "Try a sample comparison" }).click();
  await expect(page.getByText("Illustrative example — sample roofing bids")).toBeVisible();
  await expect(page.getByText("general facility-management rule of thumb").first()).toBeVisible();
  await expect(page.getByText("Check this").first()).toBeVisible();
  await expect(page.getByText("Ask about this").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Want a pro to check these quotes before you sign?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See the Contractor Quote & Scope Audit" })).toHaveAttribute(
    "href",
    "https://facilityfoundationsgroup.com/assessments",
  );
  expect(requests.some((url) => url.includes("/api/leads"))).toBe(false);
  expect(requests.some((url) => url.includes("pdf"))).toBe(false);
  if (info.project.name === "phone") {
    await page.screenshot({ path: "docs/screens/phone-compare.jpg", type: "jpeg", quality: 55 });
  } else {
    await page.screenshot({ path: "docs/screens/desktop-compare.jpg", type: "jpeg", quality: 55 });
  }
  await noHorizontalScroll(page);
});

test("draft continue, bid fields, and reload", async ({ page }, info) => {
  await openApp(page);
  await page.evaluate(() => localStorage.setItem("ffg-cqc-draft", JSON.stringify({
    version: 1,
    jobType: "hvac",
    jobOther: "",
    bidCount: 3,
    activeBid: 0,
    bids: [{ name: "North Air", basePriceInput: "2500", priceMode: "lump", lineItems: [], startMode: "text", startInput: "", completionMode: "text", completionInput: "", depositInput: "", progressInput: "", finalInput: "", permits: "not_stated", debris: "not_stated", laborStated: false, laborLengthInput: "", laborUnit: "years", laborTerms: "", materialStated: false, materialLengthInput: "", materialUnit: "years", materialTerms: "", exclusions: "not_stated", exclusionNotes: "", allowance: "not_stated", allowanceInput: "", insurance: "not_stated", license: "not_stated", siteProtection: "not_stated", changeOrders: "not_stated", adjustments: [] }],
    isSample: false,
    updatedAt: "2026-12-20T12:00:00.000Z",
    touched: true,
  })));
  await page.reload();
  await expect(page.getByRole("button", { name: "Continue your comparison" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start fresh" })).toBeVisible();
  await page.getByRole("button", { name: "Continue your comparison" }).click();
  await expect(page.locator("input[name='price-0']")).toHaveValue("2500");
  if (info.project.name === "phone") {
    await expect(page.getByRole("tab", { name: "Bid 2" })).toBeVisible();
    await page.screenshot({ path: "docs/screens/phone-bids.jpg", type: "jpeg", quality: 55 });
  } else {
    await expect(page.locator(".bid-card").nth(1)).toBeVisible();
    await page.screenshot({ path: "docs/screens/desktop-bids.jpg", type: "jpeg", quality: 55 });
  }
  await page.locator("input[name='name-0']").fill("Kept Name");
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator("input[name='name-0']")).toHaveValue("Kept Name");
});

test("switching from 3 bids to 2 asks first", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Start comparing" }).click();
  await page.getByRole("radio", { name: "2" }).click();
  await expect(page.getByText("Hide bid 3?")).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("radio", { name: "3" })).toBeChecked();
});

test("negative money is explained after leaving the field", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Start comparing" }).click();
  const price = page.locator("input[name='price-0']");
  await price.fill("-20");
  await price.blur();
  await expect(page.getByText("Enter a number that is zero or more.")).toBeVisible();
});

test("two bids are required before a comparison", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Start comparing" }).click();
  await page.locator("input[name='price-0']").fill("1000");
  await page.getByRole("button", { name: "Review comparison" }).first().click();
  await expect(page.getByText("Enter at least 2 bids to compare.")).toBeVisible();
});

test("visitor text is shown as text", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Start comparing" }).click();
  await page.locator("input[name='name-0']").fill("<img src=x onerror=alert(1)>");
  await expect(page.locator("input[name='name-0']")).toHaveValue("<img src=x onerror=alert(1)>");
  await expect(page.locator("img[src='x']")).toHaveCount(0);
});

test("sample replaces a draft only after confirmation and undo restores it", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Start comparing" }).click();
  await page.locator("input[name='name-0']").fill("My Contractor");
  await page.waitForTimeout(400);
  await page.goto(APP);
  await page.getByRole("button", { name: "Try a sample comparison" }).click();
  await expect(page.getByText("Load the sample?")).toBeVisible();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText("Illustrative example — sample roofing bids")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.waitForTimeout(400);
  await page.goto(APP);
  await page.getByRole("button", { name: "Continue your comparison" }).click();
  await expect(page.locator("input[name='name-0']")).toHaveValue("My Contractor");
});

test("old draft version clears without an error screen", async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => localStorage.setItem("ffg-cqc-draft", JSON.stringify({ version: 0, name: "old" })));
  await page.reload();
  await expect(page.getByRole("heading", { name: "Compare contractor quotes side by side" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start comparing" })).toBeVisible();
});

test("blocked storage still runs and shows a note", async ({ page }) => {
  await page.addInitScript(() => {
    const failing = () => {
      throw new Error("blocked");
    };
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        return { getItem: failing, setItem: failing, removeItem: failing };
      },
    });
  });
  await openApp(page);
  await expect(page.getByText("Your browser is not saving this comparison. Keep this tab open.")).toBeVisible();
  await page.getByRole("button", { name: "Try a sample comparison" }).click();
  await expect(page.getByRole("heading", { name: "Side-by-side comparison" })).toBeVisible();
});

test("adjustment suggestion does not invent a cost", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Try a sample comparison" }).click();
  const add = page.getByRole("button", { name: /Add an estimate for permit fees/i }).first();
  await add.click();
  await expect(page.locator("input[name^='adj-a-']").first()).toHaveValue("");
});

test("copy questions writes plain text", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      get() {
        return undefined;
      },
    });
  });
  await openApp(page);
  await page.getByRole("button", { name: "Try a sample comparison" }).click();
  await page.getByRole("button", { name: "Copy questions" }).first().click();
  await expect(page.getByRole("status")).toContainText("Questions copied.");
});

test("export form gates the summary and a server accept unlocks the file", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Try a sample comparison" }).click();
  await page.getByRole("button", { name: "Download Board-Ready PDF Summary" }).click();
  await expect(page.getByRole("heading", { name: "Prepare your summary" })).toBeVisible();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await page.getByLabel("Name (required)").fill("Ada Treasurer");
  await page.getByLabel("Email (required)").fill("ada@example.org");
  await page.getByRole("radio", { name: "Community Partner" }).check();
  await page.route("**/api/leads", (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{\"ok\":false}" }));
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Create my summary" }).click();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page.getByLabel("Name (required)")).toHaveValue("Ada Treasurer");
  await page.unroute("**/api/leads");
  await page.route("**/api/leads", (route) => route.fulfill({ status: 201, contentType: "application/json", body: "{\"ok\":true}" }));
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Your summary is ready" })).toBeVisible();
  await page.getByRole("button", { name: "Download PDF" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^FFG_Contractor_Quote_Side-by-Side_Roofing_\d{4}-\d{2}-\d{2}\.pdf$/);
  await page.getByRole("button", { name: "Back to comparison" }).click();
  await page.getByRole("button", { name: "Print" }).click();
  await expect(page.getByRole("heading", { name: "Prepare your summary" })).toHaveCount(0);
});

test("axe, keyboard, narrow width, and screen gallery", async ({ page }, info) => {
  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] as const;
  const phone = info.project.name === "phone";
  async function axe() {
    const result = await new AxeBuilder({ page }).withTags([...tags]).analyze();
    expect(result.violations).toEqual([]);
  }
  async function shot(name: string) {
    if (phone && name.startsWith("phone-")) {
      await page.screenshot({ path: `docs/screens/${name}.jpg`, type: "jpeg", quality: 55 });
    }
    if (!phone && name.startsWith("desktop-")) {
      await page.screenshot({ path: `docs/screens/${name}.jpg`, type: "jpeg", quality: 55 });
    }
  }

  await openApp(page);
  await shot("phone-start");
  await shot("desktop-start");
  await axe();
  await page.keyboard.press("Tab");
  await page.getByRole("button", { name: "Start comparing" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Enter the bids" })).toBeFocused();
  await shot(phone ? "phone-bids" : "desktop-bids");
  await axe();
  if (phone) {
    await page.setViewportSize({ width: 320, height: 700 });
    await noHorizontalScroll(page);
    await page.setViewportSize({ width: 390, height: 844 });
  } else {
    await page.setViewportSize({ width: 1440, height: 900 });
    await noHorizontalScroll(page);
    await page.setViewportSize({ width: 1280, height: 800 });
  }

  await page.goto(`${APP}#/`);
  await page.getByRole("button", { name: "Try a sample comparison" }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Side-by-side comparison" })).toBeVisible();
  await shot(phone ? "phone-compare" : "desktop-compare");
  await page.setViewportSize({ width: phone ? 320 : 640, height: 800 });
  await noHorizontalScroll(page);
  await page.setViewportSize({ width: phone ? 390 : 1280, height: phone ? 844 : 800 });
  await axe();
  await page.getByRole("button", { name: "Questions", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Questions to ask each contractor" })).toBeFocused();
  await shot("phone-questions");
  await axe();
  await page.goto(`${APP}#/compare`);
  await page.getByRole("button", { name: "Download Board-Ready PDF Summary" }).click();
  await expect(page.getByRole("heading", { name: "Prepare your summary" })).toBeVisible();
  await shot("phone-export");
  await axe();
  await page.goto(`${APP}#/export/done`);
  await shot("phone-done");
  await axe();
  await page.goto(`${APP}#/error`);
  await shot("phone-error");
  await axe();
  await page.goto(`${APP}#/missing`);
  await shot("phone-missing");
  await axe();
});

test("start stays usable on a slow link", async ({ page }) => {
  const client = await page.context().newCDPSession(page);
  await client.send("Network.enable");
  await client.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await client.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const started = Date.now();
  await page.goto(APP, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Start comparing" }).click();
  await expect(page.getByRole("heading", { name: "Enter the bids" })).toBeVisible();
  const elapsed = Date.now() - started;
  expect(elapsed).toBeLessThan(3000);
});

test("routes keep the required line", async ({ page }) => {
  for (const hash of ["#/", "#/bids", "#/compare", "#/questions", "#/export", "#/export/done", "#/error", "#/missing"]) {
    await page.goto(`${APP}${hash}`);
    await expect(page.locator("footer").getByText(DISCLAIMER)).toBeVisible();
    await expect(page.locator("h1")).toHaveCount(1);
  }
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".print-footer")).toBeVisible();
  await expect(page.locator(".print-footer")).toContainText(DISCLAIMER);
});
