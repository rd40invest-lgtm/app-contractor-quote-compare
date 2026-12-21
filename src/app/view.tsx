import type { ComponentChildren, JSX } from "preact";
import {
  ADJUSTED_LABEL,
  ADJUST_HINT,
  CONSENT_TEXT,
  CTA_BODY,
  CTA_BUTTON,
  CTA_HEADLINE,
  CTA_HREF,
  CTA_OTHER_JOB,
  CTA_SOURCE,
  DISCLAIMER,
  NEED_TWO,
  ONSITE_LINE,
  SAMPLE_BANNER,
  SERVICE_AREA,
  STORAGE_NOTE,
} from "../content/disclaimer";
import { JOB_TYPES, jobTypeCovered, jobTypeLabel, type JobTypeId } from "../content/job-types";
import { compareRows } from "../lib/display";
import { moneyCents, parseMoney, parsePercent } from "../lib/money";
import { allQuestionLists } from "../lib/questions";
import { bidLabel, countBySeverity, countForBid, enteredBidIndexes, evaluateRules } from "../lib/rules";
import { adjustmentSuggestions } from "../lib/suggestions";
import { anyAdjustments, differenceFromLowest, lowestAdjusted, visibleTotals } from "../lib/totals";
import { formatMoney } from "../lib/money";
import {
  ALLOWANCE_OPTIONS,
  CHANGE_OPTIONS,
  EXCLUSION_OPTIONS,
  INSURANCE_OPTIONS,
  LICENSE_OPTIONS,
  ORG_TYPES,
  TRI_OPTIONS,
  type Bid,
  type Draft,
  type OrgTypeId,
} from "../lib/types";
import { clampText } from "../lib/text";
import { AreaField, CheckField, ChoiceField, SelectField, TextField } from "./fields";
import { SeverityIcon, Wordmark } from "./icons";
import type { ScreenId } from "./routes";

export interface ViewProps {
  route: ScreenId;
  draft: Draft;
  storageNote: boolean;
  status: string;
  undoReady: boolean;
  savedLabel: string;
  confirm: "sample" | "fresh" | "hide" | null;
  exportError: string;
  exportUnlocked: boolean;
  consent: boolean;
  exportName: string;
  exportEmail: string;
  exportOrg: OrgTypeId | "";
  exportCity: string;
  exportJob: string;
  honeypot: string;
  showExportErrors: boolean;
  showBidErrors: boolean;
  onRevealErrors: () => void;
  turnstileSlot: JSX.Element | null;
  onStart: () => void;
  onSample: () => void;
  onFresh: () => void;
  onUndo: () => void;
  onConfirm: () => void;
  onCancelConfirm: () => void;
  onJobType: (value: JobTypeId) => void;
  onJobOther: (value: string) => void;
  onBidCount: (value: 2 | 3) => void;
  onActiveBid: (index: 0 | 1 | 2) => void;
  onBid: (index: number, patch: Partial<Bid>) => void;
  onCompare: () => void;
  onQuestions: () => void;
  onEdit: () => void;
  onExport: (action: "pdf" | "print" | "share") => void;
  onExportField: (patch: Partial<Pick<ViewProps, "exportName" | "exportEmail" | "exportOrg" | "exportCity" | "exportJob" | "honeypot" | "consent">>) => void;
  onSubmitExport: () => void;
  onCopy: (index: number) => void;
  onDownload: () => void;
  onPrintNow: () => void;
  onShareNow: () => void;
  onAddAdjustment: (index: number, description: string, source: string) => void;
  onAdjustment: (index: number, row: number, patch: { description?: string; amountInput?: string }) => void;
  onRemoveAdjustment: (index: number, row: number) => void;
}

function Shell(props: { status: string; storageNote: boolean; children: ComponentChildren }) {
  return (
    <>
      <a class="skip" href="#main">
        Skip to content
      </a>
      <header class="site-header">
        <div class="wrap">
          <a href="https://facilityfoundationsgroup.com/">
            <Wordmark />
          </a>
          <p class="header-kicker">Contractor Quote Side-by-Side</p>
        </div>
      </header>
      <main id="main">
        <div class="wrap">
          {props.storageNote ? <p class="note">{STORAGE_NOTE}</p> : null}
          {props.children}
        </div>
      </main>
      <footer class="site-footer">
        <div class="wrap">
          <p>{DISCLAIMER}</p>
          <p>{SERVICE_AREA}</p>
          <p>
            <a href="https://facilityfoundationsgroup.com/privacy">Privacy Policy</a>
          </p>
        </div>
      </footer>
      <p class="print-footer">{DISCLAIMER}</p>
      <div role="status">{props.status}</div>
    </>
  );
}

function Cta(props: { jobType: JobTypeId }) {
  return (
    <section class="cta" aria-label="Contractor Quote and Scope Audit">
      <h2>{CTA_HEADLINE}</h2>
      <p>{CTA_BODY}</p>
      {jobTypeCovered(props.jobType) ? null : <p>{CTA_OTHER_JOB}</p>}
      <p class="fine">{CTA_SOURCE}</p>
      <p>
        <a class="button" href={CTA_HREF}>
          {CTA_BUTTON}
        </a>
      </p>
      <p>{ONSITE_LINE}</p>
    </section>
  );
}

function moneyError(input: string, show: boolean): string {
  if (!show) return "";
  const parsed = parseMoney(input);
  if (parsed && "error" in parsed) return parsed.error;
  return "";
}

function percentError(input: string, show: boolean): string {
  if (!show) return "";
  const parsed = parsePercent(input);
  if (parsed && typeof parsed !== "number") return parsed.error;
  return "";
}

function BidEditor(props: {
  bid: Bid;
  index: number;
  showErrors: boolean;
  onReveal: () => void;
  onBid: (patch: Partial<Bid>) => void;
}) {
  const bid = props.bid;
  const n = props.index;
  const patch = props.onBid;
  const baseError = moneyError(bid.basePriceInput, props.showErrors);
  const lineSum = bid.lineItems.reduce((sum, item) => sum + (moneyCents(item.amountInput) ?? 0), 0);
  const base = moneyCents(bid.basePriceInput);
  return (
    <article class="card" aria-labelledby={`bid-h-${n}`}>
      <h2 id={`bid-h-${n}`}>Bid {n + 1}</h2>
      <TextField
        label="Contractor name or label"
        name={`name-${n}`}
        value={bid.name}
        maxLength={60}
        onInput={(value) => patch({ name: clampText(value, 60) })}
      />
      <TextField
        label="Quoted base price"
        hint="The total price written on the proposal."
        name={`price-${n}`}
        required
        value={bid.basePriceInput}
        maxLength={20}
        error={baseError}
        onBlur={props.onReveal}
        onInput={(value) => patch({ basePriceInput: clampText(value, 20) })}
      />
      <ChoiceField
        legend="Price breakdown"
        hint="Lump sum is one total. Itemized lists up to 15 lines."
        name={`mode-${n}`}
        value={bid.priceMode}
        options={[
          { value: "lump", label: "Lump sum" },
          { value: "itemized", label: "Itemized" },
        ]}
        onChange={(value) => patch({ priceMode: value })}
      />
      {bid.priceMode === "itemized" ? (
        <div>
          {bid.lineItems.map((item, row) => (
            <div class="pair" key={`${n}-line-${row}`}>
              <TextField
                label={`Line ${row + 1} description`}
                name={`line-d-${n}-${row}`}
                value={item.description}
                maxLength={80}
                onInput={(value) => {
                  const lineItems = bid.lineItems.slice();
                  lineItems[row] = { ...item, description: clampText(value, 80) };
                  patch({ lineItems });
                }}
              />
              <TextField
                label={`Line ${row + 1} amount`}
                name={`line-a-${n}-${row}`}
                value={item.amountInput}
                maxLength={20}
                error={moneyError(item.amountInput, props.showErrors)}
                onInput={(value) => {
                  const lineItems = bid.lineItems.slice();
                  lineItems[row] = { ...item, amountInput: clampText(value, 20) };
                  patch({ lineItems });
                }}
              />
            </div>
          ))}
          {bid.lineItems.length < 15 ? (
            <button
              type="button"
              class="secondary"
              onClick={() => patch({ lineItems: [...bid.lineItems, { description: "", amountInput: "" }] })}
            >
              Add a line item
            </button>
          ) : null}
          {base !== null && bid.lineItems.length > 0 ? (
            <p class="fine">
              Line items add up to {formatMoney(lineSum)}.{" "}
              {Math.abs(lineSum - base) > 100 ? "This sum differs from the quoted base price by more than $1." : ""}
            </p>
          ) : null}
        </div>
      ) : null}
      <ChoiceField
        legend="Start date or window"
        name={`start-mode-${n}`}
        value={bid.startMode}
        options={[
          { value: "text", label: "Short text" },
          { value: "date", label: "Date" },
        ]}
        onChange={(value) => patch({ startMode: value, startInput: "" })}
      />
      {bid.startMode === "date" ? (
        <label class="field">
          <span class="label">Start date</span>
          <input
            type="date"
            name={`start-${n}`}
            value={bid.startInput}
            onInput={(event) => patch({ startInput: (event.currentTarget as HTMLInputElement).value })}
          />
        </label>
      ) : (
        <TextField
          label="Start window"
          hint="Up to 40 characters."
          name={`start-${n}`}
          value={bid.startInput}
          maxLength={40}
          onInput={(value) => patch({ startInput: clampText(value, 40) })}
        />
      )}
      <ChoiceField
        legend="Completion date or duration"
        name={`end-mode-${n}`}
        value={bid.completionMode}
        options={[
          { value: "text", label: "Short text" },
          { value: "date", label: "Date" },
        ]}
        onChange={(value) => patch({ completionMode: value, completionInput: "" })}
      />
      {bid.completionMode === "date" ? (
        <label class="field">
          <span class="label">Completion date</span>
          <input
            type="date"
            name={`end-${n}`}
            value={bid.completionInput}
            onInput={(event) => patch({ completionInput: (event.currentTarget as HTMLInputElement).value })}
          />
        </label>
      ) : (
        <TextField
          label="Completion window"
          name={`end-${n}`}
          value={bid.completionInput}
          maxLength={40}
          onInput={(value) => patch({ completionInput: clampText(value, 40) })}
        />
      )}
      <TextField
        label="Payment schedule: deposit"
        hint="Percent of the quoted price. Leave blank if it is not stated."
        name={`dep-${n}`}
        value={bid.depositInput}
        maxLength={8}
        error={percentError(bid.depositInput, props.showErrors)}
        onInput={(value) => patch({ depositInput: clampText(value, 8) })}
      />
      <TextField
        label="Payment schedule: progress payments"
        hint="Total percent paid in progress draws."
        name={`prog-${n}`}
        value={bid.progressInput}
        maxLength={8}
        error={percentError(bid.progressInput, props.showErrors)}
        onInput={(value) => patch({ progressInput: clampText(value, 8) })}
      />
      <TextField
        label="Payment schedule: final payment at completion"
        hint="Percent due when the work is complete and accepted. This is the holdback."
        name={`fin-${n}`}
        value={bid.finalInput}
        maxLength={8}
        error={percentError(bid.finalInput, props.showErrors)}
        onInput={(value) => patch({ finalInput: clampText(value, 8) })}
      />
      <ChoiceField
        legend="Permits and inspections"
        name={`permits-${n}`}
        value={bid.permits}
        options={TRI_OPTIONS}
        onChange={(value) => patch({ permits: value })}
      />
      <ChoiceField
        legend="Debris haul-off and disposal"
        name={`debris-${n}`}
        value={bid.debris}
        options={TRI_OPTIONS}
        onChange={(value) => patch({ debris: value })}
      />
      <ChoiceField
        legend="Labor warranty"
        hint="Kept separate from materials."
        name={`labor-stated-${n}`}
        value={bid.laborStated ? "stated" : "not_stated"}
        options={[
          { value: "not_stated", label: "Not stated" },
          { value: "stated", label: "Stated" },
        ]}
        onChange={(value) => patch({ laborStated: value === "stated" })}
      />
      {bid.laborStated ? (
        <>
          <TextField
            label="Labor warranty length"
            name={`labor-len-${n}`}
            value={bid.laborLengthInput}
            maxLength={6}
            onInput={(value) => patch({ laborLengthInput: clampText(value, 6) })}
          />
          <ChoiceField
            legend="Labor warranty units"
            name={`labor-unit-${n}`}
            value={bid.laborUnit}
            options={[
              { value: "months", label: "Months" },
              { value: "years", label: "Years" },
            ]}
            onChange={(value) => patch({ laborUnit: value })}
          />
          <TextField
            label="Labor warranty terms"
            name={`labor-terms-${n}`}
            value={bid.laborTerms}
            maxLength={120}
            onInput={(value) => patch({ laborTerms: clampText(value, 120) })}
          />
        </>
      ) : null}
      <ChoiceField
        legend="Material warranty"
        hint="Kept separate from labor."
        name={`mat-stated-${n}`}
        value={bid.materialStated ? "stated" : "not_stated"}
        options={[
          { value: "not_stated", label: "Not stated" },
          { value: "stated", label: "Stated" },
        ]}
        onChange={(value) => patch({ materialStated: value === "stated" })}
      />
      {bid.materialStated ? (
        <>
          <TextField
            label="Material warranty length"
            name={`mat-len-${n}`}
            value={bid.materialLengthInput}
            maxLength={6}
            onInput={(value) => patch({ materialLengthInput: clampText(value, 6) })}
          />
          <ChoiceField
            legend="Material warranty units"
            name={`mat-unit-${n}`}
            value={bid.materialUnit}
            options={[
              { value: "months", label: "Months" },
              { value: "years", label: "Years" },
            ]}
            onChange={(value) => patch({ materialUnit: value })}
          />
          <TextField
            label="Material warranty terms"
            name={`mat-terms-${n}`}
            value={bid.materialTerms}
            maxLength={120}
            onInput={(value) => patch({ materialTerms: clampText(value, 120) })}
          />
        </>
      ) : null}
      <ChoiceField
        legend="Exclusions listed"
        name={`exc-${n}`}
        value={bid.exclusions}
        options={EXCLUSION_OPTIONS}
        onChange={(value) => patch({ exclusions: value })}
      />
      <AreaField
        label="Exclusion notes"
        hint="Up to 300 characters. Notes stay on this device."
        name={`exc-notes-${n}`}
        value={bid.exclusionNotes}
        maxLength={300}
        onInput={(value) => patch({ exclusionNotes: clampText(value, 300) })}
      />
      <ChoiceField
        legend="Allowances"
        hint="Allowance: money set aside in the bid for an item whose final cost is not known yet."
        name={`allow-${n}`}
        value={bid.allowance}
        options={ALLOWANCE_OPTIONS}
        onChange={(value) => patch({ allowance: value })}
      />
      {bid.allowance === "capped" ? (
        <TextField
          label="Capped allowance amount"
          name={`allow-amt-${n}`}
          value={bid.allowanceInput}
          maxLength={20}
          error={moneyError(bid.allowanceInput, props.showErrors)}
          onInput={(value) => patch({ allowanceInput: clampText(value, 20) })}
        />
      ) : null}
      <ChoiceField
        legend="Proof of insurance (certificate of general liability and workers' compensation insurance)"
        name={`ins-${n}`}
        value={bid.insurance}
        options={INSURANCE_OPTIONS}
        onChange={(value) => patch({ insurance: value })}
      />
      <ChoiceField
        legend="State or local trade license"
        name={`lic-${n}`}
        value={bid.license}
        options={LICENSE_OPTIONS}
        onChange={(value) => patch({ license: value })}
      />
      <ChoiceField
        legend="Site protection, cleanup and restoration"
        name={`site-${n}`}
        value={bid.siteProtection}
        options={TRI_OPTIONS}
        onChange={(value) => patch({ siteProtection: value })}
      />
      <ChoiceField
        legend="Change-order pricing rules"
        hint="Written approval required before extra work."
        name={`chg-${n}`}
        value={bid.changeOrders}
        options={CHANGE_OPTIONS}
        onChange={(value) => patch({ changeOrders: value })}
      />
    </article>
  );
}

function StartScreen(props: ViewProps) {
  const saved = props.draft.touched;
  return (
    <section>
      <h1>Compare contractor quotes side by side</h1>
      <p class="lede">
        Enter 2 or 3 bids for one job. See what each one includes, what is missing, and what to ask before you
        sign.
      </p>
      <div class="actions">
        {saved ? (
          <>
            <button type="button" onClick={props.onStart}>
              Continue your comparison
            </button>
            <button type="button" class="secondary" onClick={props.onFresh}>
              Start fresh
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={props.onStart}>
              Start comparing
            </button>
            <button type="button" class="secondary" onClick={props.onSample}>
              Try a sample comparison
            </button>
          </>
        )}
      </div>
      {saved ? <p class="fine">Saved on this device {props.savedLabel}.</p> : null}
      {saved ? (
        <p>
          <button type="button" class="ghost" onClick={props.onSample}>
            Try a sample comparison
          </button>
        </p>
      ) : null}
      <div class="steps" aria-label="How it works">
        <article class="step">
          <div class="decor" aria-hidden="true" />
          <strong>1. Enter bids</strong>
          <span>Add 2 or 3 written proposals for one job.</span>
        </article>
        <article class="step">
          <div class="decor" aria-hidden="true" />
          <strong>2. Review flags</strong>
          <span>See scope gaps and items to ask about.</span>
        </article>
        <article class="step">
          <div class="decor" aria-hidden="true" />
          <strong>3. Download a summary</strong>
          <span>Make a board-ready PDF when you are ready to share it.</span>
        </article>
      </div>
    </section>
  );
}

function BidsScreen(props: ViewProps) {
  const count = props.draft.bidCount;
  const active = props.draft.activeBid < count ? props.draft.activeBid : 0;
  return (
    <section>
      <h1>Enter the bids</h1>
      <p>Every field is optional except the quoted base price. An empty field is treated as Not stated.</p>
      <SelectField
        label="Job type"
        name="job-type"
        required
        value={props.draft.jobType}
        options={JOB_TYPES.map((job) => ({ value: job.id, label: job.label }))}
        onChange={(value) => props.onJobType(value as JobTypeId)}
      />
      {props.draft.jobType === "other" ? (
        <TextField
          label="Short name for this job"
          name="job-other"
          value={props.draft.jobOther}
          maxLength={40}
          onInput={props.onJobOther}
        />
      ) : null}
      <ChoiceField
        legend="Number of bids"
        name="bid-count"
        value={String(count)}
        options={[
          { value: "2", label: "2" },
          { value: "3", label: "3" },
        ]}
        onChange={(value) => props.onBidCount(value === "2" ? 2 : 3)}
      />
      <div class="bid-tabs" role="tablist" aria-label="Bids">
        {Array.from({ length: count }, (_, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            id={`bid-tab-${index}`}
            aria-selected={index === active}
            tabIndex={index === active ? 0 : -1}
            class={index === active ? "" : "secondary"}
            onClick={() => props.onActiveBid(index as 0 | 1 | 2)}
          >
            Bid {index + 1}
          </button>
        ))}
      </div>
      <p class="progress">
        Bid {active + 1} of {count}
      </p>
      <div class={`bid-grid cols-${count}`}>
        {props.draft.bids.slice(0, count).map((bid, index) => (
          <div key={index} class={index === active ? "bid-card active" : "bid-card"}>
            <BidEditor
              bid={bid}
              index={index}
              showErrors={props.showBidErrors}
              onReveal={props.onRevealErrors}
              onBid={(patch) => props.onBid(index, patch)}
            />
          </div>
        ))}
      </div>
      <div class="bid-nav">
        <button
          type="button"
          class="secondary"
          onClick={() => props.onActiveBid((Math.max(0, active - 1) as 0 | 1 | 2))}
        >
          Back
        </button>
        {active < count - 1 ? (
          <button type="button" onClick={() => { props.onRevealErrors(); props.onActiveBid(((active + 1) as 0 | 1 | 2)); }}>
            Next bid
          </button>
        ) : (
          <button type="button" onClick={() => { props.onRevealErrors(); props.onCompare(); }}>
            Review comparison
          </button>
        )}
      </div>
      <div class="actions no-print">
        <button type="button" onClick={() => { props.onRevealErrors(); props.onCompare(); }}>
          Review comparison
        </button>
      </div>
    </section>
  );
}

function QuestionsBlock(props: ViewProps, heading: "h1" | "h2") {
  const flags = evaluateRules(props.draft);
  const lists = allQuestionLists(
    props.draft.bids,
    props.draft.bidCount,
    flags,
    enteredBidIndexes(props.draft),
  );
  const Title = heading;
  return (
    <section class="questions">
      <Title>{heading === "h1" ? "Questions to ask each contractor" : "Clarifying questions"}</Title>
      {lists.length === 0 ? <p>{NEED_TWO}</p> : null}
      {lists.map((list) => (
        <article key={list.bidIndex}>
          <h3>{list.label}</h3>
          <ol>
            {list.questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ol>
          <button type="button" class="secondary" onClick={() => props.onCopy(list.bidIndex)}>
            Copy questions
          </button>
        </article>
      ))}
    </section>
  );
}

function CompareScreen(props: ViewProps) {
  const flags = evaluateRules(props.draft);
  const counts = countBySeverity(flags);
  const entered = enteredBidIndexes(props.draft);
  const rows = compareRows(props.draft.bids, props.draft.bidCount);
  const totals = visibleTotals(props.draft);
  const lowest = lowestAdjusted(totals.filter((row) => entered.includes(row.index)));
  const adjusted = anyAdjustments(props.draft);
  const visibleBids = props.draft.bids.slice(0, props.draft.bidCount);
  return (
    <section>
      <h1>Side-by-side comparison</h1>
      {props.draft.isSample ? <p class="banner">{SAMPLE_BANNER}</p> : null}
      {props.undoReady ? (
        <p>
          <button type="button" class="secondary" onClick={props.onUndo}>
            Undo
          </button>
        </p>
      ) : null}
      {entered.length < 2 ? (
        <p class="note">{NEED_TWO}</p>
      ) : (
        <>
          <p>
            {flags.length} flags. High {counts.high}. Medium {counts.medium}. Note {counts.note}.
          </p>
          <div class="summary" aria-label="Flag summary">
            <span class="chip high">
              <SeverityIcon kind="high" /> High {counts.high}
            </span>
            <span class="chip medium">
              <SeverityIcon kind="medium" /> Medium {counts.medium}
            </span>
            <span class="chip note">
              <SeverityIcon kind="note" /> Note {counts.note}
            </span>
          </div>
          <div class="desktop-compare">
            <div class="table-wrap">
              <table>
                <caption>
                  Comparison for {jobTypeLabel(props.draft.jobType, props.draft.jobOther)}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    {visibleBids.map((bid, index) => (
                      <th scope="col" key={index}>
                        {bidLabel(bid, index)}
                        <span class="fine"> {countForBid(flags, index)} flags</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">{row.label}</th>
                      {row.cells.map((value, index) => (
                        <td key={index}>{value}</td>
                      ))}
                    </tr>
                  ))}
                  <tr>
                    <th scope="row">Quoted Total</th>
                    {totals.map((total) => (
                      <td key={total.index}>
                        {total.quotedCents === null ? "Not stated" : formatMoney(total.quotedCents)}
                      </td>
                    ))}
                  </tr>
                  {adjusted ? (
                    <tr>
                      <th scope="row">Adjusted Comparison Total</th>
                      {totals.map((total) => (
                        <td key={total.index}>
                          {total.adjustedCents === null ? "Not stated" : formatMoney(total.adjustedCents)}
                        </td>
                      ))}
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </div>
          <div class="phone-compare cards">
            {visibleBids.map((bid, index) => (
              <article class="card" key={index}>
                <h2>{bidLabel(bid, index)}</h2>
                <p>{countForBid(flags, index)} flags</p>
                {rows.map((row) => (
                  <div class="pair" key={row.id}>
                    <b>{row.label}</b>
                    <span>{row.cells[index]}</span>
                  </div>
                ))}
                <div class="pair">
                  <b>Quoted Total</b>
                  <span>
                    {totals[index].quotedCents === null ? "Not stated" : formatMoney(totals[index].quotedCents!)}
                  </span>
                </div>
                {adjusted ? (
                  <div class="pair">
                    <b>Adjusted Comparison Total</b>
                    <span>{formatMoney(totals[index].adjustedCents || 0)}</span>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
          <h2>Flags</h2>
          {(["high", "medium", "note"] as const).map((severity) => (
            <section key={severity}>
              <h3>{severity === "high" ? "High" : severity === "medium" ? "Medium" : "Note"}</h3>
              {flags.filter((flag) => flag.severity === severity).length === 0 ? <p>None.</p> : null}
              {flags
                .filter((flag) => flag.severity === severity)
                .map((flag) => (
                  <article class={`flag ${severity}`} key={flag.id}>
                    <header>
                      <SeverityIcon kind={severity} />
                      <span>
                        {severity === "high" ? "High" : severity === "medium" ? "Medium" : "Note"} · {flag.title}
                      </span>
                    </header>
                    <p>
                      {flag.found} {flag.why}
                    </p>
                  </article>
                ))}
            </section>
          ))}
          <h2>Adjustments</h2>
          {adjusted ? <p>{ADJUSTED_LABEL}</p> : <p>{ADJUST_HINT}</p>}
          {visibleBids.map((bid, index) => {
            const total = totals[index];
            const diff = differenceFromLowest(total.adjustedCents, lowest);
            return (
              <article class="card" key={index}>
                <h3>{bidLabel(bid, index)}</h3>
                <p>Quoted Total: {total.quotedCents === null ? "Not stated" : formatMoney(total.quotedCents)}</p>
                {bid.adjustments.map((row, rowIndex) => (
                  <div class="pair" key={`${row.source}-${rowIndex}`}>
                    <TextField
                      label="Adjustment description"
                      name={`adj-d-${index}-${rowIndex}`}
                      value={row.description}
                      maxLength={80}
                      onInput={(value) => props.onAdjustment(index, rowIndex, { description: clampText(value, 80) })}
                    />
                    <TextField
                      label="Estimated amount"
                      name={`adj-a-${index}-${rowIndex}`}
                      value={row.amountInput}
                      maxLength={20}
                      error={moneyError(row.amountInput, props.showBidErrors)}
                      onInput={(value) => props.onAdjustment(index, rowIndex, { amountInput: clampText(value, 20) })}
                    />
                    <button type="button" class="ghost" onClick={() => props.onRemoveAdjustment(index, rowIndex)}>
                      Remove estimate
                    </button>
                  </div>
                ))}
                {adjustmentSuggestions(bid).map((suggestion) => (
                  <button
                    key={suggestion.source}
                    type="button"
                    class="secondary"
                    onClick={() => props.onAddAdjustment(index, suggestion.description, suggestion.source)}
                  >
                    + Add an estimate for {suggestion.description.toLowerCase()}
                  </button>
                ))}
                {adjusted && diff ? (
                  <p>
                    Difference from the lowest Adjusted Comparison Total: {diff.dollarsLabel} ({diff.percentLabel}).
                  </p>
                ) : null}
              </article>
            );
          })}
          {adjusted ? <p>{ADJUSTED_LABEL}</p> : null}
          {QuestionsBlock(props, "h2")}
          <Cta jobType={props.draft.jobType} />
        </>
      )}
      <div class="actions no-print">
        <button type="button" onClick={() => props.onExport("pdf")}>
          Download Board-Ready PDF Summary
        </button>
        <button type="button" class="secondary" onClick={() => props.onExport("print")}>
          Print
        </button>
        <button type="button" class="secondary" onClick={() => props.onExport("share")}>
          Share
        </button>
        <button type="button" class="ghost" onClick={props.onEdit}>
          Edit bids
        </button>
        <button type="button" class="ghost" onClick={props.onQuestions}>
          Questions
        </button>
        <button type="button" class="ghost" onClick={props.onFresh}>
          Start fresh
        </button>
      </div>
    </section>
  );
}

function ExportScreen(props: ViewProps) {
  const emailBad =
    props.showExportErrors &&
    !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(props.exportEmail.trim());
  return (
    <section>
      <h1>Prepare your summary</h1>
      <p>The comparison stays on this device. This form sends only the contact details listed below.</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          props.onSubmitExport();
        }}
      >
        <TextField
          label="Name"
          name="lead-name"
          required
          autoComplete="name"
          value={props.exportName}
          maxLength={100}
          error={props.showExportErrors && !props.exportName.trim() ? "Enter your name." : ""}
          onInput={(value) => props.onExportField({ exportName: clampText(value, 100) })}
        />
        <TextField
          label="Email"
          name="lead-email"
          type="email"
          required
          autoComplete="email"
          value={props.exportEmail}
          maxLength={254}
          error={emailBad ? "Enter a valid email address." : ""}
          onInput={(value) => props.onExportField({ exportEmail: clampText(value, 254) })}
        />
        <ChoiceField
          legend="Organization type (required)"
          name="org-type"
          value={props.exportOrg}
          options={ORG_TYPES.map((org) => ({ value: org.id, label: org.label }))}
          onChange={(value) => props.onExportField({ exportOrg: value })}
        />
        {props.showExportErrors && !props.exportOrg ? <p class="error">Choose an organization type.</p> : null}
        <SelectField
          label="Job type"
          name="lead-job"
          value={props.exportJob}
          options={[{ value: "", label: "Leave blank" }, ...JOB_TYPES.map((job) => ({ value: job.id, label: job.label }))]}
          onChange={(value) => props.onExportField({ exportJob: value })}
        />
        <TextField
          label="City or area"
          name="lead-city"
          placeholder="For example, Metro Atlanta"
          value={props.exportCity}
          maxLength={80}
          autoComplete="address-level2"
          onInput={(value) => props.onExportField({ exportCity: clampText(value, 80) })}
        />
        <CheckField
          name="consent"
          checked={props.consent}
          onChange={(value) => props.onExportField({ consent: value })}
        >
          {CONSENT_TEXT.split("Privacy Policy")[0]}
          <a href="https://facilityfoundationsgroup.com/privacy">Privacy Policy</a>
          {CONSENT_TEXT.endsWith(".") ? "." : ""}
        </CheckField>
        {props.showExportErrors && !props.consent ? <p class="error">Check the box to continue.</p> : null}
        <div class="hp">
          <label>
            Company website
            <input
              name="companyWebsite"
              tabIndex={-1}
              autoComplete="off"
              value={props.honeypot}
              onInput={(event) =>
                props.onExportField({ honeypot: (event.currentTarget as HTMLInputElement).value })
              }
            />
          </label>
        </div>
        {props.turnstileSlot}
        {props.exportError ? <p class="error">{props.exportError}</p> : null}
        <button type="submit">{props.exportError ? "Try again" : "Create my summary"}</button>
      </form>
    </section>
  );
}

function DoneScreen(props: ViewProps) {
  return (
    <section>
      <h1>Your summary is ready</h1>
      {props.draft.isSample ? <p class="banner">{SAMPLE_BANNER}</p> : null}
      <p>Download the PDF, print the comparison, or share the file from this device.</p>
      <div class="actions">
        <button type="button" onClick={props.onDownload}>
          Download PDF
        </button>
        <button type="button" class="secondary" onClick={props.onPrintNow}>
          Print
        </button>
        <button type="button" class="secondary" onClick={props.onShareNow}>
          Share
        </button>
        <button type="button" class="ghost" onClick={props.onCompare}>
          Back to comparison
        </button>
      </div>
    </section>
  );
}

export function AppView(props: ViewProps) {
  let body: JSX.Element;
  if (props.route === "start") body = <StartScreen {...props} />;
  else if (props.route === "bids") body = <BidsScreen {...props} />;
  else if (props.route === "compare") body = <CompareScreen {...props} />;
  else if (props.route === "questions") body = <ShellWrap>{QuestionsBlock(props, "h1")}<Cta jobType={props.draft.jobType} /></ShellWrap>;
  else if (props.route === "export") body = <ExportScreen {...props} />;
  else if (props.route === "done") body = <DoneScreen {...props} />;
  else if (props.route === "error")
    body = (
      <section>
        <h1>Something went wrong</h1>
        <p>The comparison on this device is still saved. Go back and try the last step again.</p>
        <button type="button" onClick={props.onStart}>
          Back to start
        </button>
      </section>
    );
  else
    body = (
      <section>
        <h1>Page not found</h1>
        <p>That page is not part of this tool.</p>
        <button type="button" onClick={props.onStart}>
          Back to start
        </button>
      </section>
    );

  const confirmCopy =
    props.confirm === "sample"
      ? "Load the sample? Your current entries will be replaced."
      : props.confirm === "fresh"
        ? "Start fresh? This clears the comparison saved on this device."
        : props.confirm === "hide"
          ? "Hide bid 3? Your entries stay saved if you switch back to 3 bids."
          : "";

  return (
    <Shell status={props.status} storageNote={props.storageNote}>
      {props.route === "questions" ? body : body}
      {props.confirm ? (
        <dialog open>
          <h2>Please confirm</h2>
          <p>{confirmCopy}</p>
          <div class="actions">
            <button type="button" onClick={props.onConfirm}>
              Continue
            </button>
            <button type="button" class="secondary" onClick={props.onCancelConfirm}>
              Cancel
            </button>
          </div>
        </dialog>
      ) : null}
    </Shell>
  );
}

function ShellWrap(props: { children: JSX.Element | JSX.Element[] }) {
  return <section>{props.children}</section>;
}
