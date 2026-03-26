import { createClientFromRequest } from 'npm:@base44/sdk@0.8.23';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json();
    const {
      task_id,
      api_key,
      status,
      form_data_snapshot,
      screenshot_url,
      page_capture_url,
      last_feedback,
      source_url,
    } = body;

    if (!task_id) {
      return Response.json({ error: 'task_id is required' }, { status: 400 });
    }

    let userEmail;

    if (api_key) {
      const users = await base44.asServiceRole.entities.User.filter({ extension_api_key: api_key });
      if (!users || users.length === 0) {
        return Response.json({ error: 'Invalid API key' }, { status: 401 });
      }
      userEmail = users[0].email;
    } else {
      const user = await base44.auth.me();
      if (!user) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      userEmail = user.email;
    }

    const tasks = await base44.asServiceRole.entities.AgentApplyTask.filter({ id: task_id });
    const task = tasks?.[0];

    if (!task) {
      return Response.json({ error: 'Task not found' }, { status: 404 });
    }

    if (task.created_by !== userEmail) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const now = new Date().toISOString();
    const today = now.split('T')[0];
    const snapshotString = form_data_snapshot === undefined
      ? task.form_data_snapshot || ''
      : typeof form_data_snapshot === 'string'
        ? form_data_snapshot
        : JSON.stringify(form_data_snapshot);
    const nextStatus = status || ((screenshot_url || form_data_snapshot !== undefined) ? 'awaiting_approval' : task.status);

    const updateData = {
      status: nextStatus,
      form_data_snapshot: snapshotString,
      application_screenshot_url: screenshot_url || task.application_screenshot_url || '',
      page_capture_url: page_capture_url || task.page_capture_url || '',
      last_feedback: last_feedback || task.last_feedback || '',
    };

    if (['awaiting_approval', 'approved', 'blocked'].includes(nextStatus)) {
      updateData.reviewed_at = now;
    }
    if (nextStatus === 'submitted') {
      updateData.completed_at = now;
    }

    let applicationId = task.application_id || '';

    if (nextStatus === 'submitted') {
      const existingApplications = await base44.asServiceRole.entities.Application.filter({
        user_email: userEmail,
        company: task.company,
        job_title: task.job_title,
      }, '-created_date', 1);

      if (existingApplications?.[0]) {
        applicationId = existingApplications[0].id;
        await base44.asServiceRole.entities.Application.update(applicationId, {
          status: 'submitted',
          applied_date: today,
          generated_form_data: snapshotString,
          source_url: source_url || task.apply_url || '',
          notes: last_feedback || existingApplications[0].notes || '',
        });
      } else {
        const created = await base44.asServiceRole.entities.Application.create({
          job_id: task.job_id || '',
          job_title: task.job_title,
          company: task.company,
          division: '',
          status: 'submitted',
          applied_date: today,
          generated_form_data: snapshotString,
          source_url: source_url || task.apply_url || '',
          user_email: userEmail,
          notes: last_feedback || 'Submitted by apply agent',
        });
        applicationId = created.id;
      }

      updateData.application_id = applicationId;
    }

    await base44.asServiceRole.entities.AgentApplyTask.update(task.id, updateData);

    return Response.json({
      success: true,
      task_id: task.id,
      status: nextStatus,
      application_id: applicationId || null,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});