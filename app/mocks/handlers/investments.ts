import { http, HttpResponse } from "msw";
import { API_ENDPOINTS } from "@/lib/constants/api";
import type {
  HoldingInstrument,
  InvestmentHolding,
  InvestmentHoldingInput,
} from "@/types/investment-holding";
import type {
  InvestmentAllocation,
  InvestmentPlanPayload,
  PlannedAllocationInput,
  PlannedPurchaseInput,
  SavedInvestmentScenario,
} from "@/types/investment-scenario";
import { apiUrl } from "@/mocks/url";
import { getCurrentUser, unauthorized } from "@/mocks/auth-context";

// ── Instrument catalog (shared by every user) ───────────────────────────────
export const GOLD = "a1b2c3d4-0001-4a00-8000-000000000001";
export const FUND = "a1b2c3d4-0002-4a00-8000-000000000002";
export const USD = "a1b2c3d4-0003-4a00-8000-000000000003";

export const instruments: HoldingInstrument[] = [
  {
    id: GOLD,
    code: "GOLD24",
    display_name: "Gold 24K (gram)",
    asset_class: "gold",
    price_currency: "EGP",
    unit: "gram",
    price_type: "spot",
    minimum_increment: 0.01,
    fractional_units_supported: true,
  },
  {
    id: FUND,
    code: "MISR-EQ",
    display_name: "Misr Equity Fund",
    asset_class: "fund",
    price_currency: "EGP",
    unit: "unit",
    price_type: "nav",
    minimum_increment: 1,
    fractional_units_supported: false,
  },
  {
    id: USD,
    code: "USD",
    display_name: "US Dollar",
    asset_class: "currency",
    price_currency: "EGP",
    unit: "USD",
    price_type: "customer_buy_rate",
    minimum_increment: 1,
    fractional_units_supported: false,
  },
];

const BASE_PRICE: Record<string, number> = { [GOLD]: 4200, [FUND]: 38.5, [USD]: 50.8 };

/** Small time-based drift so the valuation page looks alive on its 60s refetch. */
const livePrice = (id: string) =>
  Math.round(BASE_PRICE[id] * (1 + 0.004 * Math.sin(Date.now() / 60_000)) * 100) / 100;

export const instrumentOf = (id: string) => instruments.find((i) => i.id === id);
const round = (n: number, d = 2) => Number(n.toFixed(d));
const now = () => new Date().toISOString();

// ── Builders ────────────────────────────────────────────────────────────────
export function buildAllocation(
  inst: HoldingInstrument,
  percentage: number,
  confirmed: number,
  priority: number,
): InvestmentAllocation {
  const target = round((confirmed * percentage) / 100);
  const price = BASE_PRICE[inst.id];
  const quantity = round(
    Math.floor(target / price / inst.minimum_increment + 1e-9) * inst.minimum_increment,
    4,
  );
  const actual = round(quantity * price);
  return {
    instrument_id: inst.id,
    instrument_code: inst.code,
    display_name: inst.display_name,
    asset_class: inst.asset_class,
    percentage,
    target_amount: target,
    unit_price: price,
    price_currency: "EGP",
    unit: inst.unit,
    price_type: inst.price_type,
    minimum_increment: inst.minimum_increment,
    quantity,
    actual_allocated_amount: actual,
    unallocated_remainder: round(Math.max(0, target - actual)),
    observed_at: now(),
    source: "Mock market feed",
    mode: "mock",
    priority,
    match_factors: ["objective", "risk"],
  };
}

function recompute(s: SavedInvestmentScenario) {
  s.payload.total_allocated = round(
    s.payload.allocations.reduce((n, a) => n + a.actual_allocated_amount, 0),
  );
  s.payload.total_remainder = round(
    s.payload.allocations.reduce((n, a) => n + a.unallocated_remainder, 0),
  );
  s.updated_at = now();
}

export function buildScenario(
  title: string,
  confirmed: number,
  picks: [instrumentId: string, percentage: number][],
): SavedInvestmentScenario {
  const allocations = picks.map(([id, pct], i) =>
    buildAllocation(instrumentOf(id)!, pct, confirmed, i + 1),
  );
  const s: SavedInvestmentScenario = {
    id: crypto.randomUUID(),
    title,
    status: "saved",
    payload: {
      confirmed_amount: confirmed,
      currency: "EGP",
      allocations,
      total_allocated: 0,
      total_remainder: 0,
      disclaimer: "Illustrative mock plan, not financial advice.",
      saved: true,
    },
    source_message_id: null,
    source_conversation_id: null,
    quote_status: "mock",
    oldest_observed_at: allocations[0].observed_at,
    allocation_states: allocations.map((a) => ({
      instrument_id: a.instrument_id,
      state: "planned" as const,
      holding_id: null,
      recorded_at: null,
    })),
    saved_at: now(),
    updated_at: now(),
  };
  recompute(s);
  return s;
}

export function scenarioFromPayload(
  messageId: string,
  conversationId: string,
  payload: InvestmentPlanPayload,
): SavedInvestmentScenario {
  const s: SavedInvestmentScenario = {
    id: crypto.randomUUID(),
    title: `Plan of ${payload.confirmed_amount.toLocaleString("en")} EGP`,
    status: "saved",
    payload,
    source_message_id: null,
    source_conversation_id: null,
    quote_status: "mock",
    oldest_observed_at: payload.allocations[0].observed_at,
    allocation_states: payload.allocations.map((a) => ({
      instrument_id: a.instrument_id,
      state: "planned" as const,
      holding_id: null,
      recorded_at: null,
    })),
    saved_at: now(),
    updated_at: now(),
  };
  void messageId;
  void conversationId;
  return s;
}

function buildHolding(
  instrumentId: string,
  quantity: number,
  avg: number,
  fees: number,
  purchasedAt: string | null,
): InvestmentHolding {
  return {
    id: crypto.randomUUID(),
    instrument: instrumentOf(instrumentId)!,
    quantity,
    average_purchase_price: avg,
    fees,
    purchased_at: purchasedAt,
    cost_basis: round(quantity * avg + fees),
    created_at: now(),
    updated_at: now(),
  };
}

// ── Per-user store, seeded lazily ───────────────────────────────────────────
interface InvestData {
  scenarios: SavedInvestmentScenario[];
  holdings: InvestmentHolding[];
}
const store = new Map<string, InvestData>();

export function getData(userId: string): InvestData {
  let d = store.get(userId);
  if (d) return d;
  d =
    userId === "u-sara"
      ? {
          scenarios: [
            buildScenario("Growth plan", 60000, [
              [GOLD, 50],
              [FUND, 30],
              [USD, 20],
            ]),
          ],
          holdings: [
            buildHolding(GOLD, 5, 4000, 50, "2026-03-10"),
            buildHolding(FUND, 100, 35, 25, "2026-04-02"),
          ],
        }
      : { scenarios: [], holdings: [] };
  store.set(userId, d);
  return d;
}

const notFound = () => HttpResponse.json({ detail: "Not found." }, { status: 404 });
const bad = (field: string, msg: string) =>
  HttpResponse.json({ [field]: [msg] }, { status: 400 });

export const investmentsHandlers = [
  http.get(apiUrl(API_ENDPOINTS.investmentInstruments), ({ request }) =>
    getCurrentUser(request) ? HttpResponse.json(instruments) : unauthorized(),
  ),

  // ── Holdings ──
  http.get(apiUrl(API_ENDPOINTS.investmentHoldings), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    return HttpResponse.json(getData(user.id).holdings);
  }),

  // Registered before the :id route so "valuation" isn't read as an id.
  http.get(apiUrl(API_ENDPOINTS.investmentHoldingValuation), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const { holdings } = getData(user.id);
    const items = holdings.map((h) => {
      const price = livePrice(h.instrument.id);
      const value = round(h.quantity * price);
      const gain = round(value - h.cost_basis);
      return {
        holding: h,
        quote_status: "current" as const,
        current_price: price,
        current_value: value,
        gain_loss: gain,
        gain_loss_percentage: round((gain / h.cost_basis) * 100),
        observed_at: now(),
        source: "Mock market feed",
      };
    });
    const cost = round(holdings.reduce((n, h) => n + h.cost_basis, 0));
    const value = round(items.reduce((n, i) => n + i.current_value, 0));
    const gain = round(value - cost);
    return HttpResponse.json({
      feature_status: "enabled",
      refreshed_at: now(),
      is_complete: true,
      priced_holding_count: items.length,
      total_holding_count: items.length,
      total_cost_basis: cost,
      total_current_value: items.length ? value : null,
      total_gain_loss: items.length ? gain : null,
      total_gain_loss_percentage:
        items.length && cost > 0 ? round((gain / cost) * 100) : null,
      holdings: items,
    });
  }),

  http.post(apiUrl(API_ENDPOINTS.investmentHoldings), async ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const b = (await request.json()) as InvestmentHoldingInput;
    if (!b.instrument_id || !instrumentOf(b.instrument_id))
      return bad("instrument_id", "Unknown instrument.");
    const h = buildHolding(
      b.instrument_id,
      b.quantity,
      b.average_purchase_price,
      b.fees ?? 0,
      b.purchased_at ?? null,
    );
    getData(user.id).holdings.push(h);
    return HttpResponse.json(h, { status: 201 });
  }),

  http.patch(
    apiUrl(API_ENDPOINTS.investmentHolding(":id")),
    async ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      const h = getData(user.id).holdings.find((x) => x.id === params.id);
      if (!h) return notFound();
      const b = (await request.json()) as Omit<InvestmentHoldingInput, "instrument_id">;
      h.quantity = b.quantity;
      h.average_purchase_price = b.average_purchase_price;
      h.fees = b.fees ?? h.fees;
      if (b.purchased_at !== undefined) h.purchased_at = b.purchased_at;
      h.cost_basis = round(h.quantity * h.average_purchase_price + h.fees);
      h.updated_at = now();
      return HttpResponse.json(h);
    },
  ),

  http.delete(apiUrl(API_ENDPOINTS.investmentHolding(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const d = getData(user.id);
    if (!d.holdings.some((h) => h.id === params.id)) return notFound();
    d.holdings = d.holdings.filter((h) => h.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),

  // ── Saved scenarios ──
  http.get(apiUrl(API_ENDPOINTS.investmentScenarios), ({ request }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const q = new URL(request.url).searchParams;
    const status = q.get("status") ?? "saved";
    const limit = Number(q.get("limit") ?? 0);
    const rows = getData(user.id).scenarios.filter((s) => s.status === status);
    return HttpResponse.json(limit ? rows.slice(0, limit) : rows);
  }),

  http.patch(
    apiUrl(API_ENDPOINTS.investmentScenario(":id")),
    async ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      const s = getData(user.id).scenarios.find((x) => x.id === params.id);
      if (!s) return notFound();
      const b = (await request.json()) as Partial<
        Pick<SavedInvestmentScenario, "title" | "status">
      >;
      if (b.title !== undefined) s.title = b.title;
      if (b.status !== undefined) s.status = b.status;
      s.updated_at = now();
      return HttpResponse.json(s);
    },
  ),

  http.delete(apiUrl(API_ENDPOINTS.investmentScenario(":id")), ({ request, params }) => {
    const user = getCurrentUser(request);
    if (!user) return unauthorized();
    const d = getData(user.id);
    if (!d.scenarios.some((s) => s.id === params.id)) return notFound();
    d.scenarios = d.scenarios.filter((s) => s.id !== params.id);
    return new HttpResponse(null, { status: 204 });
  }),

  // Record a purchase: creates a real holding and marks the allocation purchased.
  http.post(
    apiUrl(API_ENDPOINTS.investmentScenarioPurchase(":sid", ":iid")),
    async ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      const d = getData(user.id);
      const s = d.scenarios.find((x) => x.id === params.sid);
      const state = s?.allocation_states.find((a) => a.instrument_id === params.iid);
      if (!s || !state) return notFound();
      if (state.state === "purchased")
        return HttpResponse.json({ detail: "Already purchased." }, { status: 409 });
      const b = (await request.json()) as PlannedPurchaseInput;
      const h = buildHolding(
        String(params.iid),
        b.quantity,
        b.unit_price,
        b.fees,
        b.purchased_at,
      );
      d.holdings.push(h);
      state.state = "purchased";
      state.holding_id = h.id;
      state.recorded_at = now();
      s.updated_at = now();
      return HttpResponse.json(s);
    },
  ),

  http.patch(
    apiUrl(API_ENDPOINTS.investmentScenarioAllocation(":sid", ":iid")),
    async ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      const s = getData(user.id).scenarios.find((x) => x.id === params.sid);
      const a = s?.payload.allocations.find((x) => x.instrument_id === params.iid);
      if (!s || !a) return notFound();
      const b = (await request.json()) as PlannedAllocationInput;
      if (b.target_amount !== undefined) a.target_amount = b.target_amount;
      if (b.unit_price !== undefined) a.unit_price = b.unit_price;
      a.quantity =
        b.quantity ??
        round(
          Math.floor(a.target_amount / a.unit_price / a.minimum_increment + 1e-9) *
            a.minimum_increment,
          4,
        );
      a.actual_allocated_amount = round(a.quantity * a.unit_price);
      a.unallocated_remainder = round(
        Math.max(0, a.target_amount - a.actual_allocated_amount),
      );
      a.percentage = Math.min(
        100,
        round((a.target_amount / s.payload.confirmed_amount) * 100),
      );
      recompute(s);
      return HttpResponse.json(s);
    },
  ),

  http.delete(
    apiUrl(API_ENDPOINTS.investmentScenarioAllocation(":sid", ":iid")),
    ({ request, params }) => {
      const user = getCurrentUser(request);
      if (!user) return unauthorized();
      const d = getData(user.id);
      const s = d.scenarios.find((x) => x.id === params.sid);
      if (!s || !s.payload.allocations.some((a) => a.instrument_id === params.iid))
        return notFound();
      s.payload.allocations = s.payload.allocations.filter(
        (a) => a.instrument_id !== params.iid,
      );
      s.allocation_states = s.allocation_states.filter(
        (a) => a.instrument_id !== params.iid,
      );
      // The schema requires at least one allocation, so an emptied plan is removed.
      if (s.payload.allocations.length === 0)
        d.scenarios = d.scenarios.filter((x) => x.id !== s.id);
      else recompute(s);
      return new HttpResponse(null, { status: 204 });
    },
  ),
];
