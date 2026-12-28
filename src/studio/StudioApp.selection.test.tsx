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

const openStudioOption = async (user: ReturnType<typeof userEvent.setup>, name: string) => {
  const dialog = within(screen.getByRole("dialog",{name:"Image Studio"}));
  await user.click(dialog.getByText("Options",{selector:"summary"}));
  await user.click(dialog.getByRole("button",{name}));
};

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
    await user.click(within(screen.getByRole("dialog",{name:"Image Studio"})).getByText("Options",{selector:"summary"}))
    expect(screen.getByRole("button",{name:"Restaurant prompts"})).toBeInTheDocument()
  })

  it("sets a prominent contextual creator title for each type and retains step/back navigation",async()=>{
    const user=userEvent.setup()
    render(<ForkThisStudioPage/>)
    await user.click(screen.getByRole("button",{name:"Create Content"}))
    expect(screen.getByRole("heading",{level:1,name:"What are you creating?"})).toBeVisible()
    expect(screen.getAllByRole("heading",{level:1})).toHaveLength(1)
    expect(screen.getByRole("button",{name:"Back to Content"})).toBeVisible()
    await user.click(screen.getAllByRole("button",{name:/Home Recipe/})[0])
    expect(await screen.findByRole("heading",{level:1,name:"Create recipe"})).toBeVisible()
    expect(screen.getByRole("navigation",{name:"Creation progress"})).toBeVisible()
    await user.click(screen.getByRole("button",{name:"Back to Content"}))
    await user.click(screen.getByRole("button",{name:"Create Content"}))
    await user.click(screen.getAllByRole("button",{name:/Fast-Food Hack/})[0])
    expect(await screen.findByRole("heading",{level:1,name:"Create Fast Hack"})).toBeVisible()
    expect(screen.getByRole("navigation",{name:"Creation progress"})).toBeVisible()
  })
  it("does not overwrite an unreadable history record", async () => {
    const user = userEvent.setup();
    localStorage.setItem("forkthis-image-conversations-v1", "not-json");
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await openStudioOption(user,"Resume session");
    expect(screen.getByRole("alert")).toHaveTextContent("storage is unavailable");
    expect(localStorage.getItem("forkthis-image-conversations-v1")).toBe("not-json");
  });

  it("honours the first batch size and keeps results in viewing mode until explicit Edit", async () => {
    const user = userEvent.setup();
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(await screen.findByRole("button", { name: "Model and studio options" }));
    await user.click(screen.getByRole("button", { name: "2x" }));
    await user.type(screen.getByRole("textbox", { name: "Describe your dish" }), "Chicken rice bowl with rice and carrots{Enter}");
    const thread = screen.getByRole("log",{name:"Photo generation conversation"});
    const first = await within(thread).findByRole("article",{name:"Image 1"});
    expect(within(thread).getByRole("article",{name:"Image 2"})).toBeInTheDocument();
    expect(first).not.toHaveAttribute("data-editing","true");
    expect(screen.queryByRole("textbox",{name:"Image edit"})).not.toBeInTheDocument();
    expect(within(first).getByRole("button",{name:"Build card from image 1"})).toBeInTheDocument();
    expect(studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/generate"))).toHaveLength(2);
  }, 15_000);

  it("preserves four options, explicit edit selection, original versions, restore, errors and conversation history", async () => {
    const user = userEvent.setup();
    const view = render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(await screen.findByRole("button", { name: "Model and studio options" }));
    await user.click(screen.getByRole("button", { name: "4x" }));
    await user.type(screen.getByRole("textbox", { name: "Describe your dish" }), "Chicken rice bowl with rice and carrots{Enter}");
    const thread = () => screen.getByRole("log",{name:"Photo generation conversation"});
    const photo = (name:string) => within(thread()).getByRole("article",{name});
    await within(thread()).findByRole("article",{name:"Image 4"});
    await user.click(within(photo("Image 2")).getByRole("button",{name:"Edit image 2"}));
    expect(photo("Image 2")).toHaveAttribute("data-editing","true");
    expect(within(photo("Image 2")).getByRole("img")).toHaveAttribute("src",expect.stringContaining("option-2.png"));
    await user.click(screen.getByRole("button",{name:"Cancel edit"}));
    expect(within(thread()).getAllByRole("article",{name:/^Image \d$/})).toHaveLength(4);
    expect(studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/generate"))).toHaveLength(4);
    expect(studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/edit"))).toHaveLength(0);
    await user.click(within(photo("Image 3")).getByRole("button",{name:"Edit image 3"}));
    expect(photo("Image 3")).toHaveAttribute("data-editing","true");
    await user.type(screen.getByRole("textbox",{name:"Image edit"}),"brighter{Enter}");
    const refined=await within(thread()).findByRole("article",{name:"Refinement 1"});
    expect(within(refined).getByRole("img")).toHaveAttribute("src",expect.stringContaining("edit-brighter.png"));
    expect(within(photo("Image 3")).getByRole("img")).toHaveAttribute("src",expect.stringContaining("option-3.png"));
    expect(thread()).toHaveTextContent("Refinement ready.");
    await user.click(within(refined).getByRole("button",{name:"Edit refinement 1"}));
    const edit = screen.getByRole("textbox",{name:"Image edit"});
    await user.type(edit,"softer{Shift>}{Enter}{/Shift}");
    expect(edit).toHaveValue("softer\n");
    await user.keyboard("{Enter}");
    const second=await within(thread()).findByRole("article",{name:"Refinement 2"});
    expect(within(second).getByRole("img")).toHaveAttribute("src",expect.stringContaining("edit-softer.png"));
    const editCalls = studioFetch.mock.calls.filter(([url])=>url.endsWith("/api/edit"));
    expect(JSON.parse(editCalls[0][1].body).source_filename).toBe("option-3.png");
    expect(JSON.parse(editCalls[1][1].body).source_filename).toBe("edit-brighter.png");
    await user.click(screen.getByRole("button",{name:"Restore previous"}));
    expect(within(photo("Refinement 1")).getByRole("button",{name:"Edit refinement 1"})).toBeInTheDocument();
    expect(within(photo("Refinement 1")).getByRole("link",{name:"Download refinement 1"})).toHaveAttribute("download","edit-brighter.png");
    await user.click(screen.getByRole("button",{name:"Restore previous"}));
    const current=photo("Current photo");
    expect(within(current).getByRole("img")).toHaveAttribute("src",expect.stringContaining("option-3.png"));
    expect(screen.queryByRole("button",{name:"Restore previous"})).not.toBeInTheDocument();
    expect(thread()).toHaveTextContent("softer");
    studioFetch.mockResolvedValueOnce({ok:false,status:503,json:async()=>({detail:"Edit service unavailable"})});
    await user.click(within(current).getByRole("button",{name:"Edit current photo"}));
    await user.type(screen.getByRole("textbox",{name:"Image edit"}),"make it warmer{Enter}");
    await waitFor(()=>expect(thread()).toHaveTextContent("Edit service unavailable"));
    await waitFor(()=>expect(localStorage.getItem("forkthis-image-conversations-v1")).toContain("softer"));
    view.unmount();
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button",{name:"Image Studio"})[0]);
    await openStudioOption(user,"Resume session");
    const history=screen.getByRole("complementary",{name:"Chat history"});
    await user.click(within(history).getByRole("button",{name:/Chicken rice bowl/i}));
    expect(thread()).toHaveTextContent("softer");
    expect(thread()).toHaveTextContent("Edit service unavailable");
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
      expect(use).toHaveClass("w-full","border-t","bg-white","text-brand-navy");
      expect(use).not.toHaveClass("bg-primary");
      expect(use.parentElement).toHaveAttribute("data-inline-photo-message");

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

  it("shows a clear selected clarification choice and clears it when the composer changes",async()=>{
    const user=userEvent.setup()
    render(<ForkThisStudioPage/>)
    await user.click(screen.getAllByRole("button",{name:"Image Studio"})[0])
    await user.type(screen.getByRole("textbox",{name:"Describe your dish"}),"Chicken dinner{Enter}")
    const group=screen.getByRole("group",{name:"Food form suggestions"})
    const bowl=within(group).getByRole("button",{name:"Bowl or plate"})
    const wrap=within(group).getByRole("button",{name:"Wrap or sandwich"})
    expect(bowl).toHaveAttribute("aria-pressed","false")
    await user.click(wrap)
    expect(wrap).toHaveAttribute("aria-pressed","true")
    expect(wrap).toHaveClass("bg-accent-button")
    await user.click(bowl)
    expect(wrap).toHaveAttribute("aria-pressed","false")
    expect(bowl).toHaveAttribute("aria-pressed","true")
    const input=screen.getByRole("textbox",{name:"Answer the question"})
    await user.clear(input);await user.type(input,"A different bowl")
    expect(bowl).toHaveAttribute("aria-pressed","false")
    await user.click(wrap)
    await user.click(screen.getByRole("button",{name:"Send answer"}))
    const thread=screen.getByRole("log",{name:"Photo generation conversation"})
    await within(thread).findByRole("article",{name:"Photo"})
    expect(thread).toHaveTextContent("Wrap or sandwich")
    expect(screen.queryByRole("group",{name:"Food form suggestions"})).not.toBeInTheDocument()
  })
  it("keeps a standalone desktop history rail persistent and switches real saved conversations",async()=>{
    const user=userEvent.setup()
    render(<ForkThisStudioPage/>)
    await user.click(screen.getAllByRole("button",{name:"Image Studio"})[0])
    const history=screen.getByRole("complementary",{name:"Chat history"})
    expect(history).toBeVisible()
    expect(history).toHaveTextContent("Your image conversations will appear here.")
    await user.type(screen.getByRole("textbox",{name:"Describe your dish"}),"Chicken rice bowl{Enter}")
    await within(screen.getByRole("log",{name:"Photo generation conversation"})).findByRole("article",{name:"Photo"})
    const saved=within(history).getByRole("button",{name:/Chicken rice bowl/i})
    expect(saved).toHaveAttribute("aria-current","true")
    await user.click(within(history).getByRole("button",{name:"New chat"}))
    expect(history).toBeVisible()
    expect(screen.getByRole("textbox",{name:"Describe your dish"})).toHaveValue("")
    expect(saved).not.toHaveAttribute("aria-current")
    await user.click(saved)
    expect(history).toBeVisible()
    expect(saved).toHaveAttribute("aria-current","true")
    expect(within(screen.getByRole("log",{name:"Photo generation conversation"})).getByRole("article",{name:"Photo"})).toBeVisible()
  })
  it("opens phone history on demand and closes it when a saved conversation is resumed",async()=>{
    vi.stubGlobal("matchMedia",vi.fn().mockImplementation((query:string)=>({matches:query.includes("max-width"),addEventListener:vi.fn(),removeEventListener:vi.fn(),addListener:vi.fn(),removeListener:vi.fn()})))
    const user=userEvent.setup()
    render(<ForkThisStudioPage/>)
    await user.click(screen.getAllByRole("button",{name:"Image Studio"})[0])
    expect(screen.queryByRole("complementary",{name:"Chat history"})).not.toBeInTheDocument()
    await user.type(screen.getByRole("textbox",{name:"Describe your dish"}),"Chicken rice bowl{Enter}")
    await within(screen.getByRole("log",{name:"Photo generation conversation"})).findByRole("article",{name:"Photo"})
    const control=screen.getByRole("button",{name:"Open chat history"})
    await user.click(control)
    expect(control).toHaveAttribute("aria-expanded","true")
    const history=screen.getByRole("complementary",{name:"Chat history"})
    await user.click(within(history).getByRole("button",{name:/Chicken rice bowl/i}))
    expect(screen.queryByRole("complementary",{name:"Chat history"})).not.toBeInTheDocument()
    expect(screen.getByRole("button",{name:"Open chat history"})).toHaveAttribute("aria-expanded","false")
  })
  it("uses the same inline conversation and explicit editing states in standalone Image Studio without a draft context", async () => {
    const user = userEvent.setup();
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    const dialog = screen.getByRole("dialog", { name: "Image Studio" });
    const conversation = within(dialog).getByRole("log", { name: "Photo generation conversation" });
    expect(within(dialog).getByRole("heading", { name: "What would you like to create?" })).toBeVisible();
    expect(within(dialog).getByRole("group", { name: "Image type" })).toBeInTheDocument();
    await user.type(within(dialog).getByRole("textbox", { name: "Describe your dish" }), "Chicken rice bowl with rice and carrots{Enter}");
    const original = await within(conversation).findByRole("article", { name: "Photo" });
    expect(original).not.toHaveAttribute("data-editing", "true");
    expect(original).not.toHaveTextContent(/draft/i);
    expect(within(original).getByRole("button", { name: "Build card from photo" })).toBeInTheDocument();
    expect(within(original).getByRole("link", { name: "Download photo" })).toHaveAttribute("download", "option-1.png");
    await user.click(within(original).getByRole("button", {name: "Save photo to library"}));
    const saveDialog = screen.getByRole("dialog",{name:"Save or Assign Studio Asset"});
    await user.click(within(saveDialog).getByRole("button",{name:"Cancel"}));
    expect(studioFetch.mock.calls.filter(([url,opt])=>url.endsWith("/api/library")&&opt?.method==="POST")).toHaveLength(0);
    await user.click(within(original).getByRole("button", {name: "View full photo"}));
    expect(screen.getByRole("dialog", {name: /View.*chicken/i})).toBeInTheDocument();
    await user.click(screen.getByRole("button", {name: "Close image viewer"}));
    await user.click(within(original).getByRole("button", { name: "Edit photo" }));
    expect(original).toHaveAttribute("data-editing","true");
    expect(within(dialog).getByRole("textbox",{name:"Image edit"})).toHaveFocus();
    expect(within(dialog).getByRole("button",{name:"Apply changes"})).toBeDisabled();
    await user.click(within(original).getByRole("button",{name:"Brighter"}));
    await user.keyboard("{Escape}");
    expect(within(dialog).queryByRole("textbox",{name:"Image edit"})).not.toBeInTheDocument();
    expect(studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/edit"))).toHaveLength(0);
    await user.click(within(original).getByRole("button",{name:"Edit photo"}));
    await waitFor(()=>expect(within(dialog).getByRole("textbox",{name:"Image edit"})).toHaveValue(""));
    await user.type(within(dialog).getByRole("textbox",{name:"Image edit"}),"brighter");
    expect(within(dialog).getByRole("textbox",{name:"Image edit"})).toHaveValue("brighter");
    expect(within(dialog).getByRole("button",{name:"Apply changes"})).toBeEnabled();
    await user.click(within(dialog).getByRole("button",{name:"Apply changes"}));
    const version = await within(conversation).findByRole("article",{name:"Refinement 1"});
    expect(within(version).getByRole("link",{name:"Download refinement 1"})).toHaveAttribute("download","edit-brighter.png");
    expect(original).toBeInTheDocument();
    expect(within(dialog).queryByRole("textbox",{name:"Image edit"})).not.toBeInTheDocument();
    expect(studioFetch.mock.calls.filter(([url,opt])=>url.endsWith("/api/cards")&&opt?.method==="POST")).toHaveLength(0);
    expect(screen.queryByRole("region",{name:"Photo refinement chat"})).not.toBeInTheDocument();
    await user.click(within(version).getByRole("button",{name:"Build card from refinement 1"}));
    expect(screen.queryByRole("dialog",{name:"Image Studio"})).not.toBeInTheDocument();
    await user.click(within(screen.getByRole("navigation",{name:"Creation progress"})).getByRole("button",{name:/dish photo/i}));
    expect(await screen.findByText("Current dish photo")).toBeInTheDocument();
    expect(studioFetch.mock.calls.filter(([url,opt])=>url.endsWith("/api/cards")&&opt?.method==="POST")).toHaveLength(0);
  }, 15_000);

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
    await openStudioOption(user,"New Session");
    expect(screen.getByRole("textbox",{name:"Describe your dish"})).toHaveValue("");
    await openStudioOption(user,"Resume session");
    expect(screen.getByRole("complementary",{name:"Chat history"})).toHaveTextContent("food");
  });

});
