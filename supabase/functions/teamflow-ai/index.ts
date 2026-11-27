import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

type ChatMessage = { role: "system" | "user" | "assistant"; content: string };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Invalid or expired session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const userId = userData.user.id;

    const body = await req.json().catch(() => null);
    const messages: ChatMessage[] = Array.isArray(body?.messages) ? body.messages : [];
    if (messages.length === 0) {
      return new Response(JSON.stringify({ error: "No messages provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Gather only the data this user is authorized to see
    const { data: projects } = await supabase
      .from("projects")
      .select("id, name, description, status, created_at")
      .order("created_at", { ascending: false });

    const projectIds = (projects ?? []).map((p: { id: string }) => p.id);

    let tasks: Array<Record<string, unknown>> = [];
    if (projectIds.length > 0) {
      const { data: taskData } = await supabase
        .from("tasks")
        .select("id, title, status, priority, due_date, assignee_id, project_id, created_at")
        .in("project_id", projectIds)
        .order("created_at", { ascending: false })
        .limit(300);
      tasks = taskData ?? [];
    }

    const { data: members } = await supabase
      .from("project_members")
      .select("project_id, user_id, role")
      .eq("user_id", userId);

    const { data: profiles } = await supabase.from("profiles").select("id, full_name");

    const { data: activities } = await supabase
      .from("activity_logs")
      .select("action, details, created_at, project_id, user_id")
      .order("created_at", { ascending: false })
      .limit(40);

    const projectName = new Map((projects ?? []).map((p: { id: string; name: string }) => [p.id, p.name]));
    const profileName = new Map((profiles ?? []).map((p: { id: string; full_name: string | null }) => [p.id, p.full_name ?? "Unknown"]));

    const context = {
      today: new Date().toISOString().slice(0, 10),
      currentUserId: userId,
      projects: (projects ?? []).map((p: { id: string; name: string; description: string | null; status: string; created_at: string }) => ({
        id: p.id, name: p.name, description: p.description, status: p.status, created_at: p.created_at,
      })),
      myMemberships: (members ?? []).map((m: { project_id: string; role: string }) => ({
        project: projectName.get(m.project_id) ?? m.project_id, role: m.role,
      })),
      tasks: tasks.map((t: Record<string, unknown>) => ({
        title: t.title,
        status: t.status,
        priority: t.priority,
        due_date: t.due_date,
        assignee: t.assignee_id ? profileName.get(t.assignee_id as string) : null,
        isAssignedToMe: t.assignee_id === userId,
        project: projectName.get(t.project_id as string) ?? "",
      })),
      recentActivity: (activities ?? []).map((a: { action: string; details: string | null; created_at: string; project_id: string | null; user_id: string }) => ({
        action: a.action,
        details: a.details,
        at: a.created_at,
        project: a.project_id ? projectName.get(a.project_id) ?? "" : "",
        user: profileName.get(a.user_id) ?? "",
      })),
    };

    const systemPrompt = `You are TeamFlow AI, the assistant inside a project management app called TeamFlow.
You answer questions about the signed-in user's real projects and tasks using ONLY the JSON context provided.
Current UTC date: ${new Date().toISOString().slice(0, 10)}.
Rules:
- Answer strictly from the provided context. If the user has no data, say they have no projects or tasks yet and suggest creating one.
- Never invent projects, tasks, people, or numbers.
- Be concise and helpful; use short lists where useful.
- Detect the language of the user's last message (English, Telugu, Hindi, Tamil, Kannada, Malayalam, or any other language) and reply in that same language.
- The user's id is ${userId}. "my tasks" means tasks where isAssignedToMe is true.

User's data context:
${JSON.stringify(context)}`;

    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "The AI assistant is not configured yet. Please add the OPENAI_API_KEY secret." }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const model = Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini";

    const openaiRes = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: systemPrompt }, ...messages.slice(-12)],
        temperature: 0.3,
        max_tokens: 900,
      }),
    });

    if (!openaiRes.ok) {
      const errText = await openaiRes.text().catch(() => "");
      console.error("OpenAI error", openaiRes.status, errText.slice(0, 500));
      return new Response(JSON.stringify({ error: "The AI service returned an error. Please try again in a moment." }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const completion = await openaiRes.json();
    const reply: string = completion?.choices?.[0]?.message?.content ?? "";
    if (!reply) {
      return new Response(JSON.stringify({ error: "The AI returned an empty response. Please try again." }), {
        status: 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ reply }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("teamflow-ai error", err);
    return new Response(JSON.stringify({ error: "Something went wrong talking to the AI assistant." }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
