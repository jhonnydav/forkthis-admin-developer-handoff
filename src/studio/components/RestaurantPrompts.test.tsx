import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { useState } from "react";
import RestaurantPrompts from "./RestaurantPrompts";
import { beforeEach } from "vitest";
import { findPackaging } from "../promptSystem/restaurantStore";

function Harness() {
  const [open, setOpen] = useState(false);
  return <><button onClick={() => setOpen(true)}>Reference</button>{open && <RestaurantPrompts onClose={() => setOpen(false)} />}</>;
}

beforeEach(() => localStorage.clear());

it("searches bundled meals, copies the shown prompt, shows recipe rules and returns focus", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const trigger = screen.getByRole("button", { name: "Reference" });
  await user.click(trigger);
  const ui = within(screen.getByRole("dialog", { name: "Restaurant prompts" }));
  const search = ui.getByRole("textbox", { name: "Find a restaurant meal" });
  await user.type(search, "qqqnotfound");
  expect(ui.getByText("No matching restaurant meals.")).toBeInTheDocument();
  await user.clear(search);
  await user.type(search, "Chipotle Burrito bowl");
  await user.click(ui.getByRole("combobox", { name: "Option" }));
  await user.click((await screen.findAllByRole("option")).find(el=>el.getAttribute("data-value")==="3")!);
  await user.type(ui.getByRole("textbox", { name: "Visible ingredients" }), "rice, black beans, chicken");
  const shown = ui.getByRole("region", { name: "Compiled prompt" }).querySelector("pre")!.textContent!;
  expect(shown).toContain("moulded-fibre bowl");
  expect(shown).toContain("#F7F7F7");
  expect(shown).toContain("rice, black beans, chicken");
  expect(shown).not.toContain("Chipotle");
  await user.click(ui.getByRole("button", { name: "Copy prompt" }));
  expect(await navigator.clipboard.readText()).toBe(shown);
  await user.click(ui.getByRole("button", { name: "Recipe rules" }));
  expect(ui.getByRole("region", { name: "Compiled prompt" }).textContent).toContain("ivory ceramic");
  await user.click(ui.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

it("saves a new restaurant as a draft that is unusable until approved", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  await user.click(screen.getByRole("button", { name: "Reference" }));
  const ui = within(screen.getByRole("dialog", { name: "Restaurant prompts" }));
  await user.click(ui.getByRole("button", { name: "Add restaurant" }));
  const paste = ui.getByRole("textbox", { name: "Paste the answer" });
  await user.click(paste);
  await user.paste("not json");
  await user.click(ui.getByRole("button", { name: "Save draft" }));
  expect(ui.getByText(/valid JSON/)).toBeInTheDocument();
  await user.clear(paste);
  await user.click(paste);
  await user.paste("```json\n" + JSON.stringify({ id: "joes", name: "Joe's", items: [{ id: "burger", foodType: "burger", name: "Smash burger", packaging: "plain white paper wrap, opened flat", evidence: "needs-photo-check" }] }) + "\n```");
  await user.click(ui.getByRole("button", { name: "Save draft" }));
  expect(findPackaging("Joe's", "Smash burger")).toBeUndefined();
  await user.click(ui.getByRole("button", { name: "Approve Joe's" }));
  expect(findPackaging("Joe's", "Smash burger")?.id).toBe("burger");
});
