import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ForkThisStudioPage from "./StudioApp";

const { studioFetch } = vi.hoisted(() => ({ studioFetch: vi.fn() }));
vi.mock("@/studio/demoApi", () => ({ STUDIO_DEMO: true, studioFetch }));
const response = (value: unknown) => ({ ok: true, json: async () => value });
const image = (filename: string, seed: number) => ({
  filename, seed, duration_ms: 0, image_url: `/photos/${filename}`,
  metadata: { camera_angle: "overhead_90deg", aspect_ratio: "1:1", output_format: "png" },
});

describe("Image Studio selected-photo flow", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn() }));
    studioFetch.mockReset();
    studioFetch.mockImplementation(async (url: string, request?: RequestInit) => {
      if (url.endsWith("/api/generate")) {
        const { seed } = JSON.parse(String(request?.body));
        return response(image(`option-${seed}.png`, seed));
      }
      if (url.endsWith("/api/edit")) {
        const { seed, instruction } = JSON.parse(String(request?.body));
        return response(image(`edit-${instruction}.png`, seed));
      }
      if (url.endsWith("/api/library")) return response({ items: [] });
      if (url.endsWith("/api/cards")) return response({ cards: [] });
      return response({ restaurants: {}, home_cook_plates: {} });
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("puts the four content actions in primary-to-secondary order and keeps restaurant prompts in Image Studio", async()=>{
    const user=userEvent.setup()
    render(<ForkThisStudioPage/>)
    const group=within(screen.getByRole("group",{name:"Content actions"}))
    const actions=group.getAllByRole("button")
    expect(actions.map(action=>action.textContent?.trim())).toEqual(["Create Content","Image Studio","Bulk Upload","Library"])
    expect(actions[0]).toHaveAttribute("data-variant","primary")
    expect(actions[1]).toHaveAttribute("data-variant","secondary")
    expect(group.queryByRole("button",{name:"Restaurant prompts"})).not.toBeInTheDocument()
    await user.click(actions[1])
    expect(screen.getByRole("button",{name:"Restaurant prompts"})).toBeInTheDocument()
  })

  it("does not overwrite an unreadable history record", async () => {
    const user = userEvent.setup();
    localStorage.setItem("forkthis-image-conversations-v1", "not-json");
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(screen.getByRole("button", { name: "Resume session" }));
    expect(screen.getByRole("alert")).toHaveTextContent("storage is unavailable");
    expect(localStorage.getItem("forkthis-image-conversations-v1")).toBe("not-json");
  });

  it("honours the first batch size and selects a card without opening the preview", async () => {
    const user = userEvent.setup();
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(screen.getByRole("button", { name: "Model and studio options" }));
    await user.click(screen.getByRole("button", { name: "2x" }));
    await user.type(screen.getByRole("textbox", { name: "Describe your dish" }), "Chicken rice bowl with rice and carrots{Enter}");
    await user.click(await screen.findByRole("button", { name: "Select image 1" }));
    expect(screen.queryByRole("region", { name: "Photo refinement chat" })).not.toBeInTheDocument();
    expect(screen.getByRole("button",{name:"Use image"})).toBeInTheDocument();
    expect(studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/generate"))).toHaveLength(2);
  });

  it("focuses an explicit selection, restores the original four options, and applies/reverts edits in place", async () => {
    const user = userEvent.setup();
    const view = render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(screen.getByRole("button", { name: "Model and studio options" }));
    await user.click(screen.getByRole("button", { name: "4x" }));
    await user.type(screen.getByRole("textbox", { name: "Describe your dish" }), "Chicken rice bowl with rice and carrots{Enter}");

    async function selectOption(option: number) {
      await user.click(await screen.findByRole("button",{name:`Select image ${option}`}));
      expect(screen.queryByRole("region",{name:"Photo refinement chat"})).not.toBeInTheDocument();
      await user.click(screen.getByRole("button",{name:"Edit image"}));
      expect(screen.queryByRole("button", { name: /^Select image/ })).not.toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Photo refinement chat" })).toBeInTheDocument();
      return screen.getByRole("img", { name: /selected candidate/ });
    }
    expect(await selectOption(2)).toHaveAttribute("src", expect.stringContaining("option-2.png"));
    await user.click(screen.getByRole("button", { name: "Back to Candidates" }));
    expect(screen.getAllByRole("button", { name: /^Select image/ })).toHaveLength(4);
    expect(studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/generate"))).toHaveLength(4);
    expect(await selectOption(3)).toHaveAttribute("src", expect.stringContaining("option-3.png"));
    const chat = screen.getByRole("textbox", { name: "Message to refine photo" });
    const selectedImage = () => screen.getByRole("img", {name:/selected candidate/});
    const historyLog = () => screen.getByRole("log", {name:"Refinement history"});
    await user.type(chat,"brighter{Enter}");
    await waitFor(()=>expect(selectedImage()).toHaveAttribute("src",expect.stringContaining("edit-brighter.png")));
    expect(historyLog()).toHaveTextContent("brighter");
    expect(historyLog()).toHaveTextContent("Preview ready.");
    await user.type(chat,"softer{Shift>}{Enter}{/Shift}");
    expect(chat).toHaveValue("softer\n");
    await user.keyboard("{Enter}");
    await waitFor(()=>expect(selectedImage()).toHaveAttribute("src",expect.stringContaining("edit-softer.png")));
    const editCalls = studioFetch.mock.calls.filter(([url])=>url.endsWith("/api/edit"));
    expect(JSON.parse(editCalls[0][1].body).source_filename).toBe("option-3.png");
    expect(JSON.parse(editCalls[1][1].body).source_filename).toBe("edit-brighter.png");
    await user.click(screen.getByRole("button",{name:"Restore Previous"}));
    expect(selectedImage()).toHaveAttribute("src",expect.stringContaining("edit-brighter.png"));
    expect(screen.getByRole("link",{name:"Download image"})).toHaveAttribute("download","edit-brighter.png");
    await user.click(screen.getByRole("button",{name:"Restore Previous"}));
    expect(selectedImage()).toHaveAttribute("src",expect.stringContaining("option-3.png"));
    expect(screen.queryByRole("button",{name:"Restore Previous"})).not.toBeInTheDocument();
    expect(historyLog()).toHaveTextContent("softer");
    studioFetch.mockResolvedValueOnce({ok:false,status:503,json:async()=>({detail:"Edit service unavailable"})});
    await user.type(chat,"make it warmer{Enter}");
    await waitFor(()=>expect(historyLog()).toHaveTextContent("Edit service unavailable"));
    await waitFor(()=>expect(localStorage.getItem("forkthis-image-conversations-v1")).toContain("softer"));
    view.unmount();
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button",{name:"Image Studio"})[0]);
    await user.click(screen.getByRole("button",{name:"Resume session"}));
    const history = screen.getByRole("complementary",{name:"Chat history"});
    await user.click(within(history).getByRole("button",{name:/Chicken rice bowl/i}));
    expect(historyLog()).toHaveTextContent("softer");
    expect(historyLog()).toHaveTextContent("Edit service unavailable");
  }, 15_000);
  for (const kind of ["Home Recipe", "Fast-Food Hack"]) {
    it(`uses one in-creator conversation for ${kind}, keeps image actions and applies only on explicit Use image`, async () => {
      const user=userEvent.setup();
      render(<ForkThisStudioPage startInCreator />);
      await user.click(screen.getByRole("button", {name:new RegExp(kind==="Home Recipe"?"Home Recipe Create":"Fast-Food Hack Customize")}));
      await user.click(within(screen.getByRole("navigation",{name:"Creation progress"})).getByRole("button",{name:/dish photo/i}));
      await user.click(screen.getByRole("button",{name:"Generate image"}));
      await user.click(screen.getByRole("button",{name:"Model and studio options"}));
      expect(screen.getByRole("region",{name:"Image generation settings"})).toBeInTheDocument();
      expect(screen.queryByRole("dialog",{name:"Image generation settings"})).not.toBeInTheDocument();
      await user.keyboard("{Escape}");
      const composer=screen.getByRole("textbox",{name:"Describe your dish"});
      await user.type(composer,kind==="Home Recipe"?"Chicken rice bowl with rice and carrots{Enter}":"Chipotle chicken rice bowl with chicken and carrots{Enter}");
      const thread=screen.getByRole("log",{name:"Photo generation conversation"});
      const use=await within(thread).findByRole("button",{name:"Use photo"});
      expect(screen.queryByRole("region",{name:"Photo results"})).not.toBeInTheDocument();
      expect(screen.queryByRole("textbox",{name:"Image edit"})).not.toBeInTheDocument();
      expect(within(thread).getByRole("article",{name:"Photo"})).not.toHaveAttribute("data-editing","true");
      expect(within(thread).getByRole("link",{name:"Download photo"})).toHaveAttribute("download","option-1.png");
      expect(within(thread).getByRole("button",{name:"Save photo to library"})).toBeInTheDocument();
      await user.click(within(thread).getByRole("button",{name:"View full photo"}));
      expect(screen.getByRole("dialog",{name:/View.*chicken/i})).toBeInTheDocument();
      await user.click(screen.getByRole("button",{name:"Close image viewer"}));
      await user.click(within(thread).getByRole("button",{name:"Edit photo"}));
      expect(within(thread).getByRole("article",{name:"Photo"})).toHaveAttribute("data-editing","true");
      expect(screen.getByRole("textbox",{name:"Image edit"})).toHaveFocus();
      expect(screen.getByRole("button",{name:"Apply changes"})).toBeDisabled();
      await user.click(within(thread).getByRole("button",{name:"Brighter"}));
      expect(screen.getByRole("textbox",{name:"Image edit"})).toHaveValue("Brighter");
      await user.click(screen.getByRole("button",{name:"Cancel edit"}));
      expect(screen.queryByRole("textbox",{name:"Image edit"})).not.toBeInTheDocument();
      expect(studioFetch.mock.calls.filter(([url])=>url.endsWith("/api/edit"))).toHaveLength(0);
      await user.click(within(thread).getByRole("button",{name:"Edit photo"}));
      await user.type(screen.getByRole("textbox",{name:"Image edit"}),"brighter");
      await user.click(screen.getByRole("button",{name:"Apply changes"}));
      const refined=await within(thread).findByRole("button",{name:"Use refinement 1"});
      expect(thread).toHaveTextContent("brighter");
      expect(screen.queryByRole("textbox",{name:"Image edit"})).not.toBeInTheDocument();
      expect(within(thread).getByRole("link",{name:"Download refinement 1"})).toHaveAttribute("download","edit-brighter.png");
      expect(studioFetch.mock.calls.filter(([url])=>url.endsWith("/api/edit"))).toHaveLength(1);
      expect(JSON.parse(studioFetch.mock.calls.find(([url])=>url.endsWith("/api/edit"))![1].body).source_filename).toBe("option-1.png");
      expect(studioFetch.mock.calls.filter(([url,opt])=>url.endsWith("/api/cards")&&opt?.method==="POST")).toHaveLength(0);
      expect(use).toBeInTheDocument();
      await user.click(refined);
      expect(screen.queryByRole("log",{name:"Photo generation conversation"})).not.toBeInTheDocument();
      expect(await screen.findByText("Current dish photo")).toBeInTheDocument();
      expect(studioFetch.mock.calls.filter(([url,opt])=>url.endsWith("/api/cards")&&opt?.method==="POST")).toHaveLength(0);
    },15000);
  }

  it("preserves text and clarification across reload and starts independent sessions",async()=>{
    const user=userEvent.setup(); const view=render(<ForkThisStudioPage/>);
    await user.click(screen.getAllByRole("button",{name:"Image Studio"})[0]);
    await user.type(screen.getByRole("textbox",{name:"Describe your dish"}),"food{Enter}");
    expect(screen.getByText(/What dish should the photo show/)).toBeInTheDocument();
    await user.type(screen.getByRole("textbox",{name:"Answer the question"}),"Chicken");
    await waitFor(()=>expect(localStorage.getItem("forkthis-image-conversations-v1")).toContain("Chicken"));
    view.unmount();render(<ForkThisStudioPage/>);
    await user.click(screen.getAllByRole("button",{name:"Image Studio"})[0]);
    expect(screen.getByRole("textbox",{name:"Answer the question"})).toHaveValue("Chicken");
    expect(screen.getByText(/What dish should the photo show/)).toBeInTheDocument();
    await user.click(screen.getByRole("button",{name:"New Session"}));
    expect(screen.getByRole("textbox",{name:"Describe your dish"})).toHaveValue("");
    await user.click(screen.getByRole("button",{name:"Resume session"}));
    expect(screen.getByRole("complementary",{name:"Chat history"})).toHaveTextContent("food");
  });

});
