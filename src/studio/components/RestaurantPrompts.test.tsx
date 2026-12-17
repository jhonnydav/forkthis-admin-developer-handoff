import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { useState } from "react";
import RestaurantPrompts from "./RestaurantPrompts";
import { compileStudioPrompt } from "../studioBrief";
import { INITIAL_QSR_RECORDS } from "../types";

function Harness() {
  const [open, setOpen] = useState(false);
  return <><button onClick={() => setOpen(true)}>Reference</button>{open && <RestaurantPrompts onClose={() => setOpen(false)} />}</>;
}

it("searches bundled meals, exposes the exact compiled option and copy, switches to recipe, and returns focus", async () => {
  const user = userEvent.setup();
  render(<Harness />);
  const trigger = screen.getByRole("button", { name: "Reference" });
  await user.click(trigger);
  const dialog = screen.getByRole("dialog", { name: "Restaurant prompts" });
  const ui = within(dialog);
  expect(ui.getByText(/not a live restaurant database/)).toBeInTheDocument();
  const search = ui.getByRole("textbox", { name: "Find a restaurant meal" });
  await user.type(search, "qqqnotfound");
  expect(ui.getByText("No matching restaurant meals.")).toBeInTheDocument();
  await user.clear(search);
  const record = INITIAL_QSR_RECORDS[1];
  await user.type(search, record.item_name);
  await user.click(ui.getByRole("button", { name: new RegExp(record.item_name) }));
  await user.selectOptions(ui.getByRole("combobox", { name: "Option" }), "3");
  const exact = compileStudioPrompt({ kind: "fast_hack", dish: record.item_name, restaurant: record.chain_name, visibleDetails: record.visual_description, cameraAngle: record.camera_angle, background: "#FFFFFF", vessel: "clear_unbranded_packaging" }, 3);
  expect(ui.getByRole("region", { name: "Compiled prompt" }).querySelector("pre")?.textContent).toBe(exact);
  await user.click(ui.getByRole("button", { name: "Copy prompt" }));
  expect(await navigator.clipboard.readText()).toBe(exact);
  await user.click(ui.getByRole("button", { name: "Recipe rules" }));
  expect(ui.getByText(/Shoot one finished home recipe in plain white ceramic dishware/)).toBeInTheDocument();
  await user.click(ui.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});
