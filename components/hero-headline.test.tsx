import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroHeadline } from "@/components/hero-headline";

describe("HeroHeadline", () => {
  it("renders the headline as the page's h1 with the default id", () => {
    render(<HeroHeadline headline="Ship faster" subhead="A supporting line." />);

    const heading = screen.getByRole("heading", { level: 1, name: "Ship faster" });
    expect(heading).toHaveAttribute("id", "hero-heading");
    expect(screen.getByText("A supporting line.")).toBeInTheDocument();
  });

  it("renders the eyebrow only when one is given", () => {
    const { rerender } = render(
      <HeroHeadline headline="Ship faster" subhead="Supporting line." />,
    );
    expect(screen.queryByText("New in beta")).not.toBeInTheDocument();

    rerender(
      <HeroHeadline
        eyebrow="New in beta"
        headline="Ship faster"
        subhead="Supporting line."
      />,
    );
    expect(screen.getByText("New in beta")).toBeInTheDocument();
  });

  it("uses a custom heading id when given", () => {
    render(<HeroHeadline id="variant-b" headline="Ship safer" subhead="Line." />);

    expect(screen.getByRole("heading", { level: 1 })).toHaveAttribute(
      "id",
      "variant-b",
    );
  });
});
