import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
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
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }));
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

  it("does not overwrite an unreadable history record", async () => {
    const user = userEvent.setup();
    localStorage.setItem("forkthis-image-conversations-v1", "not-json");
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(screen.getByRole("button", { name: "Chat history" }));
    expect(screen.getByRole("alert")).toHaveTextContent("could not be read");
    expect(localStorage.getItem("forkthis-image-conversations-v1")).toBe("not-json");
  });

  it("honours the first batch size and selects a card without opening the preview", async () => {
    const user = userEvent.setup();
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(screen.getByRole("button", { name: "Model and studio options" }));
    await user.click(screen.getByRole("button", { name: "2x" }));
    await user.type(screen.getByRole("textbox", { name: "Describe your dish" }), "Chicken rice bowl with rice and carrots{Enter}");
    const imageButton = await screen.findByRole("button", { name: /^Expand image 1/ });
    fireEvent.load(within(imageButton).getByRole("img"));
    await user.click(await screen.findByRole("button", { name: /^Select image 1/ }));
    expect(screen.getByRole("button", { name: "Preview selected image" })).toBeInTheDocument();
    expect(studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/generate"))).toHaveLength(2);
  });

  it("focuses an explicit selection, restores the original four options, and applies/reverts edits in place", async () => {
    const user = userEvent.setup();
    const view = render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.type(screen.getByRole("textbox", { name: "Describe your dish" }), "Chicken rice bowl with rice and carrots{Enter}");

    async function selectOption(option: number) {
      const button = await screen.findByRole("button", { name: new RegExp(`^Expand image ${option}`) });
      fireEvent.load(within(button).getByRole("img"));
      await user.click(button);
      const lightbox = screen.getByRole("button", { name: "Close image preview" }).closest("[role=dialog]") as HTMLElement;
      expect(within(lightbox).queryByRole("button", { name: "Use image" })).not.toBeInTheDocument();
      expect(within(lightbox).queryByRole("button", { name: "Edit image" })).not.toBeInTheDocument();
      await user.click(within(lightbox).getByRole("button", { name: "Next image" }));
      await user.click(within(lightbox).getByRole("button", { name: "Previous image" }));
      await user.click(within(lightbox).getByRole("button", { name: "Confirm selection" }));
      expect(within(lightbox).getByRole("button", { name: "Use image" })).toBeInTheDocument();
      await user.click(within(lightbox).getByRole("button", { name: "Close image preview" }));
      expect(screen.queryByRole("button", { name: /^Expand image/ })).not.toBeInTheDocument();
      const preview = screen.getByRole("button", { name: "Preview selected image" });
      expect(preview).toHaveFocus();
      return within(preview).getByRole("img");
    }

    const first = await screen.findByRole("button", { name: /^Expand image 1/ });
    fireEvent.load(within(first).getByRole("img"));
    await user.click(first);
    await user.click(screen.getByRole("button", { name: "Close image preview" }));
    expect(screen.queryByRole("button", { name: "Preview selected image" })).not.toBeInTheDocument();
    expect(first).toHaveFocus();

    expect(await selectOption(2)).toHaveAttribute("src", expect.stringContaining("option-2.png"));
    await user.click(screen.getByRole("button", { name: "Change selection" }));
    expect(screen.getAllByRole("button", { name: /^Expand image/ })).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Use image" })).not.toBeInTheDocument();
    const generationCalls = () => studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/generate"));
    expect(generationCalls()).toHaveLength(4);
    expect(await selectOption(3)).toHaveAttribute("src", expect.stringContaining("option-3.png"));

    await user.click(screen.getByRole("button", { name: "Preview selected image" }));
    const lightbox = within(screen.getByRole("button", { name: "Close image preview" }).closest("[role=dialog]") as HTMLElement);
    await user.click(lightbox.getByRole("button", { name: "Edit image" }));
    const chat = lightbox.getByRole("textbox", { name: "Refine photo" });
    await user.type(chat, "brighter{Enter}");
    const selectedImage = () => lightbox.getByRole("img");
    await waitFor(() => expect(selectedImage()).toHaveAttribute("src", expect.stringContaining("edit-brighter.png")));
    expect(lightbox.getByRole("log", { name: "Edit conversation" })).toHaveTextContent("brighter");
    expect(lightbox.getByRole("log", { name: "Edit conversation" })).toHaveTextContent("Sample preview ready");
    expect(screen.queryByRole("button", { name: /approve/i })).not.toBeInTheDocument();

    await user.type(chat, "softer{Shift>}{Enter}{/Shift}");
    expect(chat).toHaveValue("softer\n");
    await user.keyboard("{Enter}");
    await waitFor(() => expect(selectedImage()).toHaveAttribute("src", expect.stringContaining("edit-softer.png")));
    const editCalls = studioFetch.mock.calls.filter(([url]) => url.endsWith("/api/edit"));
    expect(JSON.parse(editCalls[0][1].body).source_filename).toBe("option-3.png");
    expect(JSON.parse(editCalls[1][1].body).source_filename).toBe("edit-brighter.png");

    await user.click(lightbox.getByRole("button", { name: "Revert edit" }));
    expect(selectedImage()).toHaveAttribute("src", expect.stringContaining("edit-brighter.png"));
    expect(lightbox.getByRole("link", { name: "Download image" })).toHaveAttribute("download", "edit-brighter.png");
    await user.click(lightbox.getByRole("button", { name: "Revert edit" }));
    expect(selectedImage()).toHaveAttribute("src", expect.stringContaining("option-3.png"));
    expect(lightbox.queryByRole("button", { name: "Revert edit" })).not.toBeInTheDocument();
    expect(lightbox.getByRole("log", { name: "Edit conversation" })).toHaveTextContent("softer");
    studioFetch.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ detail: "Edit service unavailable" }) });
    await user.type(chat, "make it warmer{Enter}");
    await waitFor(() => expect(lightbox.getByRole("log", { name: "Edit conversation" })).toHaveTextContent("Edit service unavailable"));
    await waitFor(() => expect(localStorage.getItem("forkthis-image-conversations-v1")).toContain("softer"));
    view.unmount();
    render(<ForkThisStudioPage />);
    await user.click(screen.getAllByRole("button", { name: "Image Studio" })[0]);
    await user.click(screen.getByRole("button", { name: "Chat history" }));
    const history = screen.getByRole("complementary", { name: "Chat history" });
    expect(within(history).getByLabelText("Search conversations")).toBeInTheDocument();
    await user.click(within(history).getByRole("button", { name: /Chicken rice bowl/i }));
    expect(screen.getByRole("button", { name: "Preview selected image" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Preview selected image" }));
    const restored = within(screen.getByRole("button", { name: "Close image preview" }).closest("[role=dialog]") as HTMLElement);
    await user.click(restored.getByRole("button", { name: "Edit image" }));
    expect(restored.getByRole("log", { name: "Edit conversation" })).toHaveTextContent("softer");
    expect(restored.getByRole("log", { name: "Edit conversation" })).toHaveTextContent("Edit service unavailable");
  }, 15_000);
});
