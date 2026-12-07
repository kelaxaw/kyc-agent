# DOM access in React

Use `useRef` to access DOM elements rendered by React. Attach the ref to the element through its JSX `ref` prop. Direct DOM lookups such as `document.getElementById` and `document.querySelector` are prohibited in component and feature-hook code.

For example, when returning to the applications queue, attach a link ref to the row whose key matches the saved return row. After the row renders, restore focus through `ref.current?.focus({ preventScroll: true })`.
