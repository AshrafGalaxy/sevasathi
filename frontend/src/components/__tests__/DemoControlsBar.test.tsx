import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DemoControlsBar } from "../DemoControlsBar";

afterEach(() => {
  cleanup();
});

describe("DemoControlsBar", () => {
  it("shows demo controls when demoMode is true", () => {
    render(
      <DemoControlsBar
        title="Family Dashboard"
        subtitle="Suman Chatterjee"
        currentRole="family"
        connected={true}
        demoMode={true}
        onSwitchRole={vi.fn()}
      />
    );

    expect(screen.getByText("Demo Controls")).toBeInTheDocument();
    expect(screen.getByText("Reset Demo")).toBeInTheDocument();
  });

  it("hides demo controls when demoMode is false", () => {
    render(
      <DemoControlsBar
        title="Family Dashboard"
        subtitle="Suman Chatterjee"
        currentRole="family"
        connected={true}
        demoMode={false}
        onSwitchRole={vi.fn()}
      />
    );

    expect(screen.queryByText("Demo Controls")).not.toBeInTheDocument();
    expect(screen.queryByText("Reset Demo")).not.toBeInTheDocument();
    expect(screen.getByText("Family Dashboard")).toBeInTheDocument();
  });
});
