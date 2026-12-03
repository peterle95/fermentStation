# Calendar batch carousel

The supplied Carousel 07 is integrated in `src/components/ui/carousel-07.tsx`, with scoped styles in `carousel-07.css`. `CalendarView` in `src/App.tsx` supplies real batches, latest journal photos (bundled profile photographs as fallback), status, expected finish date, and the existing detail-navigation callback.

Ordering is ascending finish date, then name and ID for ties. Undated batches follow dated batches. All current batches are included; trash is excluded. Empty collections render no carousel. The ordered-ID key resets the stack when membership or order changes, while ordinary calendar navigation preserves it.

The Motion transforms, fan geometry and spring come from the supplied component. Its transparent drag overlay was replaced with stage-level pan handling so card buttons remain clickable. Horizontal drags suppress their trailing click; vertical touch scrolling is retained. Arrow keys, Home/End, a live announcement, reduced motion and return focus are supported. There are no visible navigation arrows or counter beneath the cards. Motion uses the container width rather than the window width.

## Project structure and dependencies

- React and TypeScript already exist.
- Motion was already installed; `class-variance-authority` was added for the adapted shadcn Badge API.
- Shared UI lives in **`src/components/ui`**, the source-root equivalent of `/components/ui`. Keeping reusable registry components here follows the repository convention and gives their imports a predictable home.
- Global tokens and styling live in `src/styles.css`; component styles are colocated.
- The project uses scoped CSS, not Tailwind or shadcn CLI configuration. Like the existing RubberSegment integration, this component translates the supplied utility classes into scoped CSS. It needs no context provider or `@/` alias.
- Local photographs are used instead of the demo's remote stock images, including offline use.

The fan intentionally crops its outer side cards at narrow widths. Visual reports may flag those non-tabbed side-card buttons as clipped; the centred card remains fully reachable, with dragging and keyboard navigation. The stack has its own stacking context so cards stay below the app's floating navigation.

## Setting up unmodified Tailwind/shadcn registry components

These are setup instructions, not prerequisites for this integration:

1. Install Tailwind's Vite integration: `npm install tailwindcss @tailwindcss/vite`.
2. Add `import tailwindcss from "@tailwindcss/vite"` and `tailwindcss()` to `vite.config.ts`'s plugins.
3. Add `@import "tailwindcss";` to the global stylesheet and map the project's theme tokens for registry utilities.
4. Configure `@/*` → `./src/*` in TypeScript's compiler options (including the root config for CLI discovery), and `@` → the absolute `src` directory in Vite's `resolve.alias`.
5. Run `npx shadcn@latest init`; select `src/styles.css` and aliases pointing to `@/components`, `@/components/ui` and `@/lib/utils`. TypeScript requires no further setup here.
6. Registry components can then use the generated `cn` helper and Tailwind utilities directly. The existing adapted `badge.tsx` already provides the Badge API used by this carousel.
