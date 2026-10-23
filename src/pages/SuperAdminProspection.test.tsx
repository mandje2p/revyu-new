import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

import { SUPER_ADMIN_PROSPECTION_PATH, SUPER_ADMIN_USERS_PATH } from "../lib/routes";
import { SuperAdminProspection } from "./SuperAdminProspection";

const LocationDisplay = () => <div data-testid="location">{useLocation().pathname}</div>;

describe("SuperAdminProspection", () => {
  it("renvoie l'ancienne page de prospection vers la liste des clients", () => {
    render(
      <MemoryRouter initialEntries={[SUPER_ADMIN_PROSPECTION_PATH]}>
        <LocationDisplay />
        <Routes>
          <Route path={SUPER_ADMIN_PROSPECTION_PATH} element={<SuperAdminProspection />} />
          <Route path={SUPER_ADMIN_USERS_PATH} element={<div>Clients</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("location")).toHaveTextContent(SUPER_ADMIN_USERS_PATH);
  });
});
