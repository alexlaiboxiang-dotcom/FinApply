import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  const base44 = createClientFromRequest(req);

  const user = await base44.auth.me();
  if (!user) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Generate a random API key
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  const apiKey = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');

  // Store the API key on the user record using a unique field name
  // to avoid collision with the platform's built-in api_key field
  await base44.auth.updateMe({ extension_api_key: apiKey });

  return Response.json({ api_key: apiKey });
});