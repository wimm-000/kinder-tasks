import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";

import { SortableTaskList } from "./sortable-task-list";

const tasks = [
  { id: "task-1", title: "Ordenar libros", type: "open", rewardCents: 100, sortOrder: 0 },
  { id: "task-2", title: "Regar plantas", type: "one_off", rewardCents: 200, sortOrder: 1 },
];

function renderList() {
  const router = createMemoryRouter([
    {
      path: "/",
      element: <SortableTaskList familyId="family-1" tasks={tasks} />,
      action: () => null,
    },
  ]);
  render(<RouterProvider router={router} />);
}

describe("SortableTaskList", () => {
  it("filters titles case-insensitively and disables sorting until the filter is cleared", async () => {
    const user = userEvent.setup();
    renderList();

    const filter = screen.getByRole("searchbox", { name: "Filtrar por nombre" });
    await user.type(filter, "PLANTAS");

    expect(screen.queryByRole("heading", { name: "Ordenar libros" })).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Regar plantas" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Cambiar posición: Regar plantas/ })).toBeDisabled();
    expect(screen.getByText("Borra el filtro para cambiar el orden de las tareas.")).toBeVisible();

    await user.clear(filter);
    expect(screen.getByRole("heading", { name: "Ordenar libros" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Cambiar posición: Regar plantas/ })).toBeEnabled();
  });

  it("shows a distinct empty state when no title matches", async () => {
    const user = userEvent.setup();
    renderList();

    await user.type(screen.getByRole("searchbox", { name: "Filtrar por nombre" }), "missing");
    expect(screen.getByText("No hay tareas que coincidan con la búsqueda.")).toBeVisible();
    expect(screen.queryByText("Todavía no hay tareas.")).not.toBeInTheDocument();
  });
});
