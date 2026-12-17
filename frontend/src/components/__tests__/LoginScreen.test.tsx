import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "../../api";
import { LoginScreen } from "../LoginScreen";

afterEach(() => {
  window.localStorage.clear();
  cleanup();
  vi.restoreAllMocks();
});

describe("LoginScreen", () => {
  it("shows validation error on empty submit and authenticates valid token", async () => {
    const onAuth = vi.fn();
    render(<LoginScreen onAuthenticated={onAuth} />);

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(screen.getByText(/Please enter your Care Access Token/)).toBeInTheDocument();

    const fakeState = { backend_mode: "sqlite_demo" } as never;
    vi.spyOn(api, "fetchState").mockResolvedValue(fakeState);

    fireEvent.change(screen.getByPlaceholderText("Paste token or PIN..."), {
      target: { value: "demo-token-123" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => expect(onAuth).toHaveBeenCalledWith(fakeState));
  });
});
