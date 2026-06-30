# Privacy Model

- Store profile and answer-bank data locally by default.
- Use SQLite for local development.
- Default AI provider is `mock`.
- Do not send full CV/profile data to external providers when a smaller relevant context is enough.
- Do not log full CV text in production logs.
- Require explicit user confirmation for sensitive data.
