# Old domain redirect

The English site used to live at riffify.pages.dev (Pages project `riffify`).
This tiny Pages project replaces it: every request gets a 301 to the same path
on https://sacala.pages.dev with `?lang=en`, which the app turns into its
`lang` cookie. Deploy it once with `pnpm --filter old-domain-redirect deploy`.
