# React event handlers

Pass a named function reference to JSX event props, including `onClick`, `onChange` and `onSubmit`. This applies to DOM elements and project components, including handlers that only forward an argument. Define the handler before the component's JSX return. If a prop or feature hook already supplies the right function, pass it directly.

Name a local handler after the interaction it handles. For example, the case screen's back link should use `onClick={handleBackToQueueClick}`. Put the return-row check, mouse button and modifier-key checks, `preventDefault()` and history navigation inside that handler. Keep the link's destination in JSX so opening it in a new tab still works.
