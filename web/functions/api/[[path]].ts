interface Env {
  API: Fetcher;
}

/**
 * Every /api/* request is handed to the API Worker over the service binding:
 * no public API hostname, no CORS, same origin as the app.
 */
export const onRequest: PagesFunction<Env> = ({ request, env }) => env.API.fetch(request);
