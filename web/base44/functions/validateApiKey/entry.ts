import { createClientFromRequest } from 'npm:@base44/sdk@0.8.21';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const { api_key } = body;

    if (!api_key) {
      return Response.json({ error: 'api_key is required' }, { status: 400 });
    }

    // Use service role to look up the user by extension_api_key
    const users = await base44.asServiceRole.entities.User.filter({ extension_api_key: api_key });
    if (!users || users.length === 0) {
      return Response.json({ error: 'Invalid API key' }, { status: 401 });
    }

    const user = users[0];
    return Response.json({ 
      valid: true, 
      email: user.email, 
      full_name: user.full_name 
    });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
});