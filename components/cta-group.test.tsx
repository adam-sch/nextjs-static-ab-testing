import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CtaGroup } from "@/components/cta-group";

const primary = { label: "Start free trial", href: "/signup" };
const secondary = { label: "Explore features", href: "#features" };

describe("CtaGroup", () => {
  it("renders a single button when no secondary CTA is given", () => {
    render(<CtaGroup primary={primary} />);

    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName("Start free trial");
    expect(links[0]).toHaveAttribute("href", "/signup");
  });

  it("renders the primary then the secondary CTA when both are given", () => {
    render(<CtaGroup primary={primary} secondary={secondary} />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual([
      "Start free trial",
      "Explore features",
    ]);
    expect(links[1]).toHaveAttribute("href", "#features");
  });

  it("styles the buttons for the surface they sit on", () => {
    const { rerender } = render(<CtaGroup primary={primary} />);
    expect(screen.getByRole("link")).toHaveClass("bg-accent", "text-white");

    rerender(<CtaGroup primary={primary} surface="accent" />);
    expect(screen.getByRole("link")).toHaveClass("bg-highlight", "text-body");
  });
});
