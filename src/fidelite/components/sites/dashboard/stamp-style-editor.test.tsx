import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN } from "@/lib/pass-design";
import { StampStyleEditor } from "./stamp-style-editor";

describe("Nina Fidélité : image de tampon modifiable", () => {
  const design = { ...DEFAULT_DESIGN, stampMode: "image" as const, stampImage: "data:image/png;base64,AAAA" };

  it("propose « Modifier », qui ouvre le cadre pour déplacer et zoomer l'image", () => {
    render(<StampStyleEditor design={design} onChange={vi.fn()} />);
    const edit = screen.getAllByRole("button", { name: "Modifier" })[0];
    fireEvent.click(edit);
    expect(screen.getByRole("img", { name: /Aperçu du recadrage/ })).toBeTruthy();
    expect(screen.getByRole("slider", { name: "Zoom" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Terminé" })).toBeTruthy();
  });

  it("enregistre le zoom choisi comme recadrage du tampon, sans toucher à la récompense", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={design} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Modifier" })[0]);
    fireEvent.change(screen.getByRole("slider", { name: "Zoom" }), { target: { value: "1.5" } });
    expect(onChange).toHaveBeenCalledWith({ stampCrop: { x: 0, y: 0, zoom: 1.5 } });
  });

  it("« Recentrer » remet l'image au centre, sans zoom", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={{ ...design, stampCrop: { x: 0.3, y: -0.2, zoom: 2 } }} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Modifier" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Recentrer" }));
    expect(onChange).toHaveBeenCalledWith({ stampCrop: { x: 0, y: 0, zoom: 1 } });
  });

  it("supprimer efface l'image, l'original et le recadrage", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={{ ...design, stampImageSrc: "data:image/png;base64,BBBB", stampCrop: { x: 0, y: 0, zoom: 2 } }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Supprimer l’image : tampon" }));
    expect(onChange).toHaveBeenCalledWith({ stampImage: undefined, stampImageSrc: undefined, stampCrop: undefined });
  });

  it("en mode image, les icônes de base restent proposées ; en choisir une repasse la carte en icônes", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={design} onChange={onChange} />);
    expect(screen.getAllByText("Ou une icône de base")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: /Icône du tampon/ })[0]);
    const grid = screen.getByRole("radiogroup", { name: "Icône du tampon" });
    const icons = grid.querySelectorAll('[role="radio"]');
    fireEvent.click(icons[1]);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ stampMode: "icon" }));
  });
});
