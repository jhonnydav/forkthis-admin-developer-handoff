import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BulkRunnerView from "./BulkRunnerView";
import { DEFAULT_MODELS, type StudioConfig } from "../types";
import demoConfig from "../demo-config.json";

const { studioFetch } = vi.hoisted(() => ({ studioFetch: vi.fn() }));
vi.mock("../demoApi", () => ({ studioFetch, STUDIO_DEMO: true }));
vi.mock("@/studio/demoApi", () => ({ studioFetch, STUDIO_DEMO: true }));

const fixture = "item_name,category,visual_description,dish_type\nRice Bowl,chipotle,Rice and grilled vegetables,restaurant\n,chipotle,,restaurant\nLemon Salmon,ceramic_plate,Lemon salmon and herbs,home_cook";
const config = demoConfig as StudioConfig;
function setup() {
  const onCardUploaded = vi.fn(), onBusyChange = vi.fn();
  render(<BulkRunnerView activeModel={DEFAULT_MODELS[0]} config={config} onToast={vi.fn()} onCardUploaded={onCardUploaded} onBusyChange={onBusyChange}/>);
  const user = userEvent.setup();
  return {user, onCardUploaded, onBusyChange, upload: (text: string, name="menu.csv")=>user.upload(screen.getByLabelText("Choose CSV or PDF file"),new File([text],name,{type:"text/csv"}))};
}

describe("Bulk menu workflow",()=>{
  beforeEach(()=>{
    studioFetch.mockReset();
    studioFetch.mockImplementation(async (url: string, init?:RequestInit)=>{
      const req=JSON.parse(String(init?.body||"{}"));
      if(url.endsWith("/api/generate"))return Response.json({image_url:"/photos/example.webp",filename:"example.webp",seed:1,metadata:{},item_name:req.item_name});
      if(url.endsWith("/api/cards"))return Response.json({card:{id:req.title,title:req.title}});
      throw new Error("Unmocked service call");
    });
  });
  afterEach(()=>vi.restoreAllMocks());

  it("uses the contrast-safe pair for current and completed progress badges",async()=>{
    const {upload}=setup();
    const progress=screen.getByRole("list",{name:"Bulk upload progress"});
    expect(within(progress).getByText("1")).toHaveClass("bg-accent-button","text-on-accent-button");
    await upload(fixture);
    await screen.findByText("Your batch");
    expect(within(progress).getByText("2")).toHaveClass("bg-accent-button","text-on-accent-button");
    const completed=within(progress).getByText("Choose file").closest("li")!;
    expect(completed.querySelector("span.bg-accent-button")).toHaveClass("text-on-accent-button");
  });

  it("keeps required-field gaps in review, generates complete rows, and saves only after explicit confirmation",async()=>{
    const {user,upload,onCardUploaded,onBusyChange}=setup();
    expect(screen.getByRole("link",{name:"Sample CSV"})).toBeVisible();
    await upload(fixture);
    await screen.findByText("Your batch");
    const unnamed=screen.getByText("Unnamed dish").closest("article")!;
    expect(within(unnamed).getByRole("button",{name:"Generate anyway"})).toBeDisabled();
    expect(within(unnamed).getByText("Required: Dish name, Dish description.")).toBeVisible();
    expect(screen.getByText("2",{selector:"span.text-xl"})).toBeVisible();
    await user.click(screen.getByRole("button",{name:"Generate ready (2)"}));
    await waitFor(()=>expect(screen.getByRole("button",{name:"Review & save (2)"})).toBeEnabled());
    expect(studioFetch.mock.calls.filter(([url])=>String(url).endsWith("/api/generate"))).toHaveLength(2);
    expect(studioFetch.mock.calls.filter(([url])=>String(url).endsWith("/api/cards"))).toHaveLength(0);
    await user.click(screen.getByRole("button",{name:"Review & save (2)"}));
    expect(screen.getByRole("group",{name:"Confirm card save"})).toHaveTextContent("Save 2 cards?");
    expect(onCardUploaded).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button",{name:"Keep reviewing"}));
    expect(onCardUploaded).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button",{name:"Review & save (2)"}));
    await user.click(screen.getByRole("button",{name:"Save cards (2)"}));
    await waitFor(()=>expect(onCardUploaded).toHaveBeenCalledTimes(2));
    expect(screen.getAllByRole("button",{name:"Saved"}).every(button=>button.hasAttribute("disabled"))).toBe(true);
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
    // Fix missing dish details and generate precisely one remaining row.
    await user.type(within(unnamed).getByLabelText("Dish name"),"Chicken Soup");
    await user.type(within(unnamed).getByLabelText("Dish description"),"Chicken soup with herbs and rice");
    expect(within(unnamed).getByRole("button",{name:"Generate"})).toBeEnabled();
    await user.click(screen.getByRole("button",{name:"Generate ready (1)"}));
    await waitFor(()=>expect(screen.getByRole("button",{name:"Review & save (1)"})).toBeVisible());
    expect(studioFetch.mock.calls.filter(([url])=>String(url).endsWith("/api/generate"))).toHaveLength(3);
  });

  it("preserves the current batch when replacement is cancelled or malformed",async()=>{
    const {user,upload}=setup();
    await upload(fixture);
    await screen.findByText("Rice Bowl");
    await upload("not_a_menu\ninvalid","bad.csv");
    expect(screen.getByRole("group",{name:"Confirm file replacement"})).toHaveTextContent("bad.csv");
    await user.click(screen.getByRole("button",{name:"Keep current file"}));
    expect(screen.getByText("Rice Bowl")).toBeVisible();
    await upload("not_a_menu\ninvalid","bad.csv");
    await user.click(screen.getByRole("button",{name:"Replace batch"}));
    expect(await screen.findByRole("alert")).toHaveTextContent("Missing dish-name column");
    expect(screen.getByText("Rice Bowl")).toBeVisible();
    expect(screen.getByText("menu.csv")).toBeVisible();
  });

  it("reads quoted multiline descriptions without splitting the dish and supports searching",async()=>{
    const {user,upload}=setup();
    await upload('item_name,category,visual_description\r\n"Salad, bowl",chipotle,"Fresh greens,\r\nchicken"\r\nSoup,chipotle,Tomato and lentils');
    await screen.findByText("Salad, bowl");
    expect(screen.getByText("2 of 2 items")).toBeVisible();
    await user.type(screen.getByRole("textbox",{name:"Find an imported dish"}),"soup");
    await waitFor(()=>expect(screen.getByText("1 of 2 items")).toBeVisible());
    expect(screen.queryByText("Salad, bowl")).not.toBeInTheDocument();
  });
});
