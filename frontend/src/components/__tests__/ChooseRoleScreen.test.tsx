import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChooseRoleScreen } from "../ChooseRoleScreen";

afterEach(() => {
  cleanup();
});

describe("ChooseRoleScreen", () => {
  it("renders all three role cards and triggers selection", () => {
    const onSelectRole = vi.fn();
    render(
      <ChooseRoleScreen
        onSelectRole={onSelectRole}
        backendMode="sqlite_demo"
        connected={true}
      />
    );

    expect(screen.getByText("Choose role")).toBeInTheDocument();
    expect(screen.getByText("Live Sync Ready")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Elder"));
    expect(onSelectRole).toHaveBeenCalledWith("elder");

    fireEvent.click(screen.getByText("Family"));
    expect(onSelectRole).toHaveBeenCalledWith("family");

    fireEvent.click(screen.getByText("Doctor / Care Partner"));
    expect(onSelectRole).toHaveBeenCalledWith("doctor");
  });
});
