# CSS and Tailwind

- Use the existing Tailwind theme for spacing, typography and radii. Use semantic color utilities such as `bg-background`, `text-muted-foreground` and `border-border`.
- Compose component styling in `className` or `cn()` using Tailwind utilities and their responsive, interaction and state variants. Feature stylesheets, handwritten component selectors and component-level `@apply` wrappers are outside the project convention.
- Extend Tailwind only when the existing utilities and theme do not express the required rule. Register a named theme token with `@theme` for values such as colors, spacing and breakpoints. For a missing styling rule, define a focused named Tailwind utility with `@utility`. Use the resulting utility in the component. Keep arbitrary values such as `w-[372px]` out of TS and TSX.
- Keep Tailwind imports, shadcn/ui theme mappings, base styles and project extensions in one entry point, `apps/web/src/tailwind.css`.
- Tailwind variants such as `data-[state=open]` select a state. Apply the same styling rules when adapting shadcn/ui registry components to the project.
- Build controls from the project's shadcn/ui components. Keep a visible keyboard focus indication and preserve accessible names, native control semantics and reduced-motion preferences.
