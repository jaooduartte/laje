import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomePageView } from "./HomePageView";
import type { HomeDashboardMetrics } from "@/lib/types";

vi.mock("@/components/Header", () => ({
  Header: () => null,
}));

vi.mock("@/hooks/useHomeDashboardMetrics", () => ({
  useHomeDashboardMetrics: () => ({ metrics: null }),
}));

class ResizeObserverStub {
  observe() {}

  unobserve() {}

  disconnect() {}
}

describe("HomePageView", () => {
  beforeEach(() => {
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses a single responsive container for each dashboard chart", () => {
    const metrics = {
      top_performance: [{ team_name: "AFA", value: 3 }],
      most_matches: [{ team_name: "AACOM", value: 2 }],
      season_insights: [],
      next_events: [],
    } as unknown as HomeDashboardMetrics;

    const { container } = render(
      <HomePageView items={[]} maintenanceItems={[]} metrics={metrics} />,
    );

    expect(container.querySelectorAll(".recharts-responsive-container")).toHaveLength(2);
  });
});
