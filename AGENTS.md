# Collaboration

- Do exactly what the user asks. Suggest solutions or next steps only when the user explicitly asks for them. When the user shares their own solution for review, give feedback on that solution.

# Repository language

- Use English for all repository-authored text that enters Git history, including documentation, specifications, code comments, user-facing copy, synthetic fixture text, and commit messages.
- Russian is welcome in discussions and local drafts, including draft specifications.
- Before committing, translate any Russian drafts or other repository-authored text in the staged changes into English and write the commit message in English. Before pushing, verify that the outgoing commits satisfy the same rule.

# Project documentation

- Describe the product, architecture, and delivery status in terms of the compliance workflow. Keep personal notes outside the repository. Identify synthetic fixtures and demo behavior accurately.
- Use the [project glossary](GLOSSARY.md) for investigation and ownership terminology.

# Synthetic case data

- Store scenario definitions and generator code in Git. Generate case snapshots, source responses, and evaluation references outside Git.

# Web interface

- Follow the [React DOM ref rules](docs/code-rules/react-dom-refs.md) when accessing rendered elements.
- Follow the [React event handler rules](docs/code-rules/react-event-handlers.md) when implementing or updating frontend features.
- Follow the [CSS and Tailwind rules](docs/code-rules/css-and-tailwind.md) when implementing or updating interface components.
