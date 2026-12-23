// Bind the deployed daichan-api Worker as API in the Pages project.
export function onRequest({ request, env }) {
  if (!env.API) return Response.json({ error: 'API binding is not configured.' }, { status: 503 });
  return env.API.fetch(request);
}
