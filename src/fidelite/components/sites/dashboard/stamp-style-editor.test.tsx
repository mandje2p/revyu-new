import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_DESIGN, stampLook } from "@/lib/pass-design";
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
    expect(onChange).toHaveBeenCalledWith({ stampCrop: { x: 0, y: 0, zoom: 1.5 }, stampUse: "image" });
  });

  it("« Recentrer » remet l'image au centre, sans zoom", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={{ ...design, stampCrop: { x: 0.3, y: -0.2, zoom: 2 } }} onChange={onChange} />);
    fireEvent.click(screen.getAllByRole("button", { name: "Modifier" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Recentrer" }));
    expect(onChange).toHaveBeenCalledWith({ stampCrop: { x: 0, y: 0, zoom: 1 }, stampUse: "image" });
  });

  it("supprimer efface l'image, l'original et le recadrage", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={{ ...design, stampImageSrc: "data:image/png;base64,BBBB", stampCrop: { x: 0, y: 0, zoom: 2 } }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Supprimer l’image : tampon" }));
    expect(onChange).toHaveBeenCalledWith({ stampImage: undefined, stampImageSrc: undefined, stampCrop: undefined });
  });

  it("image pour le tampon, icône de base pour la récompense : seule la récompense passe en icône", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={design} onChange={onChange} />);
    expect(screen.getAllByText("Ou une icône de base")).toHaveLength(2);
    fireEvent.click(screen.getAllByRole("button", { name: /Icône de la récompense/ })[0]);
    const icons = screen.getByRole("radiogroup", { name: "Icône de la récompense" }).querySelectorAll('[role="radio"]');
    fireEvent.click(icons[1]);
    const patch = onChange.mock.calls.at(-1)![0];
    expect(patch.rewardUse).toBe("icon");
    expect(patch.stampMode).toBeUndefined();
    expect(patch.stampUse).toBeUndefined();
  });

  it("une case passée en icône garde son image, reprise avec « Utiliser l’image »", () => {
    const onChange = vi.fn();
    render(<StampStyleEditor design={{ ...design, stampUse: "icon" }} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Utiliser l’image" }));
    expect(onChange).toHaveBeenCalledWith({ stampUse: "image" });
  });
});

describe("Nina Fidélité : aperçu avec image et icône mélangées", () => {
  it("le tampon garde son image et la récompense prend l'icône", () => {
    const look = stampLook({ ...DEFAULT_DESIGN, stampMode: "image", stampImage: "data:image/png;base64,AAAA", rewardUse: "icon" });
    expect(look.stampImage).toBe("data:image/png;base64,AAAA");
    expect(look.rewardImage).toBeUndefined();
  });

  it("une icône pour les tampons et une image pour la récompense", () => {
    const look = stampLook({ ...DEFAULT_DESIGN, stampMode: "image", stampImage: "data:image/png;base64,AAAA", stampUse: "icon", rewardImage: "data:image/png;base64,BBBB" });
    expect(look.stampImage).toBeUndefined();
    expect(look.rewardImage).toBe("data:image/png;base64,BBBB");
  });
});
