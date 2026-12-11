import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ButtonLink } from "@/components/button-link";

describe("ButtonLink", () => {
  it.each([
    ["an internal path", "/signup"],
    ["an in-page anchor", "#features"],
    ["an internal path with a hash", "/#features"],
  ])("renders a link with the given href for %s", (_, href) => {
    render(<ButtonLink href={href}>Go</ButtonLink>);

    expect(screen.getByRole("link", { name: "Go" })).toHaveAttribute("href", href);
  });

  it("defaults to the primary style on a light surface", () => {
    render(<ButtonLink href="/signup">Go</ButtonLink>);

    expect(screen.getByRole("link")).toHaveClass("bg-accent", "text-white");
  });

  it("applies the secondary style", () => {
    render(
      <ButtonLink href="/signup" variant="secondary">
        Go
      </ButtonLink>,
    );

    expect(screen.getByRole("link")).toHaveClass("border-accent", "text-accent");
  });
});
